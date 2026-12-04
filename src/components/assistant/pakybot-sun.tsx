"use client";

import { animate, motion, useMotionValue, useSpring } from "motion/react";
import { useTheme } from "next-themes";
import { useEffect, useRef } from "react";
import type { BrushSpec } from "@/components/ink/ink-brush";
import { palette, type Point } from "@/components/ink/ink-core";
import { drawSun } from "@/components/ink/ink-scenes";
import { cn } from "@/lib/utils";
import { useStillMotion } from "@/hooks/use-still-motion";
import { InkFlow, type InkWaves, type StrokeTiming } from "./ink-flow";

/*
 * Drawn on a 48-unit grid: the hero's flecked vermilion sun inside its open ensō with the gold
 * filament, its ink alive on the paper.
 */
const grid = 48;
const scale = 4;
const sun = { x: 24, y: 21, r: 7.6 };
const ring = 12.6;

const ensoArc = (from: number, to: number): Point[] =>
  Array.from({ length: 9 }, (_, index) => {
    const angle = Math.PI * (from + (index / 8) * (to - from));
    return [
      (sun.x + Math.cos(angle) * ring * 1.03) * scale,
      (sun.y + Math.sin(angle) * ring) * scale,
    ];
  });
// Two dry strokes, open east and west where the circuitry leaves, as round the hero's sun.
const strokes: BrushSpec[] = [
  {
    spine: ensoArc(1.13, 1.9),
    width: 13,
    seed: 31,
    dry: 0.8,
    splatter: 0.12,
    taper: [0.05, 0.55],
  },
  {
    spine: ensoArc(0.12, 0.86),
    width: 11,
    seed: 37,
    dry: 0.84,
    splatter: 0.1,
    taper: [0.08, 0.5],
  },
];
const timeline: StrokeTiming[] = [
  { at: 0, duration: 650 },
  { at: 420, duration: 600 },
];

/* The filament that runs through the upper stroke, in canvas pixels; it appears once the strokes are down. */
const filament = {
  at: 1,
  points: Array.from({ length: 17 }, (_, index): Point => {
    const angle = Math.PI * (1.17 + (index / 16) * 0.66);
    return [
      (sun.x + Math.cos(angle) * ring * 1.03) * scale,
      (sun.y + Math.sin(angle) * ring) * scale,
    ];
  }),
};

/* The ripples: long slow swells with a quicker short wave over them; the flame's climb faster. */
const inkWaves: InkWaves = {
  across: [58, 27],
  along: [64, 31],
  speed: [0.85, 1.25],
};
const flameWaves: InkWaves = {
  across: [46, 21],
  along: [70, 29],
  speed: [1.1, 1.6],
};

/* Ink drops thrown off the ensō when Pakybot is greeted, at angles round the sun. */
const splash = [-0.92, -0.55, -0.18, 0.2, 0.62, 0.95, 1.3, 1.68].map(
  (turn, index) => ({
    angle: turn * Math.PI,
    reach: 4.5 + (index % 3) * 1.6,
    radius: 0.35 + ((index * 7) % 5) * 0.12,
  }),
);

/*
 * One beat for the greeting, shared by everything that moves on hover: the ensō draws in and flares,
 * the sun dips and springs up, the ink flies at the peak.
 */
const burst = {
  duration: 0.85,
  times: [0, 0.2, 0.55, 1],
  ease: "easeOut" as const,
};
/* How far the ink ripples, in canvas pixels. */
const idleFlow = 4.5;
const idleFlame = 6.5;

/** The ripple strength of the ensō and its flame: steady at rest, a surge on the greeting beat. */
function useInkCurrent(active: boolean, still: boolean, mood?: PakybotMood) {
  const flow = useRef(idleFlow);
  const flame = useRef(idleFlame);
  const hot = useRef(active);
  // Busier ink while it thinks or searches, a little livelier while it writes.
  const rest =
    mood === "thinking"
      ? 7.5
      : mood === "searching"
        ? 6.5
        : mood === "writing"
          ? 5.5
          : idleFlow;

  useEffect(() => {
    hot.current = active || mood === "thinking" || mood === "searching";
    if (still) return;
    const from = flow.current;
    const set = (value: number) => {
      flow.current = value;
    };
    const control = active
      ? animate(from, [from, 11, 6.5], {
          duration: burst.duration,
          times: [0, 0.45, 1],
          ease: "easeOut",
          onUpdate: set,
        })
      : animate(from, rest, {
          duration: 0.7,
          ease: "easeOut",
          onUpdate: set,
        });
    return () => control.stop();
  }, [active, mood, rest, still]);

  return { flow, flame, hot };
}

