import type { Message } from "@litert-lm/core";
import litertPackage from "@litert-lm/core/package.json";
import { workerEventSchema, type WorkerEvent, type WorkerRequest } from "./litert-protocol";

/**
 * The runtime's WASM from jsDelivr, at the installed @litert-lm/core version (the library's own
 * default). jsDelivr serves it Brotli-compressed (23.7 MB → 6.9 MB) with a year-long immutable cache,
 * where the static export would add 116 MB per deploy and cache it for minutes.
 */
const wasmBaseUrl = () => `https://cdn.jsdelivr.net/npm/@litert-lm/core@${litertPackage.version}/wasm/`;
/** Cache Storage bucket for the model files. Entries are keyed by SHA-256, so a new upload is a new entry. */
const cacheName = "pakybot-litert-models";

export type LoadProgress = { phase: "download" | "initialize"; loadedBytes: number; totalBytes?: number };

type Pending = { onEvent: (event: WorkerEvent) => void; onFailure: (error: Error) => void };

let worker: Worker | undefined;
const pending = new Map<string, Pending>();
let nextId = 0;

/**
 * The worker is bundled by esbuild (`npm run build:worker`, run before dev and build) into a static
 * file: Turbopack's production build copies `new URL("./worker.ts", import.meta.url)` as a raw asset
 * instead of compiling it into a worker entry.
 */
const workerUrl = "/workers/litert-worker.js";

/** The page's single LiteRT-LM worker, created on first use. */
function getWorker() {
  if (!worker) {
    worker = new Worker(workerUrl, { type: "module" });
    worker.onmessage = (event: MessageEvent<unknown>) => {
      const parsed = workerEventSchema.safeParse(event.data);
      if (parsed.success) pending.get(parsed.data.id)?.onEvent(parsed.data);
    };
    worker.onerror = (event) => {
      event.preventDefault();
      console.error("[Pakybot] worker failed to start or crashed", event.message, event);
      const error = new Error(event.message || "The model worker stopped unexpectedly.");
      for (const entry of pending.values()) entry.onFailure(error);
      pending.clear();
      worker?.terminate();
      worker = undefined;
      loading = undefined;
    };
  }
  return worker;
}

function send(request: WorkerRequest, entry: Pending) {
  pending.set(request.id, entry);
  getWorker().postMessage(request);
}

let loading: { source: string; promise: Promise<void> } | undefined;
let loaded: string | undefined;
const progressListeners = new Set<(progress: LoadProgress) => void>();

export function isModelLoaded(source: string) {
  return loaded === source;
}

/** Loads a `hf://` model in the worker. Concurrent calls for the same model share one load. */
export function loadModel(source: string, maxNumTokens: number, onProgress?: (progress: LoadProgress) => void) {
  if (onProgress) progressListeners.add(onProgress);
  const done = () => {
    if (onProgress) progressListeners.delete(onProgress);
  };

  if (loading?.source !== source) {
    loaded = undefined;
    const id = `load-${nextId++}`;
    const promise = new Promise<void>((resolve, reject) => {
      send(
        { type: "load", id, source, maxNumTokens, wasmBaseUrl: wasmBaseUrl(), cacheName },
        {
          onEvent: (event) => {
            if (event.type === "progress") progressListeners.forEach((listener) => listener(event));
            else if (event.type === "loaded") {
              pending.delete(id);
              loaded = source;
              resolve();
            } else if (event.type === "error") {
              pending.delete(id);
              reject(new Error(event.message));
            }
          },
          onFailure: reject,
        },
      );
    });
    promise.catch(() => {
      if (loading?.source === source) loading = undefined;
    });
    loading = { source, promise };
  }

  return loading.promise.finally(done);
}

/** Streams one reply from the loaded model. Cancelling the stream stops the generation in the worker. */
export function generate(request: Omit<Extract<WorkerRequest, { type: "generate" }>, "type" | "id">): ReadableStream<Message> {
  const id = `generate-${nextId++}`;
  let finished = false;
  return new ReadableStream<Message>({
    start(controller) {
      send(
        { type: "generate", id, ...request },
        {
          onEvent: (event) => {
            if (event.type === "chunk") controller.enqueue(event.chunk);
            else if (event.type === "done" || event.type === "error") {
              finished = true;
              pending.delete(id);
              if (event.type === "done") controller.close();
              else controller.error(new Error(event.message));
            }
          },
          onFailure: (error) => controller.error(error),
        },
      );
    },
    cancel() {
      if (finished) return;
      pending.delete(id);
      worker?.postMessage({ type: "cancel", id } satisfies WorkerRequest);
    },
  });
}
