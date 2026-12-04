/** Monaco's API, typed from monaco-editor (the React wrapper's own Monaco type resolves to any with this release). */
export type Monaco = typeof import("monaco-editor");

/** The name the diff editor's theme is registered under; it is redefined whenever the site theme changes. */
export const inkTheme = "ink";

/**
 * Resolves any CSS colour (a hex, a color-mix, an oklch) to the #rrggbb(aa) form Monaco reads, by
 * painting it onto a one-pixel canvas.
 */
function colorReader() {
  const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  return (css: string, alpha = 1) => {
    if (!context) return "#00000000";
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = "#000";
    context.fillStyle = css;
    context.globalAlpha = alpha;
    context.fillRect(0, 0, 1, 1);
    context.globalAlpha = 1;
    const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
    return `#${[r, g, b, a].map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
  };
}

/**
 * Monaco in the site's ink: the code sits on the card's paper, keywords take the vermilion seal,
 * types the link's brown and strings the pine green the articles use. Added text is washed in green
 * and removed text in vermilion, both as light as watercolour.
 */
export function defineInkTheme(monaco: Monaco) {
  const styles = getComputedStyle(document.documentElement);
  const read = colorReader();
  // Custom properties compute with their var() references substituted, so --popover reads as the card's colour.
  const color = (name: string, alpha = 1) => read(styles.getPropertyValue(name).trim(), alpha);
  const token = (name: string) => color(name).slice(1, 7);
  const dark = document.documentElement.classList.contains("dark");

  monaco.editor.defineTheme(inkTheme, {
    base: dark ? "vs-dark" : "vs",
    inherit: true,
    rules: [
      { token: "", foreground: token("--foreground") },
      { token: "comment", foreground: token("--muted-foreground"), fontStyle: "italic" },
      { token: "keyword", foreground: token("--primary") },
      { token: "storage", foreground: token("--primary") },
      { token: "string", foreground: token("--syntax-string") },
      { token: "regexp", foreground: token("--syntax-string") },
      { token: "number", foreground: token("--syntax-number") },
      { token: "constant", foreground: token("--syntax-number") },
      { token: "type", foreground: token("--link") },
      { token: "tag", foreground: token("--link") },
      { token: "attribute.name", foreground: token("--link") },
      { token: "attribute.value", foreground: token("--syntax-string") },
      { token: "delimiter", foreground: token("--muted-foreground") },
      { token: "operator", foreground: token("--muted-foreground") },
    ],
    colors: {
      "editor.background": color("--card"),
      "editor.foreground": color("--foreground"),
      "editorGutter.background": color("--card"),
      "editorLineNumber.foreground": color("--muted-foreground", 0.55),
      "editorLineNumber.activeForeground": color("--primary"),
      "editor.lineHighlightBackground": color("--accent", 0.28),
      "editor.lineHighlightBorder": "#00000000",
      "editor.selectionBackground": color("--accent", 0.95),
      "editor.inactiveSelectionBackground": color("--accent", 0.6),
      "editorCursor.foreground": color("--vermilion"),
      "editorWhitespace.foreground": color("--border", 0.7),
      "editorIndentGuide.background1": color("--border", 0.45),
      "editorIndentGuide.activeBackground1": color("--border"),
      "editorBracketMatch.background": color("--accent", 0.5),
      "editorBracketMatch.border": color("--border"),
      "editorWidget.background": color("--popover"),
      "editorWidget.border": color("--border"),
      "editorHoverWidget.background": color("--popover"),
      "editorHoverWidget.border": color("--border"),
      "input.background": color("--background"),
      "input.border": color("--border"),
      "focusBorder": color("--ring", 0.6),
      "diffEditor.insertedTextBackground": color("--syntax-string", dark ? 0.3 : 0.2),
      "diffEditor.removedTextBackground": color("--vermilion", dark ? 0.3 : 0.2),
      "diffEditor.insertedLineBackground": color("--syntax-string", dark ? 0.13 : 0.09),
      "diffEditor.removedLineBackground": color("--vermilion", dark ? 0.13 : 0.08),
      "diffEditorGutter.insertedLineBackground": color("--syntax-string", dark ? 0.2 : 0.14),
      "diffEditorGutter.removedLineBackground": color("--vermilion", dark ? 0.2 : 0.13),
      "diffEditorOverview.insertedForeground": color("--syntax-string", 0.7),
      "diffEditorOverview.removedForeground": color("--vermilion", 0.7),
      "diffEditor.border": color("--border"),
      "diffEditor.diagonalFill": color("--border", 0.35),
      "diffEditor.unchangedRegionBackground": color("--secondary"),
      "diffEditor.unchangedRegionForeground": color("--muted-foreground"),
      "diffEditor.unchangedCodeBackground": color("--secondary", 0.5),
      "diffEditor.move.border": color("--circuit", 0.6),
      "editorOverviewRuler.border": "#00000000",
      "scrollbar.shadow": "#00000000",
      "scrollbarSlider.background": color("--border", 0.3),
      "scrollbarSlider.hoverBackground": color("--circuit", 0.7),
      "scrollbarSlider.activeBackground": color("--circuit", 0.85),
    },
  });
}
