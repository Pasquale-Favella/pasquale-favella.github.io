import type { BrushSpec } from "./ink-brush";
import { type Frame, type Palette, type Point, noise1, randomFrom, resample, smoothstep, trace, turn } from "./ink-core";
import { type InkTraceSpec, walk } from "./ink-circuit";
import type { Route } from "./ink-thread";

export type Artwork = "hero" | "strata" | "marbling" | "archive" | "panorama";

type Sun = { x: number; y: number; radius: number; guide?: number; motion: "drift" | "rise" };

type Scene = {
  sun?: (w: number, h: number) => Sun;
  /** Area the sun may show through, e.g. the sky above a ridge. */
  sky?: (w: number, h: number) => Path2D;
  art?: (context: CanvasRenderingContext2D, frame: Frame, colors: Palette) => void;
  /** Where the paper starts soaking up the ink. */
  origin?: (w: number, h: number) => Point;
  brushes?: (w: number, h: number) => BrushSpec[];
  /** A gold filament runs through the first brush stroke. */
  thread?: boolean;
  /** Circuit traces that grow out of the ink once it has settled. */
  traces?: (w: number, h: number, thread: Route | null) => InkTraceSpec[];
};

/* ---------------------------------------------------------------- primitives */

export function drawSun(context: CanvasRenderingContext2D, x: number, y: number, radius: number, colors: Palette) {
  const random = randomFrom(43);
  context.save();
  context.beginPath();
  context.arc(x, y, radius, 0, turn);
  context.clip();
  const pigment = context.createLinearGradient(x, y - radius, x, y + radius);
  pigment.addColorStop(0, colors.red);
  pigment.addColorStop(1, colors.copper);
  context.fillStyle = pigment;
  context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  context.globalCompositeOperation = "destination-out";
  for (let fleck = 0; fleck < radius * 38; fleck++) {
    context.globalAlpha = random() * 0.58;
    context.fillRect(x + (random() * 2 - 1) * radius, y + (random() * 2 - 1) * radius, 0.45 + random() ** 5 * 4, 0.45 + random() * 1.5);
  }
  context.restore();
}

export function drawDraftingCircle(context: CanvasRenderingContext2D, x: number, y: number, radius: number, colors: Palette, alpha = 0.34) {
  context.save();
  context.strokeStyle = colors.guide;
  context.lineWidth = 0.7;
  context.globalAlpha = alpha;
  context.beginPath();
  context.arc(x, y, radius, 0, turn);
  context.stroke();
  context.setLineDash([2, 4]);
  trace(context, [[x - radius * 1.25, y], [x + radius * 1.25, y]]);
  context.stroke();
  trace(context, [[x, y - radius * 1.25], [x, y + radius * 1.25]]);
  context.stroke();
  context.restore();
}

function registration(context: CanvasRenderingContext2D, x: number, y: number, size: number, colors: Palette) {
  context.save();
  context.strokeStyle = colors.guide;
  context.globalAlpha = 0.42;
  context.lineWidth = 0.7;
  trace(context, [[x - size, y], [x + size, y]]);
  context.stroke();
  trace(context, [[x, y - size], [x, y + size]]);
  context.stroke();
  context.restore();
}

/** Fades a drawing out towards the edges of its plate, inside an ellipse that fills the plate. */
function vignette(context: CanvasRenderingContext2D, w: number, h: number, inner: number) {
  context.save();
  context.globalCompositeOperation = "destination-in";
  context.translate(w / 2, h / 2);
  context.scale(w / 2, h / 2);
  const edge = context.createRadialGradient(0, 0, inner, 0, 0, 1);
  edge.addColorStop(0, "black");
  edge.addColorStop(1, "transparent");
  context.fillStyle = edge;
  context.fillRect(-1, -1, 2, 2);
  context.restore();
}

/** A line drawn with a fine brush: its weight swells and it lifts off the paper now and then. */
function inkLine(context: CanvasRenderingContext2D, points: Point[], color: string, width: number, alpha: number, seed: number, breaks = 0.16) {
  context.save();
  context.lineCap = "round";
  context.strokeStyle = color;
  const chunk = 5;
  for (let start = 0; start < points.length - 1; start += chunk) {
    const lift = noise1(start / 22, seed);
    if (lift < breaks) continue;
    context.globalAlpha = alpha * (0.55 + lift * 0.45);
    context.lineWidth = width * (0.45 + noise1(start / 9, seed + 3) * 1.1);
    trace(context, points.slice(start, start + chunk + 1));
    context.stroke();
  }
  context.restore();
}

