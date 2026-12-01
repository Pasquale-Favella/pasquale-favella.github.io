/** @type {import('next-sitemap').IConfig} */
const config = {
  generateRobotsTxt: true, 
  sitemapSize: 7000 ,
  changefreq : 'never',
  siteUrl: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").href,
  outDir: "out",
  exclude: ["/_global-error", "/_not-found"],
};

export default config;