/** What Pakybot is doing in the chat; each has its own look and pace. */
export type PakybotMood = "thinking" | "searching" | "writing" | "resting";

/**
 * Where the eyes go for each mood: up and around while thinking, scanning side to side while it
 * searches the archive, down towards the reply while it writes.
 */
function useMoodGaze(mood: PakybotMood | undefined, still: boolean) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);

  useEffect(() => {
    if (still || !mood) return;
    const loop = { repeat: Infinity, ease: "easeInOut" as const };
    const controls =
      mood === "thinking"
        ? [
            animate(x, [0, -1.3, -1.3, 1.2, 1.2, 0], {
              ...loop,
              duration: 5,
              times: [0, 0.14, 0.42, 0.56, 0.86, 1],
            }),
            animate(y, [0, -1, -1, -0.9, -0.9, 0], {
              ...loop,
              duration: 5,
              times: [0, 0.14, 0.42, 0.56, 0.86, 1],
            }),
          ]
        : mood === "searching"
          ? [
              animate(x, [-1.4, 1.4], {
                ...loop,
                duration: 0.9,
                repeatType: "mirror",
              }),
              animate(y, 0.5, { duration: 0.3 }),
            ]
          : mood === "writing"
            ? [
                animate(x, 1.1, { duration: 0.4 }),
                animate(y, [0.6, 1, 0.6], { ...loop, duration: 1.4 }),
              ]
            : [
                animate(x, 0, { duration: 0.5 }),
                animate(y, 0, { duration: 0.5 }),
              ];
    return () => controls.forEach((control) => control.stop());
  }, [mood, still, x, y]);

  return { x, y };
}

/** Blinks every seven seconds, the second time twice. */
const blink = {
  scaleY: [1, 1, 0.1, 1, 1, 0.1, 1, 0.1, 1, 1],
  transition: {
    duration: 7,
    times: [0, 0.44, 0.46, 0.48, 0.88, 0.895, 0.91, 0.925, 0.94, 1],
    repeat: Infinity,
    ease: "easeInOut" as const,
  },
};

/** A unit offset towards the pointer, softened by a spring. */
function useGaze(still: boolean) {
  const root = useRef<HTMLSpanElement>(null);
  const x = useSpring(0, { stiffness: 170, damping: 18 });
  const y = useSpring(0, { stiffness: 170, damping: 18 });

  useEffect(() => {
    if (still) return;
    let frame = 0;
    const look = (event: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = root.current?.getBoundingClientRect();
        if (!box) return;
        const dx = event.clientX - (box.left + box.width / 2);
        const dy = event.clientY - (box.top + box.height * 0.44);
        const distance = Math.hypot(dx, dy) || 1;
        const reach = Math.min(1, distance / 240);
        x.set((dx / distance) * reach * 1.5);
        y.set((dy / distance) * reach * 1.1);
      });
    };
    window.addEventListener("pointermove", look, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", look);
    };
  }, [still, x, y]);

  return { root, x, y };
}

/** The hero's sun: vermilion running into copper, flecked where the paper shows through. */
function SunDisc() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { resolvedTheme } = useTheme();
  const size = Math.ceil(sun.r * 2 * scale) + 4;

  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!canvas.current || !context || !resolvedTheme) return;
    canvas.current.width = size;
    canvas.current.height = size;
    context.clearRect(0, 0, size, size);
    drawSun(
      context,
      size / 2,
      size / 2,
      sun.r * scale,
      palette(resolvedTheme === "dark"),
    );
  }, [resolvedTheme, size]);

  return <canvas ref={canvas} className="relative size-full" />;
}

const percent = (value: number) => `${(value / grid) * 100}%`;

