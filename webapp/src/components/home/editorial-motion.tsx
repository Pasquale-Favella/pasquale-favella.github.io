"use client";

import { Pause, Play } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { useTheme } from "next-themes";
import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { type Brush, buildBrush, drawBrush, threadPath } from "./ink-brush";
import { clamp, createDissolve, createSurface, ease, palette } from "./ink-core";
import { type Artwork, drawDraftingCircle, drawSun, scenes } from "./ink-scenes";
import { buildInkTrace, drawCurrent, drawInkTrace, type InkTrace } from "./ink-circuit";
import { drawGlint, drawThread, measureRoute, nearestOnRoute, type Route } from "./ink-thread";

export const EditorialClock = createContext<{ paused: boolean; toggle: () => void } | null>(null);

export function EditorialMotion({ children }: { children: ReactNode }) {
  const [paused, setPaused] = useState(false);

  return (
    <EditorialClock.Provider value={{ paused, toggle: () => setPaused((value) => !value) }}>
      {children}
    </EditorialClock.Provider>
  );
}

export function EditorialMotionToggle() {
  const clock = useContext(EditorialClock);
  if (!clock) return null;
  const { paused, toggle } = clock;
  const label = paused ? "Resume ink animation" : "Pause ink animation";

  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      aria-label={label}
      onClick={toggle}
      className="gap-2 rounded-full border-border bg-background/85 px-3 text-muted-foreground motion-reduce:hidden"
    >
      {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
      {paused ? "Resume motion" : "Pause motion"}
    </Button>
  );
}

function canvasScale(width: number, height: number) {
  return Math.min(window.devicePixelRatio || 1, 1.75, Math.sqrt(5_000_000 / (width * height)));
}

function fitCanvas(canvas: HTMLCanvasElement | null, width: number, height: number, scale: number) {
  const context = canvas?.getContext("2d");
  if (!canvas || !context) return null;
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  context.setTransform(scale, 0, 0, scale, 0, 0);
  return context;
}

/**
 * Building an artwork (ridges, flecks, dissolve fields) is the heaviest work on the page, so
 * artworks are built one at a time, in idle moments, and only once they come near the viewport.
 */
const buildQueue: (() => void)[] = [];
let pumping = false;
function enqueueBuild(task: () => void) {
  buildQueue.push(task);
  if (pumping) return;
  pumping = true;
  const idle = window.requestIdleCallback ?? ((callback: () => void) => window.setTimeout(callback, 16));
  const pump = () => idle(() => {
    buildQueue.shift()?.();
    if (buildQueue.length) pump();
    else pumping = false;
  }, { timeout: 400 });
  pump();
}

// Timeline of the reveal, in milliseconds after the artwork scrolls into view.
const timing = { sun: 1500, art: 1900, brushDelay: 160, brushGap: 380, thread: 1600, traces: 2600 };
const brushDuration = (brush: Brush) => clamp(brush.length * 1.7, 1100, 2400);

type Geometry = {
  width: number;
  height: number;
  sun?: { sprite: HTMLCanvasElement; size: number; x: number; y: number; radius: number; motion: "drift" | "rise"; sky?: Path2D; context: CanvasRenderingContext2D };
  art?: { source: HTMLCanvasElement; reveal: ReturnType<typeof createDissolve>; context: CanvasRenderingContext2D };
  brushes: { brush: Brush; drawn: number; duration: number }[];
  brushContext?: CanvasRenderingContext2D;
  /** Scroll distance over which the reader draws the circuit. */
  reach: number;
  signal?: { context: CanvasRenderingContext2D; route: Route | null; traces: InkTrace[] };
};

/**
 * Generative sumi-e artwork. The paper soaks up the drawing, brush strokes paint themselves
 * bristle by bristle, the sun drifts with the scroll and, in the hero, a gold filament glints
 * through the ink.
 */
