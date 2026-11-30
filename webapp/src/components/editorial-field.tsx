"use client";

import { useEffect, useRef } from "react";
import { useSpring } from "motion/react";

const warm = "#e74423";
const cool = "#173570";
const tau = 2 * Math.PI;
const introDuration = 3800;
const spring = { stiffness: 60, damping: 20, mass: 0.8 };
const spine = [0.84, 0.82, 0.72, 0.56, 0.60, 0.61, 0.52, 0.41, 0.27, 0.22, 0.15];

function spineX(progress: number) {
  const position = progress * (spine.length - 1);
  const index = Math.min(Math.floor(position), spine.length - 2);
  const fraction = position - index;
  const previous = spine[Math.max(0, index - 1)];
  const start = spine[index];
  const end = spine[index + 1];
  const next = spine[Math.min(spine.length - 1, index + 2)];
  const startSlope = (end - previous) / 2;
  const endSlope = (next - start) / 2;

  // Cubic Hermite interpolation keeps the centerline smooth through its bends.
  return start + fraction * (
    startSlope + fraction * (
      3 * (end - start) - 2 * startSlope - endSlope
      + fraction * (2 * (start - end) + startSlope + endSlope)
    )
  );
}

function section(progress: number) {
  const envelope = 0.58 + 0.42 * Math.sin(Math.PI * progress);
  const spread = envelope * (0.03 + 0.16 * (0.5 + 0.5 * Math.sin(tau * (2.45 * progress - 0.06))));
  return {
    x: spineX(progress),
    y: 0.035 + 0.93 * progress,
    spread,
    twist: tau * (1.52 * progress + 0.08),
  };
}

const sections = Array.from({ length: 81 }, (_, index) => section(index / 80));

function createParticles() {
  let seed = 1309;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const particles = Array.from({ length: 1860 }, (_, index) => {
    const sampledProgress = 0.035 + 0.93 * random();
    const cluster = index % 2 === 0 ? 0.32 : 0.73;
    const progress = index % 5 < 3 ? sampledProgress : (sampledProgress + 3 * cluster) / 4;
    const { x, y, spread, twist } = section(progress);
    const angle = tau * random();
    const scatter = (0.012 + 0.36 * spread) * Math.sqrt(-2 * Math.log(1 - random()));
    const radius = Math.pow(random(), 4);
    const isWarm = progress + (random() - 0.5) * 0.2 < 0.58;

    return {
      x: x + scatter * Math.cos(angle) + 0.013 * Math.sin(twist),
      y: y + scatter * 0.62 * Math.sin(angle),
      size: 0.57 + 1.28 * radius,
      isWarm,
      emphasis: radius > 0.34,
    };
  });

  return [
    particles.filter((particle) => !particle.isWarm && !particle.emphasis),
    particles.filter((particle) => particle.isWarm && !particle.emphasis),
    particles.filter((particle) => !particle.isWarm && particle.emphasis),
    particles.filter((particle) => particle.isWarm && particle.emphasis),
  ];
}

const particleGroups = createParticles();

function drawGuides(context: CanvasRenderingContext2D, width: number, height: number) {
  const radius = Math.min(width, height) * 0.37;
  const centerX = width * 0.55;
  const centerY = height * 0.48;
  const axisX = width * 0.38;
  const top = height * 0.09;
  const bottom = height * 0.88;

  context.lineWidth = 0.7;
  context.strokeStyle = "rgba(60, 70, 98, 0.24)";
  context.beginPath();
  context.arc(centerX, centerY, radius, 0, tau);
  context.stroke();

  context.strokeStyle = "rgba(171, 82, 54, 0.27)";
  context.beginPath();
  context.moveTo(axisX, top);
  context.lineTo(axisX, bottom);
  context.moveTo(axisX - 4, top);
  context.lineTo(axisX + 4, top);
  context.moveTo(axisX - 4, bottom);
  context.lineTo(axisX + 4, bottom);
  context.stroke();

  context.strokeStyle = "rgba(60, 70, 98, 0.24)";
  context.beginPath();
  context.moveTo(width * 0.72, height * 0.77);
  context.lineTo(width * 0.72, height * 0.93);
  context.lineTo(width * 0.88, height * 0.93);
  context.stroke();

  context.fillStyle = warm;
  context.fillRect(axisX - 2, height * 0.57 - 2, 4, 4);
  context.fillStyle = cool;
  context.fillRect(width * 0.72 - 2, height * 0.77 - 2, 4, 4);
}

