import type { ReactNode } from "react";
import { InkArtwork } from "@/components/ink/editorial-motion";

export function ProjectStage({ children }: { children: ReactNode }) {
  return (
    <article className="grid items-center gap-7 sm:gap-9 lg:grid-cols-[minmax(0,1.18fr)_minmax(0,0.82fr)] lg:gap-[clamp(2.5rem,6vw,6.5rem)]">
      <div className="ink-reveal min-w-0 lg:col-start-2 lg:row-start-1">{children}</div>
      <div aria-hidden="true" className="pointer-events-none overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_14%,black_87%,transparent),linear-gradient(to_bottom,transparent,black_15%,black_85%,transparent)] [mask-composite:intersect] lg:col-start-1 lg:row-start-1">
        <InkArtwork artwork="contours" className="relative block aspect-[1.9] w-full" />
      </div>
    </article>
  );
}
