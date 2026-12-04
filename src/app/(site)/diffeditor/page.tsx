import { DiffWorkbench } from "./_components/diff-workbench";
import { PageOpenGraph } from "@/components/page-open-graph";
import { pageMetadata } from "@/lib/site";

// Title and description as the old Pages Router page published them, so search results stay the same.
const title = "Diff Editor";
const description = "Explore the changes between two versions of any code or text effortlessly with Diff Editor. Visualize code differences and spot changes";
export const metadata = pageMetadata(title, description);

export default function DiffEditorPage() {
  return (
    <main id="main-content" className="mx-auto max-w-360 pt-6 pb-18 sm:pt-10">
      <PageOpenGraph title={title} description={description} />
      <header className="mb-5 sm:mb-7">
        <h1 className="font-editorial text-[clamp(1.65rem,3.2vw,2.5rem)] leading-tight tracking-[-0.04em]">
          <span className="sr-only">Diff editor: </span>
          Paste two versions, read what <em className="text-primary">changed</em>.
        </h1>
      </header>
      <DiffWorkbench />
    </main>
  );
}