/* ---------------------------------------------------------------- ridges */

const vesuvius: Point[] = [
  [0, 0.78], [0.08, 0.76], [0.16, 0.62], [0.22, 0.68], [0.29, 0.58], [0.36, 0.67],
  [0.45, 0.71], [0.53, 0.63], [0.59, 0.56], [0.65, 0.42], [0.72, 0.31],
  [0.75, 0.33], [0.77, 0.38], [0.81, 0.32], [0.85, 0.44], [0.93, 0.59], [1, 0.66],
];

const ridgeCache = new Map<string, Point[]>();

function ridgeLine(w: number, h: number, profile: Point[], seed: number) {
  const key = `${w}:${h}:${seed}:${profile.length}`;
  const cached = ridgeCache.get(key);
  if (cached) return cached;
  const random = randomFrom(seed);
  const ridge: Point[] = [[0, profile[0][1] * h]];
  for (let index = 1; index < profile.length; index++) {
    const [ax, ay] = profile[index - 1];
    const [x, y] = profile[index];
    for (let step = 1; step <= 18; step++) {
      const t = step / 18;
      const grit = (random() - 0.5) * Math.sin(t * Math.PI) * 0.052;
      ridge.push([(ax + (x - ax) * t) * w, (ay + (y - ay) * t + grit) * h]);
    }
  }
  ridgeCache.set(key, ridge);
  return ridge;
}

/** The skyline of the footer panorama, in the panorama's own pixels. */
export const panoramaSkyline = (w: number, h: number) => ridgeLine(w, h, vesuvius, 120);

function skyAbove(ridge: Point[], w: number) {
  const sky = new Path2D();
  sky.moveTo(0, -w);
  for (const [x, y] of ridge) sky.lineTo(x, y);
  sky.lineTo(w, -w);
  sky.closePath();
  return sky;
}

type RidgeOptions = { depth?: number; alpha?: number; bands?: number; flecks?: number; seed?: number };

/** The hatched ink ridge: a wash, dozens of dry-brush contour bands and a dusting of pigment. */
function drawRidge(context: CanvasRenderingContext2D, { width: w, height: h }: Frame, colors: Palette, ridge: Point[], options: RidgeOptions = {}) {
  const { depth: reach = 0.54, alpha = 1, bands = 53, seed = 120 } = options;
  // Keep the same density of pigment at any size instead of a fixed count.
  const flecks = Math.round((options.flecks ?? 8100) * Math.min(1, w / 1440) * (options.flecks ? 2.2 : 1));
  const random = randomFrom(seed + 7);
  const wash = context.createLinearGradient(0, h * 0.26, 0, h);
  wash.addColorStop(0, colors.ink);
  wash.addColorStop(0.38, colors.wash);
  wash.addColorStop(1, "transparent");
  context.save();
  trace(context, ridge);
  context.lineTo(w, h);
  context.lineTo(0, h);
  context.closePath();
  context.clip();
  context.fillStyle = wash;
  context.globalAlpha = 0.42 * alpha;
  context.fillRect(0, 0, w, h);
  for (let band = 0; band < bands; band++) {
    const depth = band / (bands - 1);
    context.strokeStyle = band % 4 === 0 ? colors.wash : colors.ink;
    context.lineWidth = 0.45 + random() * 1.4;
    context.globalAlpha = (1 - depth) ** 1.35 * (0.12 + random() * 0.61) * alpha;
    const phase = random() * turn;
    context.beginPath();
    for (const [index, [x, y]] of ridge.entries()) {
      const grain = Math.sin(x * 0.043 + phase) * 7 * depth + Math.sin(x * 0.087 + depth * 9) * 4;
      const offset = depth * h * (reach * 0.76 + Math.sin(x / w * 9 + phase) * 0.09);
      if ((index + band) % 13 === 0 && random() > 0.29) context.moveTo(x, y + offset + grain);
      else context.lineTo(x, y + offset + grain);
    }
    context.stroke();
  }
  for (let fleck = 0; fleck < flecks; fleck++) {
    const [x, ridgeY] = ridge[Math.floor(random() * ridge.length)];
    const depth = random() ** 1.7;
    const y = ridgeY + depth * h * reach;
    context.fillStyle = random() > 0.34 ? colors.ink : colors.wash;
    context.globalAlpha = (1 - depth) * random() * 0.63 * alpha;
    context.fillRect(x + (random() - 0.5) * 9, y, 0.45 + random() ** 3 * 3, 0.45 + random() ** 2 * 1.7);
  }
  context.restore();
}

/* ---------------------------------------------------------------- seigaiha sea */

