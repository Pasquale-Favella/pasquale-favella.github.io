import "server-only";

import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";
import { siteConfig } from "@/config/site";

// The GitHub keys retain their legacy names and are only used during the build.
export const env = createEnv({
  server: {
    NEXT_PUBLIC_GITHUB_CLIENTID: z.string().trim().optional(),
    NEXT_PUBLIC_GITHUB_SECRET: z.string().trim().optional(),
    NEXT_PUBLIC_SITE_URL: z.url({ protocol: /^https?$/ }).default(siteConfig.defaultUrl),
    NEXT_PUBLIC_GOOGLE_VERIFICATION_CONTENT: z.string().trim().optional(),
  },
  runtimeEnv: { ...process.env },
  emptyStringAsUndefined: true,
});
