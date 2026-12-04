"use client";

import { DiffEditor } from "@monaco-editor/react";
import { useAtom } from "jotai";
import { ArrowLeftRight, ChevronDown, ChevronUp, Columns2, Eraser, Rows2, Space, WrapText } from "lucide-react";
import type { editor } from "monaco-editor";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { InkThinking } from "@/components/assistant/ink-loader";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { diffIgnoreWhitespaceAtom, diffLanguageAtom, diffViewAtom, diffWrapAtom, type DiffView } from "@/stores/diff-editor";
import { defineInkTheme, inkTheme, type Monaco } from "./ink-theme";
import { LanguagePicker, type Language } from "./language-picker";

type Summary = { changes: number; added: number; removed: number };

const fontFamily = 'ui-monospace, "SFMono-Regular", "Cascadia Code", Menlo, Consolas, monospace';

/** Counts the changed hunks and the lines each side gained or lost. */
function summarize(changes: readonly editor.ILineChange[] | null): Summary {
  return (changes ?? []).reduce(
    (summary, change) => ({
      changes: summary.changes + 1,
      added: summary.added + (change.modifiedEndLineNumber > 0 ? change.modifiedEndLineNumber - change.modifiedStartLineNumber + 1 : 0),
      removed: summary.removed + (change.originalEndLineNumber > 0 ? change.originalEndLineNumber - change.originalStartLineNumber + 1 : 0),
    }),
    { changes: 0, added: 0, removed: 0 },
  );
}

/** Replaces a side's whole text as one edit, so Ctrl+Z brings it back. */
function replaceText(side: editor.ICodeEditor, text: string) {
  const model = side.getModel();
  if (!model) return;
  side.pushUndoStop();
  side.executeEdits("diff-workbench", [{ range: model.getFullModelRange(), text }]);
  side.pushUndoStop();
}