type Scale = { cx: number; cy: number; radius: number; row: number; signal: number };
type SeaOptions = { top: number; radius: number; from: number; to: number };

const seaCache = new Map<string, Scale[]>();

/**
 * Seigaiha, the wave crests of the old patterns, in perspective: the rows swell towards the
 * viewer and, across the plate (between from and to), the brushed arcs straighten into octilinear circuitry.
 */
function seaScales(w: number, h: number, { top, radius: start, from, to }: SeaOptions) {
  const key = [w, h, top, start, from, to].join(":");
  const cached = seaCache.get(key);
  if (cached) return cached;
  const scales: Scale[] = [];
  let radius = h * start;
  let y = h * top;
  for (let row = 0; y - radius < h; row++) {
    const offset = row % 2 ? radius : 0;
    for (let x = -offset; x < w + radius * 2; x += radius * 2) {
      scales.push({ cx: x, cy: y, radius, row, signal: smoothstep(from, to, x / w) });
    }
    y += radius * 0.56;
    radius *= 1.11;
  }
  seaCache.set(key, scales);
  return scales;
}

/** A point on a crest: a true arc in the brushed waves, an octagon (45° routing) in the circuit. */
function crestPoint({ cx, cy, signal }: Scale, radius: number, angle: number): Point {
  const sector = Math.PI / 4;
  const octagon = radius / Math.cos(angle - Math.round(angle / sector) * sector);
  const reach = radius + (octagon - radius) * signal;
  return [cx + Math.cos(angle) * reach, cy + Math.sin(angle) * reach];
}

function crest(scale: Scale, radius: number, steps = 56) {
  return Array.from({ length: steps + 1 }, (_, step) => crestPoint(scale, radius, Math.PI + (step / steps) * Math.PI));
}

function drawSea(context: CanvasRenderingContext2D, scales: Scale[], colors: Palette, weight = 1) {
  const rows = scales[scales.length - 1].row + 1;
  for (const [index, scale] of scales.entries()) {
    const near = scale.row / Math.max(1, rows - 1);
    // Each crest hides the ones behind it.
    context.save();
    context.globalCompositeOperation = "destination-out";
    trace(context, crest(scale, scale.radius));
    context.closePath();
    context.fill();
    context.restore();
    const arcs = 5;
    for (let arc = 0; arc < arcs; arc++) {
      const radius = scale.radius * (1 - arc * 0.17);
      inkLine(context, crest(scale, radius), arc === arcs - 1 ? colors.wash : colors.ink, 0.7 * weight * (0.75 + near * 0.6),
        (0.2 + near * 0.5) * (1 - arc * 0.1), index * 7 + arc, 0.2 * (1 - scale.signal));
    }
    if (scale.signal > 0.7) {
      // Where the crest has become a trace, its ends land on vias.
      context.save();
      context.strokeStyle = colors.ink;
      context.globalAlpha = (scale.signal - 0.7) * 2 * (0.3 + near * 0.4);
      context.lineWidth = 0.8;
      for (const end of [crestPoint(scale, scale.radius, Math.PI), crestPoint(scale, scale.radius, turn)]) {
        context.beginPath();
        context.arc(end[0], end[1], 1.4 + near, 0, turn);
        context.stroke();
      }
      context.restore();
    }
  }
}

/* ---------------------------------------------------------------- isometric strata */

type Plate = { cx: number; cy: number; a: number; t: number };

/**
 * Three boards of a system in an exploded isometric view: each one sits a step off the one
 * beneath it, the way a cabinetmaker draws a joint pulled apart.
 */
function strataPlates(w: number, h: number): Plate[] {
  const a = Math.min(w * 0.3, h * 0.4);
  const gap = h * 0.17;
  const t = Math.max(3, a * 0.055);
  return [0, 1, 2].map((layer) => ({ cx: w * 0.45 + (1 - layer) * a * 0.2, cy: h * 0.3 + layer * gap, a, t }));
}

/** Isometric (2:1) coordinates on a plate: u and v run from -1 to 1 along its edges. */
const iso = ({ cx, cy, a }: Plate, u: number, v: number, drop = 0): Point => [cx + (u - v) * a / 2, cy + (u + v) * a / 4 + drop];

function fillPath(context: CanvasRenderingContext2D, points: Point[]) {
  trace(context, points);
  context.closePath();
  context.fill();
}

