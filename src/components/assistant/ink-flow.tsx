"use client";

import { useTheme } from "next-themes";
import { useEffect, useMemo, useRef } from "react";
import {
  buildBrush,
  drawBrush,
  type BrushSpec,
} from "@/components/ink/ink-brush";
import { clamp, ease, palette, type Point } from "@/components/ink/ink-core";
import { useStillMotion } from "@/hooks/use-still-motion";

/** When a stroke starts painting and how long it takes, in milliseconds. */
export type StrokeTiming = { at: number; duration: number };

/** Two travelling sine waves per axis: wavelengths in canvas pixels, speeds in radians a second. */
export type InkWaves = {
  across: [number, number];
  along: [number, number];
  speed: [number, number];
};

type Filament = { points: Point[]; at: number };

const strip = 1;
/** Drawn at twice the strokes' own resolution, so ripples stay crisp on dense screens. */
const res = 2;
const wave = (
  position: number,
  time: number,
  [long, short]: [number, number],
  [slow, fast]: [number, number],
  phase: number,
) =>
  0.62 * Math.sin((position / long) * Math.PI * 2 + time * slow + phase) +
  0.38 * Math.sin((position / short) * Math.PI * 2 - time * fast + phase * 1.7);

/**
 * Sumi-e strokes that float as if the paper were water. The strokes paint themselves into an
 * offscreen canvas the way the page's artworks do; every frame that painting is drawn back in thin
 * strips, rows slid sideways and then columns slid up and down by travelling waves, so the ink
 * ripples smoothly and forever forwards, with no loop to rewind. `amplitude` (canvas pixels) is
 * read every frame, so the caller can swell it without re-rendering. A gold filament with a
 * travelling glint can ride inside the strokes and ripples with them.
 */
