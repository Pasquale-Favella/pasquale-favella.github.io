/**
 * Source of the worker that bakes inked traces into bitmaps off the main thread: a soft halo where
 * the ink soaks into the paper, the body itself, the pools in each bend and a sparse dry grain.
 * It is plain JavaScript started from a Blob URL, so it needs no bundler support for workers.
 */
const source = `
function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

self.onmessage = async ({ data }) => {
  const { job, traces, color, scale } = data;
  for (const [index, trace] of traces.entries()) {
    const { x, y, width, height } = trace.box;
    const canvas = new OffscreenCanvas(Math.max(1, Math.ceil(width * scale)), Math.max(1, Math.ceil(height * scale)));
    const context = canvas.getContext("2d");
    context.setTransform(scale, 0, 0, scale, -x * scale, -y * scale);
    const body = new Path2D(trace.body);
    context.fillStyle = color;
    context.strokeStyle = color;
    context.lineJoin = "round";
    // Halo: the body stroked wider and fainter, like ink spreading through paper fibres.
    for (const [spread, alpha] of [[7, 0.035], [5, 0.05], [3, 0.07]]) {
      context.globalAlpha = alpha;
      context.lineWidth = spread;
      context.stroke(body);
    }
    context.globalAlpha = trace.tone;
    context.fill(body);
    context.globalAlpha = trace.tone * 0.35;
    for (const pool of trace.pools) {
      context.beginPath();
      context.arc(pool.x, pool.y, pool.r, 0, Math.PI * 2);
      context.fill();
    }
    // Dry grain: a few pin-holes where the nib skipped over the tooth of the paper.
    const next = random(index * 131 + 7);
    context.globalCompositeOperation = "destination-out";
    const holes = Math.round(width * height * 0.02);
    for (let hole = 0; hole < holes; hole++) {
      context.globalAlpha = 0.25 + next() * 0.5;
      context.fillRect(x + next() * width, y + next() * height, 0.5 + next() * 0.7, 0.5 + next() * 0.7);
    }
    context.globalCompositeOperation = "source-over";
    const blob = await canvas.convertToBlob({ type: "image/png" });
    self.postMessage({ job, index, blob });
  }
};
`;

export function createInkBaker() {
  const url = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
  try {
    return new Worker(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}