/** A board painted in ink: a wash pooling towards the front, wood grain flowing round a knot, a dusting of pigment. */
function drawPlate(context: CanvasRenderingContext2D, plate: Plate, layer: number, colors: Palette) {
  const { t, a } = plate;
  const random = randomFrom(600 + layer * 37);
  const [north, east, south, west] = [iso(plate, -1, -1), iso(plate, 1, -1), iso(plate, 1, 1), iso(plate, -1, 1)];
  const below = ([x, y]: Point): Point => [x, y + t];
  const face = [north, east, south, west];

  context.save();
  context.globalCompositeOperation = "destination-out";
  fillPath(context, [north, east, below(east), below(south), below(west), west]);
  context.restore();

  context.save();
  const side = context.createLinearGradient(0, south[1] - t, 0, south[1] + t * 2);
  side.addColorStop(0, colors.ink);
  side.addColorStop(1, colors.wash);
  context.fillStyle = side;
  context.globalAlpha = 0.42;
  fillPath(context, [west, south, below(south), below(west)]);
  context.globalAlpha = 0.7;
  fillPath(context, [south, east, below(east), below(south)]);
  trace(context, face);
  context.closePath();
  context.clip();
  const wash = context.createLinearGradient(0, north[1], 0, south[1]);
  wash.addColorStop(0, "transparent");
  wash.addColorStop(0.6, colors.wash);
  wash.addColorStop(1, colors.ink);
  context.fillStyle = wash;
  context.globalAlpha = 0.12 + layer * 0.04;
  context.fillRect(west[0], north[1], a * 2, a);

  // The grain runs across the grain of the board beneath it, like the plies of a panel, and parts round a knot.
  const along = (s: number, k: number) => (layer === 1 ? iso(plate, s, k) : iso(plate, k, s));
  const knot = { s: -0.25 + layer * 0.3, k: 0.15 - layer * 0.25, r: 0.17 };
  const lines = 34;
  const inlay = layer === 0 ? 21 : -1;
  for (let line = 0; line < lines; line++) {
    const k0 = -1 + (line + 0.5) / lines * 2;
    const phase = random() * turn;
    const points: Point[] = [];
    for (let step = 0; step <= 64; step++) {
      const s = -1 + step / 32;
      const ds = s - knot.s;
      const dk = k0 - knot.k;
      const push = knot.r * knot.r / (ds * ds * 0.6 + dk * dk + knot.r * knot.r * 0.4);
      const k = k0 + Math.sign(dk || 1) * push * 0.075 + Math.sin(s * 2.6 + phase) * 0.012 + (noise1(s * 6, line) - 0.5) * 0.012;
      if (k > -1 && k < 1) points.push(along(s, k));
    }
    if (points.length < 2) continue;
    const front = (k0 + 1) / 2;
    const red = line === inlay;
    inkLine(context, points, red ? colors.red : line % 5 === 0 ? colors.wash : colors.ink, red ? 1.4 : 0.5 + random() * 1.1,
      red ? 0.9 : (0.08 + front * 0.32) * (0.4 + random() * 0.6), 700 + layer * 60 + line, red ? 0.04 : 0.3);
  }
  // The knot itself: a few tight rings of darker ink.
  const [kx, ky] = along(knot.s, knot.k);
  for (let ring = 0; ring < 4; ring++) {
    const radius = a * knot.r * (0.12 + ring * 0.09);
    const points = Array.from({ length: 41 }, (_, step): Point => {
      const angle = (step / 40) * turn;
      const wobble = 1 + (noise1(step / 5, ring + layer * 9) - 0.5) * 0.3;
      return [kx + Math.cos(angle) * radius * 1.6 * wobble, ky + Math.sin(angle) * radius * 0.8 * wobble];
    });
    inkLine(context, points, colors.ink, 0.8, 0.5 - ring * 0.08, 900 + layer * 10 + ring, 0.12);
  }
  for (let fleck = 0; fleck < a * a * 0.04; fleck++) {
    const u = random() * 2 - 1;
    const v = random() * 2 - 1;
    const [x, y] = iso(plate, u, v);
    context.fillStyle = random() > 0.35 ? colors.ink : colors.wash;
    context.globalAlpha = ((u + v + 2) / 4) ** 2.2 * random() * 0.6;
    context.fillRect(x, y, 0.45 + random() ** 3 * 2.6, 0.45 + random() ** 2 * 1.4);
  }
  context.restore();

  // The far rim dissolves into the paper; the front one is drawn with a loaded brush.
  inkLine(context, [west, north, east], colors.ink, 0.7, 0.3, 400 + layer, 0.32);
  inkLine(context, [west, south, east], colors.ink, 1.4, 0.88, 410 + layer, 0.06);
  inkLine(context, [below(west), below(south), below(east)], colors.ink, 1, 0.65, 420 + layer, 0.14);
}

