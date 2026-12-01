import type { BrushSpec } from "./ink-brush";
import { type Frame, type Palette, type Point, fbm2, noise1, randomFrom, trace, turn } from "./ink-core";
import { harness, type InkTraceSpec, walk } from "./ink-circuit";
import type { Route } from "./ink-thread";

export type Artwork = "hero" | "landscape" | "ranges" | "contours" | "grain" | "archive" | "panorama";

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

function hills(seed: number, base: number, amplitude: number, peaks: number): Point[] {
  const random = randomFrom(seed);
  return Array.from({ length: peaks * 2 + 1 }, (_, index): Point => {
    const x = index / (peaks * 2);
    const rise = index % 2 ? amplitude * (0.55 + random() * 0.45) : amplitude * random() * 0.25;
    return [x, base - rise];
  });
}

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

/* ---------------------------------------------------------------- contour field */

function contourY(x: number, depth: number) {
  const wave = Math.sin(x * 13 + depth * 4.1) * Math.sin(x * Math.PI);
  return 0.71 - 0.46 * x + wave * 0.199 + (depth - 0.5) * 0.47;
}

const contourPoint = (w: number, h: number, x: number, depth: number): Point => [w * (0.04 + 0.92 * x), h * contourY(x, depth)];

function drawContourField(context: CanvasRenderingContext2D, { width: w, height: h }: Frame, colors: Palette) {
  drawDraftingCircle(context, w * 0.72, h * 0.36, Math.min(w, h) * 0.26, colors, 0.26);
  for (let line = 0; line < 40; line++) {
    const depth = line / 39;
    const points = Array.from({ length: 160 }, (_, step) => contourPoint(w, h, step / 159, depth));
    const accent = line === 27;
    inkLine(context, points, accent ? colors.red : colors.ink, accent ? 1.5 : 0.85,
      accent ? 0.85 : 0.14 + Math.sin(depth * Math.PI) * 0.3, 40 + line, accent ? 0.08 : 0.2);
  }
}

/* ---------------------------------------------------------------- wood grain */

function drawGrain(context: CanvasRenderingContext2D, { width: w, height: h }: Frame, colors: Palette) {
  const unit = Math.min(w, h);
  for (let ring = 0; ring < 21; ring++) {
    const radius = unit * (0.04 + ring * 0.026);
    const cx = w * (0.56 - ring * 0.004);
    const cy = h * (0.52 + ring * 0.003);
    const points: Point[] = [];
    for (let step = 0; step <= 180; step++) {
      const angle = (step / 180) * turn;
      const wobble = 1 + (fbm2(Math.cos(angle) * 1.1 + 4, Math.sin(angle) * 1.1 + ring * 0.035, 11) - 0.5) * 0.55;
      points.push([cx + Math.cos(angle) * radius * wobble * 1.3, cy + Math.sin(angle) * radius * wobble]);
    }
    const accent = ring === 8;
    inkLine(context, points, accent ? colors.red : colors.ink, accent ? 1.6 : 0.9,
      accent ? 0.9 : 0.2 + (ring % 4 === 0 ? 0.25 : 0.1), 70 + ring, accent ? 0.05 : 0.22);
  }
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
  const [cx, cy, radius] = [w * 0.18, h * 0.4, h * 0.11];
  const ring = radius * 1.75;
  const at = (degrees: number): Point => [cx + Math.cos(degrees * Math.PI / 180) * ring, cy + Math.sin(degrees * Math.PI / 180) * ring];
  const trunk = walk(at(0), [[0, w * 0.18], [45, h * 0.14]]);
  trunk.push([w + 12, trunk[trunk.length - 1][1]]);
  const northWest = walk(at(-135), [[-135, h * 0.07], [-90, h * 0.08]]);
  return {
    sun: [cx, cy, radius], ring,
    routes: [
      { route: trunk, lanes: 3, pitch: 5, stagger: 16, delay: 0 },
      { route: walk(at(-45), [[-45, h * 0.1], [0, w * 0.22]]), lanes: 2, pitch: 5, stagger: 10, delay: 0.1 },
      { route: walk(at(90), [[90, h * 0.12], [45, h * 0.1], [0, w * 0.12]]), lanes: 2, pitch: 5, stagger: 10, delay: 0.18 },
      { route: northWest, lanes: 1, pitch: 0, delay: 0.26 },
    ],
  };
}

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

const farHills = hills(5, 0.62, 0.3, 4);
const midHills = hills(9, 0.8, 0.34, 3);
const nearHills = hills(13, 0.98, 0.3, 2);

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
      const marks = tall(w, h) ? [[0.18, 0.08], [0.9, 0.52], [0.26, 0.84]] : [[0.5, 0.1], [0.62, 0.86], [0.92, 0.22]];
      for (const [x, y] of marks) registration(context, w * x, h * y, 6, colors);
      context.save();
      context.strokeStyle = colors.guide;
      context.globalAlpha = 0.18;
      context.lineWidth = 0.7;
      context.beginPath();
      context.arc(cx, cy, unit * 0.62, Math.PI * 0.62, Math.PI * 1.05);
      context.stroke();
      context.restore();
    },
    origin: (w, h) => {
      const [x, y] = heroNetwork(w, h).sun;
      return [x, y];
    },
  },
  landscape: ridgeScene(120, vesuvius, [0.67, 0.33], "drift"),
  panorama: ridgeScene(120, vesuvius, [0.67, 0.36], "rise"),
  ranges: {
    sun: (w, h) => ({ x: w * 0.74, y: h * 0.3, radius: Math.min(w, h) * 0.1, guide: 1.6, motion: "drift" }),
    sky: (w, h) => skyAbove(ridgeLine(w, h, farHills, 5), w),
    art: (context, frame, colors) => {
      const { width: w, height: h } = frame;
      drawRidge(context, frame, colors, ridgeLine(w, h, farHills, 5), { seed: 5, depth: 0.22, alpha: 0.42, bands: 22, flecks: 1600 });
      drawRidge(context, frame, colors, ridgeLine(w, h, midHills, 9), { seed: 9, depth: 0.26, alpha: 0.7, bands: 28, flecks: 2600 });
      drawRidge(context, frame, colors, ridgeLine(w, h, nearHills, 13), { seed: 13, depth: 0.3, bands: 30, flecks: 3600 });
    },
    origin: (w, h) => [w * 0.74, h * 0.4],
  },
  contours: {
    art: drawContourField,
    origin: (w, h) => [w * 0.2, h * 0.7],
    // The circuitry leaves from the vermilion contour, the one line drawn in colour.
    traces: (w, h) => [
      ...harness(walk(contourPoint(w, h, 0.56, 27 / 39), [[0, w * 0.07], [-45, h * 0.14], [0, w * 0.17]]), { lanes: 3, pitch: 6, stagger: 14, weight: 1.25 }),
      ...harness(walk(contourPoint(w, h, 0.3, 27 / 39), [[90, h * 0.08], [135, h * 0.1], [180, w * 0.1]]), { lanes: 2, pitch: 6, stagger: 10, delay: 0.18, weight: 1.15 }),
    ],
  },
  grain: {
    art: drawGrain,
    origin: (w, h) => [w * 0.56, h * 0.52],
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