function Hint({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/**
 * Two versions of any code or text, compared as you type. Both sides are editable; the language,
 * the layout, wrapping and whitespace handling are remembered between visits.
 */
export function DiffWorkbench() {
  const [language, setLanguage] = useAtom(diffLanguageAtom);
  const [view, setView] = useAtom(diffViewAtom);
  const [wrap, setWrap] = useAtom(diffWrapAtom);
  const [ignoreWhitespace, setIgnoreWhitespace] = useAtom(diffIgnoreWhitespaceAtom);
  const [diff, setDiff] = useState<{ editor: editor.IStandaloneDiffEditor; monaco: Monaco } | null>(null);
  const [languages, setLanguages] = useState<Language[]>([]);
  const [summary, setSummary] = useState<Summary>({ changes: 0, added: 0, removed: 0 });

  const options = useMemo<editor.IDiffEditorConstructionOptions>(
    () => ({
      renderSideBySide: view === "split",
      useInlineViewWhenSpaceIsLimited: true,
      originalEditable: true,
      // Monaco 0.55's gutter menu throws when a side is emptied by an edit that is not typed (Swap, Clear).
      renderGutterMenu: false,
      ignoreTrimWhitespace: ignoreWhitespace,
      wordWrap: wrap ? "on" : "off",
      diffWordWrap: "inherit",
      hideUnchangedRegions: { enabled: false },
      renderOverviewRuler: true,
      lineNumbersMinChars: 3,
      automaticLayout: true,
      minimap: { enabled: false },
      fontFamily,
      fontSize: 13.5,
      lineHeight: 22,
      padding: { top: 14, bottom: 14 },
      scrollBeyondLastLine: false,
      smoothScrolling: true,
      cursorBlinking: "smooth",
      roundedSelection: true,
      renderLineHighlight: "line",
      scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10, useShadows: false },
    }),
    [view, wrap, ignoreWhitespace],
  );

  const mount = (instance: editor.IStandaloneDiffEditor, monaco: Monaco) => {
    instance.getOriginalEditor().updateOptions({ placeholder: "Paste the original version…", ariaLabel: "Original version" });
    instance.getModifiedEditor().updateOptions({ placeholder: "…and the changed one here", ariaLabel: "Changed version" });
    instance.onDidUpdateDiff(() => setSummary(summarize(instance.getLineChanges())));
    setLanguages(
      monaco.languages
        .getLanguages()
        .map(({ id, aliases }) => ({ id, label: aliases?.[0] ?? id }))
        .sort((a, b) => (a.id === "plaintext" ? -1 : b.id === "plaintext" ? 1 : a.label.localeCompare(b.label))),
    );
    setDiff({ editor: instance, monaco });
  };

  // Repaint Monaco whenever the site switches between light and dark.
  useEffect(() => {
    if (!diff) return;
    const observer = new MutationObserver(() => {
      defineInkTheme(diff.monaco);
      diff.monaco.editor.setTheme(inkTheme);
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, [diff]);

  function swap() {
    if (!diff) return;
    const original = diff.editor.getOriginalEditor();
    const modified = diff.editor.getModifiedEditor();
    const [before, after] = [original.getValue(), modified.getValue()];
    replaceText(original, after);
    replaceText(modified, before);
  }

  function clear() {
    if (!diff) return;
    replaceText(diff.editor.getOriginalEditor(), "");
    replaceText(diff.editor.getModifiedEditor(), "");
    diff.editor.getOriginalEditor().focus();
  }

  const ready = diff !== null;

  return (
    <section aria-label="Diff editor" className="overflow-hidden rounded-2xl border border-border bg-card shadow-[0_24px_60px_-40px_color-mix(in_srgb,var(--foreground)_55%,transparent)]">
      <div role="toolbar" aria-label="Diff options" className="flex flex-wrap items-center gap-x-2 gap-y-2 border-b border-border bg-[url(/paper-grain.webp)] bg-size-[10rem_10rem] px-3 py-2.5 sm:px-4">
        <LanguagePicker languages={languages} value={language} onChange={setLanguage} />
        <ToggleGroup
          type="single"
          value={view}
          onValueChange={(next) => next && setView(next as DiffView)}
          aria-label="Layout"
          variant="outline"
          spacing={0}
          className="hidden md:flex"
        >
          <ToggleGroupItem value="split" className="h-9 gap-1.5 px-3 data-[state=on]:bg-accent/60 data-[state=on]:text-foreground">
            <Columns2 aria-hidden="true" /> Split
          </ToggleGroupItem>
          <ToggleGroupItem value="inline" className="h-9 gap-1.5 px-3 data-[state=on]:bg-accent/60 data-[state=on]:text-foreground">
            <Rows2 aria-hidden="true" /> Inline
          </ToggleGroupItem>
        </ToggleGroup>
        <Hint label="Wrap long lines">
          <Toggle pressed={wrap} onPressedChange={setWrap} variant="outline" aria-label="Wrap long lines" className="size-9 data-[state=on]:bg-accent/60">
            <WrapText aria-hidden="true" />
          </Toggle>
        </Hint>
        <Hint label="Ignore leading and trailing whitespace">
          <Toggle pressed={ignoreWhitespace} onPressedChange={setIgnoreWhitespace} variant="outline" aria-label="Ignore leading and trailing whitespace" className="size-9 data-[state=on]:bg-accent/60">
            <Space aria-hidden="true" />
          </Toggle>
        </Hint>

        <div className="ml-auto flex items-center gap-1.5">
          <p aria-live="polite" className="mr-1 flex items-baseline gap-2 font-mono text-xs tabular-nums sm:text-sm">
            {summary.changes === 0 ? (
              <span className="font-sans text-muted-foreground">No differences</span>
            ) : (
              <>
                <span className="text-(--syntax-string)">+{summary.added}</span>
                <span className="text-(--vermilion)">−{summary.removed}</span>
                <span className="hidden font-sans text-muted-foreground sm:inline">
                  {summary.changes} {summary.changes === 1 ? "change" : "changes"}
                </span>
              </>
            )}
          </p>
          <Hint label="Previous change">
            <Button type="button" variant="ghost" size="icon-lg" aria-label="Previous change" disabled={!ready || summary.changes === 0} onClick={() => diff?.editor.goToDiff("previous")}>
              <ChevronUp aria-hidden="true" />
            </Button>
          </Hint>
          <Hint label="Next change">
            <Button type="button" variant="ghost" size="icon-lg" aria-label="Next change" disabled={!ready || summary.changes === 0} onClick={() => diff?.editor.goToDiff("next")}>
              <ChevronDown aria-hidden="true" />
            </Button>
          </Hint>
          <Separator orientation="vertical" className="mx-1 h-5 data-vertical:self-center" />
          <Hint label="Swap sides">
            <Button type="button" variant="ghost" size="icon-lg" aria-label="Swap sides" disabled={!ready} onClick={swap}>
              <ArrowLeftRight aria-hidden="true" />
            </Button>
          </Hint>
          <Hint label="Clear both sides">
            <Button type="button" variant="ghost" size="icon-lg" aria-label="Clear both sides" disabled={!ready} onClick={clear} className="hover:text-primary">
              <Eraser aria-hidden="true" />
            </Button>
          </Hint>
        </div>
      </div>

      {view === "split" && (
        <div aria-hidden="true" className="hidden grid-cols-2 border-b border-border/70 text-[0.7rem] font-semibold tracking-[0.19em] text-muted-foreground uppercase md:grid">
          <span className="px-4 py-2">Original</span>
          <span className="border-l border-border/70 px-4 py-2 text-primary">Changed</span>
        </div>
      )}

      <DiffEditor
        className="h-[min(70dvh,48rem)] min-h-[26rem]"
        language={language}
        theme={inkTheme}
        beforeMount={defineInkTheme}
        onMount={mount}
        options={options}
        loading={<InkThinking label="Unrolling the paper" />}
      />
    </section>
  );
}