/** A drafting dimension: a fine line with ticks at its ends. */
function dimension(context: CanvasRenderingContext2D, from: Point, to: Point, colors: Palette) {
  const angle = Math.atan2(to[1] - from[1], to[0] - from[0]) + Math.PI / 4;
  context.save();
  context.strokeStyle = colors.guide;
  context.globalAlpha = 0.5;
  context.lineWidth = 0.7;
  trace(context, [from, to]);
  context.stroke();
  for (const [x, y] of [from, to]) {
    trace(context, [[x - Math.cos(angle) * 4, y - Math.sin(angle) * 4], [x + Math.cos(angle) * 4, y + Math.sin(angle) * 4]]);
    context.stroke();
  }
  context.restore();
}

function drawStrata(context: CanvasRenderingContext2D, { width: w, height: h }: Frame, colors: Palette) {
  const plates = strataPlates(w, h);
  const last = plates[plates.length - 1];
  // The stack casts a soft pool of ink on the paper below it.
  context.save();
  const [gx, gy] = iso(last, 0.15, 0.15, last.t + last.a * 0.3);
  context.translate(gx, gy);
  context.scale(1, 0.32);
  const pool = context.createRadialGradient(0, 0, 0, 0, 0, last.a * 1.05);
  pool.addColorStop(0, colors.wash);
  pool.addColorStop(1, "transparent");
  context.fillStyle = pool;
  context.globalAlpha = 0.26;
  context.beginPath();
  context.arc(0, 0, last.a * 1.05, 0, turn);
  context.fill();
  context.restore();

  // Leaders from the west corner of every board meet a dimension line at the left of the stack.
  const ruleX = Math.min(...plates.map((plate) => iso(plate, -1, 1)[0])) - Math.max(18, w * 0.03);
  context.save();
  context.strokeStyle = colors.guide;
  context.globalAlpha = 0.34;
  context.lineWidth = 0.7;
  context.setLineDash([2, 4]);
  for (const plate of plates) {
    const [x, y] = iso(plate, -1, 1);
    trace(context, [[ruleX - 6, y], [x - 4, y]]);
    context.stroke();
  }
  context.restore();
  for (let layer = 0; layer < plates.length - 1; layer++) {
    dimension(context, [ruleX, iso(plates[layer], -1, 1)[1]], [ruleX, iso(plates[layer + 1], -1, 1)[1]], colors);
  }

  for (let layer = plates.length - 1; layer >= 0; layer--) drawPlate(context, plates[layer], layer, colors);

  // The width of the top board, dimensioned along its far edge.
  const top = plates[0];
  // Offset along the outward normal of the far edge, with short leaders back to its corners.
  const lift = Math.max(10, top.a * 0.07);
  const [ox, oy] = [lift * 0.447, -lift * 0.894];
  const [nx, ny] = iso(top, -1, -1);
  const [ex, ey] = iso(top, 1, -1);
  context.save();
  context.strokeStyle = colors.guide;
  context.globalAlpha = 0.34;
  context.lineWidth = 0.7;
  context.setLineDash([2, 3]);
  for (const [x, y] of [[nx, ny], [ex, ey]]) {
    trace(context, [[x + ox * 0.25, y + oy * 0.25], [x + ox * 1.3, y + oy * 1.3]]);
    context.stroke();
  }
  context.restore();
  dimension(context, [nx + ox, ny + oy], [ex + ox, ey + oy], colors);
  // Each board is called out with the number of the project it stands for.
  const size = Math.max(10, Math.min(13, w * 0.017));
  plates.forEach((plate, layer) => {
    const [x, y] = iso(plate, 1, -1);
    const end = x + Math.max(22, w * 0.05);
    context.save();
    context.strokeStyle = colors.guide;
    context.globalAlpha = 0.45;
    context.lineWidth = 0.7;
    context.setLineDash([2, 3]);
    trace(context, [[x + 6, y], [end, y]]);
    context.stroke();
    context.setLineDash([]);
    context.globalAlpha = layer === 0 ? 0.95 : 0.7;
    context.fillStyle = layer === 0 ? colors.red : colors.guide;
    context.font = "600 " + size + "px ui-sans-serif, system-ui, sans-serif";
    context.textBaseline = "middle";
    context.fillText(String(layer + 1).padStart(2, "0"), end + 6, y);
    context.restore();
  });
  registration(context, w * 0.08, h * 0.08, 6, colors);
  registration(context, w * 0.92, h * 0.92, 6, colors);
}

