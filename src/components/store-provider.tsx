"use client";

import { Provider } from "jotai";
import type { ReactNode } from "react";
import { appStore } from "@/stores/app-store";

/** Gives every component the app's Jotai store. */
export function StoreProvider({ children }: { children: ReactNode }) {
  return <Provider store={appStore}>{children}</Provider>;
}
