"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Kbd } from "@/components/ui/kbd";
import { assistantProfile } from "@/config/assistant";
import { siteConfig } from "@/config/site";
import { useFooterEndVisible } from "@/hooks/use-footer-end-visible";
import { useStillMotion } from "@/hooks/use-still-motion";
import { PakybotSun } from "./pakybot-sun";

/** How long after arriving Pakybot says hello, and for how long. */
const greeting = { at: 2600, for: 4800 };

/**
 * Says what Pakybot is for in a paper speech bubble: three typing dots first, the way its answers
 * arrive, then the words.
 */
function SpeechBubble({ hello }: { hello: boolean }) {
  const still = useStillMotion();
  const [typing, setTyping] = useState(!still);

  useEffect(() => {
    if (still) return;
    const timer = window.setTimeout(() => setTyping(false), 750);
    return () => window.clearTimeout(timer);
  }, [still]);

  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute right-[88%] bottom-[64%] origin-bottom-right"
      initial={still ? { opacity: 0 } : { opacity: 0, scale: 0.6, rotate: 6, y: 6 }}
      animate={{ opacity: 1, scale: 1, rotate: 0, y: 0 }}
      exit={still ? { opacity: 0 } : { opacity: 0, scale: 0.85, y: 4, transition: { duration: 0.18 } }}
      transition={{ type: "spring", stiffness: 380, damping: 22 }}
    >
      <motion.div
        layout={!still}
        // Corners in style, so motion keeps them round while the bubble grows from the dots to the words.
        style={{ borderTopLeftRadius: 16, borderTopRightRadius: 16, borderBottomLeftRadius: 16, borderBottomRightRadius: 5 }}
        transition={{ type: "spring", stiffness: 420, damping: 34 }}
        className="relative overflow-hidden border border-border bg-card bg-[url(/paper-grain.webp)] bg-size-[10rem_10rem] w-max max-w-[min(17rem,calc(100vw-7.5rem))] px-3.5 py-2 shadow sm:max-w-none sm:whitespace-nowrap-[0_10px_24px_-14px_color-mix(in_srgb,var(--foreground)_60%,transparent)]"
      >
        {typing ? (
          <motion.span layout="position" className="flex h-5 items-center gap-1">
            {[0, 1, 2].map((dot) => (
              <motion.span
                key={dot}
                className="size-1.5 rounded-full bg-(--vermilion)"
                animate={{ y: [0, -3, 0], opacity: [0.45, 1, 0.45] }}
                transition={{ duration: 0.6, repeat: Infinity, delay: dot * 0.12 }}
              />
            ))}
          </motion.span>
        ) : (
          <motion.span
            layout="position"
            className="flex items-center gap-2 font-editorial text-[0.9rem] leading-5 sm:text-[0.95rem]"
            initial={still ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.25, delay: 0.12 }}
          >
            <span className="text-pretty">
              {hello ? <>Hi, I’m <em className="text-(--vermilion)">{assistantProfile.name}</em> — ask me anything</> : <>Ask me about {siteConfig.author.firstName}’s work</>}
            </span>
            <Kbd className="hidden font-sans [@media(hover:hover)_and_(pointer:fine)]:inline-flex">Alt ⇧ A</Kbd>
          </motion.span>
        )}
      </motion.div>
    </motion.div>
  );
}

/**
 * Pakybot itself, standing on the page with no button around it: the landing's sun come to life.
 * It greets the reader once, and says what it is for whenever it is hovered or focused.
 */
export function AssistantLauncher({ hidden, onOpen, onPreload }: { hidden: boolean; onOpen: () => void; onPreload: () => void }) {
  const still = useStillMotion();
  const [active, setActive] = useState(false);
  const [hello, setHello] = useState(false);
  const lifted = useFooterEndVisible();

  useEffect(() => {
    const start = window.setTimeout(() => setHello(true), greeting.at);
    const end = window.setTimeout(() => setHello(false), greeting.at + greeting.for);
    return () => {
      window.clearTimeout(start);
      window.clearTimeout(end);
    };
  }, []);

  function arrive() {
    setActive(true);
    setHello(false);
    onPreload();
  }

  const speaking = !hidden && (active || hello);

  return (
    <div
      data-hidden={hidden || undefined}
      data-lifted={lifted || undefined}
      className="fixed right-[max(0.5rem,calc(var(--site-gutter)-1rem))] bottom-[max(0.25rem,env(safe-area-inset-bottom))] sm:bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-40 transition-[opacity,scale,translate] duration-300 data-hidden:pointer-events-none data-hidden:scale-90 data-hidden:opacity-0 data-lifted:-translate-y-18 motion-reduce:transition-none"
    >
      <AnimatePresence>{speaking && <SpeechBubble key={active ? "ask" : "hello"} hello={!active} />}</AnimatePresence>
      <motion.button
        type="button"
        aria-label={`Chat with ${assistantProfile.name}, the site assistant`}
        aria-keyshortcuts="Alt+Shift+A"
        onPointerEnter={arrive}
        onPointerLeave={() => setActive(false)}
        onFocus={arrive}
        onBlur={() => setActive(false)}
        onClick={onOpen}
        whileTap={still ? undefined : { scale: 0.92 }}
        className="relative block size-20 cursor-pointer touch-manipulation sm:size-26 rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {/* Paper showing through behind it, so the page scrolling underneath never crosses the ink. */}
        <span aria-hidden="true" className="absolute inset-[6%] rounded-full bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--background)_80%,transparent)_55%,transparent)]" />
        <PakybotSun active={active} className="absolute inset-0" />
      </motion.button>
    </div>
  );
}
