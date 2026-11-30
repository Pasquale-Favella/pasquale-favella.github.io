export type Artwork = "field" | "landscape" | "writing" | "contours";

type Frame = {
  width: number;
  height: number;
  phase: number;
  pointerX: number;
  pointerY: number;
  dark: boolean;
  scroll: number;
};

const tau = 2 * Math.PI;
const vermilion = "#f43017";
const ultramarine = "#123781";
const navy = "#101c4a";

// The spine follows the blue-to-red sweep in the homepage reference.
const spine = [
  [0.025, 0.91, 0.026], [0.18, 0.9, 0.038], [0.27, 0.91, 0.031],
  [0.38, 0.88, 0.038], [0.445, 0.814, 0.06], [0.51, 0.766, 0.043],
  [0.57, 0.719, 0.097], [0.648, 0.652, 0.106], [0.695, 0.567, 0.063],
  [0.701, 0.491, 0.043], [0.669, 0.41, 0.067], [0.634, 0.343, 0.104],
  [0.684, 0.29, 0.083], [0.765, 0.24, 0.046], [0.83, 0.181, 0.078],
  [0.878, 0.085, 0.106], [0.907, -0.065, 0.112],
];

function interpolate(values: number[], t: number) {
  const position = t * (values.length - 1);
  const index = Math.min(Math.floor(position), values.length - 2);
  const fraction = position - index;
  const start = values[index];
  const end = values[index + 1];
  const before = values[Math.max(0, index - 1)];
  const after = values[Math.min(values.length - 1, index + 2)];
  const startSlope = (end - before) / 2;
  const endSlope = (after - start) / 2;
  return start + fraction * (startSlope + fraction * (
    3 * (end - start) - 2 * startSlope - endSlope
    + fraction * (2 * (start - end) + startSlope + endSlope)
  ));
}

const horizontal = spine.map(([x]) => x);
const vertical = spine.map(([, y]) => y);
const widths = spine.map(([, , spread]) => spread);
const sampleCount = 152;
const samples = Array.from({ length: sampleCount + 1 }, (_, index) => {
  const t = index / sampleCount;
  const before = Math.max(0, t - 0.003);
  const after = Math.min(1, t + 0.003);
  const dx = interpolate(horizontal, after) - interpolate(horizontal, before);
  const dy = interpolate(vertical, after) - interpolate(vertical, before);
  const distance = Math.hypot(dx, dy);
  return {
    t, x: interpolate(horizontal, t), y: interpolate(vertical, t),
    nx: -dy / distance, ny: dx / distance,
    spread: interpolate(widths, t),
  };
});

function createInkParticles() {
  let seed = 72031;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const groups = Array.from({ length: 8 }, () => [] as {
    sample: number;
    offset: number;
    wobble: number;
    radius: number;
  }[]);

  for (let index = 0; index < 18500; index++) {
    const layer = random();
    const core = layer < 0.78;
    const center = layer < 0.27 ? 0.26 : layer < 0.53 ? 0.43 + random() * 0.16 : 0.68 + random() * 0.16;
    const t = core ? center + (random() + random() - 1) * 0.12 : random();
    const offset = (random() + random() + random() - 1.5) * (core ? 0.73 : 3.45);
    const radius = 0.38 + random() ** 5 * (core ? 1.48 : 2.42);
    const hue = t + (random() - 0.5) * 0.18 - offset * 0.12;
    const color = hue < 0.35 ? 0 : hue < 0.47 ? 1 : hue < 0.6 ? 2 : 3;
    groups[color * 2 + Number(radius > 0.95)].push({
      sample: Math.floor(t * sampleCount), offset, radius, wobble: random() * tau,
    });
  }

  return groups;
}

const inkParticles = createInkParticles();
const inkColors = [ultramarine, navy, "#932618", "#f2340b"];
const darkInkColors = ["#709fff", "#7795d3", "#ed755b", "#ff7851"];