/**
 * Pakybot, the landing's sun come to life: it rises inside its open ensō, with paper eyes that
 * follow the pointer and blink. Its ensō floats like ink on water, both strokes rippling on waves
 * that only move forwards, with a soft vermilion flame licking up behind them. It paints itself in
 * the order the hero does; when `active` it lifts and squints happily while the ensō swells, ripples
 * harder and flings drops.
 */
export function PakybotSun({
  active = false,
  mood,
  frozen = false,
  intro: introduce = true,
  className,
}: {
  active?: boolean;
  /** In the chat: what it is doing. Its eyes then follow the work rather than the pointer. */
  mood?: PakybotMood;
  /** Drawn once and held still, for answers that are finished. */
  frozen?: boolean;
  /** Paint in on mount, the way the hero does. */
  intro?: boolean;
  className?: string;
}) {
  const still = useStillMotion() || frozen;
  const {
    root,
    x: pointerX,
    y: pointerY,
  } = useGaze(still || mood !== undefined);
  const { x: lookX, y: lookY } = useMoodGaze(mood, still);
  const gazeX = mood ? lookX : pointerX;
  const gazeY = mood ? lookY : pointerY;
  const current = useInkCurrent(active, still, mood);
  const intro = introduce && !still;
  // How the sun moves at rest: a talking nod while it writes, a quicker bob while it searches.
  const bob =
    mood === "writing"
      ? { y: ["0%", "-6%", "0%"], duration: 0.8 }
      : mood === "searching"
        ? { y: ["0%", "-4%", "0%"], duration: 1.8 }
        : { y: ["0%", "-4%", "0%"], duration: 3.6 };
  const at = (seconds: number) => (intro ? seconds : 0);

  return (
    <span
      ref={root}
      aria-hidden="true"
      className={cn("relative block text-foreground", className)}
    >
      {/* A wash of shadow on the paper, smaller as the sun lifts. */}
      <motion.span
        className="absolute left-[30%] top-[83%] h-[5%] w-[40%] rounded-[50%] bg-foreground/15 blur-[3px]"
        initial={intro ? { opacity: 0 } : false}
        animate={
          still
            ? { opacity: 1 }
            : active
              ? { opacity: 0.6, scaleX: 0.75 }
              : { opacity: 1, scaleX: [1, 0.9, 1] }
        }
        transition={
          active
            ? { type: "spring", stiffness: 240, damping: 14 }
            : {
                opacity: { duration: 0.6, delay: at(0.6) },
                scaleX: { duration: 3.6, repeat: Infinity, ease: "easeInOut" },
              }
        }
      />
      {/*
       * The ensō floats like ink on water: both strokes ripple on travelling waves that only ever
       * move forwards, and behind them a vermilion, softened copy of the strokes licks upwards.
       */}
      {/* The ensō breathes; greeted, it swells and flares. */}
      <motion.div
        className="absolute inset-0"
        style={{ originX: 0.5, originY: sun.y / grid }}
        animate={
          still
            ? undefined
            : { scale: active ? [1, 0.94, 1.1, 1.06] : [1, 1.025, 1] }
        }
        transition={
          active
            ? burst
            : { scale: { duration: 3.6, repeat: Infinity, ease: "easeInOut" } }
        }
      >
        {!still && (
          <motion.div
            className="absolute inset-0"
            initial={{ opacity: 0, y: "-2.5%" }}
            animate={{ opacity: [0.42, 0.6, 0.42], y: "-2.5%" }}
            transition={{
              duration: 6,
              repeat: Infinity,
              ease: "easeInOut",
              delay: at(1.2),
            }}
          >
            <InkFlow
              strokes={strokes}
              timeline={timeline}
              size={grid * scale}
              intro={intro}
              delay={at(0.3)}
              tone="red"
              amplitude={current.flame}
              waves={flameWaves}
              blur={2.6}
            />
          </motion.div>
        )}
        <InkFlow
          strokes={strokes}
          timeline={timeline}
          size={grid * scale}
          intro={intro}
          delay={at(0.3)}
          tone="ink"
          amplitude={current.flow}
          waves={inkWaves}
          filament={filament}
          active={current.hot}
        />
      </motion.div>

      {/* Drops of ink flung off the brush when greeted. */}
      {active && !still && (
        <svg
          viewBox="0 0 48 48"
          className="absolute inset-0 size-full overflow-visible"
        >
          {splash.map((drop) => {
            const from = {
              x: sun.x + Math.cos(drop.angle) * ring,
              y: sun.y + Math.sin(drop.angle) * ring,
            };
            const to = {
              x: sun.x + Math.cos(drop.angle) * (ring + drop.reach),
              y: sun.y + Math.sin(drop.angle) * (ring + drop.reach),
            };
            return (
              <motion.circle
                key={drop.angle}
                fill="currentColor"
                initial={{
                  cx: from.x,
                  cy: from.y,
                  r: drop.radius * 1.6,
                  opacity: 0,
                }}
                animate={{
                  cx: to.x,
                  cy: to.y,
                  r: drop.radius,
                  opacity: [0, 0.9, 0.7, 0],
                }}
                transition={{
                  duration: 0.9,
                  delay: burst.duration * 0.42,
                  ease: [0.15, 0.8, 0.3, 1],
                }}
              />
            );
          })}
        </svg>
      )}

      {/* The sun rises out of the sea; its eyes are paper showing through the pigment. */}
      <motion.span
        className="absolute"
        style={{
          left: percent(sun.x - sun.r - 0.5),
          top: percent(sun.y - sun.r - 0.5),
          width: percent(sun.r * 2 + 1),
          height: percent(sun.r * 2 + 1),
        }}
        initial={intro ? { y: "45%", opacity: 0 } : false}
        animate={
          still
            ? { opacity: 1 }
            : {
                opacity: 1,
                y: active ? ["0%", "5%", "-18%", "-14%"] : bob.y,
                rotate: !active && mood === "thinking" ? [0, -8, 0, 6, 0] : 0,
                scaleY: active ? [1, 0.93, 1.05, 1] : 1,
                scaleX: active ? [1, 1.05, 0.97, 1] : 1,
              }
        }
        transition={
          !active
            ? {
                opacity: { duration: 0.6, delay: intro ? 0.35 : 0 },
                y: {
                  duration: bob.duration,
                  repeat: Infinity,
                  ease: "easeInOut",
                },
                rotate: { duration: 5, repeat: Infinity, ease: "easeInOut" },
              }
            : burst
        }
      >
        <SunDisc />
        <svg
          viewBox={`${-sun.r - 0.5} ${-sun.r - 0.5} ${sun.r * 2 + 1} ${sun.r * 2 + 1}`}
          className="absolute inset-0 size-full"
        >
          <motion.g
            initial={intro ? { scale: 0 } : false}
            animate={{ scale: 1 }}
            style={{ transformBox: "fill-box", transformOrigin: "center" }}
            transition={{
              type: "spring",
              stiffness: 380,
              damping: 14,
              delay: at(1.7),
            }}
          >
            <motion.g
              style={{ x: gazeX, y: gazeY }}
              animate={{ opacity: active ? 0 : 1 }}
              transition={{ duration: 0.12 }}
            >
              {[-2.7, 2.7].map((cx) => (
                <motion.ellipse
                  key={cx}
                  cx={cx}
                  cy={0.4}
                  rx={1.05}
                  ry={1.45}
                  fill="var(--background)"
                  style={{
                    transformBox: "fill-box",
                    transformOrigin: "center",
                  }}
                  animate={still ? undefined : blink}
                />
              ))}
            </motion.g>
            {[-2.7, 2.7].map((cx) => (
              <motion.path
                key={cx}
                d={`M${cx - 1.4} ${1.1}Q${cx} ${-1.1} ${cx + 1.4} ${1.1}`}
                fill="none"
                stroke="var(--background)"
                strokeWidth={0.9}
                strokeLinecap="round"
                initial={false}
                animate={{
                  pathLength: active ? 1 : 0,
                  opacity: active ? 1 : 0,
                }}
                transition={{ duration: 0.18 }}
              />
            ))}
          </motion.g>
        </svg>
      </motion.span>
    </span>
  );
}
