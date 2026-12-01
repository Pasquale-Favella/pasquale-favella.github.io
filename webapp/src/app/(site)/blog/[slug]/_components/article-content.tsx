import { toString } from "hast-util-to-string";
import Markdown from "react-markdown";
import rehypeAutolinkHeadings from "rehype-autolink-headings";
import rehypeHighlight from "rehype-highlight";
import rehypeSlug from "rehype-slug";
import remarkGfm from "remark-gfm";
import { CopyCodeButton } from "./copy-code-button";
import { MermaidDiagram } from "./mermaid-diagram";

export function ArticleContent({ markdown }: { markdown: string }) {
  return (
    <div className="typeset typeset-editorial mt-8">
      <Markdown
        skipHtml
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[
          [rehypeHighlight, { plainText: ["mermaid"] }],
          [rehypeSlug, { prefix: "section-" }],
          [rehypeAutolinkHeadings, {
            behavior: "append",
            properties: { className: ["article-permalink"], ariaLabel: "Link to this section" },
            content: { type: "text", value: "#" },
          }],
        ]}
        components={{
          h1: "h2",
          pre: ({ node, children }) => {
            const code = node?.children[0];
            const classes = code?.type === "element" ? code.properties.className : undefined;
            const languageClass = Array.isArray(classes)
              ? classes.find((part) => typeof part === "string" && part.startsWith("language-"))
              : undefined;
            const language = typeof languageClass === "string" ? languageClass.slice(9) : "text";
            const source = node ? toString(node).replace(/\n$/, "") : "";

            return (
              <div className="not-typeset my-8 min-w-0 overflow-hidden rounded-xl border border-border bg-card/70">
                <div className="flex items-center justify-between gap-3 border-b border-border/70 px-4 py-1.5">
                  <span className="font-mono text-[0.68rem] tracking-[0.14em] text-muted-foreground uppercase">{language}</span>
                  <CopyCodeButton source={source} />
                </div>
                {language === "mermaid" ? <MermaidDiagram source={source} /> : (
                  <pre tabIndex={0} className="overflow-x-auto px-4 py-4 font-mono text-sm/relaxed sm:px-5">{children}</pre>
                )}
              </div>
            );
          },
          p: ({ node, children }) => {
            const onlyChild = node?.children.length === 1 ? node.children[0] : undefined;
            const image = onlyChild?.type === "element" && onlyChild.tagName === "a" && onlyChild.children.length === 1
              ? onlyChild.children[0]
              : onlyChild;
            if (image?.type !== "element" || image.tagName !== "img") return <p>{children}</p>;
            const caption = image.properties.title;

            return (
              <figure className="not-typeset my-8">
                {children}
                {typeof caption === "string" && <figcaption className="mt-3 text-center text-sm leading-relaxed text-muted-foreground">{caption}</figcaption>}
              </figure>
            );
          },
          img: ({ src, alt, title }) => {
            if (typeof src !== "string" || !src) return null;
            return (
              // Issue attachments and external Markdown images have no guaranteed dimensions or host.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={src} alt={alt ?? ""} title={title} loading="lazy" decoding="async" className="mx-auto h-auto max-w-full rounded-xl [p_&]:mx-0 [p_&]:inline-block [p_&]:align-middle" />
            );
          },
          table: ({ children }) => (
            <div className="typeset-scroll"><table>{children}</table></div>
          ),
        }}
      >
        {markdown}
      </Markdown>
    </div>
  );
}
