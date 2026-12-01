import { type Palette, type Point, catmullRom, clamp, noise1, noise2, randomFrom, resample, smoothstep, turn } from "./ink-core";

export type BrushSpec = {
  /** Spine of the stroke in pixels, smoothed with a Catmull-Rom spline. */
  spine: Point[];
  /** Widest point of the stroke in pixels. */
  width: number;
  seed: number;
  /** 0 = wet and solid, 1 = dry brush that breaks into "flying white" early. */
  dry?: number;
  splatter?: number;
  /** Fractions of the length spent pressing in and lifting off. */
  taper?: [number, number];
  ink?: number;
};

type Run = { bristle: number; from: number; to: number; alpha: number; width: number; wash: boolean };
type Body = { from: number; to: number; alpha: number };
type Drop = { index: number; x: number; y: number; radius: number; stretch: number; angle: number; alpha: number };

const spacing = 2;

/**
 * A sumi-e stroke made of individual bristles. Each bristle carries its own ink load and
 * runs dry over the length of the stroke; a paper grain shared by all bristles makes the
 * gaps line up the way dry brush does on textured paper.
 */
export function buildBrush(spec: BrushSpec) {
  const random = randomFrom(spec.seed);
  const spine = resample(catmullRom(spec.spine), spacing);
  const count = spine.length;
  const last = count - 1;
  const normals = spine.map((_, index): Point => {
    const [ax, ay] = spine[Math.max(0, index - 3)];
    const [bx, by] = spine[Math.min(last, index + 3)];
    const size = Math.hypot(bx - ax, by - ay) || 1;
    return [-(by - ay) / size, (bx - ax) / size];
  });
  const [attack, release] = spec.taper ?? [0.06, 0.34];
  const half = spine.map((_, index) => {
    const t = index / last;
    const pressure = smoothstep(0, attack, t) ** 0.5 * (1 - 0.9 * smoothstep(1 - release, 1, t))
      * (0.62 + 0.38 * noise1(t * 3.2, spec.seed));
    return Math.max(0.7, spec.width * pressure / 2);
  });

  const dry = spec.dry ?? 0.6;
  const ink = spec.ink ?? 1;
  const total = Math.round(clamp(spec.width * 0.95, 26, 150));
  const thickness = Math.max(1, spec.width / 115);
  const bristles: Point[][] = [];
  const runs: Run[] = [];

  for (let bristle = 0; bristle < total; bristle++) {
    // A few hairs splay out past the body of the brush.
    const stray = random() < 0.07;
    const offset = stray ? (random() < 0.5 ? -1 : 1) * (1 + random() * 0.18) : ((bristle + random()) / total) * 2 - 1;
    const edge = Math.abs(offset);
    const width = stray ? 0.5 + random() * 0.4 : (0.55 + random() * 1.25) * (0.55 + Math.max(0, 1 - edge) * 0.9) * thickness;
    const load = 0.84 + random() * 0.16 - edge ** 3 * 0.32;
    const thirst = dry * (0.35 + edge ** 2 * 1.3) * (0.6 + random() * 0.8);
    const phase = random() * 500;
    const wash = random() < 0.22;
    const strength = (stray ? 0.28 : 0.16 + Math.max(0, 1 - edge) ** 0.7 * 0.56) * ink;
    const points: Point[] = [];
    let from = -1;
    let level = 0;

    const close = (to: number) => {
      if (from >= 0 && to > from) runs.push({ bristle, from, to, alpha: strength * clamp(0.4 + level * 0.6), width, wash });
      from = -1;
    };

    for (let index = 0; index < count; index++) {
      const t = index / last;
      const travel = index * spacing;
      const spread = offset * half[index] * (1 + (noise1(t * 7 + phase) - 0.5) * 0.14);
      const jitter = (noise1(travel / 9 + phase * 1.7) - 0.5) * 1.3;
      const x = spine[index][0] + normals[index][0] * (spread + jitter);
      const y = spine[index][1] + normals[index][1] * (spread + jitter);
      points.push([x, y]);

      level = load - thirst * t ** 1.4 * 1.15;
      const grain = noise1(travel / 15 + phase) * 0.5 + noise2(x / 5.5, y / 5.5, 7) * 0.5;
      const inked = level - grain * 0.92 - edge * 0.06 > 0;
      if (inked && from < 0) from = index;
      else if (!inked) close(index - 1);
      else if (index - from >= 18) {
        close(index);
        from = index;
      }
    }
    close(last);
    bristles.push(points);
  }

  // The wet core of the stroke, which the bristles texture from above.
  const bodies: Body[] = [];
  for (let from = 0; from < last; from += 4) {
    const to = Math.min(last, from + 4);
    const t = from / last;
    const wet = clamp(1 - dry * t ** 1.3 * 1.25);
    const alpha = 0.5 * wet * ink * (0.75 + noise1(from / 30, spec.seed + 9) * 0.25);
    if (alpha > 0.04) bodies.push({ from, to, alpha });
  }

  const drops: Drop[] = [];
  const tangentAngle = (index: number) => Math.atan2(normals[index][0], -normals[index][1]);
  // Ink pools where the brush lands.
  const landing = Math.min(last, Math.round(count * 0.05));
  for (let drop = 0; drop < 26; drop++) {
    const index = Math.round(random() * landing);
    const side = (random() * 2 - 1) * half[landing] * 0.75;
    drops.push({
      index,
      x: spine[index][0] + normals[index][0] * side + (random() - 0.5) * 6,
      y: spine[index][1] + normals[index][1] * side + (random() - 0.5) * 6,
      radius: half[landing] * (0.12 + random() * 0.3),
      stretch: 1 + random() * 0.6,
      angle: tangentAngle(index),
      alpha: 0.16 + random() * 0.22,
    });
  }
  // Flung droplets and a fine mist that follow the momentum of the brush.
  const splatter = spec.splatter ?? 1;
  for (let drop = 0; drop < 240 * splatter; drop++) {
    const mist = drop % 3 !== 0;
    const index = Math.min(last, Math.round(last * random() ** 0.8));
    const side = random() < 0.5 ? -1 : 1;
    const distance = half[index] * (1.04 + random() ** 2 * (mist ? 3.6 : 2.4)) + 2;
    const along = (random() - 0.5) * 10;
    const angle = tangentAngle(index);
    drops.push({
      index,
      x: spine[index][0] + normals[index][0] * distance * side + Math.cos(angle) * along,
      y: spine[index][1] + normals[index][1] * distance * side + Math.sin(angle) * along,
      radius: mist ? 0.3 + random() * 0.55 : 0.45 + random() ** 5 * 2.6 * thickness,
      stretch: !mist && random() < 0.3 ? 1.3 + random() * 1.8 : 1,
      angle,
      alpha: mist ? 0.12 + random() * 0.26 : 0.32 + random() * 0.5,
    });
  }
  drops.sort((a, b) => a.index - b.index);

  return { spine, normals, half, bristles, runs, bodies, drops, last, length: last * spacing };
}

