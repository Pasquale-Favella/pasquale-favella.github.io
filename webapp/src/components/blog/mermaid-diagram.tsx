"use client";

import { useTheme } from "next-themes";
import { useEffect, useId, useState } from "react";

let renderQueue = Promise.resolve();

export function MermaidDiagram({ source }: { source: string }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  const [result, setResult] = useState<{ url?: string; description?: string; width?: number; height?: number }>();

  useEffect(() => {
    let active = true;
    renderQueue = renderQueue.then(async () => {
      if (!active) return;

      const { default: mermaid } = await import("mermaid");
      if (!active) return;

      mermaid.initialize({
        startOnLoad: false,
        suppressErrorRendering: true,
        securityLevel: "strict",
        htmlLabels: false,
        theme: "base",
        themeVariables: {
          darkMode: dark,
          background: dark ? "#1a2237" : "#fefefe",
          primaryColor: dark ? "#293651" : "#f3ece2",
          primaryTextColor: dark ? "#f3e6d8" : "#101324",
          primaryBorderColor: dark ? "#9dc2f6" : "#223c5b",
          lineColor: dark ? "#ff8a6c" : "#b92f19",
          fontFamily: "system-ui, sans-serif",
        },
      });
      if (!await mermaid.parse(source, { suppressErrors: true })) {
        if (active) setResult({});
        return;
      }

      const { svg } = await mermaid.render(`article-diagram-${id}`, source);
      if (!active) return;

      const diagram = new DOMParser().parseFromString(svg, "image/svg+xml");
      const description = [
        diagram.querySelector("title")?.textContent,
        diagram.querySelector("desc")?.textContent,
      ].filter(Boolean).join(". ");
      const [, , width, height] = diagram.documentElement.getAttribute("viewBox")?.split(/[\s,]+/).map(Number) ?? [];
      setResult({
        url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
        description,
        width: Number.isFinite(width) && width > 0 ? Math.ceil(width) : undefined,
        height: Number.isFinite(height) && height > 0 ? Math.ceil(height) : undefined,
      });
    }).catch(() => {
      if (active) setResult({});
    });

    return () => { active = false; };
  }, [dark, id, source]);

  if (!result?.url) {
    return (
      <>
        {result && <p role="status" className="m-0 px-4 pt-3 text-sm text-muted-foreground">Diagram unavailable. Mermaid source is shown below.</p>}
        <pre tabIndex={0} className="overflow-x-auto px-4 py-4 font-mono text-sm/relaxed sm:px-5"><code>{source}</code></pre>
      </>
    );
  }

  return (
    <div className="overflow-x-auto p-4 sm:p-6">
      {/* The diagram is generated in the browser and has no optimization endpoint. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={result.url} alt={result.description || "Mermaid diagram"} width={result.width} height={result.height} className="mx-auto h-auto max-w-full" />
    </div>
  );
}
