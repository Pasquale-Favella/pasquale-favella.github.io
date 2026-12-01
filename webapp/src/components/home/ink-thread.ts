import { type Palette, type Point, turn } from "./ink-core";

export function measureRoute(points: Point[]) {
  let length = 0;
  const segments = points.slice(1).flatMap(([x, y], index) => {
    const [fromX, fromY] = points[index];
    const dx = x - fromX;
    const dy = y - fromY;
    const size = Math.hypot(dx, dy);
    if (size === 0) return [];
    const start = length;
    length += size;
    return [{ fromX, fromY, dx, dy, size, start, end: length }];
  });
  return { length, segments };
}

export type Route = ReturnType<typeof measureRoute>;

export function nearestOnRoute(route: Route, x: number, y: number) {
  let distance = Infinity;
  let progress = 0;
  for (const segment of route.segments) {
    const ox = x - segment.fromX;
    const oy = y - segment.fromY;
    const t = Math.min(1, Math.max(0, (ox * segment.dx + oy * segment.dy) / segment.size ** 2));
    const delta = Math.hypot(ox - t * segment.dx, oy - t * segment.dy);
    if (delta < distance) {
      distance = delta;
      progress = (segment.start + t * segment.size) / route.length;
    }
  }
  return { distance, progress };
}

export function pointAt(route: Route, at: number): Point | null {
  const segment = route.segments.find(({ start, end }) => at >= start && at <= end);
  if (!segment) return null;
  const t = (at - segment.start) / segment.size;
  return [segment.fromX + t * segment.dx, segment.fromY + t * segment.dy];
}

function strokeRun(context: CanvasRenderingContext2D, route: Route, from: number, to: number) {
  context.beginPath();
  let open = false;
  for (const segment of route.segments) {
    if (from > segment.end || to < segment.start) continue;
    const start = Math.max(0, (from - segment.start) / segment.size);
    const end = Math.min(1, (to - segment.start) / segment.size);
    if (!open) context.moveTo(segment.fromX + start * segment.dx, segment.fromY + start * segment.dy);
    context.lineTo(segment.fromX + end * segment.dx, segment.fromY + end * segment.dy);
    open = true;
  }
  context.stroke();
}

const pads = [0.17, 0.41, 0.64, 0.86];

/** The filament itself, inlaid into the ink: a dark bed with a fine gold line on top. */
export function drawThread(context: CanvasRenderingContext2D, route: Route, reveal: number, colors: Palette) {
  if (reveal <= 0) return;
  const to = route.length * reveal;
  context.save();
  context.lineCap = "round";
  context.lineJoin = "round";
  context.globalAlpha = 0.5;
  context.strokeStyle = colors.threadBase;
  context.lineWidth = 2.6;
  strokeRun(context, route, 0, to);
  context.globalAlpha = 0.78;
  context.strokeStyle = colors.threadLine;
  context.lineWidth = 0.9;
  strokeRun(context, route, 0, to);

  for (const pad of pads) {
    if (pad > reveal) break;
    const point = pointAt(route, pad * route.length);
    if (!point) continue;
    context.globalAlpha = 0.9;
    context.fillStyle = colors.threadBase;
    context.beginPath();
    context.arc(point[0], point[1], 3.1, 0, turn);
    context.fill();
    context.strokeStyle = colors.threadLine;
    context.lineWidth = 0.9;
    context.stroke();
  }
  context.restore();
}

/** A soft travelling glint along the filament. */
export function drawGlint(context: CanvasRenderingContext2D, route: Route, head: number, strength: number, colors: Palette, trail = 150) {
  if (strength < 0.01) return;
  const tip = head * route.length;
  const reach = Math.min(trail, route.length * 0.2);
  context.save();
  context.lineCap = "round";
  context.globalCompositeOperation = "lighter";
  for (let step = 0; step < 6; step++) {
    const end = tip - step * reach / 6;
    const fade = strength * (1 - step / 6) ** 1.4;
    context.globalAlpha = fade * 0.32;
    context.strokeStyle = colors.copper;
    context.lineWidth = 5;
    strokeRun(context, route, end - reach / 4, end);
    context.globalAlpha = fade;
    context.strokeStyle = colors.gold;
    context.lineWidth = 1.5;
    strokeRun(context, route, end - reach / 4, end);
  }
  const point = pointAt(route, tip);
  if (point) {
    const [x, y] = point;
    const halo = context.createRadialGradient(x, y, 0, x, y, 16);
    halo.addColorStop(0, colors.gold);
    halo.addColorStop(1, "transparent");
    context.globalAlpha = strength * 0.55;
    context.fillStyle = halo;
    context.fillRect(x - 16, y - 16, 32, 32);
    context.globalAlpha = strength;
    context.beginPath();
    context.arc(x, y, 1.9, 0, turn);
    context.fill();
  }
  context.restore();
}

