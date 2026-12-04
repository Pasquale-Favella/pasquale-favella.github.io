"use client";

import Link from "next/link";
import { memo } from "react";
import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import remend from "remend";

const prose =
  "min-w-0 text-[0.95rem] leading-relaxed text-foreground [&_ol]:mt-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:pl-5 [&_li]:mt-1 [&_li]:pl-0.5 [&_li]:marker:text-primary [&_p+p]:mt-3 [&_p+ul]:mt-2 [&_strong]:font-semibold [&_em]:font-editorial [&_em]:text-[1.06em] [&_h1,&_h2,&_h3]:mt-4 [&_h1,&_h2,&_h3]:font-editorial [&_h1,&_h2,&_h3]:text-xl [&_h1,&_h2,&_h3]:tracking-tight [&_:not(pre)>code]:rounded [&_:not(pre)>code]:bg-muted [&_:not(pre)>code]:px-1 [&_:not(pre)>code]:font-mono [&_:not(pre)>code]:text-[0.85em] [&_pre]:mt-3 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:border [&_pre]:border-border/70 [&_pre]:bg-card/70 [&_pre]:p-3 [&_pre]:font-mono [&_pre]:text-xs [&_blockquote]:mt-3 [&_blockquote]:border-l-2 [&_blockquote]:border-primary/60 [&_blockquote]:pl-3 [&_blockquote]:italic";

const linkClass = "text-link underline decoration-link/30 underline-offset-3 hover:text-primary hover:decoration-primary focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-ring";

function components(onNavigate: () => void): Components {
  return {
    a: ({ href, children }) => {
      if (!href) return <>{children}</>;
      if (href.startsWith("/")) return <Link href={href} onClick={onNavigate} className={linkClass}>{children}</Link>;
      return <a href={href} target="_blank" rel="noreferrer" className={linkClass}>{children}</a>;
    },
  };
}

/** Assistant prose. While a reply streams, remend closes half-written Markdown so it never flashes raw. */
export const AssistantMarkdown = memo(function AssistantMarkdown({ text, streaming, onNavigate }: { text: string; streaming: boolean; onNavigate: () => void }) {
  return (
    <div className={prose}>
      <Markdown skipHtml remarkPlugins={[remarkGfm]} components={components(onNavigate)}>
        {streaming ? remend(text) : text}
      </Markdown>
    </div>
  );
});