/* ---------------------------------------------------------------- suminagashi */

const marbleCache = new Map<string, { rings: Point[][]; centre: number }[]>();

/**
 * Suminagashi, ink floated on water: drops of ink and clear water fall in turn on a few points,
 * each one pushing the rings already afloat outwards; then a stylus is drawn through the bath.
 */
function marble(w: number, h: number) {
  const key = w + ":" + h;
  const cached = marbleCache.get(key);
  if (cached) return cached;
  const unit = Math.min(w, h);
  const centres: Point[] = [[w * 0.27, h * 0.5], [w * 0.62, h * 0.34], [w * 0.47, h * 0.8], [w * 0.84, h * 0.68]];
  const counts = [18, 16, 12, 10];
  const drop = unit * 0.1;
  const rings: { points: Point[]; centre: number }[] = [];
  const closed = (points: Point[]) => resample([...points, points[0]], 2.5).slice(0, -1);
  for (let round = 0; round < Math.max(...counts); round++) {
    for (const [index, [cx, cy]] of centres.entries()) {
      if (round >= counts[index]) continue;
      const radius = drop * (index > 1 ? 0.85 : 1);
      for (const ring of rings) {
        ring.points = closed(ring.points.map(([x, y]): Point => {
          const dx = x - cx;
          const dy = y - cy;
          const grow = Math.sqrt(1 + radius * radius / Math.max(1e-6, dx * dx + dy * dy));
          return [cx + dx * grow, cy + dy * grow];
        }));
      }
      const steps = Math.max(28, Math.round(turn * radius / 2.5));
      rings.push({ centre: index, points: Array.from({ length: steps }, (_, step): Point => [cx + Math.cos(step / steps * turn) * radius, cy + Math.sin(step / steps * turn) * radius]) });
    }
  }
  // The stylus: a swirl through the middle of the bath, then two strokes across it.
  const [vx, vy] = [w * 0.5, h * 0.46];
  const sigma = unit * 0.55;
  const tines = [{ y: h * 0.62, shift: w * 0.16, width: h * 0.05 }, { y: h * 0.3, shift: -w * 0.1, width: h * 0.04 }];
  const result = rings.map(({ points, centre }) => ({
    centre,
    rings: [closed(points.map(([x, y]): Point => {
      const dx = x - vx;
      const dy = y - vy;
      const angle = 1.1 * Math.exp(-(dx * dx + dy * dy) / (sigma * sigma));
      let px = vx + dx * Math.cos(angle) - dy * Math.sin(angle);
      const py = vy + dx * Math.sin(angle) + dy * Math.cos(angle);
      for (const tine of tines) px += tine.shift * tine.width / (Math.abs(py - tine.y) + tine.width);
      return [px, py];
    }))],
  }));
  marbleCache.set(key, result);
  return result;
}

function drawMarbling(context: CanvasRenderingContext2D, { width: w, height: h }: Frame, colors: Palette) {
  const floats = marble(w, h);
  const seen = [0, 0, 0, 0];
  for (const [index, { centre, rings: [ring] }] of floats.entries()) {
    // Rings are listed oldest first: the oldest have been pushed furthest out.
    const order = seen[centre]++;
    if (order % 2 === 0) {
      context.save();
      context.fillStyle = colors.wash;
      context.globalAlpha = 0.012;
      fillPath(context, ring);
      context.restore();
    }
    const red = centre === 0 && order === 5;
    const strong = order % 3 === 0;
    inkLine(context, [...ring, ring[0]], red ? colors.red : order % 4 === 1 ? colors.wash : colors.ink,
      red ? 1.6 : strong ? 1.25 : 0.7, red ? 0.9 : strong ? 0.62 : 0.34, 500 + index, red ? 0.04 : 0.12);
  }
  // The bath ends softly: the paper only lifted the middle of the floating ink.
  vignette(context, w, h, 0.55);
  registration(context, w * 0.9, h * 0.12, 6, colors);
  registration(context, w * 0.07, h * 0.86, 6, colors);
}

/* ---------------------------------------------------------------- scenes */

export const tall = (w: number, h: number) => w / h < 1.25;

type Network = { sun: [number, number, number]; ring: number; routes: { route: Point[]; lanes: number; pitch: number; stagger?: number; delay: number }[] };

