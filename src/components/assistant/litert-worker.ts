import type { Conversation, Engine, Message, ToolCall } from "@litert-lm/core";
import { createCacheEntryHeaders, getCacheKey, getCacheRequestUrlForSource, getModelLockName, type ModelSource } from "@litert-lm/core/model-cache";
import { messageKey, workerRequestSchema, type WorkerEvent, type WorkerRequest } from "./litert-protocol";

/*
 * Everything heavy happens here, off the main thread: loading the WASM runtime, resolving the model
 * on Hugging Face, downloading and caching it, compiling it for WebGPU and generating. The page only
 * maps prompts and replies.
 */

type LoadRequest = Extract<WorkerRequest, { type: "load" }>;
type GenerateRequest = Extract<WorkerRequest, { type: "generate" }>;
type WorkerScope = {
  postMessage(event: WorkerEvent): void;
  onmessage: ((event: MessageEvent<unknown>) => void) | null;
  importScripts: (...urls: string[]) => void;
  Module?: { locateFile: (path: string) => string };
};

const scope = self as unknown as WorkerScope;
const post = (event: WorkerEvent) => scope.postMessage(event);

/** Timed logs in the worker's console context, so a stuck phase shows where it stopped. */
const startedAt = performance.now();
const trace = (step: string, detail?: unknown) =>
  console.info(`[Pakybot] ${step} (+${((performance.now() - startedAt) / 1000).toFixed(1)}s)`, detail ?? "");

/**
 * LiteRT-LM loads its Emscripten script with `importScripts` in a worker, but this is a module
 * worker, where `importScripts` throws. A synchronous XHR (allowed in workers) plus a global eval
 * does what `importScripts` would. Emscripten would also look for the `.wasm` next to this worker,
 * so `locateFile` points it at the runtime's own directory.
 */
function prepareWasmLoading(wasmBaseUrl: string) {
  scope.importScripts = (...urls) => {
    for (const url of urls) {
      const request = new XMLHttpRequest();
      request.open("GET", url, false);
      request.send();
      if (request.status < 200 || request.status >= 300) throw new Error(`Could not load ${url} (HTTP ${request.status}).`);
      // Indirect eval runs the runtime script in global scope, as importScripts would.
      (0, eval)(`${request.responseText}\n//# sourceURL=${url}`);
    }
  };
  scope.Module = { locateFile: (path) => new URL(path, wasmBaseUrl).href };
}

let runtime: Promise<typeof import("@litert-lm/core")> | undefined;

function loadRuntime(wasmBaseUrl: string) {
  runtime ??= (async () => {
    prepareWasmLoading(wasmBaseUrl);
    const lib = await import("@litert-lm/core");
    await lib.loadLiteRtLm(wasmBaseUrl);
    trace("runtime loaded", wasmBaseUrl);
    return lib;
  })().catch((error: unknown) => {
    runtime = undefined;
    throw error;
  });
  return runtime;
}

/** Runs `task` under the Web Lock LiteRT-LM uses for this model, so tabs share one download. */
function withLock<T>(name: string, mode: LockMode, task: () => Promise<T>): Promise<T> {
  return navigator.locks ? (navigator.locks.request(name, { mode }, task) as Promise<T>) : task();
}

/** Downloads the model once into Cache Storage, in LiteRT-LM's own cache entry format, reporting progress. */
async function storeModel(cache: Cache, source: ModelSource, request: string, onProgress: (loaded: number) => void) {
  const response = await fetch(source.url);
  if (!response.ok || !response.body) throw new Error(`Could not download the model (HTTP ${response.status}).`);
  const reader = response.body.getReader();
  let loaded = 0;
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const { done, value } = await reader.read();
      if (done) {
        // Never store a truncated file.
        if (source.size !== undefined && loaded !== source.size) controller.error(new Error("The model download was incomplete."));
        else controller.close();
        return;
      }
      loaded += value.byteLength;
      onProgress(loaded);
      controller.enqueue(value);
    },
    cancel: (reason) => reader.cancel(reason),
  });
  await cache.put(request, new Response(body, { headers: createCacheEntryHeaders(source) }));
}

let current: { source: string; engine: Promise<Engine>; maxNumTokens: number } | undefined;

async function createEngine({ id, source: uri, maxNumTokens, wasmBaseUrl, cacheName }: LoadRequest) {
  const lib = await loadRuntime(wasmBaseUrl);
  // Resolves the repo to its web file, pinned to the current commit, with its SHA-256 and size.
  const { model } = await lib.resolveModel(uri);
  if (typeof model !== "object" || model instanceof Blob || model instanceof ReadableStream) throw new Error(`Could not resolve ${uri}.`);
  const source = model;
  const totalBytes = source.size;
  trace("model resolved", source.url);

  // Throttled to whole percents, so a multi-gigabyte download doesn't flood the page with messages.
  let reported = -1;
  const report = (loadedBytes: number) => {
    const percent = totalBytes ? Math.floor((loadedBytes / totalBytes) * 100) : -1;
    if (percent === reported) return;
    reported = percent;
    post({ type: "progress", id, phase: "download", loadedBytes, totalBytes });
  };

  const cache = typeof caches === "undefined" ? undefined : await caches.open(cacheName);
  const settings = { mainExecutorSettings: { maxNumTokens } };
  if (!cache) {
    // Outside a secure context there is no cache: stream the model straight into the engine.
    post({ type: "progress", id, phase: "initialize", loadedBytes: 0, totalBytes });
    return lib.Engine.create({ ...settings, model: source });
  }

  const request = getCacheRequestUrlForSource(source);
  const lock = getModelLockName(getCacheKey(source));
  await withLock(lock, "exclusive", async () => {
    if (await cache.match(request)) {
      trace("model found in cache");
      return;
    }
    trace("downloading model", { bytes: totalBytes });
    await storeModel(cache, source, request, report);
    trace("model stored in cache");
  });

  // The cached file is read as a disk-backed Blob; the shared lock keeps it from being replaced mid-read.
  return withLock(lock, "shared", async () => {
    const cached = await cache.match(request);
    if (!cached) throw new Error("The model vanished from the browser cache.");
    const blob = await cached.blob();
    post({ type: "progress", id, phase: "initialize", loadedBytes: totalBytes ?? 0, totalBytes });
    trace("creating engine", { blobBytes: blob.size });
    const engine = await lib.Engine.create({ ...settings, model: blob });
    trace("engine ready");
    return engine;
  });
}