function strandGradient(context: CanvasRenderingContext2D, height: number) {
  const gradient = context.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, "rgba(231, 68, 35, 0)");
  gradient.addColorStop(0.15, "rgba(231, 68, 35, 0.6)");
  gradient.addColorStop(0.4, "rgba(231, 68, 35, 0.76)");
  gradient.addColorStop(0.55, "rgba(170, 55, 36, 0.77)");
  gradient.addColorStop(0.65, "rgba(34, 54, 111, 0.75)");
  gradient.addColorStop(0.86, "rgba(23, 53, 112, 0.62)");
  gradient.addColorStop(1, "rgba(23, 53, 112, 0)");

  return gradient;
}

function drawField(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  gradient: CanvasGradient,
  time: number,
  pointerX: number,
  pointerY: number,
) {
  context.clearRect(0, 0, width, height);
  drawGuides(context, width, height);

  const phase = time * 0.00028;
  const offsetX = width * pointerX * 0.018;
  const offsetY = height * pointerY * 0.015;
  const compact = width < 440;
  const strands = compact ? 32 : 52;
  const ribbon = sections.map(({ x, y, spread, twist }) => {
    const turn = twist + 0.16 * Math.sin(phase + 4 * y);
    return {
      x: width * (x + 0.009 * Math.sin(phase + 9 * y)) + offsetX,
      y: height * y + offsetY,
      acrossX: width * spread * Math.cos(turn),
      acrossY: height * 0.59 * spread * Math.sin(turn),
      curl: width * 0.021 * Math.sin(turn * 1.24 + phase * 0.53),
    };
  });
  context.strokeStyle = gradient;
  context.lineWidth = compact ? 0.6 : 0.72;

  for (let strand = 0; strand < strands; strand++) {
    const across = (2 * strand) / (strands - 1) - 1;
    const edge = across * across;
    context.globalAlpha = 0.23 + 0.38 * (1 - Math.abs(across));
    context.beginPath();
    const start = ribbon[0];
    context.moveTo(start.x + across * start.acrossX + edge * start.curl, start.y + across * start.acrossY);
    for (let index = 1; index < ribbon.length; index++) {
      const { x, y, acrossX, acrossY, curl } = ribbon[index];
      context.lineTo(x + across * acrossX + edge * curl, y + across * acrossY);
    }
    context.stroke();
  }

  const particleScale = compact ? 0.76 : 1;
  particleGroups.forEach((particles, group) => {
    context.fillStyle = group % 2 ? warm : cool;
    context.globalAlpha = group < 2 ? 0.39 : 0.7;
    for (let index = 0; index < particles.length; index += compact ? 2 : 1) {
      const { x, y, size } = particles[index];
      const drift = Math.sin(phase * 1.4 + 14 * y + 7 * x);
      const px = width * (x + 0.01 * drift) + offsetX * 1.3;
      const py = height * (y + 0.004 * drift) + offsetY * 1.3;
      const diameter = size * particleScale;
      context.fillRect(px, py, diameter, diameter);
    }
  });
  context.globalAlpha = 1;
}