/** The hero circuit: traces leave a ring of vias around the sun and run out to the edges of the plate. */
export function heroNetwork(w: number, h: number): Network {
  if (tall(w, h)) {
    const [cx, cy, radius] = [w * 0.62, h * 0.28, w * 0.075];
    const ring = radius * 1.75;
    const at = (degrees: number): Point => [cx + Math.cos(degrees * Math.PI / 180) * ring, cy + Math.sin(degrees * Math.PI / 180) * ring];
    const trunk = walk(at(100), [[90, h * 0.14], [135, w * 0.1], [90, h * 0.2], [45, w * 0.06]]);
    trunk.push([trunk[trunk.length - 1][0], h * 0.99]);
    const north = walk(at(-45), [[-45, w * 0.09]]);
    north.push([north[1][0], -12]);
    const northWest = walk(at(-135), [[-135, w * 0.07]]);
    northWest.push([northWest[1][0], -12]);
    return {
      sun: [cx, cy, radius], ring,
      routes: [
        { route: trunk, lanes: 3, pitch: 6, stagger: 22, delay: 0 },
        { route: north, lanes: 2, pitch: 6, delay: 0.05 },
        { route: walk(at(180), [[180, w * 0.1], [135, w * 0.06], [180, w * 0.08]]), lanes: 3, pitch: 6, stagger: 12, delay: 0.12 },
        { route: walk(at(45), [[45, w * 0.06], [0, w * 0.09]]), lanes: 2, pitch: 6, stagger: 12, delay: 0.2 },
        { route: northWest, lanes: 1, pitch: 0, delay: 0.28 },
      ],
    };
  }
  // On phones the plate spans the screen under the headline, so the sun sits in the middle.
  const [cx, cy, radius] = [w * (w > 720 ? 0.7 : 0.5), h * 0.4, h * 0.1];
  /** The west runs shrink with the room left of the sun. */
  const west = cx / (w * 0.7);
  const ring = radius * 1.75;
  const at = (degrees: number): Point => [cx + Math.cos(degrees * Math.PI / 180) * ring, cy + Math.sin(degrees * Math.PI / 180) * ring];
  // The sun sits on the right. Through the west gap of the ensō the circuitry reaches back across the
  // stage towards the name; through the east gap the bus leaves and drops off the edge, where the
  // story thread carries it on down the page.
  const [sx, sy] = at(0);
  // The plate bleeds off the right edge of the page, so the drop lands in the margin, on the story thread's rail.
  const drop = w - Math.max(10, w * 0.025);
  const turnAt = drop - w * 0.1;
  const trunk: Point[] = [[sx, sy], [turnAt, sy], [drop, sy + drop - turnAt], [drop, h + 12]];
  return {
    sun: [cx, cy, radius], ring,
    routes: [
      // Two lanes at the story thread's own pitch, so the bus runs on into it without a seam.
      { route: trunk, lanes: 2, pitch: 6, stagger: 0, delay: 0 },
      { route: walk(at(180), [[180, w * 0.44 * west]]), lanes: 3, pitch: 8, stagger: 22, delay: 0.04 },
      { route: walk(at(194), [[180, w * 0.05], [225, h * 0.11], [180, w * 0.24 * west]]), lanes: 2, pitch: 7, stagger: 14, delay: 0.12 },
      { route: walk(at(166), [[180, w * 0.07], [135, h * 0.15], [180, w * 0.2 * west]]), lanes: 2, pitch: 7, stagger: 14, delay: 0.18 },
      { route: walk(at(-14), [[0, w * 0.035], [-45, h * 0.09], [0, w * 0.2]]), lanes: 2, pitch: 7, stagger: 10, delay: 0.1 },
    ],
  };
}

/** The sea under the hero: brushed waves towards the name, circuitry under the sun. */
const heroSea = (w: number, h: number) => seaScales(w, h, { top: 0.7, radius: 0.04, from: 0.3, to: 0.78 });

/** Where the hero's main trace leaves the plate: the story thread picks up from here. */
export const heroTail = (w: number, h: number) => heroNetwork(w, h).routes[0].route.at(-1)!;


const ridgeScene = (seed: number, profile: Point[], sunAt: [number, number], motion: Sun["motion"]): Scene => ({
  sun: (w, h) => {
    const radius = Math.min(w * 0.075, h * 0.24);
    return { x: w * sunAt[0], y: h * sunAt[1], radius, guide: 1.37, motion };
  },
  sky: (w, h) => skyAbove(ridgeLine(w, h, profile, seed), w),
  art: (context, frame, colors) => drawRidge(context, frame, colors, ridgeLine(frame.width, frame.height, profile, seed), { seed }),
  origin: (w, h) => [w * sunAt[0], h * 0.6],
});

// The archive plate sits beside the title on wide screens; stacked under it on phones (a wide, short canvas) it centres itself.
const archiveCenter = (w: number, h: number) => (w / h > 2.2 ? w * 0.5 : w * 0.6);