export function InkArtwork({ artwork, className, scrub = false }: { artwork: Artwork; className?: string; /** Let the reader's scroll draw the circuitry. */ scrub?: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const sunLayer = useRef<HTMLCanvasElement>(null);
  const artLayer = useRef<HTMLCanvasElement>(null);
  const brushLayer = useRef<HTMLCanvasElement>(null);
  const threadLayer = useRef<HTMLCanvasElement>(null);
  const played = useRef(false);
  const paused = useContext(EditorialClock)?.paused ?? false;
  const reducedMotion = useReducedMotion() ?? false;
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  const scene = scenes[artwork];

  useEffect(() => {
    const holder = root.current;
    if (!holder) return;
    const colors = palette(dark);
    const moving = !reducedMotion && !paused;
    let start: number | null = played.current || !moving ? -Infinity : null;
    let geometry: Geometry | null = null;
    let visible = false;
    let frame = 0;
    let layout = 0;
    let last = { sun: "", art: -1 };
    let clock = 0;
    let drift = Math.random();
    let hover = 0;
    let hoverTarget = 0;
    let hoverPoint = 0;
    let flow = 0;

    const build = () => {
      layout = 0;
      const width = holder.clientWidth;
      const height = holder.clientHeight;
      if (!width || !height) return;
      const scale = canvasScale(width, height);
      const bounds = holder.getBoundingClientRect();
      const bottom = bounds.bottom + window.scrollY;
      const reach = Math.max(180, Math.min(height * 0.8, bottom - window.innerHeight * 0.4));
      const next: Geometry = { width, height, brushes: [], reach };

      const sunContext = scene.sun && fitCanvas(sunLayer.current, width, height, scale);
      if (scene.sun && sunContext) {
        const { x, y, radius, guide = 0, motion } = scene.sun(width, height);
        const size = Math.ceil(radius * Math.max(1, guide) * 2.7 + 8);
        const sprite = createSurface(size, size, scale);
        drawSun(sprite.context, size / 2, size / 2, radius, colors);
        if (guide) drawDraftingCircle(sprite.context, size / 2, size / 2, radius * guide, colors);
        next.sun = { sprite: sprite.canvas, size, x, y, radius, motion, sky: scene.sky?.(width, height), context: sunContext };
      }

      const artContext = scene.art && fitCanvas(artLayer.current, width, height, scale);
      if (scene.art && artContext) {
        const source = createSurface(width, height, scale);
        scene.art(source.context, { width, height, dark }, colors);
        const origin = scene.origin?.(width, height) ?? [width / 2, height / 2];
        next.art = { source: source.canvas, reveal: createDissolve(width, height, origin, artwork.length * 17), context: artContext };
      }

      const brushContext = scene.brushes && fitCanvas(brushLayer.current, width, height, scale);
      if (scene.brushes && brushContext) {
        next.brushContext = brushContext;
        next.brushes = scene.brushes(width, height).map((spec) => {
          const brush = buildBrush(spec);
          return { brush, drawn: 0, duration: brushDuration(brush) };
        });
      }

      const signalContext = (scene.thread || scene.traces) && fitCanvas(threadLayer.current, width, height, scale);
      if (signalContext) {
        const route = scene.thread && next.brushes[0] ? measureRoute(threadPath(next.brushes[0].brush)) : null;
        const traces = (scene.traces?.(width, height, route) ?? []).map((spec, index) => buildInkTrace(spec, index * 13 + 3));
        next.signal = { context: signalContext, route, traces };
      }

      geometry = next;
      last = { sun: "", art: -1 };
      schedule();
    };

    const sunOffset = (sun: NonNullable<Geometry["sun"]>) => {
      const bounds = holder.getBoundingClientRect();
      const viewport = window.innerHeight;
      if (sun.motion === "rise") {
        if (!moving) return 0;
        const progress = clamp((viewport - bounds.top) / (bounds.height * 1.1));
        return (1 - ease.outCubic(progress)) * sun.radius * 1.7;
      }
      if (!moving) return 0;
      return -(bounds.top + bounds.height / 2 - viewport / 2) * 0.07;
    };

    const paint = (now: number) => {
      frame = 0;
      if (!geometry) return;
      const { width, height } = geometry;
      const elapsed = start === null ? 0 : now - start;
      const delta = clock ? Math.min(64, now - clock) : 16;
      clock = now;
      let busy = false;

      if (geometry.sun) {
        const sun = geometry.sun;
        const grow = ease.outCubic(clamp(elapsed / timing.sun));
        const offset = sunOffset(sun);
        const key = `${grow.toFixed(3)}:${offset.toFixed(1)}`;
        if (key !== last.sun) {
          last.sun = key;
          const { context } = sun;
          context.clearRect(0, 0, width, height);
          context.save();
          if (sun.sky) context.clip(sun.sky);
          context.globalAlpha = grow;
          const size = sun.size * (0.86 + grow * 0.14);
          context.drawImage(sun.sprite, sun.x - size / 2, sun.y + offset - size / 2 + (1 - grow) * 10, size, size);
          context.restore();
        }
        busy ||= grow < 1;
      }

      if (geometry.art) {
        const progress = ease.outCubic(clamp(elapsed / timing.art));
        if (progress !== last.art) {
          last.art = progress;
          const { context, source, reveal } = geometry.art;
          if (progress >= 1) {
            context.clearRect(0, 0, width, height);
            context.drawImage(source, 0, 0, width, height);
          } else reveal(context, source, progress);
        }
        busy ||= progress < 1;
      }

      let brushLead = 0;
      for (const [index, entry] of geometry.brushes.entries()) {
        const progress = ease.inOutSine(clamp((elapsed - timing.brushDelay - index * timing.brushGap) / entry.duration));
        if (index === 0) brushLead = progress;
        const target = Math.round(progress * entry.brush.last);
        if (target > entry.drawn && geometry.brushContext) {
          drawBrush(geometry.brushContext, entry.brush, colors, entry.drawn, target);
          entry.drawn = target;
        }
        busy ||= progress < 1;
      }

      if (geometry.signal) {
        const first = geometry.brushes[0];
        const brushEnd = first ? timing.brushDelay + first.duration : timing.art * 0.5;
        const after = first ? timing.brushDelay + first.duration * 0.55 : 0;
        const reveal = ease.inOutCubic(clamp((elapsed - after) / timing.thread));
        const { context, route, traces } = geometry.signal;
        const tracesStart = route ? after + timing.thread * 0.75 : first ? brushEnd * 0.8 : timing.sun * 0.3;
        const intro = ease.outCubic(clamp((elapsed - tracesStart) / timing.traces));
        let target = scrub ? intro * 0.45 : intro;
        if (scrub && moving) {
          // Once the reader starts scrolling, the scroll draws the rest of the circuit, and undraws it on the way back.
          const read = clamp(window.scrollY / geometry.reach);
          if (read > 0) target = Math.max(target, 0.45 + 0.55 * read);
        }
        flow = moving ? flow + (target - flow) * 0.085 : target;
        if (Math.abs(target - flow) < 0.0005) flow = target;
        const grow = flow;
        busy ||= flow !== target || intro < 1;
        context.clearRect(0, 0, width, height);
        const longest = Math.max(1, ...traces.map((trace) => trace.length));
        const local = traces.map((trace, index) => {
          const start = trace.delay ?? index * 0.09;
          return (grow - start) / (0.22 + 0.6 * trace.length / longest);
        });
        for (const [index, trace] of traces.entries()) drawInkTrace(context, trace, local[index] * 1.3, colors);
        if (moving && traces.length) {
          // Now and then a pulse of current runs out along the finished circuitry.
          for (const [index, trace] of traces.entries()) {
            if (local[index] < 1) continue;
            const cycle = ((now / 1000) * 0.22 + index * 0.53) % 3.2;
            drawCurrent(context, trace, cycle, Math.sin(Math.min(1, cycle) * Math.PI) * 0.75, colors);
            busy = true;
          }
        }
        if (route) drawThread(context, route, Math.min(reveal, brushLead), colors);
        busy ||= grow < 1;
        if (moving && grow >= 1 && traces.length) {
          // Now and then a pulse of current runs out along the inked circuitry.
          for (const [index, trace] of traces.entries()) {
            const cycle = ((now / 1000) * 0.32 + index * 0.37) % 2.6;
            drawCurrent(context, trace, cycle, Math.sin(Math.min(1, cycle) * Math.PI) * 0.85, colors);
          }
          busy = true;
        }
        if (route && moving && reveal >= 1) {
          drift = (drift + delta * 0.000055) % 1;
          const scroll = window.scrollY / Math.max(1, height * 1.6);
          const head = (drift + scroll) % 1;
          drawGlint(context, route, head, Math.sin(head * Math.PI) ** 0.6 * 0.9, colors);
          hover += (hoverTarget - hover) * 0.12;
          drawGlint(context, route, hoverPoint, hover * 0.85, colors, 70);
          busy = true;
        } else if (route) busy ||= reveal < 1;
      }

      if (busy && visible) schedule();
    };

    function schedule() {
      if (!frame) frame = requestAnimationFrame(paint);
    }

    let near = false;
    let queued = false;
    let cancelled = false;
    const request = () => {
      if (!near || queued) return;
      queued = true;
      enqueueBuild(() => {
        queued = false;
        if (!cancelled) build();
      });
    };
    const resizeObserver = new ResizeObserver(request);
    resizeObserver.observe(holder);
    const proximity = new IntersectionObserver(([entry]) => {
      near = entry.isIntersecting;
      request();
    }, { rootMargin: "60% 0px" });
    proximity.observe(holder);

    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && start === null && entry.intersectionRatio >= 0.15) {
        start = performance.now();
        played.current = true;
      }
      if (visible) schedule();
    }, { threshold: [0, 0.15, 0.4] });
    intersection.observe(holder);

    const onScroll = () => {
      if (visible) schedule();
    };
    const onPointer = (event: PointerEvent) => {
      const route = geometry?.signal?.route;
      if (!route || !visible || event.pointerType === "touch") return;
      const bounds = holder.getBoundingClientRect();
      const { distance, progress } = nearestOnRoute(route, event.clientX - bounds.left, event.clientY - bounds.top);
      const reach = 110;
      hoverTarget = distance < reach ? (1 - distance / reach) ** 1.6 : 0;
      if (hoverTarget > 0) hoverPoint = progress;
      schedule();
    };
    const release = () => {
      hoverTarget = 0;
    };

    if (moving) {
      window.addEventListener("scroll", onScroll, { passive: true });
      if (scene.thread) {
        window.addEventListener("pointermove", onPointer, { passive: true });
        document.documentElement.addEventListener("pointerleave", release);
      }
    }

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      cancelAnimationFrame(layout);
      resizeObserver.disconnect();
      proximity.disconnect();
      intersection.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onPointer);
      document.documentElement.removeEventListener("pointerleave", release);
    };
  }, [artwork, dark, paused, reducedMotion, scene, scrub]);

  const layer = "absolute inset-0 block h-full w-full";
  return (
    <div ref={root} data-artwork={artwork} aria-hidden="true" className={cn("pointer-events-none", className)}>
      {scene.sun && <canvas ref={sunLayer} className={layer} />}
      {scene.art && <canvas ref={artLayer} className={layer} />}
      {scene.brushes && <canvas ref={brushLayer} className={layer} />}
      {(scene.thread || scene.traces) && <canvas ref={threadLayer} className={layer} />}
    </div>
  );
}