/** One engine at a time: loading another model frees the previous one's GPU memory first. */
async function load(request: LoadRequest) {
  if (current?.source !== request.source) {
    const previous = current;
    dropSession();
    current = {
      source: request.source,
      maxNumTokens: request.maxNumTokens,
      engine: (async () => {
        await (await previous?.engine.catch(() => undefined))?.delete();
        return createEngine(request);
      })(),
    };
    current.engine.catch(() => {
      if (current?.source === request.source) current = undefined;
    });
  }
  await current.engine;
  post({ type: "loaded", id: request.id });
}

const conversations = new Map<string, Conversation>();

/**
 * The live conversation and the messages it holds. LiteRT-LM keeps the context it has processed
 * (the KV cache) inside a conversation, so carrying on in the same one only processes the newest
 * message, where a fresh conversation would re-read the whole system prompt and history first.
 */
type Session = { key: string; engine: Engine; conversation: Conversation; history: string[] };
let session: Session | undefined;

function dropSession() {
  session?.conversation.delete().catch(() => undefined);
  session = undefined;
}

const sameHistory = (a: string[], b: string[]) => a.length === b.length && a.every((key, index) => key === b[index]);

async function generate({ id, preface, history, message }: GenerateRequest) {
  if (!current) throw new Error("The model is not loaded.");
  const engine = await current.engine;
  const key = JSON.stringify(preface);
  const historyKeys = history.map(messageKey);
  const reuse = session !== undefined && session.engine === engine && session.key === key && sameHistory(session.history, historyKeys);

  if (!reuse) {
    dropSession();
    const conversation = await engine.createConversation({
      preface: { messages: [...preface.system, ...history], tools: preface.tools, extra_context: preface.extraContext },
      // Thoughts stay out of the context, as they stay out of the history the page sends back.
      filterChannelContentFromKvCache: true,
    });
    session = { key, engine, conversation, history: historyKeys };
  }
  const active = session!;
  conversations.set(id, active.conversation);
  trace(reuse ? "generating, carrying on the conversation" : "generating, new conversation", { history: history.length, tools: preface.tools?.length ?? 0 });

  let completed = false;
  try {
    const reader = active.conversation.sendMessageStreaming(message).getReader();
    let chunks = 0;
    let text = "";
    const toolCalls: ToolCall[] = [];
    for (let next = await reader.read(); !next.done; next = await reader.read()) {
      if (chunks++ === 0) trace("first chunk");
      const chunk = next.value;
      if (typeof chunk.content === "string") text += chunk.content;
      else for (const part of chunk.content ?? []) if (part.type === "text") text += part.text;
      toolCalls.push(...(chunk.tool_calls ?? []));
      post({ type: "chunk", id, chunk });
    }
    trace("generation done", { chunks });
    if (chunks === 0) {
      // An empty reply is never right: log what the conversation actually holds.
      console.warn("[Pakybot] empty generation", {
        tokens: await active.conversation.getTokenCount().catch((error: unknown) => String(error)),
        history: await active.conversation.getHistory().catch((error: unknown) => String(error)),
      });
    }
    // Record the turn as the page will send it back: the message, then the reply as text and tool calls.
    const reply: Message = toolCalls.length ? { role: "assistant", content: text, tool_calls: toolCalls } : { role: "assistant", content: text };
    active.history.push(messageKey(message), messageKey(reply));
    completed = true;
    // Near the end of the context window, start fresh next time from the page's (by then compacted) history.
    const tokens = await active.conversation.getTokenCount().catch(() => 0);
    if (tokens > current.maxNumTokens * 0.7) dropSession();
    post({ type: "done", id });
  } finally {
    conversations.delete(id);
    // A cancelled or failed turn leaves the conversation in an unknown state: never reuse it.
    if (!completed && session === active) dropSession();
  }
}

/** Requests still waiting for an answer, so a crash anywhere in the worker reaches them instead of hanging the chat. */
const inFlight = new Set<string>();

function failAll(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  console.error("[Pakybot] worker error", error);
  for (const id of inFlight) post({ type: "error", id, message });
  inFlight.clear();
}

self.addEventListener("error", (event) => failAll((event as ErrorEvent).error ?? (event as ErrorEvent).message));
self.addEventListener("unhandledrejection", (event) => failAll((event as PromiseRejectionEvent).reason));

scope.onmessage = (event) => {
  const parsed = workerRequestSchema.safeParse(event.data);
  if (!parsed.success) return;
  const request = parsed.data;
  const fail = (error: unknown) => {
    console.error(`[Pakybot] ${request.type} failed`, error);
    inFlight.delete(request.id);
    post({ type: "error", id: request.id, message: error instanceof Error ? error.message : String(error) });
  };
  const settle = () => inFlight.delete(request.id);

  switch (request.type) {
    case "load":
      inFlight.add(request.id);
      load(request).then(settle, fail);
      break;
    case "generate":
      inFlight.add(request.id);
      generate(request).then(settle, fail);
      break;
    case "cancel":
      conversations.get(request.id)?.cancel();
      break;
  }
};