export const scenes: Record<Artwork, Scene> = {
  hero: {
    sun: (w, h) => {
      const [x, y, radius] = heroNetwork(w, h).sun;
      return { x, y, radius, motion: "drift" };
    },
    art: (context, { width: w, height: h }, colors) => {
      const unit = Math.min(w, h);
      const { sun: [cx, cy], ring, routes } = heroNetwork(w, h);
      if (!tall(w, h)) {
        drawSea(context, heroSea(w, h), colors, 0.9);
        vignette(context, w, h, 0.5);
      }
      drawDraftingCircle(context, cx, cy, ring, colors, 0.36);
      drawDraftingCircle(context, cx, cy, ring * 2.3, colors, 0.14);
      // A via on the ring where every route leaves the sun.
      context.save();
      context.strokeStyle = colors.ink;
      context.lineWidth = 0.8;
      context.globalAlpha = 0.5;
      for (const { route } of routes) {
        context.beginPath();
        context.arc(route[0][0], route[0][1], 2.2, 0, turn);
        context.stroke();
      }
      context.restore();
      const marks = tall(w, h) ? [[0.18, 0.08], [0.9, 0.52], [0.26, 0.84]] : [[0.1, 0.14], [0.46, 0.9], [0.96, 0.1]];
      for (const [x, y] of marks) registration(context, w * x, h * y, 6, colors);
      // Ripples spread from the sun towards the middle of the page, fainter as they go.
      context.save();
      context.strokeStyle = colors.guide;
      context.lineWidth = 0.7;
      for (let ripple = 0; ripple < 4; ripple++) {
        const reach = ring * 2.3 + unit * 0.16 * ripple;
        const spread = 0.34 - ripple * 0.04;
        context.globalAlpha = 0.24 - ripple * 0.05;
        context.setLineDash(ripple % 2 ? [2, 5] : []);
        context.beginPath();
        context.arc(cx, cy, reach, Math.PI * (1 - spread), Math.PI * (1 + spread));
        context.stroke();
      }
      context.restore();
    },
    origin: (w, h) => {
      const [x, y] = heroNetwork(w, h).sun;
      return [x, y];
    },
    // An ensō in two dry strokes round the sun, open east and west where the circuitry leaves it;
    // a gold filament runs through the upper stroke.
    brushes: (w, h) => {
      const { sun: [cx, cy, radius], ring } = heroNetwork(w, h);
      const reach = ring * 1.32;
      const arc = (from: number, to: number) => Array.from({ length: 9 }, (_, index): Point => {
        const angle = Math.PI * (from + index / 8 * (to - from));
        return [cx + Math.cos(angle) * reach * 1.03, cy + Math.sin(angle) * reach];
      });
      if (tall(w, h)) return [{ spine: arc(0.16, 1.82), width: radius * 0.42, seed: 31, dry: 0.84, splatter: 0.4, taper: [0.05, 0.55] }];
      return [
        { spine: arc(1.13, 1.9), width: radius * 0.42, seed: 31, dry: 0.84, splatter: 0.4, taper: [0.05, 0.55] },
        { spine: arc(0.12, 0.86), width: radius * 0.36, seed: 37, dry: 0.86, splatter: 0.3, taper: [0.08, 0.5] },
      ];
    },
    thread: true,
  },
  panorama: ridgeScene(120, vesuvius, [0.67, 0.36], "rise"),
  marbling: {
    art: drawMarbling,
    origin: (w, h) => [w * 0.3, h * 0.52],
  },
  strata: {
    art: drawStrata,
    origin: (w, h) => [strataPlates(w, h)[0].cx, h * 0.45],
  },
  archive: {
    sun: (w, h) => ({ x: archiveCenter(w, h), y: h * 0.42, radius: Math.min(w, h) * 0.17, guide: 1.55, motion: "drift" }),
    origin: (w, h) => [archiveCenter(w, h), h * 0.42],
    brushes: (w, h) => {
      const radius = Math.min(w, h) * 0.4;
      const cx = archiveCenter(w, h);
      const spine = Array.from({ length: 9 }, (_, index): Point => {
        const angle = Math.PI * (0.92 + index / 8 * 1.5);
        return [cx + Math.cos(angle) * radius * 1.08, h * 0.5 + Math.sin(angle) * radius];
      });
      return [{ spine, width: Math.min(w, h) * 0.12, seed: 11, dry: 0.82, splatter: 0.5, taper: [0.04, 0.5] }];
    },
  },
};
