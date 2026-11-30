import legacyConfig from "../next-sitemap.config.js";

/** @type {import('next-sitemap').IConfig} */
const config = {
  ...legacyConfig,
  siteUrl: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://pasquale-favella.github.io").href,
  outDir: "out",
  exclude: ["/_global-error", "/_not-found"],
};

export default config;
