# Deployment & SEO

## GitHub Actions

`.github/workflows/nextjs.yml` runs on Node.js 24:

- on every push and pull request to `main`;
- when an issue is closed, which is how an article gets published.

Its steps are `npm ci`, `npm run lint` and `npm run build`, with the `NEXT_PUBLIC_*` values taken from the repository secrets (see [configuration](configuration.md)). Outside pull requests, it publishes `out/` to the `gh-pages` branch with `peaceiris/actions-gh-pages`. A newer run on the same ref cancels the one in progress.

## Static hosting

The export in `out/` can go on any static host that serves URLs like `/blog/31` from `blog/31.html`. To pick up a new or updated article, rebuild and republish `out/`. In CI this happens automatically. See the [static export guide](https://nextjs.org/docs/app/guides/static-exports).

## SEO

- The build keeps the titles, descriptions, Open Graph metadata, indexing directives and URLs of the old blog. See the [metadata docs](https://nextjs.org/docs/app/getting-started/metadata-and-og-images).
- After the export, `next-sitemap` (`next-sitemap.config.mjs`) writes `sitemap.xml`, `sitemap-0.xml` and `robots.txt` straight into `out/`. They list the landing page, the archive and every exported article.