export function EditorialField() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointerX = useSpring(0, spring);
  const pointerY = useSpring(0, spring);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0;
    let height = 0;
    let scale = 0;
    let gradient: CanvasGradient | undefined;
    let frame = 0;
    let time = 0;
    let previous = 0;
    let inView = false;
    let needsPaint = true;

    const canAnimate = () => inView && width > 0 && height > 0
      && !document.hidden && !motionPreference.matches;

    const paint = (staticFrame = false) => {
      if (!gradient) return;
      drawField(
        context,
        width,
        height,
        gradient,
        staticFrame ? 0 : time,
        staticFrame ? 0 : pointerX.get(),
        staticFrame ? 0 : pointerY.get(),
      );
    };

    const tick = (timestamp: number) => {
      if (!previous) previous = timestamp;
      const elapsed = timestamp - previous;
      // Limit canvas redraws to 30 Hz, including on high-refresh displays.
      if (elapsed >= 1000 / 30 - 1) {
        time = Math.min(time + Math.min(elapsed, 66), introDuration);
        previous = timestamp;
        paint();
        needsPaint = false;
      }
      if (time < introDuration || needsPaint) {
        frame = window.requestAnimationFrame(tick);
      } else {
        frame = 0;
        previous = 0;
      }
    };

    const updatePlayback = () => {
      if (canAnimate()) {
        if (!frame && (time < introDuration || needsPaint)) {
          frame = window.requestAnimationFrame(tick);
        }
        return;
      }

      window.cancelAnimationFrame(frame);
      frame = 0;
      previous = 0;
      needsPaint = true;
      pointerX.jump(0);
      pointerY.jump(0);
    };

    const updateMotionPreference = () => {
      updatePlayback();
      if (motionPreference.matches) {
        time = 0;
        paint(true);
      }
    };

    const resize = () => {
      const nextWidth = canvas.clientWidth;
      const nextHeight = canvas.clientHeight;
      const nextScale = Math.min(window.devicePixelRatio || 1, 1.75);
      if (nextWidth === width && nextHeight === height && nextScale === scale) return;

      width = nextWidth;
      height = nextHeight;
      scale = nextScale;
      canvas.width = Math.ceil(width * scale);
      canvas.height = Math.ceil(height * scale);
      context.setTransform(scale, 0, 0, scale, 0, 0);
      gradient = width && height ? strandGradient(context, height) : undefined;
      paint(motionPreference.matches);
      updatePlayback();
    };

    const trackPointer = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || !canAnimate()) return;

      const bounds = canvas.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      const x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
      const y = ((event.clientY - bounds.top) / bounds.height) * 2 - 1;
      const influence = Math.max(0, Math.min(1, 2 - Math.max(Math.abs(x), Math.abs(y))));
      pointerX.set(x * influence);
      pointerY.set(y * influence);
    };

    const resetPointer = () => {
      if (!canAnimate()) return;
      pointerX.set(0);
      pointerY.set(0);
    };

    const redrawOnPointerChange = () => {
      if (!canAnimate()) return;
      needsPaint = true;
      updatePlayback();
    };
    const stopWatchingPointerX = pointerX.on("change", redrawOnPointerChange);
    const stopWatchingPointerY = pointerY.on("change", redrawOnPointerChange);

    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
    const visibilityObserver = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      updatePlayback();
    });
    visibilityObserver.observe(canvas);
    motionPreference.addEventListener("change", updateMotionPreference);
    document.addEventListener("visibilitychange", updatePlayback);
    window.addEventListener("pointermove", trackPointer, { passive: true });
    document.documentElement.addEventListener("pointerleave", resetPointer);

    return () => {
      window.cancelAnimationFrame(frame);
      stopWatchingPointerX();
      stopWatchingPointerY();
      resizeObserver.disconnect();
      visibilityObserver.disconnect();
      motionPreference.removeEventListener("change", updateMotionPreference);
      document.removeEventListener("visibilitychange", updatePlayback);
      window.removeEventListener("pointermove", trackPointer);
      document.documentElement.removeEventListener("pointerleave", resetPointer);
    };
  }, [pointerX, pointerY]);

  return <canvas aria-hidden="true" ref={canvasRef} className="pointer-events-none block h-full w-full" />;
}
