export type Point = [number, number];
export type Frame = { width: number; height: number; dark: boolean };
export type Palette = ReturnType<typeof palette>;

export const turn = Math.PI * 2;

export const palette = (dark: boolean) => ({
  ink: dark ? "#d9c7a8" : "#1d1813",
  wash: dark ? "#9c8a73" : "#4f4234",
  copper: dark ? "#f0b25a" : "#a5600f",
  gold: dark ? "#ffd78e" : "#e9a82c",
  red: dark ? "#f2845c" : "#b73720",
  guide: dark ? "#b7a387" : "#6b5137",
  threadBase: dark ? "#3a2410" : "#6b3608",
  threadLine: dark ? "#ffcf73" : "#f2b440",
});

export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
export const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const ease = {
  outCubic: (t: number) => 1 - (1 - t) ** 3,
  inOutSine: (t: number) => -(Math.cos(Math.PI * t) - 1) / 2,
  inOutCubic: (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
};

export function randomFrom(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function hash(x: number, y: number, seed: number) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth value noise in [0, 1]. */
export function noise1(x: number, seed = 0) {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return hash(i, 0, seed) * (1 - u) + hash(i + 1, 0, seed) * u;
}

export function noise2(x: number, y: number, seed = 0) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const top = hash(ix, iy, seed) * (1 - u) + hash(ix + 1, iy, seed) * u;
  const bottom = hash(ix, iy + 1, seed) * (1 - u) + hash(ix + 1, iy + 1, seed) * u;
  return top * (1 - v) + bottom * v;
}

export function fbm2(x: number, y: number, seed = 0, octaves = 3) {
  let sum = 0;
  let amplitude = 0.5;
  let total = 0;
  for (let octave = 0; octave < octaves; octave++) {
    sum += noise2(x, y, seed + octave * 31) * amplitude;
    total += amplitude;
    x *= 2.03;
    y *= 2.03;
    amplitude *= 0.5;
  }
  return sum / total;
}

export function catmullRom(points: Point[], steps = 24) {
  const out: Point[] = [];
  for (let index = 0; index < points.length - 1; index++) {
    const p0 = points[index - 1] ?? points[index];
    const p1 = points[index];
    const p2 = points[index + 1];
    const p3 = points[index + 2] ?? p2;
    for (let step = 0; step < steps; step++) {
      const t = step / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push([0, 1].map((axis) => 0.5 * (2 * p1[axis] + (p2[axis] - p0[axis]) * t
        + (2 * p0[axis] - 5 * p1[axis] + 4 * p2[axis] - p3[axis]) * t2
        + (3 * p1[axis] - p0[axis] - 3 * p2[axis] + p3[axis]) * t3)) as Point);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

/** Points spaced `step` pixels apart along the polyline. */
export function resample(points: Point[], step: number) {
  const out: Point[] = [points[0]];
  let carry = 0;
  for (let index = 1; index < points.length; index++) {
    const [ax, ay] = points[index - 1];
    const [bx, by] = points[index];
    const size = Math.hypot(bx - ax, by - ay);
    let at = step - carry;
    while (at <= size) {
      out.push([ax + (bx - ax) * at / size, ay + (by - ay) * at / size]);
      at += step;
    }
    carry = size - (at - step);
  }
  return out;
}

/** Replaces each corner of a polyline with a small curve, the way traces are routed on a fine board. */
export function roundCorners(points: Point[], radius: number, steps = 6) {
  const out: Point[] = [points[0]];
  for (let index = 1; index < points.length - 1; index++) {
    const [ax, ay] = points[index - 1];
    const [bx, by] = points[index];
    const [cx, cy] = points[index + 1];
    const before = Math.hypot(ax - bx, ay - by);
    const after = Math.hypot(cx - bx, cy - by);
    if (before < 0.5 || after < 0.5) {
      out.push([bx, by]);
      continue;
    }
    const r = Math.min(radius, before / 2, after / 2);
    const from: Point = [bx + (ax - bx) / before * r, by + (ay - by) / before * r];
    const to: Point = [bx + (cx - bx) / after * r, by + (cy - by) / after * r];
    for (let step = 0; step <= steps; step++) {
      const t = step / steps;
      const u = 1 - t;
      out.push([u * u * from[0] + 2 * u * t * bx + t * t * to[0], u * u * from[1] + 2 * u * t * by + t * t * to[1]]);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

export function trace(context: CanvasRenderingContext2D, points: Point[]) {
  context.beginPath();
  for (const [x, y] of points) context.lineTo(x, y);
}

export function createSurface(width: number, height: number, scale: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(width * scale));
  canvas.height = Math.max(1, Math.ceil(height * scale));
  const context = canvas.getContext("2d")!;
  context.setTransform(scale, 0, 0, scale, 0, 0);
  return { canvas, context };
}

/**
 * Reveals a cached drawing as if ink were soaking into paper from `origin`:
 * a low resolution threshold field, upscaled with smoothing, gives soft organic edges.
 */
export function createDissolve(width: number, height: number, origin: Point, seed: number) {
  const cell = 5;
  const columns = Math.ceil(width / cell) + 1;
  const rows = Math.ceil(height / cell) + 1;
  const field = new Float32Array(columns * rows);
  const [ox, oy] = origin;
  const reach = Math.hypot(Math.max(ox, width - ox), Math.max(oy, height - oy));
  let low = Infinity;
  let high = -Infinity;
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const x = column * cell;
      const y = row * cell;
      const value = Math.hypot(x - ox, y - oy) / reach * 0.6 + fbm2(x / 70, y / 70, seed, 4) * 0.4;
      field[row * columns + column] = value;
      low = Math.min(low, value);
      high = Math.max(high, value);
    }
  }
  for (let index = 0; index < field.length; index++) field[index] = (field[index] - low) / (high - low);

  const mask = document.createElement("canvas");
  mask.width = columns;
  mask.height = rows;
  const maskContext = mask.getContext("2d")!;
  const image = maskContext.createImageData(columns, rows);

  return (context: CanvasRenderingContext2D, source: HTMLCanvasElement, progress: number) => {
    const threshold = progress * 1.18;
    for (let index = 0; index < field.length; index++) {
      image.data[index * 4 + 3] = clamp((threshold - field[index]) / 0.16) * 255;
    }
    maskContext.putImageData(image, 0, 0);
    context.save();
    context.clearRect(0, 0, width, height);
    context.imageSmoothingQuality = "high";
    context.drawImage(mask, 0, 0, columns * cell, rows * cell);
    context.globalCompositeOperation = "source-in";
    context.drawImage(source, 0, 0, width, height);
    context.restore();
  };
}
