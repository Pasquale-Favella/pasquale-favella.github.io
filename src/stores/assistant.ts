import { atom } from "jotai";
import { z } from "zod";
import { assistantModelIdSchema, assistantModels } from "@/config/assistant";
import { atomWithSchemaStorage } from "./storage";

/*
 * Assistant state. The preferences persist; whether the panel is open does not. The panel only
 * renders in the browser, so the stored preferences are read as soon as they are first used.
 */

/** The model the visitor picked in the prompt box. */
export const assistantModelIdAtom = atomWithSchemaStorage("pakybot:model", assistantModelIdSchema, assistantModels[0].id, { getOnInit: true });

/** Whether the model thinks before answering: slower, more careful replies when on. Off by default, for faster first answers. */
export const assistantThinkingAtom = atomWithSchemaStorage("pakybot:thinking", z.boolean(), false, { getOnInit: true });

/** The picked model's options. */
export const assistantModelAtom = atom((get) => assistantModels.find((model) => model.id === get(assistantModelIdAtom)) ?? assistantModels[0]);

/** Thinking is used when the visitor wants it and the model can do it. */
export const assistantReasoningAtom = atom((get) => get(assistantModelAtom).reasoning && get(assistantThinkingAtom));

const openAtom = atom(false);
const requestedAtom = atom(false);

/** Whether the chat panel is open. Opening it also marks the panel as requested, which mounts it. */
export const assistantOpenAtom = atom(
  (get) => get(openAtom),
  (_get, set, open: boolean) => {
    if (open) set(requestedAtom, true);
    set(openAtom, open);
  },
);

/** The panel (AI SDK, LiteRT-LM bridge, UI) loads the first time it opens, then stays mounted to keep the chat. */
export const assistantRequestedAtom = atom((get) => get(requestedAtom));
