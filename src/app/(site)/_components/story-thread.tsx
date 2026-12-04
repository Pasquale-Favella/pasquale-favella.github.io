"use client";

import { animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";
import { startTransition, useEffect, useRef, useState } from "react";
import { type CircuitTrace, InkDefs, InkTraceBody, InkTraceLife, shapeTrace, useBakedInk, useInkColor } from "@/components/ink/hero-circuit";
import { buildInkTrace, harness, type InkTraceSpec } from "@/components/ink/ink-circuit";
import { type Point, randomFrom } from "@/components/ink/ink-core";
import { heroTail, panoramaSkyline, scenes } from "@/components/ink/ink-scenes";
import { useMotionPaused } from "@/hooks/use-still-motion";

type Story = {
  width: number;
  height: number;
  traces: CircuitTrace[];
  sun: { x: number; y: number; ring: number; at: number };
  /** The finale around the sun, revealed by its own timeline once the circuit arrives. */
  finale: { traces: CircuitTrace[]; centre: Point; radius: number; sky: string };
};

const none: CircuitTrace[] = [];
const lengthOf = (points: Point[]) => points.slice(1).reduce((sum, [x, y], index) => sum + Math.hypot(x - points[index][0], y - points[index][1]), 0);

/**
 * Lays out the story circuit. Positions are in page pixels inside `main`; each trace is drawn while
 * the reading line (a little below the middle of the screen) moves through its window.
 */
function layoutStory(main: HTMLElement): Story | null {
  const hero = main.querySelector("[data-artwork=hero]");
  const work = document.getElementById("work");
  const writing = document.getElementById("writing");
  const panorama = document.querySelector("[data-artwork=panorama]");
  if (!hero || !work || !writing || !panorama) return null;
  const base = main.getBoundingClientRect();
  const box = (element: Element) => {
    const rect = element.getBoundingClientRect();
    return { x: rect.left - base.left, y: rect.top - base.top, width: rect.width, height: rect.height };
  };
  const heroBox = box(hero);
  const workBox = box(work);
  const writingBox = box(writing);
  const footer = box(panorama);
  if (!heroBox.width || !footer.width) return null;

  const width = base.width;
  const height = footer.y + footer.height;
  const top = base.top + window.scrollY;
  const lastReading = document.documentElement.scrollHeight - window.innerHeight * 0.28 - top - 12;
  const seal = workBox.x + workBox.width;
  const [tailX, tailY] = heroTail(heroBox.width, heroBox.height);
  const heroEnd = heroBox.x + tailX;
  // Run in the gutter beside the content column, however wide the screen is: right under the hero's
  // drop when it lands in the gutter, so the two read as one line.
  const rail = heroEnd > seal + 4 && heroEnd < width - 2 ? heroEnd : seal + Math.min(36, Math.max(0, width - seal) / 2);
  const room = width - rail;
  const wide = window.matchMedia("(min-width: 64rem)").matches && room >= 20;
  // The pitch of the hero bus, on every screen, so its two lanes run straight on into these.
  const pitch = 6;
  // The same nib as the hero circuit, so the line carries on from it unchanged.
  const weight = 1.3;
  const workY = workBox.y;
  const writingY = writingBox.y;
  const tail: Point = [Math.min(heroBox.x + tailX, rail), heroBox.y + tailY];
  const sunSpec = scenes.panorama.sun!(footer.width, footer.height);
  const sun = { x: footer.x + sunSpec.x, y: footer.y + sunSpec.y, ring: sunSpec.radius * 1.55 };

  const pieces: { specs: InkTraceSpec[]; window: [number, number] }[] = [];
  const add = (specs: InkTraceSpec[], from: number, to: number) => pieces.push({ specs, window: [from, Math.min(lastReading, Math.max(to, from + 24))] });
  const single = (points: Point[], pad = 2.6): InkTraceSpec[] => [{ points, weight: weight * 0.85, pad }];

  // 1. The circuit picks up the hero's main trace where it leaves the plate and, with one 45° jog,
  // carries it over to the margin and down it: a single unbroken trace, with no joint to show.
  const ruleY = workY - 22;
  const footerY = footer.y - 40;
  const railFrom = workY + 8;
  const jog = rail - tail[0];
  const jogY = Math.max(tail[1] + 4, ruleY - jog);
  const lead: Point[] = jog < 2 ? [tail, [rail, railFrom]] : [tail, [tail[0], jogY], [rail, jogY + jog], [rail, railFrom]];
  const trunk: Point[] = [...lead, [rail, footerY]];
  const trunkFrom = tail[1] - 30;
  // The reading position at which the tip reaches the margin, if it is inked at an even pace.
  const leadTo = trunkFrom + (footerY - trunkFrom) * lengthOf(lead) / Math.max(1, lengthOf(trunk));
  add(harness(trunk, { lanes: 2, pitch, stagger: 0, weight, round: 16, swell: 0.25, landing: 0 }), trunkFrom, footerY);

  /** The reading position at which the tip of the margin trace passes `y`. */
  const railReading = (y: number) => leadTo + (y - railFrom) / Math.max(1, footerY - railFrom) * (footerY - leadTo);
  const railPace = (footerY - leadTo) / Math.max(1, footerY - railFrom);
  /** Grows a trace at the pace of the tip, starting where it leaves the trunk. */
  const grow = (specs: InkTraceSpec[], y: number, slower = 1.5) => {
    const from = railReading(y);
    add(specs, from, from + lengthOf(specs[0].points) * railPace * slower);
  };

  // 3. Beside the Writing chapter a new lane is born from a via.
  const spawnX = rail + pitch * 1.5;
  if (wide) {
    const spawnY = writingY + 26;
    add([{ points: [[rail + pitch / 2, spawnY - 18], [rail + pitch / 2, spawnY - 12], [spawnX, spawnY - 12 + pitch], [spawnX, footerY]], weight, pad: 2.4 }], railReading(spawnY - 18), footerY);
  }

  // Branches peel off the outer lanes as the tip passes: each one shares a short run with its lane,
  // curves out and runs on to a pad; now and then one forks.
  if (wide) {
    const random = randomFrom(29);
    let side = -1;
    for (const [from, to] of [[workY + 120, writingY - 110], [writingY + 120, footerY - 120]]) {
      for (let y = from + random() * 60; y < to; y += 170 + random() * 170) {
        const x = side < 0 ? rail - pitch / 2 : y > writingY ? spawnX : rail + pitch / 2;
        const space = side < 0 ? 26 : room - (x - rail) - 8;
        const reach = Math.min(space, 12 + random() * 14);
        if (reach >= 9) {
          const out = Math.min(8, reach * 0.45);
          const route: Point[] = [[x, y - 16], [x, y], [x + side * out, y + out], [x + side * reach, y + out]];
          grow(single(route, 2.2 + random() * 1.1), y - 16);
          if (side < 0 && random() > 0.55) {
            const forkX = x + side * (out + (reach - out) * 0.45);
            grow(single([[forkX, y + out], [forkX + side * 6, y + out + 6], [forkX + side * 11, y + out + 6]], 2), y + out * 2, 2);
          }
        }
        side = random() > 0.3 ? -side : side;
      }
    }
  }

  // 4. The lanes turn into the sky of the footer and come to rest on the ring around the sun.
  const lanes = wide ? 3 : 2;
  const centre = wide ? rail + pitch / 2 : rail;
  // Aim for the upper right of the ring, in open sky above the ridge.
  const landing: Point = [sun.x + Math.cos(-0.62) * sun.ring, sun.y + Math.sin(-0.62) * sun.ring];
  const bend = Math.max(20, landing[1] - footer.y - 6);
  const finale: Point[] = [[centre, footerY], [centre, footer.y + 6], [centre - bend, footer.y + 6 + bend], [landing[0], footer.y + 6 + bend]];
  const finaleFrom = footerY;
  add(harness(finale, { lanes, pitch, stagger: 10, weight }), finaleFrom, finaleFrom + lengthOf(finale) * 0.55);

  // The finale, drawn on its own 0 → 1 timeline: an inked ring closes around the sun from the
  // landing point, then short rays sprout from it, mirroring the hero.
  const ringPoints: Point[] = Array.from({ length: 97 }, (_, step) => {
    const angle = -0.62 - (step / 96) * Math.PI * 1.93;
    return [sun.x + Math.cos(angle) * sun.ring, sun.y + Math.sin(angle) * sun.ring];
  });
  const rayLength = sun.ring * (wide ? 0.42 : 0.36);
  const rays = [-1.62, -2.3, -2.95].map((angle, index): InkTraceSpec => {
    const start: Point = [sun.x + Math.cos(angle) * sun.ring, sun.y + Math.sin(angle) * sun.ring];
    const tip: Point = [start[0] + Math.cos(angle) * rayLength, start[1] + Math.sin(angle) * rayLength];
    const run = Math.sign(Math.cos(angle)) * rayLength * (0.5 + index * 0.12);
    return { points: [start, tip, [tip[0] + run, tip[1]]], weight: weight * 0.9, pad: 3, delay: 0.4 + index * 0.1 };
  });
  const finaleTraces = [
    shapeTrace(buildInkTrace({ points: ringPoints, weight: weight * 0.95, pad: 2.6 }, 401), 401, [0.02, 0.5], 0.06),
    ...rays.map((spec, index) => shapeTrace(buildInkTrace(spec, 409 + index), 409 + index, [spec.delay!, spec.delay! + 0.32], 0.06)),
  ];

  let seed = 0;
  const traces = pieces.flatMap(({ specs, window }) => specs.map((spec) => {
    seed += 1;
    return shapeTrace(buildInkTrace(spec, seed * 17 + 5), seed, window, 40);
  }));
  const finaleEnd = pieces.at(-1)!.window[1];
  return {
    width, height, traces,
    sun: { ...sun, x: landing[0], y: footer.y + 6 + bend, at: finaleEnd },
    finale: {
      traces: finaleTraces,
      centre: [sun.x, sun.y],
      radius: sunSpec.radius,
      // Everything around the sun stays in the sky, so the ridge passes in front of it.
      sky: `M${footer.x} ${footer.y - 4000}${panoramaSkyline(footer.width, footer.height).map(([x, y]) => `L${(footer.x + x).toFixed(1)} ${(footer.y + y).toFixed(1)}`).join("")}L${footer.x + footer.width} ${footer.y - 4000}Z`,
    },
  };
}

/**
 * The thread that tells the landing as one story: an ink circuit that carries on from the hero,
 * grows as it descends through the chapters and comes to rest on the sun in the footer.
 * The reader's scroll inks it in, smoothed by a spring.
 */
export function StoryThread() {
  const svg = useRef<SVGSVGElement>(null);
  const [story, setStory] = useState<Story | null>(null);
  const top = useRef(0);
  const paused = useMotionPaused();
  const reducedMotion = useReducedMotion() ?? false;
  const still = paused || reducedMotion;

  const color = useInkColor();
  const images = useBakedInk(story?.traces ?? none, color);
  const finaleImages = useBakedInk(story?.finale.traces ?? none, color);
  const { scrollY } = useScroll();
  const viewport = useMotionValue(800);
  const reading = useTransform(() => scrollY.get() + viewport.get() * 0.72 - top.current);
  const inked = useSpring(reading, { stiffness: 70, damping: 22, restDelta: 0.5 });
  const complete = useMotionValue(Number.MAX_SAFE_INTEGER);
  const progress = still ? complete : inked;

  const arriveAt = useRef(Number.MAX_SAFE_INTEGER);
  const arrived = useRef(false);
  const finale = useMotionValue(still ? 1 : 0);
  const arrival = useTransform(finale, [0, 0.12, 1], [0, 1, 0.55]);
  const glow = useTransform(finale, [0.35, 0.75, 1], [0, 0.6, 0.38]);
  const glowScale = useTransform(finale, [0.35, 1], [0.7, 1.12]);

  // When the circuit reaches the sun the finale plays on its own timeline; scrolling back rewinds it.
  const arrive = (value: number) => {
    const now = value >= arriveAt.current - 1;
    if (now === arrived.current || still) return;
    arrived.current = now;
    animate(finale, now ? 1 : 0, now ? { duration: 3.4, ease: [0.3, 0.1, 0.2, 1] } : { duration: 0.7, ease: "easeIn" });
  };

  useMotionValueEvent(progress, "change", (value) => {
    arrive(value);
  });

  useEffect(() => {
    const main = svg.current?.parentElement;
    if (!main) return;
    let frame = 0;
    let placed = false;
    const build = () => {
      frame = 0;
      top.current = main.getBoundingClientRect().top + window.scrollY;
      viewport.set(window.innerHeight);
      const next = layoutStory(main);
      if (next) {
        // The spring was created with placeholder measurements (an 800px viewport, `main` at the top
        // of the page). Start it at the real reading line, or it would ink in a stretch of the thread
        // and pull it back as it settles: on a phone, where the hero is short, that shows as a flash.
        if (!placed) inked.jump(scrollY.get() + window.innerHeight * 0.72 - top.current);
        placed = true;
        arriveAt.current = next.sun.at;
        // Mounting the whole circuit is a large render: let React slice it around user input.
        startTransition(() => setStory(next));
      }
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(build);
    };
    // The thread sits below the fold on arrival: lay it out once the page has settled.
    const idle = window.requestIdleCallback ?? ((callback: () => void) => window.setTimeout(callback, 600));
    const cancelIdle = window.cancelIdleCallback ?? window.clearTimeout;
    let ready = false;
    const first = idle(() => {
      ready = true;
      schedule();
    }, { timeout: 2000 });
    const relayout = () => {
      if (ready) schedule();
    };
    const observer = new ResizeObserver(relayout);
    observer.observe(main);
    const footer = document.querySelector("[data-artwork=panorama]");
    if (footer) observer.observe(footer);
    document.fonts?.ready.then(relayout);
    window.addEventListener("resize", relayout);
    return () => {
      cancelIdle(first);
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", relayout);
    };
  }, [viewport, inked, scrollY]);

  useEffect(() => {
    if (still) finale.jump(1);
  }, [finale, still]);

  useEffect(() => {
    if (!story) return;
    const value = progress.get();
    arrive(value);
    // arrive only reads refs and motion values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progress, story]);

  if (!story || !color) return <svg ref={svg} aria-hidden="true" className="pointer-events-none absolute top-0 left-0" width={0} height={0} />;
  const frame = { width: story.width, height: story.height, viewBox: `0 0 ${story.width} ${story.height}` };
  const layer = "pointer-events-none absolute top-0 left-0 z-[1] overflow-visible will-change-transform dark:opacity-80";

  return (
    <>
      {/* The inked circuit itself: baked images revealed along their paths, nothing here is filtered per frame. */}
      <svg ref={svg} aria-hidden="true" className={layer} {...frame}>
        <defs>
          <clipPath id="story-sky" clipPathUnits="userSpaceOnUse"><path d={story.finale.sky} /></clipPath>
        </defs>
        {story.traces.map((trace, index) => (
          <InkTraceBody key={`${story.width}-${story.height}-${index}`} trace={trace} progress={progress} image={images[index]} />
        ))}
        <g clipPath="url(#story-sky)">
          {story.finale.traces.map((trace, index) => (
            <InkTraceBody key={`finale-${story.width}-${index}`} trace={trace} progress={finale} image={finaleImages[index]} />
          ))}
        </g>
      </svg>
      {/* What moves: nib beads, pads, ink spreading, the sun's glow and the gold current. */}
      <svg aria-hidden="true" className={layer} {...frame}>
        <InkDefs id="story-ink" />
        <defs>
          <radialGradient id="story-glow">
            <stop offset="0" stopOpacity="0.8" style={{ stopColor: "var(--thread-glow)" }} />
            <stop offset="1" stopOpacity="0" style={{ stopColor: "var(--thread-glow)" }} />
          </radialGradient>
        </defs>
        {story.traces.map((trace, index) => (
          <InkTraceLife key={`${story.width}-${story.height}-${index}`} trace={trace} progress={progress} live={!still} index={index} defs="story-ink" />
        ))}
        <g clipPath="url(#story-sky)">
          {/* The sun warms as the ring closes around it. */}
          <motion.circle
            cx={story.finale.centre[0]}
            cy={story.finale.centre[1]}
            r={story.finale.radius * 2.1}
            fill="url(#story-glow)"
            style={{ opacity: glow, scale: glowScale, transformBox: "fill-box", transformOrigin: "center" }}
          />
          {story.finale.traces.map((trace, index) => (
            <InkTraceLife key={`finale-${story.width}-${index}`} trace={trace} progress={finale} live={!still} index={index + 50} defs="story-ink" />
          ))}
          <motion.circle
            cx={story.sun.x}
            cy={story.sun.y}
            r={22}
            fill="url(#story-glow)"
            style={{ opacity: arrival, scale: arrival, transformBox: "fill-box", transformOrigin: "center" }}
          />
        </g>
      </svg>
    </>
  );
}
