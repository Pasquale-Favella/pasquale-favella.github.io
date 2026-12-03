import {
  convertToModelMessages,
  createUIMessageStream,
  isStepCount,
  pruneMessages,
  streamText,
  toUIMessageStream,
  type ChatTransport,
} from "ai";
import { buildInstructions } from "./instructions";
import type { LiteRtLmLanguageModel } from "./litert-language-model";
import { loadKnowledge } from "./knowledge";
import { assistantTools, type AssistantTools, type AssistantUIMessage } from "./tools";

export type ResolvedModel = {
  model: LiteRtLmLanguageModel;
  /** Whether the model thinks before answering. */
  reasoning: boolean;
};

type SendOptions = Parameters<ChatTransport<AssistantUIMessage>["sendMessages"]>[0];
type ModelMessages = Awaited<ReturnType<typeof convertToModelMessages>>;

/** Past this many messages the history is compacted; below it the prompt grows turn by turn. */
const compactAfter = 16;
/** How many recent messages survive a compaction; the system prompt already carries the facts. */
const historyLimit = 8;

/**
 * Keeps the prompt within reach of a small model. Short chats are sent whole, so each prompt carries
 * on the previous one and the worker can reuse the context the engine already processed. A long chat
 * is compacted once: earlier turns keep their answers (which name and link the articles) but lose
 * their reasoning and tool traffic, and only the newest messages are sent.
 */
function compactHistory(messages: ModelMessages): ModelMessages {
  if (messages.length <= compactAfter) return messages;
  const pruned = pruneMessages({
    messages,
    reasoning: "before-last-message",
    toolCalls: "before-last-message",
    emptyMessages: "remove",
  });
  const recent = pruned.slice(-historyLimit);
  // A conversation must open with the visitor's turn, never with a stray answer.
  const start = recent.findIndex((message) => message.role === "user");
  return start > 0 ? recent.slice(start) : recent;
}

/**
 * A ChatTransport that never leaves the browser: the model runs in a LiteRT-LM worker and the
 * tools read the static article index.
 */
export class AssistantTransport implements ChatTransport<AssistantUIMessage> {
  constructor(private readonly resolveModel: () => Promise<ResolvedModel>) {}

  async sendMessages({ messages, abortSignal }: SendOptions) {
    const [{ model, reasoning }, knowledge] = await Promise.all([this.resolveModel(), loadKnowledge()]);
    // The same tools go to convertToModelMessages and streamText, so each tool's toModelOutput shapes what the model reads.
    const prompt = compactHistory(await convertToModelMessages(messages, { tools: assistantTools }));

    return createUIMessageStream<AssistantUIMessage>({
      execute: async ({ writer }) => {
        const availability = await model.availability();
        if (availability === "unavailable") throw new Error("This model cannot run in this browser.");

        if (availability === "downloadable") {
          const id = `download-${Date.now()}`;
          let shown = -1;
          await model.createSessionWithProgress((progress) => {
            const percent = Math.min(99, Math.floor(progress * 100));
            if (percent === shown) return;
            shown = percent;
            writer.write({
              type: "data-modelDownloadProgress",
              id,
              data: { status: "downloading", progress: percent, message: "Downloading the model" },
            });
          });
          writer.write({
            type: "data-modelDownloadProgress",
            id,
            data: { status: "complete", progress: 100, message: "Model ready" },
          });
        }

        const startedAt = Date.now();
        let lastStepAt: number | undefined;

        const result = streamText({
          model,
          providerOptions: { "litert-lm": { enableThinking: reasoning } },
          instructions: buildInstructions(knowledge),
          messages: prompt,
          tools: assistantTools,
          stopWhen: isStepCount(30),
          temperature: 0.2,
          abortSignal,
        });

        writer.merge(
          toUIMessageStream<AssistantTools, AssistantUIMessage>({
            stream: result.stream,
            tools: assistantTools,
            sendStart: false,
            // The AI SDK does not time reasoning, so the transport measures it: from the request to the last thought or tool result.
            messageMetadata: ({ part }) => {
              if (part.type === "reasoning-end" || part.type === "tool-result") lastStepAt = Date.now();
              if (part.type === "finish" && lastStepAt) return { thoughtMs: lastStepAt - startedAt };
              return undefined;
            },
          }),
        );
      },
      onError: (error) => (error instanceof Error ? error.message : "The assistant stopped unexpectedly."),
    });
  }

  async reconnectToStream() {
    return null;
  }
}
