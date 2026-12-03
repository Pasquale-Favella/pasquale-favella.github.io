"use client";

import { motion } from "motion/react";
import { useTheme } from "next-themes";
import { useEffect, useMemo, useRef } from "react";
import { buildBrush, drawBrush, type BrushSpec } from "@/components/ink/ink-brush";
import { clamp, ease, palette, type Point } from "@/components/ink/ink-core";
import { cn } from "@/lib/utils";
import { useStillMotion } from "@/hooks/use-still-motion";

/*
 * The mark is drawn on a 48-unit grid. The canvas maps each unit to 3 px with an 8 px margin, so
 * the brush's flung ink has room to land; the SVG overlay uses the same frame.
 */
const canvasSize = 160;
const unit = 3;
const margin = 8;
const frame = `${-margin / unit} ${-margin / unit} ${canvasSize / unit} ${canvasSize / unit}`;
const toCanvas = (points: [number, number][]): Point[] => points.map(([x, y]) => [margin + x * unit, margin + y * unit]);

/*
 * The ensō, painted with the site's own sumi-e brush: one wet stroke from the gap at the top round
 * to the tip of the bubble's tail, then a dry one rising from that tip up the left side and fraying
 * out before it closes.
 */
const strokes: BrushSpec[] = [
  {
    spine: toCanvas([[29.4, 6.6], [36.8, 9.4], [42, 15.6], [43.2, 23.6], [41, 31.4], [35.2, 37.6], [27.4, 40.8], [20.4, 40.6], [14.8, 39.4], [8.4, 43]]),
    width: 19,
    seed: 41,
    dry: 0.3,
    splatter: 0.08,
    taper: [0.05, 0.1],
  },
  {
    // Starts at the tip of the tail, so the two strokes meet in the bubble's point.
    spine: toCanvas([[8.6, 42.6], [10.4, 35.6], [7, 28.4], [6.6, 20.2], [10, 12.4], [16.4, 7.6], [23, 5.9]]),
    width: 16,
    seed: 7,
    dry: 0.92,
    splatter: 0.04,
    taper: [0.1, 0.38],
  },
];
// When each stroke starts and how long it takes, in milliseconds.
const timeline = [
  { at: 0, duration: 820 },
  { at: 700, duration: 520 },
];

const trace = "M10.6 24H13.7M18.3 24H21.7M26.3 24L27.4 22.6H28.6L29.7 24M34.3 24H37.4";
const nodes = [16, 24, 32];

function InkEnso({ intro, delay }: { intro: boolean; delay: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const played = useRef(false);
  const still = useStillMotion();
  const { resolvedTheme } = useTheme();
  const brushes = useMemo(() => strokes.map(buildBrush), []);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context || !resolvedTheme) return;
    element.width = canvasSize;
    element.height = canvasSize;

    const tones = palette(resolvedTheme === "dark");
    const colors = { ...tones, ink: tones.red, wash: resolvedTheme === "dark" ? "#c7705a" : "#cf5b3f" };
    context.clearRect(0, 0, canvasSize, canvasSize);

    if (still || !intro || played.current) {
      for (const brush of brushes) drawBrush(context, brush, colors, 0, brush.last);
      played.current = true;
      return;
    }
    played.current = true;

    // Paint the strokes over successive frames, the way the artworks on the page paint themselves.
    const drawn = brushes.map(() => 0);
    const start = performance.now() + delay * 1000;
    let request = 0;
    const paint = (now: number) => {
      let finished = true;
      brushes.forEach((brush, index) => {
        const progress = clamp((now - start - timeline[index].at) / timeline[index].duration);
        const target = Math.round(ease.inOutCubic(progress) * brush.last);
        if (target > drawn[index]) {
          drawBrush(context, brush, colors, drawn[index], target);
          drawn[index] = target;
        }
        if (progress < 1) finished = false;
      });
      if (!finished) request = requestAnimationFrame(paint);
    };
    request = requestAnimationFrame(paint);
    return () => cancelAnimationFrame(request);
  }, [brushes, delay, intro, resolvedTheme, still]);

  return <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 size-full" />;
}

