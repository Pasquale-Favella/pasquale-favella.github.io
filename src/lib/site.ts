import type { Metadata } from "next";
import { env } from "@/env";

export const siteUrl = new URL(env.NEXT_PUBLIC_SITE_URL);

export function pageMetadata(title: string, description: string): Metadata {
  return { title, description, robots: "index,follow" };
}
