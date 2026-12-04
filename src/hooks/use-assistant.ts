"use client";

import { useAtom } from "jotai";
import { useSyncExternalStore } from "react";
import { assistantOpenAtom } from "@/stores/assistant";

const subscribeNever = () => () => {};
// LiteRT-LM runs on WebGPU only, so the assistant is offered where the browser has it.
const browserCanRunModels = () => "gpu" in navigator;

/** Whether the assistant can run here, whether its panel is open, and a way to open or close it. */
export function useAssistant() {
  const available = useSyncExternalStore(subscribeNever, browserCanRunModels, () => false);
  const [open, setOpen] = useAtom(assistantOpenAtom);
  return { available, open, setOpen };
}