export function InkFlow({
  strokes,
  timeline,
  size,
  intro,
  delay,
  tone,
  amplitude,
  waves,
  blur = 0,
  filament,
  active,
}: {
  strokes: BrushSpec[];
  timeline: StrokeTiming[];
  size: number;
  intro: boolean;
  delay: number;
  tone: "red" | "ink";
  amplitude: { current: number };
  waves: InkWaves;
  blur?: number;
  filament?: Filament;
  active?: { current: boolean };
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const played = useRef(false);
  const still = useStillMotion();
  const { resolvedTheme } = useTheme();
  const brushes = useMemo(() => strokes.map(buildBrush), [strokes]);
  const thread = useMemo(() => {
    if (!filament) return null;
    const lengths = [0];
    for (let index = 1; index < filament.points.length; index++) {
      const [ax, ay] = filament.points[index - 1];
      const [bx, by] = filament.points[index];
      lengths.push(lengths[index - 1] + Math.hypot(bx - ax, by - ay));
    }
    return { ...filament, lengths, total: lengths[lengths.length - 1] };
  }, [filament]);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context || !resolvedTheme) return;
    element.width = size * res;
    element.height = size * res;
    context.setTransform(res, 0, 0, res, 0, 0);
    const dark = resolvedTheme === "dark";
    const tones = palette(dark);
    const colors =
      tone === "red"
        ? { ...tones, ink: tones.red, wash: dark ? "#c7705a" : "#cf5b3f" }
        : tones;
    const offscreen = () => {
      const layer = document.createElement("canvas");
      layer.width = size * res;
      layer.height = size * res;
      const layerContext = layer.getContext("2d")!;
      layerContext.setTransform(res, 0, 0, res, 0, 0);
      return [layer, layerContext] as const;
    };
    const [paper, painting] = offscreen();
    const [composite, compositing] = offscreen();
    const [rows, rowing] = offscreen();

    const instant = still || !intro || played.current;
    played.current = true;
    const drawn = brushes.map(() => 0);
    const start = performance.now() + (instant ? -1e6 : delay * 1000);

    /** Strokes the stretch of the filament between two fractions of its length. */
    const traceThread = (
      target: CanvasRenderingContext2D,
      from: number,
      to: number,
    ) => {
      if (!thread) return;
      const a = from * thread.total;
      const b = to * thread.total;
      const at = (index: number, distance: number): Point => {
        const [ax, ay] = thread.points[index - 1];
        const [bx, by] = thread.points[index];
        const span = thread.lengths[index] - thread.lengths[index - 1] || 1;
        const t = (distance - thread.lengths[index - 1]) / span;
        return [ax + (bx - ax) * t, ay + (by - ay) * t];
      };
      target.beginPath();
      let started = false;
      for (let index = 1; index < thread.points.length; index++) {
        if (thread.lengths[index] < a) continue;
        if (thread.lengths[index - 1] > b) break;
        if (!started) {
          target.moveTo(...at(index, Math.max(a, thread.lengths[index - 1])));
          started = true;
        }
        target.lineTo(...at(index, Math.min(b, thread.lengths[index])));
      }
      target.stroke();
    };

    const paint = (now: number) => {
      brushes.forEach((brush, index) => {
        const progress = clamp(
          (now - start - timeline[index].at) / timeline[index].duration,
        );
        const target = Math.round(ease.inOutCubic(progress) * brush.last);
        if (target > drawn[index]) {
          drawBrush(painting, brush, colors, drawn[index], target);
          drawn[index] = target;
        }
      });
    };

    const compose = (now: number) => {
      compositing.clearRect(0, 0, size, size);
      compositing.filter = blur ? `blur(${blur * res}px)` : "none";
      compositing.drawImage(paper, 0, 0, size, size);
      compositing.filter = "none";
      if (!thread) return;
      const since = (now - start) / 1000 - thread.at;
      const reach = instant ? 1 : clamp(since / 0.6);
      if (reach <= 0) return;
      compositing.save();
      compositing.lineCap = "round";
      compositing.lineJoin = "round";
      compositing.strokeStyle = tones.threadLine;
      compositing.globalAlpha = 0.85;
      compositing.lineWidth = 1.8;
      traceThread(compositing, 0, ease.inOutCubic(reach));
      // The glint: a bright bead that runs along the filament now and then, often while greeted.
      if (!still && since > 1.4) {
        const hot = active?.current ?? false;
        const run = hot ? 1 : 1.6;
        const cycle = run + (hot ? 0.2 : 3.6);
        const phase = ((since - 1.4) % cycle) / run;
        if (phase < 1) {
          const head = ease.inOutCubic(phase) * 0.88;
          compositing.globalAlpha = Math.sin(Math.PI * phase);
          compositing.lineWidth = 4.4;
          compositing.shadowColor = tones.threadLine;
          compositing.shadowBlur = 6;
          traceThread(compositing, head, head + 0.12);
        }
      }
      compositing.restore();
    };

    const flow = (now: number) => {
      const time = now / 1000;
      const strength = still ? 0 : amplitude.current;
      context.clearRect(0, 0, size, size);
      if (strength < 0.05) {
        context.drawImage(composite, 0, 0, size, size);
        return;
      }
      // Rows slide sideways, then columns slide up and down: a smooth two-way ripple.
      rowing.clearRect(0, 0, size, size);
      for (let y = 0; y < size; y += strip) {
        const dx = strength * wave(y, time, waves.across, waves.speed, 0);
        rowing.drawImage(
          composite,
          0,
          y * res,
          size * res,
          strip * res,
          dx,
          y,
          size,
          strip,
        );
      }
      for (let x = 0; x < size; x += strip) {
        const dy = strength * wave(x, time, waves.along, waves.speed, 2.3);
        context.drawImage(
          rows,
          x * res,
          0,
          strip * res,
          size * res,
          x,
          dy,
          strip,
          size,
        );
      }
    };

    let request = 0;
    const frame = (now: number) => {
      paint(now);
      compose(now);
      flow(now);
      if (!still) request = requestAnimationFrame(frame);
    };
    if (still) {
      paint(performance.now());
      compose(performance.now());
      flow(performance.now());
    } else request = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(request);
  }, [
    active,
    amplitude,
    blur,
    brushes,
    delay,
    intro,
    resolvedTheme,
    size,
    still,
    thread,
    timeline,
    tone,
    waves,
  ]);

  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      className="absolute inset-0 size-full"
    />
  );
}
