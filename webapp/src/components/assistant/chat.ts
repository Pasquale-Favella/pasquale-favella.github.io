import { Chat } from "@ai-sdk/react";
import { appStore } from "@/stores/app-store";
import { assistantModelAtom, assistantReasoningAtom } from "@/stores/assistant";
import { getLanguageModel } from "./runtime";
import { assistantDataPartSchemas, assistantMetadataSchema, type AssistantUIMessage } from "./tools";
import { AssistantTransport } from "./transport";

/**
 * One conversation for the whole visit: it survives closing the panel and moving between pages.
 * Each request reads the visitor's model and thinking preferences from the app store.
 */
export const assistantChat = new Chat<AssistantUIMessage>({
  id: "pakybot",
  dataPartSchemas: assistantDataPartSchemas,
  messageMetadataSchema: assistantMetadataSchema,
  transport: new AssistantTransport(async () => ({
    model: getLanguageModel(appStore.get(assistantModelAtom)),
    reasoning: appStore.get(assistantReasoningAtom),
  })),
  onError: (error) => console.error(error),
});
