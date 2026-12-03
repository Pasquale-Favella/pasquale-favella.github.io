"use client";

import { animate, motion, type MotionValue, useInView, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";
import { useTheme } from "next-themes";
import { startTransition, useEffect, useId, useMemo, useRef, useState } from "react";
import { useMotionPaused } from "@/hooks/use-still-motion";
import { cn } from "@/lib/utils";
import { InkArtwork } from "./editorial-motion";
import { createInkBaker } from "./ink-bake-worker";
import { buildInkTrace, harness } from "./ink-circuit";
import { type Point, randomFrom, turn } from "./ink-core";
import { heroNetwork, tall } from "./ink-scenes";

type Size = { width: number; height: number; reach: number };

const ink = "var(--foreground)";
const gold = "var(--thread-glow)";

const round = (value: number) => Math.round(value * 10) / 10;
const pathOf = (points: Point[], close = false) =>
  points.map(([x, y], index) => `${index ? "L" : "M"}${round(x)} ${round(y)}`).join("") + (close ? "Z" : "");

function blobPath(x: number, y: number, radius: number, blob: number[]) {
  return pathOf(blob.map((scale, step): Point => {
    const angle = (step / blob.length) * turn;
    return [x + Math.cos(angle) * radius * scale, y + Math.sin(angle) * radius * scale];
  }), true);
}

/**
 * Every trace of the hero circuit as organic ink: the outline of a nib line that swells and
 * trembles, small pools where the ink gathers in each bend, a few specks thrown off the nib and
 * a pad that dries darker at its rim.
 */
function buildCircuit(width: number, height: number) {
  const wide = !tall(width, height);
  const weight = wide ? 1.3 : 2.05;
  // On the wide stage the bundles turn in broad, even curves and barely swell at the bends.
  // The main trace runs off the plate into the story thread, so it ends without a pad.
  const specs = heroNetwork(width, height).routes.flatMap(({ route, lanes, pitch, stagger, delay }, index) =>
    harness(route, { lanes, pitch, stagger, delay, weight, ...(wide ? { round: 18, swell: 0.25 } : {}) }).map((spec) => (index === 0 ? { ...spec, pad: 0 } : spec)));
  const traces = specs.map((spec, index) => buildInkTrace(spec, index * 13 + 3));
  const longest = Math.max(...traces.map((trace) => trace.length));
  return traces.map((trace, index) => {
    const start = trace.delay ?? 0;
    return shapeTrace(trace, index, [start, start + 0.22 + 0.55 * trace.length / longest], 0.04);
  });
}

/** Turns an inked trace into the shapes drawn on screen, revealed while `progress` moves through `window`. */
export function shapeTrace(trace: ReturnType<typeof buildInkTrace>, index: number, window: readonly [number, number], bloom: number) {
  {
    const random = randomFrom(index * 97 + 11);
    const [start, end] = window;
    const centre = trace.points.filter((_, step) => step % 2 === 0 || step === trace.last);
    const body = [...trace.left.filter((_, step) => step % 2 === 0), trace.left[trace.last],
      trace.right[trace.last], ...trace.right.filter((_, step) => step % 2 === 0).reverse()];

    const pools: { x: number; y: number; r: number }[] = [];
    for (let step = 4; step < trace.last - 4; step++) {
      const turnBefore = Math.atan2(trace.points[step][1] - trace.points[step - 4][1], trace.points[step][0] - trace.points[step - 4][0]);
      const turnAfter = Math.atan2(trace.points[step + 4][1] - trace.points[step][1], trace.points[step + 4][0] - trace.points[step][0]);
      const bend = Math.abs(Math.atan2(Math.sin(turnAfter - turnBefore), Math.cos(turnAfter - turnBefore)));
      if (bend > 0.32 && (!pools.length || Math.hypot(pools.at(-1)!.x - trace.points[step][0], pools.at(-1)!.y - trace.points[step][1]) > 10)) {
        pools.push({ x: trace.points[step][0], y: trace.points[step][1], r: trace.widths[step] * (0.75 + random() * 0.35) });
      }
    }

    const [endX, endY] = trace.points[trace.last];
    const specks = Array.from({ length: 3 + Math.floor(random() * 4) }, () => {
      const angle = random() * turn;
      const distance = trace.pad * (1.9 + random() * 2.6);
      return { x: endX + Math.cos(angle) * distance, y: endY + Math.sin(angle) * distance, r: 0.35 + random() ** 2 * 0.9 };
    });

    return {
      start, end,
      centre: pathOf(centre),
      body: pathOf(body, true),
      reveal: Math.max(...trace.widths) * 2 + 10,
      tone: 0.74 + random() * 0.2,
      pools, specks,
      points: trace.points,
      via: trace.via ? { x: trace.points[trace.via.at][0], y: trace.points[trace.via.at][1], r: trace.via.radius, at: trace.via.at / trace.last } : null,
      pad: blobPath(endX, endY, trace.pad, trace.blob),
      tip: [endX, endY] as Point,
      window: [start, end] as const,
      bloom,
      // Filters size themselves to the element; a margin keeps thin vertical lanes from clipping their halo.
      box: (() => {
        const xs = trace.points.map(([x]) => x);
        const ys = trace.points.map(([, y]) => y);
        const x = Math.min(...xs) - 18;
        const y = Math.min(...ys) - 18;
        return { x, y, width: Math.max(...xs) + 18 - x, height: Math.max(...ys) + 18 - y };
      })(),
      length: trace.length,
    };
  }
}

export type CircuitTrace = ReturnType<typeof shapeTrace>;

/**
 * The filtered ink of one trace (ragged nib edges, a dry grain and the halo soaking into the
 * paper), rasterised once as an SVG image so the browser never re-runs the filters per frame.
 */
export function inkImage(trace: CircuitTrace, color: string) {
  const { x, y, width, height } = trace.box;
  const region = `filterUnits="userSpaceOnUse" x="${x}" y="${y}" width="${width}" height="${height}"`;
  const pools = trace.pools.map(({ x: cx, y: cy, r }) => `<circle cx="${round(cx)}" cy="${round(cy)}" r="${round(r)}" opacity="0.35"/>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${x} ${y} ${width} ${height}">`
    + `<filter id="b" ${region}><feGaussianBlur stdDeviation="2"/></filter>`
    + `<filter id="e" ${region}><feTurbulence type="fractalNoise" baseFrequency="0.32" numOctaves="2" seed="4" result="w"/>`
    + `<feDisplacementMap in="SourceGraphic" in2="w" scale="1.5" xChannelSelector="R" yChannelSelector="B" result="r"/>`
    + `<feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="1" seed="9" result="n"/>`
    + `<feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -3 2.8" result="g"/>`
    + `<feComposite in="r" in2="g" operator="in"/></filter>`
    + `<g fill="${color}"><path d="${trace.body}" opacity="0.24" filter="url(#b)"/>`
    + `<g filter="url(#e)" opacity="${trace.tone.toFixed(2)}"><path d="${trace.body}"/>${pools}</g></g></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

let baker: Worker | null | undefined;
let jobs = 0;
const listeners = new Map<number, (index: number, blob: Blob) => void>();

function getBaker() {
  if (baker !== undefined) return baker;
  try {
    baker = typeof OffscreenCanvas === "undefined" || typeof Path2D === "undefined" ? null : createInkBaker();
    baker?.addEventListener("message", ({ data }: MessageEvent<{ job: number; index: number; blob: Blob }>) => listeners.get(data.job)?.(data.index, data.blob));
  } catch {
    baker = null;
  }
  return baker;
}

/**
 * Bitmaps of the inked traces, baked in a worker so nothing filters or rasterises vector ink on the
 * main thread. Falls back to SVG images where workers cannot draw.
 */
export function useBakedInk(traces: CircuitTrace[], color: string | null) {
  const [images, setImages] = useState<(string | undefined)[]>([]);
  useEffect(() => {
    if (!color || !traces.length) return;
    const worker = getBaker();
    if (!worker) {
      const frame = requestAnimationFrame(() => setImages(traces.map((trace) => inkImage(trace, color))));
      return () => cancelAnimationFrame(frame);
    }
    const job = ++jobs;
    const urls: string[] = [];
    let baked: (string | undefined)[] = new Array(traces.length);
    let pending = 0;
    listeners.set(job, (index, blob) => {
      const url = URL.createObjectURL(blob);
      urls.push(url);
      baked = baked.slice();
      baked[index] = url;
      // Hand images over a few at a time rather than re-rendering for each one.
      if (!pending) pending = requestAnimationFrame(() => {
        pending = 0;
        startTransition(() => setImages(baked));
      });
    });
    worker.postMessage({
      job,
      color,
      scale: Math.min(2, Math.max(1.5, window.devicePixelRatio || 1)),
      traces: traces.map(({ body, box, tone, pools }) => ({ body, box, tone, pools })),
    });
    return () => {
      listeners.delete(job);
      cancelAnimationFrame(pending);
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [traces, color]);
  return images;
}

/** The current ink colour of the theme, for baking into images. */
export function useInkColor() {
  const { resolvedTheme } = useTheme();
  const [color, setColor] = useState<string | null>(null);
  useEffect(() => {
    // Read after the theme class has been applied to the document.
    const frame = requestAnimationFrame(() => {
      setColor(getComputedStyle(document.documentElement).getPropertyValue("--foreground").trim() || "#211a15");
    });
    return () => cancelAnimationFrame(frame);
  }, [resolvedTheme]);
  return color;
}

type InkPhase = "hidden" | "drawing" | "done";

const phaseOf = (drawn: number): InkPhase => (drawn <= 0.003 ? "hidden" : drawn >= 0.999 ? "done" : "drawing");

/**
 * The inked body of a trace, uncovered along its path as `progress` moves through its window.
 *
 * Only a trace that is being drawn needs the reveal, and it paints the baked image as a pattern on a
 * stroke that grows along the path. An SVG mask did the same, but Chrome re-composited every masked
 * image off-screen on each scroll frame, which dragged the whole page down to ~10 fps. A finished
 * trace is a plain image, an unstarted one isn't drawn at all.
 */
export function InkTraceBody({ trace, progress, image }: { trace: CircuitTrace; progress: MotionValue<number>; image?: string }) {
  const id = useId().replace(/:/g, "");
  const drawn = useTransform(progress, trace.window as [number, number], [0, 1], { clamp: true });
  const [phase, setPhase] = useState<InkPhase>(() => phaseOf(drawn.get()));
  useMotionValueEvent(drawn, "change", (value) => {
    const next = phaseOf(value);
    if (next !== phase) setPhase(next);
  });

  if (!image || phase === "hidden") return null;
  const { x, y, width, height } = trace.box;
  if (phase === "done") return <image href={image} x={x} y={y} width={width} height={height} preserveAspectRatio="none" />;
  return (
    <g>
      <defs>
        <pattern id={id} patternUnits="userSpaceOnUse" x={x} y={y} width={width} height={height}>
          <image href={image} width={width} height={height} preserveAspectRatio="none" />
        </pattern>
      </defs>
      <motion.path d={trace.centre} fill="none" stroke={`url(#${id})`} strokeWidth={trace.reveal} strokeLinejoin="round" style={{ pathLength: drawn }} />
    </g>
  );
}

/**
 * Everything about a trace that moves: the wet bead at the nib, the via and pad blooming, the ink
 * spreading once into the paper and, while it is on screen, a pulse of gold current.
 */
export function InkTraceLife({ trace, progress, live, index, defs = "hero-ink" }: { trace: CircuitTrace; progress: MotionValue<number>; live: boolean; index: number; defs?: string }) {
  const area = useRef<SVGRectElement>(null);
  const visible = useInView(area, { margin: "120px" });
  const [from, to] = trace.window;
  const drawn = useTransform(progress, [from, to], [0, 1], { clamp: true });
  const last = trace.points.length - 1;
  const tipX = useTransform(drawn, (value) => trace.points[Math.round(value * last)][0]);
  const tipY = useTransform(drawn, (value) => trace.points[Math.round(value * last)][1]);
  const wet = useTransform(drawn, (value) => (value > 0.01 && value < 0.995 ? 1 : 0));
  const bloom = useSpring(useTransform(progress, [to, to + trace.bloom], [0, 1], { clamp: true }), { stiffness: 320, damping: 15, restDelta: 0.001 });
  const via = useSpring(useTransform(drawn, (value): number => (trace.via && value >= trace.via.at ? 1 : 0)), { stiffness: 400, damping: 18 });
  const [done, setDone] = useState(false);
  useMotionValueEvent(drawn, "change", (value) => setDone(value >= 1));
  const pulse = 1.4 + trace.length / 500;
  const rest = 3.5 + ((index * 1.7) % 5);
  const wait = 0.6 + (index % 4) * 0.9;

  return (
    <g>
      <rect ref={area} {...trace.box} fill="none" />
      {trace.via && (
        <motion.circle cx={trace.via.x} cy={trace.via.y} r={trace.via.r} fill="none" strokeWidth={0.9} opacity={0.8} style={{ stroke: ink, scale: via, transformBox: "fill-box", transformOrigin: "center" }} />
      )}
      <motion.g style={{ scale: bloom, transformBox: "fill-box", transformOrigin: "center" }}>
        <path d={trace.pad} fill={`url(#${defs}-drop)`} strokeWidth={0.5} strokeOpacity={0.55} style={{ stroke: ink }} />
        {trace.specks.map(({ x, y, r }, speck) => <circle key={speck} cx={x} cy={y} r={r} opacity={0.5} style={{ fill: ink }} />)}
      </motion.g>
      {/* When the ink reaches the pad it spreads into the paper once, then settles. */}
      {done && live && visible && (
        <motion.circle
          cx={trace.tip[0]}
          cy={trace.tip[1]}
          fill={`url(#${defs}-spread)`}
          initial={{ r: 3, opacity: 0.32 }}
          animate={{ r: 17, opacity: 0 }}
          transition={{ duration: 1.8, ease: [0.2, 0.7, 0.2, 1] }}
        />
      )}
      {/* The wet bead of ink at the tip of the nib. */}
      <motion.circle r={2.3} cx={tipX} cy={tipY} style={{ fill: ink, opacity: wet }} />
      {live && done && visible && (
        <motion.g
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 1, 1, 0] }}
          transition={{ times: [0, 0.12, 0.85, 1], duration: pulse, repeat: Infinity, repeatDelay: rest, delay: wait }}
        >
          {[{ width: 4, opacity: 0.22 }, { width: 1.5, opacity: 1 }].map(({ width, opacity }) => (
            <motion.path
              key={width}
              d={trace.centre}
              fill="none"
              strokeWidth={width}
              strokeLinecap="round"
              opacity={opacity}
              style={{ stroke: gold }}
              initial={{ pathLength: 0.07, pathOffset: 0 }}
              animate={{ pathOffset: [0, 0.93] }}
              transition={{ duration: pulse, ease: [0.45, 0, 0.25, 1], repeat: Infinity, repeatDelay: rest, delay: wait }}
            />
          ))}
        </motion.g>
      )}
    </g>
  );
}

