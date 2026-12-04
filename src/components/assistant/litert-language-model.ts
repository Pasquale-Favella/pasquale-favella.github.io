import type {
  LanguageModelV4,
  LanguageModelV4CallOptions,
  LanguageModelV4Content,
  LanguageModelV4Prompt,
  LanguageModelV4StreamPart,
  LanguageModelV4ToolResultOutput,
  LanguageModelV4Usage,
} from "@ai-sdk/provider";
import type { ContentPart, FunctionDeclaration, FunctionTool, JsonValue, Message, Schema, ToolCall } from "@litert-lm/core";
import { generate, isModelLoaded, loadModel, type LoadProgress } from "./litert-client";

/**
 * An AI SDK language model backed by Google's LiteRT-LM web runtime, which runs `.litertlm` models
 * such as Gemma 4 on compiled WebGPU kernels. The engine lives in a worker (see litert-worker.ts);
 * this class maps AI SDK prompts to LiteRT-LM messages and LiteRT-LM chunks back to stream parts.
 * It drives LiteRT's `Conversation` directly rather than its AutoToolChat, so tool calls come back to
 * the AI SDK, which runs the tools and loops.
 */
export type LiteRtLmSettings = {
  /** A `hf://` model URI. */
  source: string;
  /** Context window the engine reserves. */
  maxNumTokens: number;
};

export type Availability = "unavailable" | "downloadable" | "available";

const unknownUsage: LanguageModelV4Usage = {
  inputTokens: { total: undefined, noCache: undefined, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: undefined, text: undefined, reasoning: undefined },
};

/**
 * The tool's JSON Schema as Zod wrote it (via the AI SDK), minus the `$schema` marker. LiteRT-LM hands
 * the preface to the model's chat template as JSON, so constraints such as `minimum`, `maximum` and
 * `minLength` reach the model; its `Schema` type only declares a subset of what passes through.
 */
function toParameters(inputSchema: unknown): Schema {
  const schema = { ...(inputSchema as Record<string, unknown>) };
  delete schema.$schema;
  return schema as Schema;
}

/** Tools in the canonical `{ type: "function", function }` form, as LiteRT-LM's own AutoToolChat declares them. */
function toFunctionTools(tools: LanguageModelV4CallOptions["tools"]): FunctionTool[] {
  return (tools ?? []).flatMap((tool) =>
    tool.type === "function"
      ? [{ type: "function", function: { name: tool.name, description: tool.description, parameters: toParameters(tool.inputSchema) } satisfies FunctionDeclaration }]
      : [],
  );
}

function toolResponse(output: LanguageModelV4ToolResultOutput): JsonValue {
  switch (output.type) {
    case "text":
    case "error-text":
      return output.value;
    case "json":
    case "error-json":
      return output.value as JsonValue;
    case "execution-denied":
      return { error: output.reason ?? "The tool call was denied." };
    default:
      return null;
  }
}

/** Maps the AI SDK prompt onto LiteRT-LM messages: tool calls as `tool_calls`, results as `tool_response` parts. */
function toMessages(prompt: LanguageModelV4Prompt): Message[] {
  const messages: Message[] = [];
  for (const message of prompt) {
    switch (message.role) {
      case "system":
        messages.push({ role: "system", content: message.content });
        break;
      case "user":
        messages.push({ role: "user", content: message.content.flatMap((part) => (part.type === "text" ? [part.text] : [])).join("\n") });
        break;
      case "assistant": {
        // AI SDK may put a whole step (tool call, its result, then text) in one assistant message.
        // Split it in order into the turns the model produced: assistant, tool, assistant.
        let text = "";
        let toolCalls: ToolCall[] = [];
        let results: ContentPart[] = [];
        const flushAssistant = () => {
          if (!text && !toolCalls.length) return;
          messages.push(toolCalls.length ? { role: "assistant", content: text, tool_calls: toolCalls } : { role: "assistant", content: text });
          text = "";
          toolCalls = [];
        };
        const flushResults = () => {
          if (!results.length) return;
          messages.push({ role: "tool", content: results });
          results = [];
        };
        for (const part of message.content) {
          if (part.type === "tool-result") {
            flushAssistant();
            results.push({ type: "tool_response", name: part.toolName, response: toolResponse(part.output) });
            continue;
          }
          flushResults();
          if (part.type === "text") text += part.text;
          else if (part.type === "tool-call") toolCalls.push({ type: "function", function: { name: part.toolName, arguments: (part.input ?? {}) as Record<string, JsonValue> } });
        }
        flushAssistant();
        flushResults();
        break;
      }
      case "tool": {
        const content: ContentPart[] = message.content.flatMap((part) =>
          part.type === "tool-result" ? [{ type: "tool_response" as const, name: part.toolName, response: toolResponse(part.output) }] : [],
        );
        if (content.length) messages.push({ role: "tool", content });
        break;
      }
    }
  }
  return messages;
}

function textOf(message: Message) {
  if (typeof message.content === "string") return message.content;
  return (message.content ?? []).map((part) => (part.type === "text" ? part.text : "")).join("");
}

export class LiteRtLmLanguageModel implements LanguageModelV4 {
  readonly specificationVersion = "v4";
  readonly provider = "litert-lm";
  readonly supportedUrls = {};

  constructor(
    readonly modelId: string,
    private readonly settings: LiteRtLmSettings,
  ) {}