export type Brush = ReturnType<typeof buildBrush>;

/** Draws the part of the stroke between two spine indices, so a stroke can be painted over many frames. */
export function drawBrush(context: CanvasRenderingContext2D, brush: Brush, colors: Palette, from: number, to: number) {
  if (to <= from) return;
  context.save();
  context.lineCap = "butt";
  context.lineJoin = "round";
  context.strokeStyle = colors.ink;
  for (const body of brush.bodies) {
    if (body.to <= from || body.from >= to) continue;
    const start = Math.max(body.from, from);
    const end = Math.min(body.to, to);
    if (end <= start) continue;
    context.globalAlpha = body.alpha;
    context.lineWidth = brush.half[start] * 1.25;
    context.beginPath();
    context.moveTo(brush.spine[start][0], brush.spine[start][1]);
    for (let index = start + 1; index <= end; index++) context.lineTo(brush.spine[index][0], brush.spine[index][1]);
    context.stroke();
  }
  for (const run of brush.runs) {
    if (run.to <= from || run.from >= to) continue;
    const start = Math.max(run.from, from);
    const end = Math.min(run.to, to);
    if (end <= start) continue;
    const points = brush.bristles[run.bristle];
    context.beginPath();
    context.moveTo(points[start][0], points[start][1]);
    for (let index = start + 1; index <= end; index++) context.lineTo(points[index][0], points[index][1]);
    context.globalAlpha = run.alpha;
    context.lineWidth = run.width;
    context.strokeStyle = run.wash ? colors.wash : colors.ink;
    context.stroke();
  }

  context.fillStyle = colors.ink;
  for (const drop of brush.drops) {
    if (drop.index < from) continue;
    if (drop.index >= to && to < brush.last) break;
    context.globalAlpha = drop.alpha;
    context.beginPath();
    context.ellipse(drop.x, drop.y, drop.radius * drop.stretch, drop.radius, drop.angle, 0, turn);
    context.fill();
  }
  context.restore();
}

/** A gold filament that weaves inside the stroke, like a kintsugi repair. */
export function threadPath(brush: Brush) {
  const { spine, normals, half, last } = brush;
  const points: Point[] = [];
  for (let index = Math.round(last * 0.05); index <= Math.round(last * 0.93); index += 2) {
    const t = index / last;
    const offset = Math.sin(t * Math.PI * 2.3 + 0.5) * half[index] * 0.34;
    points.push([spine[index][0] + normals[index][0] * offset, spine[index][1] + normals[index][1] * offset]);
  }
  return points;
}