/** The filters and gradient every inked trace refers to. */
export function InkDefs({ id }: { id: string }) {
  return (
    <defs>
      <filter id={`${id}-bleed`} x="-10%" y="-10%" width="120%" height="120%">
        <feGaussianBlur stdDeviation="2" />
      </filter>
      {/* Ragged edges and a dry-brush grain, as a nib leaves them on rough paper. */}
      <filter id={`${id}-edge`} x="-8%" y="-8%" width="116%" height="116%">
        <feTurbulence type="fractalNoise" baseFrequency="0.32" numOctaves="2" seed="4" result="warp" />
        <feDisplacementMap in="SourceGraphic" in2="warp" scale="1.5" xChannelSelector="R" yChannelSelector="B" result="ragged" />
        <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="1" seed="9" result="noise" />
        <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -3 2.8" result="grain" />
        <feComposite in="ragged" in2="grain" operator="in" />
      </filter>
      <radialGradient id={`${id}-spread`}>
        <stop offset="0" stopOpacity="0.8" style={{ stopColor: "var(--foreground)" }} />
        <stop offset="1" stopOpacity="0" style={{ stopColor: "var(--foreground)" }} />
      </radialGradient>
      <radialGradient id={`${id}-drop`}>
        <stop offset="0" stopOpacity="0.32" style={{ stopColor: "var(--foreground)" }} />
        <stop offset="0.62" stopOpacity="0.55" style={{ stopColor: "var(--foreground)" }} />
        <stop offset="1" stopOpacity="0.95" style={{ stopColor: "var(--foreground)" }} />
      </radialGradient>
    </defs>
  );
}