  async availability(): Promise<Availability> {
    if (typeof navigator === "undefined" || !("gpu" in navigator)) return "unavailable";
    return isModelLoaded(this.settings.source) ? "available" : "downloadable";
  }

  /** Downloads (or reads from the cache) and compiles the model, reporting progress from 0 to 1. */
  async createSessionWithProgress(onProgress?: (progress: number) => void) {
    await loadModel(this.settings.source, this.settings.maxNumTokens, (progress: LoadProgress) => {
      if (!onProgress) return;
      if (progress.phase === "initialize") onProgress(0.99);
      else if (progress.totalBytes) onProgress(Math.min(0.98, progress.loadedBytes / progress.totalBytes));
    });
    return this;
  }

  async doStream(options: LanguageModelV4CallOptions) {
    await loadModel(this.settings.source, this.settings.maxNumTokens);
    const messages = toMessages(options.prompt);
    const last = messages.pop();
    if (!last) throw new Error("The prompt is empty.");

    // The fixed part (system prompt, tools, options), the history and the newest message travel apart, so the
    // worker can carry on its conversation when the history matches the one it holds.
    // maxOutputTokens is not forwarded: LiteRT-LM's limit cut generation to nothing once the prompt was long.
    const system = messages.filter((message) => message.role === "system");
    const history = messages.filter((message) => message.role !== "system");
    const tools = toFunctionTools(options.tools);
    const thinking = (options.providerOptions?.["litert-lm"] as { enableThinking?: boolean } | undefined)?.enableThinking ?? false;
    const reader = generate({
      preface: { system, tools: tools.length ? tools : undefined, extraContext: { enable_thinking: thinking } },
      history,
      message: last,
    }).getReader();

    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      options.abortSignal?.removeEventListener("abort", abort);
    };
    const abort = () => {
      reader.cancel().catch(() => undefined);
      release();
    };
    options.abortSignal?.addEventListener("abort", abort, { once: true });

    let part = 0;
    let textId: string | undefined;
    let reasoningId: string | undefined;
    let toolCalls = 0;

    const stream = new ReadableStream<LanguageModelV4StreamPart>({
      start: (controller) => controller.enqueue({ type: "stream-start", warnings: [] }),
      pull: async (controller) => {
        try {
          const { done, value } = await reader.read();
          if (done) {
            if (part === 0 && toolCalls === 0) {
              controller.enqueue({ type: "error", error: new Error("The model returned an empty answer. Try asking again.") });
            }
            if (reasoningId) controller.enqueue({ type: "reasoning-end", id: reasoningId });
            if (textId) controller.enqueue({ type: "text-end", id: textId });
            controller.enqueue({
              type: "finish",
              finishReason: { unified: toolCalls ? "tool-calls" : "stop", raw: toolCalls ? "tool_calls" : "stop" },
              usage: unknownUsage,
            });
            controller.close();
            release();
            return;
          }

          const thought = Object.values(value.channels ?? {}).join("");
          if (thought) {
            if (!reasoningId) {
              reasoningId = `reasoning-${part++}`;
              controller.enqueue({ type: "reasoning-start", id: reasoningId });
            }
            controller.enqueue({ type: "reasoning-delta", id: reasoningId, delta: thought });
          }

          const text = textOf(value);
          if (text) {
            if (reasoningId) {
              controller.enqueue({ type: "reasoning-end", id: reasoningId });
              reasoningId = undefined;
            }
            if (!textId) {
              textId = `text-${part++}`;
              controller.enqueue({ type: "text-start", id: textId });
            }
            controller.enqueue({ type: "text-delta", id: textId, delta: text });
          }

          for (const call of value.tool_calls ?? []) {
            // A thought ends where the model decides to act.
            if (reasoningId) {
              controller.enqueue({ type: "reasoning-end", id: reasoningId });
              reasoningId = undefined;
            }
            toolCalls++;
            controller.enqueue({
              type: "tool-call",
              toolCallId: `litert-${Date.now().toString(36)}-${toolCalls}`,
              toolName: call.function.name,
              input: JSON.stringify(call.function.arguments ?? {}),
            });
          }
        } catch (error) {
          controller.error(error);
          release();
        }
      },
      cancel: abort,
    });

    return { stream };
  }

  async doGenerate(options: LanguageModelV4CallOptions) {
    const { stream } = await this.doStream(options);
    const content: LanguageModelV4Content[] = [];
    const texts = new Map<string, { type: "text" | "reasoning"; text: string }>();
    let finishReason: LanguageModelV4StreamPart & { type: "finish" } | undefined;

    const reader = stream.getReader();
    for (let next = await reader.read(); !next.done; next = await reader.read()) {
      const part = next.value;
      if (part.type === "text-start" || part.type === "reasoning-start") {
        const entry = { type: part.type === "text-start" ? ("text" as const) : ("reasoning" as const), text: "" };
        texts.set(part.id, entry);
        content.push(entry);
      } else if (part.type === "text-delta" || part.type === "reasoning-delta") {
        const entry = texts.get(part.id);
        if (entry) entry.text += part.delta;
      } else if (part.type === "tool-call") {
        content.push(part);
      } else if (part.type === "finish") {
        finishReason = part;
      }
    }

    return {
      content,
      finishReason: finishReason?.finishReason ?? { unified: "other" as const, raw: undefined },
      usage: unknownUsage,
      warnings: [],
    };
  }
}