function addInkWash(context: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string) {
  const wash = context.createRadialGradient(x, y, 0, x, y, radius);
  wash.addColorStop(0, color);
  wash.addColorStop(1, "transparent");
  context.fillStyle = wash;
  context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function drawGuides(context: CanvasRenderingContext2D, width: number, height: number, dark: boolean) {
  const unit = Math.min(width, height);
  context.lineWidth = 0.7;
  context.strokeStyle = dark ? "#8d9dba66" : "#76656b55";
  context.beginPath();
  context.arc(width * 0.57, height * 0.439, unit * 0.33, 0, tau);
  context.moveTo(width * 0.55, height * 0.065);
  context.lineTo(width * 0.55, height * 0.87);
  context.moveTo(width * 0.72, height * 0.69);
  context.lineTo(width * 0.72, height * 0.94);
  context.lineTo(width * 0.825, height * 0.94);
  context.stroke();

  context.setLineDash([1.5, 3]);
  context.strokeStyle = dark ? "#ef7a5659" : "#b3543d59";
  context.beginPath();
  context.ellipse(width * 0.72, height * 0.94, unit * 0.09, unit * 0.085, 0, 0, tau);
  context.stroke();
  context.setLineDash([]);
  context.fillStyle = vermilion;
  context.fillRect(width * 0.55 - 2, height * 0.51 - 2, 4, 4);
  context.fillStyle = dark ? darkInkColors[0] : navy;
  context.fillRect(width * 0.72 - 2, height * 0.69 - 2, 4, 4);
}

function drawField(context: CanvasRenderingContext2D, { width, height, phase, pointerX, pointerY, dark, scroll }: Frame) {
  drawGuides(context, width, height, dark);
  const unit = Math.min(width, height);
  const size = unit < 480 ? 0.68 : 1;
  const flow = samples.map(({ t, x, y, nx, ny, spread }) => {
    const bend = Math.sin(phase * 2 - t * 12 + scroll * 2.5) * unit * 0.025 * Math.sin(t * Math.PI);
    const focus = 1 - Math.min(1, Math.hypot(x - 0.5 - pointerX / 2, y - 0.5 - pointerY / 2) * 2);
    return {
      x: x * width + nx * bend + pointerX * (12 + focus * 21) + scroll * Math.sin(t * 4) * width * 0.11,
      y: y * height + ny * bend + pointerY * (8 + focus * 16) - scroll * Math.sin(t * Math.PI) * height * 0.13,
      nx, ny, t, spread: spread * unit * (1 + Math.sin(phase - t * 9) * 0.17),
    };
  });

  for (const t of [0.26, 0.48, 0.61, 0.72, 0.83]) {
    const point = flow[Math.round(t * sampleCount)];
    const warm = t > 0.5;
    const wash = warm ? (dark ? "#fb5a3762" : "#ff572946") : (dark ? "#406ffc48" : "#173c9039");
    addInkWash(context, point.x, point.y, unit * (warm ? 0.135 : 0.095), wash);
  }

  const ink = context.createLinearGradient(width * 0.25, height * 0.82, width * 0.82, height * 0.17);
  ink.addColorStop(0, "transparent");
  ink.addColorStop(0.22, dark ? darkInkColors[0] : ultramarine);
  ink.addColorStop(0.46, dark ? "#b576aa" : "#572338");
  ink.addColorStop(0.66, dark ? darkInkColors[3] : "#d8280d");
  ink.addColorStop(1, dark ? "#ff825be5" : "#f64a13dd");
  context.strokeStyle = ink;
  context.lineWidth = 0.64;
  const strandCount = size < 1 ? 44 : 84;

  for (let index = 0; index < strandCount; index++) {
    const lateral = (index + 0.5) / strandCount * 2 - 1;
    context.globalAlpha = 0.14 + (1 - Math.abs(lateral)) * 0.48;
    context.beginPath();
    for (const point of flow) {
      const twist = point.t * 15 + lateral * 0.83 + 0.32 * Math.sin(phase - point.t * 6);
      const curl = Math.sin(Math.PI * point.t);
      const offset = point.spread * lateral * (0.5 + curl * (0.86 + Math.cos(twist)));
      const drift = point.spread * lateral * (0.34 + curl * 0.50) * Math.sin(twist);
      const x = point.x + point.nx * offset - point.ny * drift;
      const y = point.y + point.ny * offset + point.nx * drift;
      if (point === flow[0]) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.stroke();
  }

  inkParticles.forEach((particles, group) => {
    context.fillStyle = (dark ? darkInkColors : inkColors)[Math.floor(group / 2)];
    context.globalAlpha = group % 2 ? 0.93 : 0.58;
    for (let index = 0; index < particles.length; index += size < 1 ? 2 : 1) {
      const particle = particles[index];
      const shimmer = Math.sin(phase * 2 + particle.wobble);
      const drift = (particle.radius > 0.95 ? 8 : 5) * Math.sin(phase - particle.sample * 0.065 + particle.wobble * 0.42);
      const travelled = Math.max(0, Math.min(sampleCount - 0.01, particle.sample + drift));
      const segment = Math.floor(travelled);
      const fraction = travelled - segment;
      const point = flow[segment];
      const next = flow[segment + 1];
      const offset = point.spread * (particle.offset + shimmer * 0.2);
      const x = point.x + (next.x - point.x) * fraction + point.nx * offset + Math.cos(particle.wobble + phase) * unit * 0.007;
      const y = point.y + (next.y - point.y) * fraction + point.ny * offset + shimmer * unit * 0.006;
      const radius = size * particle.radius;
      context.fillRect(x, y, radius, radius);
    }
  });
  context.globalAlpha = 1;
}

const ridges = [
  { floor: 0.64, peaks: [[0.25, 0.22, 0.095], [0.62, 0.44, 0.22]] },
  { floor: 0.81, peaks: [[0.07, 0.2, 0.21], [0.55, 0.28, 0.17], [0.96, 0.68, 0.23]] },
  { floor: 1.04, peaks: [[0.14, 0.21, 0.29], [0.63, 0.41, 0.18], [1.02, 0.36, 0.2]] },
];

function drawLandscape(context: CanvasRenderingContext2D, { width, height, phase, dark }: Frame) {
  for (const [index, ridge] of ridges.entries()) {
    const points = Array.from({ length: 106 }, (_, step) => {
      const x = step / 105;
      const elevation = ridge.peaks.reduce((total, [center, peak, spread]) => {
        const position = (x - center - 0.014 * Math.sin(phase - index)) / spread;
        return total + peak * Math.exp(-(position ** 2));
      }, 0);
      return (ridge.floor - elevation) * height;
    });

    const fill = context.createLinearGradient(0, height * (0.09 + 0.105 * index), 0, height);
    fill.addColorStop(0, dark ? "#ff8e61" : "#ea5335");
    fill.addColorStop(0.37, dark ? "#73526e" : "#45314c");
    fill.addColorStop(0.72, dark ? "#304774" : "#142855");
    fill.addColorStop(1, dark ? "#1a2d58" : "#0d173a");
    context.fillStyle = fill;
    context.beginPath();
    points.forEach((y, step) => context.lineTo(step * width / 105, y));
    context.lineTo(width, height);
    context.lineTo(0, height);
    context.closePath();
    context.fill();

    const stroke = context.createLinearGradient(0, 0, width, height);
    stroke.addColorStop(0, "#5283bb");
    stroke.addColorStop(0.54, "#fc8659");
    stroke.addColorStop(1, "#234b86");
    context.strokeStyle = stroke;
    context.lineWidth = 0.55;
    for (let layer = 1; layer <= 38; layer++) {
      context.globalAlpha = 0.75 - layer * 0.012;
      context.beginPath();
      points.forEach((y, step) => {
        const x = step / 105;
        const separation = layer * height * (0.012 + 0.006 * Math.sin(x * 4 + index));
        context.lineTo(x * width, y + separation);
      });
      context.stroke();
    }
    context.globalAlpha = 1;
  }
}

function drawWriting(context: CanvasRenderingContext2D, { width, height, phase, dark }: Frame) {
  context.fillStyle = dark ? "#202a40" : "#fae5d2";
  context.fillRect(0, 0, width, height);
  for (let line = -12; line < 38; line++) {
    context.strokeStyle = line < 14 ? (dark ? darkInkColors[3] : vermilion) : (dark ? darkInkColors[0] : ultramarine);
    context.globalAlpha = 0.7;
    context.lineWidth = 0.8;
    context.beginPath();
    for (let step = 0; step <= 50; step++) {
      const x = step / 50;
      const wave = Math.sin(x * 3.8 - (line < 14 ? 1.35 : 2.7) + 0.19 * Math.sin(phase));
      const y = (line * 0.027 + 0.17 + wave * (line < 14 ? 0.16 : -0.13)) * height;
      context.lineTo(x * width, y);
    }
    context.stroke();
  }
  context.globalAlpha = 1;
}

function drawContours(context: CanvasRenderingContext2D, { width, height, phase, dark }: Frame) {
  const ink = context.createLinearGradient(width * 0.23, height * 0.78, width * 0.78, height * 0.19);
  ink.addColorStop(0, dark ? "#8cb7ff" : "#164381");
  ink.addColorStop(0.46, dark ? "#c5b2e6" : "#534677");
  ink.addColorStop(0.76, dark ? "#ff926d" : "#b63120");
  ink.addColorStop(1, dark ? "#ffd2a4" : "#c54e27");
  context.strokeStyle = ink;

  for (let line = 0; line < 44; line++) {
    const depth = (line + 3) / 46;
    context.globalAlpha = (line % 5 === 0 ? 0.96 : 0.63) * (1 - depth * 0.44);
    context.lineWidth = line % 5 === 0 ? 1.35 : 0.84;
    context.beginPath();
    for (let step = 0; step <= 120; step++) {
      const angle = step / 120 * tau;
      const bend = 1 + 0.21 * Math.sin(angle * 2 + depth * 3)
        + 0.12 * Math.cos(angle * 3 - depth * 5 + phase)
        + 0.045 * Math.sin(angle * 5 + depth * 8 - phase);
      const x = width * (0.66 - 0.2 * depth + Math.cos(angle) * depth * 0.63 * bend);
      const y = height * (0.37 + 0.21 * depth + Math.sin(angle) * depth * 0.55 * bend - Math.cos(angle) * depth * 0.22);
      context.lineTo(x, y);
    }
    context.closePath();
    context.stroke();
  }
  context.globalAlpha = 1;
}

const renderers = { field: drawField, landscape: drawLandscape, writing: drawWriting, contours: drawContours };

export function drawArt(artwork: Artwork, context: CanvasRenderingContext2D, frame: Frame) {
  context.clearRect(0, 0, frame.width, frame.height);
  renderers[artwork](context, frame);
}