/**
 * The hero: an ink circuit radiating from the sun. It inks itself in on arrival and, with
 * `scrub`, the reader's scroll draws the rest (and undraws it on the way back up).
 */
export function HeroCircuit({ className, scrub = false }: { className?: string; scrub?: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Size | null>(null);
  const reach = useRef(400);
  const paused = useMotionPaused();
  const reducedMotion = useReducedMotion() ?? false;
  const still = paused || reducedMotion;
  const circuit = useMemo(() => (size ? buildCircuit(size.width, size.height) : []), [size]);
  const color = useInkColor();
  const images = useBakedInk(circuit, color);

  useEffect(() => {
    const holder = root.current;
    if (!holder) return;
    const observer = new ResizeObserver(() => {
      const bounds = holder.getBoundingClientRect();
      const width = Math.round(holder.clientWidth);
      const height = Math.round(holder.clientHeight);
      // The circuit must be complete before the story thread picks up from its main trace.
      reach.current = Math.max(160, Math.min(height * 0.8, bounds.bottom + window.scrollY - window.innerHeight * 0.72 - 60));
      setSize((current) => (current?.width === width && current.height === height ? current : { width, height, reach: reach.current }));
    });
    observer.observe(holder);
    return () => observer.disconnect();
  }, []);

  const intro = useMotionValue(0);
  const { scrollY } = useScroll();
  useEffect(() => {
    if (still) {
      intro.jump(1);
      return;
    }
    // Start inking once the page has finished its own work, so the first strokes are smooth.
    let controls: ReturnType<typeof animate> | undefined;
    const idle = window.requestIdleCallback ?? ((callback: () => void) => window.setTimeout(callback, 300));
    const cancelIdle = window.cancelIdleCallback ?? window.clearTimeout;
    const handle = idle(() => {
      controls = animate(intro, scrub ? 0.45 : 1, { duration: scrub ? 2.6 : 3.4, delay: 0.1, ease: [0.3, 0.6, 0.15, 1] });
    }, { timeout: 900 });
    return () => {
      cancelIdle(handle);
      controls?.stop();
    };
  }, [intro, scrub, still]);

  const target = useTransform(() => {
    const arrived = intro.get();
    if (still || !scrub) return arrived;
    const scrolled = scrollY.get();
    return scrolled > 0 ? Math.max(arrived, 0.45 + 0.55 * Math.min(1, scrolled / reach.current)) : arrived;
  });
  const progress = useSpring(target, { stiffness: 55, damping: 19, restDelta: 0.0005 });
  useEffect(() => {
    if (still) progress.jump(1);
  }, [progress, still]);

  return (
    <div ref={root} aria-hidden="true" className={cn("pointer-events-none", className)}>
      <InkArtwork artwork="hero" className="absolute inset-0" />
      {size && color && (
        <>
          <svg className="absolute inset-0 h-full w-full overflow-visible will-change-transform dark:opacity-80" viewBox={`0 0 ${size.width} ${size.height}`}>
            {circuit.map((trace, index) => (
              <InkTraceBody key={`${size.width}-${size.height}-${index}`} trace={trace} progress={still ? intro : progress} image={images[index]} />
            ))}
          </svg>
          <svg className="absolute inset-0 h-full w-full overflow-visible will-change-transform" viewBox={`0 0 ${size.width} ${size.height}`}>
            <InkDefs id="hero-ink" />
            {circuit.map((trace, index) => (
              <InkTraceLife key={`${size.width}-${size.height}-${index}`} trace={trace} progress={still ? intro : progress} live={!still} index={index} />
            ))}
          </svg>
        </>
      )}
    </div>
  );
}
