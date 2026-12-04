import { type Palette, type Point, clamp, noise1, resample, roundCorners, turn } from "./ink-core";

/**
 * Circuit traces inked with a fine nib. The line swells with the angle of the nib and pools
 * a little at every bend; each trace ends in a pad that blooms like a drop of ink drying
 * darker at its rim.
 */
export type InkTraceSpec = {
  points: Point[]; weight?: number; pad?: number; via?: number; delay?: number;
  /** Radius of the curve at each corner. */
  round?: number;
  /** How much the line swells where it bends. */
  swell?: number;
  /** How much the nib pools where the line starts; 0 for a trace that carries on from another. */
  landing?: number;
};

const nib = 0.6;
const spacing = 1.5;

export function buildInkTrace(spec: InkTraceSpec, seed: number) {
  const clean = spec.points.filter(([x, y], index, all) =>
    Number.isFinite(x) && Number.isFinite(y) && (index === 0 || Math.hypot(x - all[index - 1][0], y - all[index - 1][1]) > 0.5));
  const points = resample(roundCorners(clean, spec.round ?? 5, Math.max(6, Math.round((spec.round ?? 5) / 1.5))), spacing);
  const last = points.length - 1;
  const weight = spec.weight ?? 1.5;
  const angles = points.map((_, index) => {
    const [ax, ay] = points[Math.max(0, index - 2)];
    const [bx, by] = points[Math.min(last, index + 2)];
    return Math.atan2(by - ay, bx - ax);
  });
  const widths = points.map((_, index) => {
    const bend = Math.abs(Math.sin((angles[Math.min(last, index + 3)] - angles[Math.max(0, index - 3)]) / 2));
    const landing = 1 + Math.max(0, 1 - index / 5) * (spec.landing ?? 0.6);
    const calligraphy = 0.5 + 0.5 * Math.abs(Math.sin(angles[index] - nib));
    return weight * calligraphy * landing * (1 + bend * (spec.swell ?? 0.9)) * (0.85 + noise1(index / 14, seed) * 0.3);
  });
  const left: Point[] = [];
  const right: Point[] = [];
  for (let index = 0; index <= last; index++) {
    const angle = angles[index];
    const half = widths[index] / 2;
    const wobble = (noise1(index / 6, seed + 5) - 0.5) * 0.5;
    const nx = -Math.sin(angle);
    const ny = Math.cos(angle);
    left.push([points[index][0] + nx * (half + wobble), points[index][1] + ny * (half + wobble)]);
    right.push([points[index][0] - nx * (half - wobble), points[index][1] - ny * (half - wobble)]);
  }
  const pad = spec.pad ?? 3;
  const blob = Array.from({ length: 22 }, (_, step) => 1 + (noise1(step / 3 + seed, seed) - 0.5) * 0.34);
  const via = spec.via ? { at: Math.round(last * spec.via), radius: 2 + (seed % 3) * 0.35 } : null;
  return { points, widths, left, right, last, pad, blob, via, delay: spec.delay, length: last * spacing };
}

export type InkTrace = ReturnType<typeof buildInkTrace>;

function outline(context: CanvasRenderingContext2D, trace: InkTrace, to: number, spread = 1) {
  context.beginPath();
  for (let index = 0; index <= to; index++) {
    const [lx, ly] = trace.left[index];
    const [px, py] = trace.points[index];
    context.lineTo(px + (lx - px) * spread, py + (ly - py) * spread);
  }
  for (let index = to; index >= 0; index--) {
    const [rx, ry] = trace.right[index];
    const [px, py] = trace.points[index];
    context.lineTo(px + (rx - px) * spread, py + (ry - py) * spread);
  }
  context.closePath();
}

const backOut = (t: number) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;

function drop(context: CanvasRenderingContext2D, x: number, y: number, radius: number, blob: number[], colors: Palette) {
  context.beginPath();
  for (const [step, scale] of blob.entries()) {
    const angle = (step / blob.length) * turn;
    context.lineTo(x + Math.cos(angle) * radius * scale, y + Math.sin(angle) * radius * scale);
  }
  context.closePath();
  context.fillStyle = colors.ink;
  context.globalAlpha = 0.9;
  context.fill();
  // Pigment drifts to the rim of a drying drop and leaves the centre paler.
  context.globalCompositeOperation = "destination-out";
  context.globalAlpha = 0.62;
  context.beginPath();
  context.arc(x + radius * 0.08, y - radius * 0.06, radius * 0.46, 0, turn);
  context.fill();
  context.globalCompositeOperation = "source-over";
}

/** `progress` runs past 1: the trace is inked up to 1, then its pad blooms. */
export function drawInkTrace(context: CanvasRenderingContext2D, trace: InkTrace, progress: number, colors: Palette) {
  if (progress <= 0) return;
  const inked = clamp(progress);
  const to = Math.max(1, Math.round(inked * trace.last));
  context.save();
  context.fillStyle = colors.ink;
  context.globalAlpha = 0.07;
  outline(context, trace, to, 2.6);
  context.fill();
  context.globalAlpha = 0.86;
  outline(context, trace, to);
  context.fill();

  if (trace.via && to >= trace.via.at) {
    const [x, y] = trace.points[trace.via.at];
    context.globalAlpha = 0.8;
    context.strokeStyle = colors.ink;
    context.lineWidth = 0.9;
    context.beginPath();
    context.arc(x, y, trace.via.radius, 0, turn);
    context.stroke();
  }

  if (inked < 1) {
    // The wet bead at the tip of the nib.
    const [x, y] = trace.points[to];
    context.globalAlpha = 0.92;
    context.beginPath();
    context.arc(x, y, trace.widths[to] * 0.85, 0, turn);
    context.fill();
  } else {
    const bloom = clamp((progress - 1) / 0.3);
    const [x, y] = trace.points[trace.last];
    if (bloom > 0) drop(context, x, y, trace.pad * backOut(bloom), trace.blob, colors);
  }
  context.restore();
}

