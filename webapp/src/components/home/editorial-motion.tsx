"use client";

import { Pause, Play } from "lucide-react";
import { animate, type MotionValue, useMotionValue, useReducedMotion, useScroll, useSpring } from "motion/react";
import { useTheme } from "next-themes";
import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { drawArt, type Artwork } from "./draw-art";

type MotionState = {
  phase: MotionValue<number>;
  scrollY: MotionValue<number>;
  paused: boolean;
  playing: boolean;
  toggle: () => void;
};

const EditorialClock = createContext<MotionState | null>(null);
const pointerSpring = { stiffness: 58, damping: 24, mass: 0.75 };
const fullTurn = 2 * Math.PI;

export function useEditorialClock() {
  const clock = useContext(EditorialClock);
  if (!clock) throw new Error("Editorial artwork requires an EditorialMotion provider.");
  return clock;
}

export function EditorialMotion({ children, autoPlay = true }: { children: ReactNode; autoPlay?: boolean }) {
  const phase = useMotionValue(0);
  const { scrollY } = useScroll();
  const reducedMotion = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const playing = autoPlay && !paused && reducedMotion === false;

  useEffect(() => {
    if (!playing) return;

    const start = phase.get() % fullTurn;
    const animation = animate(phase, [start, start + fullTurn], {
      duration: 15,
      repeat: Infinity,
      ease: "linear",
      autoplay: false,
    });
    const updateVisibility = () => {
      if (document.hidden) animation.pause();
      else animation.play();
    };
    updateVisibility();
    document.addEventListener("visibilitychange", updateVisibility);

    return () => {
      animation.stop();
      document.removeEventListener("visibilitychange", updateVisibility);
    };
  }, [phase, playing]);

  return (
    <EditorialClock.Provider value={{ phase, scrollY, paused, playing, toggle: () => setPaused((value) => !value) }}>
      {children}
    </EditorialClock.Provider>
  );
}

export function EditorialMotionToggle() {
  const { paused, toggle } = useEditorialClock();
  const label = paused ? "Play illustration motion" : "Pause illustration motion";

  return (
    <Button
      type="button"
      size="icon-sm"
      variant="ghost"
      aria-label={label}
      title={label}
      onClick={toggle}
      className="motion-reduce:hidden"
    >
      {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
    </Button>
  );
}

export function EditorialArtwork({ artwork, className }: { artwork: Artwork; className: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { phase, scrollY, playing } = useEditorialClock();
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  const pointerX = useSpring(0, pointerSpring);
  const pointerY = useSpring(0, pointerSpring);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    let width = 0;
    let height = 0;
    let pixelRatio = 0;
    let visible = false;
    let pendingFrame = 0;
    let lastPaint = 0;
    const frozenScroll = scrollY.get();

    const paint = () => {
      if (!width || !height) return;
      drawArt(artwork, context, {
        width, height, phase: phase.get(), pointerX: pointerX.get(), pointerY: pointerY.get(), dark,
        scroll: artwork === "field" ? Math.min((playing ? scrollY.get() : frozenScroll) / height, 1) : 0,
      });
    };

    const resize = () => {
      const nextWidth = canvas.clientWidth;
      const nextHeight = canvas.clientHeight;
      const nextPixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
      if (width === nextWidth && height === nextHeight && pixelRatio === nextPixelRatio) return;
      width = nextWidth;
      height = nextHeight;
      pixelRatio = nextPixelRatio;
      canvas.width = Math.ceil(width * pixelRatio);
      canvas.height = Math.ceil(height * pixelRatio);
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      paint();
    };

    const schedulePaint = () => {
      if (!playing || !visible || pendingFrame) return;
      pendingFrame = requestAnimationFrame((timestamp) => {
        pendingFrame = 0;
        if (!visible || timestamp - lastPaint < 32) return;
        lastPaint = timestamp;
        paint();
      });
    };

    const movePointer = (event: PointerEvent) => {
      if (!visible || event.pointerType !== "mouse") return;
      const bounds = canvas.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width * 2 - 1;
      const y = (event.clientY - bounds.top) / bounds.height * 2 - 1;
      const influence = Math.max(0, Math.min(1, 2 - Math.max(Math.abs(x), Math.abs(y))));
      pointerX.set(x * influence);
      pointerY.set(y * influence);
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) paint();
    });
    intersection.observe(canvas);
    const unsubscribe = phase.on("change", schedulePaint);
    if (artwork === "field" && playing) {
      window.addEventListener("pointermove", movePointer, { passive: true });
    }
    resize();

    return () => {
      cancelAnimationFrame(pendingFrame);
      resizeObserver.disconnect();
      intersection.disconnect();
      unsubscribe();
      window.removeEventListener("pointermove", movePointer);
    };
  }, [artwork, dark, phase, playing, pointerX, pointerY, scrollY]);

  return <canvas ref={canvasRef} data-artwork={artwork} aria-hidden="true" className={className} />;
}
