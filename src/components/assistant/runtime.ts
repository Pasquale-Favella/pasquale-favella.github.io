import type { AssistantModelOption } from "@/config/assistant";
import { LiteRtLmLanguageModel } from "./litert-language-model";

type GpuAdapter = object;
type Gpu = { requestAdapter(): Promise<GpuAdapter | null> };

let webgpu: Promise<boolean> | undefined;

/** LiteRT-LM runs on WebGPU only: true when the browser exposes a usable adapter. */
export function detectWebGPU() {
  webgpu ??= (async () => {
    const gpu = (navigator as Navigator & { gpu?: Gpu }).gpu;
    if (!gpu) return false;
    try {
      return (await gpu.requestAdapter()) !== null;
    } catch {
      return false;
    }
  })();
  return webgpu;
}

/** Room for the system prompt, a pruned history, tool results and a thought-out answer. */
const maxNumTokens = 16_384;
const models = new Map<string, LiteRtLmLanguageModel>();

/** The AI SDK model for an option. The worker keeps one engine loaded and swaps it when the option changes. */
export function getLanguageModel(option: AssistantModelOption) {
  let model = models.get(option.id);
  if (!model) {
    model = new LiteRtLmLanguageModel(option.id, { source: option.source, maxNumTokens });
    models.set(option.id, model);
  }
  return model;
}
