import type { JsonValue, Message, Tool } from "@litert-lm/core";
import { z } from "zod";

/*
 * The messages between the page and the LiteRT-LM worker. Zod checks both directions, so a
 * malformed message fails loudly at the boundary instead of deep inside the engine or the UI.
 */
const id = z.string().min(1);
const message = z.custom<Message>((value) => typeof value === "object" && value !== null && "role" in value);

export const workerRequestSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("load"),
    id,
    /** A `hf://` model URI. */
    source: z.string().startsWith("hf://"),
    maxNumTokens: z.number().int().positive(),
    wasmBaseUrl: z.url(),
    cacheName: z.string().min(1),
  }),
  z.object({
    type: z.literal("generate"),
    id,
    /** What stays the same for the whole chat: system prompt, tools and template options. */
    preface: z.object({
      system: z.array(message),
      tools: z.array(z.custom<Tool>((value) => typeof value === "object" && value !== null)).optional(),
      extraContext: z.record(z.string(), z.custom<JsonValue>()).optional(),
    }),
    /** The conversation so far, before the newest message. */
    history: z.array(message),
    /** The newest message: the visitor's question or a tool result. */
    message,
  }),
  z.object({ type: z.literal("cancel"), id }),
]);

export const workerEventSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("progress"),
    id,
    /** `download` while the file arrives, `initialize` while the engine compiles it for the GPU. */
    phase: z.enum(["download", "initialize"]),
    loadedBytes: z.number().nonnegative(),
    totalBytes: z.number().nonnegative().optional(),
  }),
  z.object({ type: z.literal("loaded"), id }),
  z.object({ type: z.literal("chunk"), id, chunk: message }),
  z.object({ type: z.literal("done"), id }),
  z.object({ type: z.literal("error"), id, message: z.string() }),
]);

export type WorkerRequest = z.infer<typeof workerRequestSchema>;
export type WorkerEvent = z.infer<typeof workerEventSchema>;

/**
 * A message reduced to what the model sees (role, text, tool calls, tool results), as one string.
 * The worker compares these to tell whether a prompt carries on from the conversation it holds, so
 * the conversation, and the context the engine has already processed, can be reused.
 */
export function messageKey(message: Message): string {
  const content = typeof message.content === "string" || message.content === undefined
    ? message.content ?? ""
    : message.content.every((part) => part.type === "text")
      ? message.content.map((part) => (part.type === "text" ? part.text : "")).join("")
      : message.content;
  const toolCalls = (message.tool_calls ?? []).map((call) => ({ name: call.function.name, arguments: call.function.arguments }));
  return JSON.stringify({ role: message.role, content, toolCalls });
}
