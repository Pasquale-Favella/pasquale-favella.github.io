"use client";

import { useEffect, useState } from "react";
import { detectWebGPU } from "@/components/assistant/runtime";

/** undefined while checking, then whether this browser has a usable WebGPU adapter. */
export function useWebGPU() {
  const [webgpu, setWebgpu] = useState<boolean | undefined>();
  useEffect(() => {
    let active = true;
    detectWebGPU().then((value) => active && setWebgpu(value));
    return () => {
      active = false;
    };
  }, []);
  return webgpu;
}
