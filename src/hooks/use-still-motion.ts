"use client";

import { useAtomValue } from "jotai";
import { useReducedMotion } from "motion/react";
import { motionPausedAtom } from "@/stores/motion";

/** Whether the visitor paused the ink animations on this site. */
export function useMotionPaused() {
  return useAtomValue(motionPausedAtom);
}

/** Motion stops for visitors who ask their system for less of it, and when the site's animations are paused. */
export function useStillMotion() {
  const reduced = useReducedMotion() ?? false;
  return useMotionPaused() || reduced;
}
