# Configuration

## `src/config/site.ts`

The site's identity lives in a single object:

| Key | Purpose |
|---|---|
| `author`, `headline`, `description` | Name, role and the hero text |
| `github` | Repository used as the CMS and GitHub API version |
| `featuredProject` | Repository shown on the landing page |
| `work` | Repositories listed under Work |
| `keyboard` | Shortcuts for the command menu, theme and assistant |
| `navigation`, `tools` | Navbar links and command menu tools |
| `blog` | Publication label, archive page size, Giscus settings |

The assistant's models and profile live in `src/config/assistant.ts`.

## Environment variables

Next.js loads `.env*` files from the repository root. Copy `.env.example` to `.env.local`, which git ignores. T3 Env validates the values at build time in `src/env.ts`. Every variable is optional.

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_GITHUB_CLIENTID`, `NEXT_PUBLIC_GITHUB_SECRET` | Authenticate the GitHub calls during the build, which raises the rate limit. Without them, the build reads the public issues anonymously. Despite the prefix, they're only read on the server during the build and never reach the browser. |
| `NEXT_PUBLIC_SITE_URL` | Domain used by Open Graph, the sitemap and robots.txt. Defaults to `https://pasquale-favella.github.io`. |
| `NEXT_PUBLIC_GOOGLE_VERIFICATION_CONTENT` | Adds the Search Console verification meta tag when set. |
