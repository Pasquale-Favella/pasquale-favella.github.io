"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { useStillMotion } from "@/hooks/use-still-motion";
import { cn } from "@/lib/utils";

const brushEase = [0.65, 0, 0.25, 1] as const;

/**
 * A brush ensō that paints itself in one stroke, lifts off the paper and starts again: the hero's
 * ensō, shrunk to a spinner.
 */
export function InkEnso({ className }: { className?: string }) {
  const still = useStillMotion();
  const loop = { duration: 1.7, times: [0, 0.62, 1], ease: brushEase, repeat: Infinity, repeatDelay: 0.12 };

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cn("size-4 overflow-visible", className)}>
      <motion.g
        style={{ originX: "12px", originY: "12px" }}
        animate={still ? undefined : { rotate: [0, 70] }}
        transition={still ? undefined : { duration: 1.82, ease: "linear", repeat: Infinity }}
      >
        {/* The wet stroke, and a thinner dry-brush edge that trails it. */}
        <motion.path
          d="M14.2 3.3a8.8 8.8 0 1 1-7.1 2.4"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.6}
          strokeLinecap="round"
          initial={{ pathLength: still ? 0.9 : 0 }}
          animate={still ? undefined : { pathLength: [0, 0.94, 0.94], opacity: [1, 1, 0] }}
          transition={still ? undefined : loop}
        />
        <motion.path
          d="M15.4 4.5a7.6 7.6 0 1 1-6.6 1.6"
          fill="none"
          stroke="currentColor"
          strokeWidth={0.8}
          strokeLinecap="round"
          opacity={0.45}
          initial={{ pathLength: still ? 0.8 : 0 }}
          animate={still ? undefined : { pathLength: [0, 0.82, 0.82], opacity: [0.45, 0.45, 0] }}
          transition={still ? undefined : { ...loop, delay: 0.08 }}
        />
      </motion.g>
    </svg>
  );
}

const phrases = ["Thinking", "Reading the margins", "Searching the archive", "Inking a reply"];

/**
 * The wait before the first word: the ensō paints while a short line of copy settles in and out
 * like wet ink, and a gold pulse runs along a strip of circuit.
 */
export function InkThinking({ label, mark = true }: { label?: string; mark?: boolean }) {
  const still = useStillMotion();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (label || still) return;
    const timer = window.setInterval(() => setIndex((value) => (value + 1) % phrases.length), 2400);
    return () => window.clearInterval(timer);
  }, [label, still]);

  const text = label ?? phrases[index];

  return (
    <div role="status" aria-live="polite" className="flex items-center gap-2.5 text-sm text-muted-foreground">
      {mark && <InkEnso className="size-5 text-(--vermilion)" />}
      <span className="relative inline-flex h-5 min-w-0 items-center overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={text}
            className="font-editorial text-[0.95rem] whitespace-nowrap text-foreground/80"
            initial={still ? false : { opacity: 0, y: 5, filter: "blur(3px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={still ? undefined : { opacity: 0, y: -5, filter: "blur(3px)" }}
            transition={{ duration: 0.45, ease: brushEase }}
          >
            {text}
          </motion.span>
        </AnimatePresence>
      </span>
      <svg viewBox="0 0 40 8" aria-hidden="true" className="h-2 w-10 shrink-0 overflow-visible">
        <path d="M1 4h10l3-3h12l3 3h10" fill="none" stroke="var(--circuit)" strokeWidth={0.9} strokeLinecap="round" opacity={0.55} />
        <circle cx={1} cy={4} r={1.3} fill="var(--circuit)" />
        <circle cx={39} cy={4} r={1.3} fill="var(--circuit)" />
        {!still && (
          <motion.circle
            r={1.6}
            fill="var(--thread-glow)"
            style={{ filter: "drop-shadow(0 0 2px var(--thread-glow))" }}
            animate={{ cx: [1, 11, 14, 26, 29, 39], cy: [4, 4, 1, 1, 4, 4], opacity: [0, 1, 1, 1, 1, 0] }}
            transition={{ duration: 1.6, ease: "easeInOut", repeat: Infinity, repeatDelay: 0.3 }}
          />
        )}
      </svg>
    </div>
  );
}

/** Model download as a strip of circuit: the trace fills with ink and a gold pulse rides its head. */
export function InkProgress({ value, label }: { value: number; label: string }) {
  const still = useStillMotion();
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} className="relative h-3">
      <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-border" />
      <motion.div
        className="absolute top-1/2 left-0 h-[2px] -translate-y-1/2 rounded-full bg-(--circuit)"
        initial={false}
        animate={{ width: `${value}%` }}
        transition={still ? { duration: 0 } : { type: "spring", stiffness: 120, damping: 24 }}
      >
        <motion.span
          className="absolute top-1/2 right-0 size-2 translate-x-1/2 -translate-y-1/2 rounded-full bg-(--thread-glow) shadow-[0_0_8px_var(--thread-glow)]"
          animate={still ? undefined : { scale: [1, 1.5, 1], opacity: [1, 0.7, 1] }}
          transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}
        />
      </motion.div>
    </div>
  );
}
