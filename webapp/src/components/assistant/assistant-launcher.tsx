"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { Kbd } from "@/components/ui/kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { assistantProfile } from "@/config/assistant";
import { siteConfig } from "@/config/site";
import { useFooterEndVisible } from "@/hooks/use-footer-end-visible";
import { useStillMotion } from "@/hooks/use-still-motion";
import { PakybotMark } from "./pakybot-mark";

/**
 * A paper medallion carrying Pakybot's mark, with a small hanko stamped "AI" on its rim, the same
 * vermilion seal that sits beside each chapter title.
 */
export function AssistantLauncher({ hidden, onOpen, onPreload }: { hidden: boolean; onOpen: () => void; onPreload: () => void }) {
  const still = useStillMotion();
  const [active, setActive] = useState(false);
  const lifted = useFooterEndVisible();

  function arrive() {
    setActive(true);
    onPreload();
  }

  return (
    <div
      data-hidden={hidden || undefined}
      data-lifted={lifted || undefined}
      className="fixed right-(--site-gutter) bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-40 transition-[opacity,scale,translate] duration-300 data-hidden:pointer-events-none data-hidden:scale-90 data-hidden:opacity-0 data-lifted:-translate-y-[4.5rem] motion-reduce:transition-none"
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <motion.button
            type="button"
            aria-label={`Chat with ${assistantProfile.name}, the site assistant`}
            aria-keyshortcuts="Alt+Shift+A"
            onPointerEnter={arrive}
            onPointerLeave={() => setActive(false)}
            onFocus={arrive}
            onBlur={() => setActive(false)}
            onClick={onOpen}
            initial={still ? false : { opacity: 0, scale: 0.6, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 240, damping: 18, delay: 0.6 }}
            whileHover={still ? undefined : { y: -2 }}
            whileTap={still ? undefined : { scale: 0.93 }}
            className="relative grid size-16 cursor-pointer place-items-center rounded-full border border-border bg-card bg-[url(/paper-grain.webp)] bg-size-[10rem_10rem] shadow-[0_10px_26px_-12px_color-mix(in_srgb,var(--foreground)_55%,transparent)] outline-none transition-colors hover:border-(--vermilion)/50 focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <PakybotMark active={active} className="size-12" />
            <motion.span
              aria-hidden="true"
              className="absolute -top-1 -right-1.5 grid place-items-center rounded-[3px] border-[1.5px] border-(--vermilion) bg-card px-[0.3rem] py-px font-editorial text-[0.62rem] leading-none font-semibold tracking-[0.06em] text-(--vermilion)"
              initial={still ? false : { opacity: 0, scale: 1.8, rotate: -20 }}
              animate={{ opacity: 1, scale: 1, rotate: -9 }}
              transition={{ delay: 2.1, duration: 0.45, ease: [0.2, 0.75, 0.15, 1] }}
            >
              AI
            </motion.span>
          </motion.button>
        </TooltipTrigger>
        <TooltipContent side="left" sideOffset={10}>
          Chat with {assistantProfile.name} about {siteConfig.author.firstName}’s work <Kbd>Alt ⇧ A</Kbd>
        </TooltipContent>
      </Tooltip>
    </div>
  );
}