/** A gold pulse of current running along an inked trace. */
export function drawCurrent(context: CanvasRenderingContext2D, trace: InkTrace, head: number, strength: number, colors: Palette) {
  if (strength < 0.02 || head <= 0 || head >= 1) return;
  const tip = Math.round(head * trace.last);
  const tail = Math.max(0, tip - Math.round(34 / spacing));
  context.save();
  context.lineCap = "round";
  for (let index = tail; index < tip; index++) {
    const fade = (index - tail) / Math.max(1, tip - tail);
    context.globalAlpha = strength * fade;
    context.strokeStyle = colors.gold;
    context.lineWidth = 1.1 + fade * 0.6;
    context.beginPath();
    context.moveTo(trace.points[index][0], trace.points[index][1]);
    context.lineTo(trace.points[index + 1][0], trace.points[index + 1][1]);
    context.stroke();
  }
  const [x, y] = trace.points[tip];
  const halo = context.createRadialGradient(x, y, 0, x, y, 9);
  halo.addColorStop(0, colors.gold);
  halo.addColorStop(1, "transparent");
  context.globalAlpha = strength * 0.7;
  context.fillStyle = halo;
  context.fillRect(x - 9, y - 9, 18, 18);
  context.restore();
}

/**
 * A bus of parallel traces leaving `origin`: they run out, take a 45° bend together at a
 * constant pitch, then end on staggered pads, as on a hand-routed board.
 */
export function bus(origin: Point, options: { side: 1 | -1; lanes: number; pitch: number; run: number; drop: number; tail: number; stagger?: number; weight?: number }): InkTraceSpec[] {
  const { side, lanes, pitch, run, drop, tail, stagger = pitch * 2.2, weight } = options;
  const [x0, y0] = origin;
  const fall = Math.sign(drop) || 1;
  return Array.from({ length: lanes }, (_, lane) => {
    const y = y0 + lane * pitch;
    const corner = x0 + side * run - side * fall * lane * pitch * 0.414;
    const bend = corner + side * Math.abs(drop);
    const end = bend + side * (tail - lane * stagger);
    return {
      points: [[x0, y], [corner, y], [bend, y + drop], [end, y + drop]],
      weight,
      pad: lane % 2 ? 2.6 : 3.4,
      via: lane === Math.floor(lanes / 2) ? 0.82 : undefined,
    };
  });
}

/** A route made of compass moves: [direction in degrees (0 = east, 90 = south), length]. */
export function walk(start: Point, moves: [number, number][]) {
  const points: Point[] = [start];
  for (const [direction, length] of moves) {
    const [x, y] = points[points.length - 1];
    const angle = (direction * Math.PI) / 180;
    points.push([x + Math.cos(angle) * length, y + Math.sin(angle) * length]);
  }
  return points;
}

function offsetLane(points: Point[], offset: number): Point[] {
  const normals = points.slice(1).map(([x, y], index): Point => {
    const dx = x - points[index][0];
    const dy = y - points[index][1];
    const size = Math.hypot(dx, dy) || 1;
    return [-dy / size, dx / size];
  });
  return points.map(([x, y], index) => {
    const before = normals[Math.max(0, index - 1)];
    const after = normals[Math.min(normals.length - 1, index)];
    const miter = Math.max(0.6, 1 + before[0] * after[0] + before[1] * after[1]);
    return [x + (before[0] + after[0]) * offset / miter, y + (before[1] + after[1]) * offset / miter];
  });
}

function trimEnd(points: Point[], amount: number) {
  const out = [...points];
  let left = amount;
  while (left > 0 && out.length > 2) {
    const [ax, ay] = out[out.length - 2];
    const [bx, by] = out[out.length - 1];
    const size = Math.hypot(bx - ax, by - ay);
    if (size > left + 4) {
      out[out.length - 1] = [bx - (bx - ax) * left / size, by - (by - ay) * left / size];
      break;
    }
    out.pop();
    left -= size;
  }
  return out;
}

/** A harness of parallel lanes along a route; the outer lanes stop short on staggered pads. */
export function harness(route: Point[], options: { lanes: number; pitch: number; stagger?: number; delay?: number; weight?: number; round?: number; swell?: number; landing?: number }): InkTraceSpec[] {
  const { lanes, pitch, stagger = pitch * 3, delay = 0, weight, round, swell, landing } = options;
  const middle = (lanes - 1) / 2;
  return Array.from({ length: lanes }, (_, lane) => ({
    points: trimEnd(offsetLane(route, (lane - middle) * pitch), Math.abs(lane - middle) * stagger * 2 + (lane < middle ? stagger : 0)),
    weight,
    pad: lane === Math.round(middle) ? 4 : 3.1,
    via: lanes > 1 && lane === 0 ? 0.7 : undefined,
    delay: delay + lane * 0.025,
    // Outer lanes take a wider curve, so the bundle bends as one.
    round: round === undefined ? undefined : round + (lane - middle) * pitch,
    swell,
    landing,
  }));
}