/**
 * Pakybot's mark: a sumi-e ensō that closes into a speech bubble, with a strip of gold circuitry
 * inside whose nodes double as typing dots. It paints itself on mount; the nodes type now and then;
 * when `active` (hovered, or the bot is writing) ink blooms behind it, a gold current runs the trace
 * and the nodes type without pause.
 */
export function PakybotMark({ active = false, intro = true, className }: { active?: boolean; intro?: boolean; className?: string }) {
  const still = useStillMotion();
  const animateIntro = intro && !still;
  const delay = animateIntro ? 0.25 : 0;
  // The circuit appears once the wet stroke has gone round.
  const circuitAt = delay + 0.95;

  return (
    <motion.span
      aria-hidden="true"
      className={cn("relative inline-block size-10 text-foreground", className)}
      animate={still ? undefined : { rotate: active ? -7 : 0 }}
      transition={{ type: "spring", stiffness: 260, damping: 15 }}
    >
      {/* Ink spreading into wet paper behind the mark. */}
      {!still && (
        <motion.span
          className="absolute inset-[8%] rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--vermilion)_22%,transparent),transparent_70%)] blur-[2px]"
          initial={false}
          animate={{ scale: active ? 1.35 : 0.6, opacity: active ? 1 : 0 }}
          transition={{ duration: 0.6, ease: [0.2, 0.75, 0.15, 1] }}
        />
      )}
      <InkEnso intro={animateIntro} delay={delay} />
      <svg viewBox={frame} className="absolute inset-0 size-full overflow-visible">
        <motion.path
          d={trace}
          fill="none"
          stroke="var(--circuit)"
          strokeWidth={1.3}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={animateIntro ? { pathLength: 0, opacity: 0 } : false}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.45, delay: circuitAt, ease: [0.65, 0, 0.25, 1] }}
        />
        {[10.6, 37.4].map((cx) => (
          <motion.circle
            key={cx}
            cx={cx}
            cy={24}
            r={0.95}
            fill="var(--circuit)"
            initial={animateIntro ? { opacity: 0 } : false}
            animate={{ opacity: 1 }}
            transition={{ delay: circuitAt + 0.35 }}
          />
        ))}

        {nodes.map((cx, index) => {
          const typing = still
            ? { duration: 0 }
            : {
                duration: 0.55,
                ease: "easeInOut" as const,
                delay: (animateIntro ? circuitAt + 0.4 : 0) + index * 0.14,
                repeat: Infinity,
                // Typing in bursts while idle, continuously while active.
                repeatDelay: active ? 0.2 : 3,
              };
          return (
            <motion.g
              key={`${cx}-${active}`}
              style={{ originX: `${cx}px`, originY: "24px" }}
              initial={animateIntro ? { scale: 0 } : false}
              animate={still ? { scale: 1 } : { scale: [1, 1.38, 1] }}
              transition={typing}
            >
              <circle cx={cx} cy={24} r={2.3} fill="currentColor" />
              {/* Each node lights with the thread's gold as it "types". */}
              {!still && (
                <motion.circle cx={cx} cy={24} r={2.3} fill="var(--thread-glow)" initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0] }} transition={typing} />
              )}
            </motion.g>
          );
        })}

        {/* The current: a gold spark that rides the trace while the mark is active. */}
        {active && !still && (
          <motion.circle
            r={1.5}
            fill="var(--thread-glow)"
            style={{ filter: "drop-shadow(0 0 2px var(--thread-glow))" }}
            initial={{ cx: 10.6, cy: 24, opacity: 0 }}
            animate={{
              cx: [10.6, 16, 21.7, 24, 26.3, 27.4, 28.6, 29.7, 32, 37.4],
              cy: [24, 24, 24, 24, 24, 22.6, 22.6, 24, 24, 24],
              opacity: [0, 1, 1, 1, 1, 1, 1, 1, 1, 0],
            }}
            transition={{ duration: 1.05, ease: "linear", repeat: Infinity, repeatDelay: 0.15 }}
          />
        )}
      </svg>
    </motion.span>
  );
}
