"use client";

import { useHotkey } from "@tanstack/react-hotkeys";
import { useAtomValue } from "jotai";
import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import { siteConfig } from "@/config/site";
import { useAssistant } from "@/hooks/use-assistant";
import { assistantRequestedAtom } from "@/stores/assistant";
import { AssistantLauncher } from "./assistant-launcher";

// The AI SDK, the LiteRT-LM bridge and the panel load only when someone opens the assistant; the model itself only on the first question.
const loadPanel = () => import("./assistant-panel").then((module) => module.AssistantPanel);
const AssistantPanel = dynamic(loadPanel, { ssr: false });
const preloadPanel = () => void loadPanel();

/** The launcher, the shortcut and, once opened, the chat panel. Open state lives in stores/assistant.ts. */
export function AssistantProvider({ children }: { children: ReactNode }) {
  const { available, open, setOpen } = useAssistant();
  const requested = useAtomValue(assistantRequestedAtom);

  useHotkey(siteConfig.keyboard.assistant, () => available && setOpen(!open), {
    ignoreInputs: true,
    ignoreDefaultPrevented: true,
    requireReset: true,
  });

  return (
    <>
      {children}
      {available && <AssistantLauncher hidden={open} onOpen={() => setOpen(true)} onPreload={preloadPanel} />}
      {requested && <AssistantPanel open={open} onOpenChange={setOpen} />}
    </>
  );
}
