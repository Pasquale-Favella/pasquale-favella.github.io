import { z } from "zod";
import { atomWithSchemaStorage } from "./storage";

/** How the diff editor lays the two versions out: next to each other, or interleaved in one column. */
export const diffViews = ["split", "inline"] as const;
export type DiffView = (typeof diffViews)[number];

/** Diff editor preferences, remembered between visits. Read after mount, since the page is static HTML. */
export const diffLanguageAtom = atomWithSchemaStorage("diff-editor:language", z.string().regex(/^[\w.+#-]{1,40}$/), "plaintext");
export const diffViewAtom = atomWithSchemaStorage("diff-editor:view", z.enum(diffViews), "split");
export const diffWrapAtom = atomWithSchemaStorage("diff-editor:wrap", z.boolean(), false);
export const diffIgnoreWhitespaceAtom = atomWithSchemaStorage("diff-editor:ignore-whitespace", z.boolean(), true);
