"use client";

import { motion, useScroll, useTransform } from "motion/react";
import { useRef, type ReactNode } from "react";
import { EditorialArtwork } from "./editorial-motion";

export function ProjectStage({ children }: { children: ReactNode }) {
  const stage = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: stage, offset: ["start end", "end start"] });
  const artworkY = useTransform(scrollYProgress, [0, 0.55, 1], [12, 0, -10]);

  return (
    <article ref={stage} className="grid items-center gap-7 sm:gap-9 lg:grid-cols-[minmax(0,1.18fr)_minmax(0,0.82fr)] lg:gap-[clamp(2.5rem,6vw,6.5rem)]">
      <div className="min-w-0 lg:col-start-2 lg:row-start-1">{children}</div>
      <div aria-hidden="true" className="pointer-events-none overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_14%,black_87%,transparent),linear-gradient(to_bottom,transparent,black_15%,black_85%,transparent)] [mask-composite:intersect] lg:col-start-1 lg:row-start-1">
        <motion.div className="motion-reduce:transform-none!" style={{ y: artworkY }}>
          <EditorialArtwork artwork="contours" className="block aspect-[1.7] w-full" />
        </motion.div>
      </div>
    </article>
  );
}
