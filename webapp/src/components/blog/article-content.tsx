import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";

export function ArticleContent({ markdown }: { markdown: string }) {
  return (
    <div className="typeset typeset-editorial mt-8">
      <Markdown
        skipHtml
        remarkPlugins={[remarkGfm]}
        components={{
          h1: "h2",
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
