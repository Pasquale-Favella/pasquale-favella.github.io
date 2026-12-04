<div align="center">

<a href="https://pasquale-favella.github.io/">
  <img src="public/og-image.jpg" alt="Pasquale Favella — Engineer for products, systems and interfaces" width="100%" />
</a>

# Blogfolio · Ink & Circuits

**A portfolio and blog drawn in ink, wired like a circuit board, and fully static.**
Articles are written as GitHub issues, pages are built at deploy time, and a small AI assistant runs entirely in your browser.

[**Visit the site →**](https://pasquale-favella.github.io/)

[![Build & deploy](https://github.com/Pasquale-Favella/pasquale-favella.github.io/actions/workflows/nextjs.yml/badge.svg)](https://github.com/Pasquale-Favella/pasquale-favella.github.io/actions/workflows/nextjs.yml)
![Next.js](https://img.shields.io/badge/Next.js-16-000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38bdf8?logo=tailwindcss&logoColor=white)
[![License: MIT](https://img.shields.io/badge/license-MIT-c0392b)](LICENSE)

</div>

---

## What's inside

| | |
|---|---|
| **Editorial design** | Bodoni Moda type on a paper grain texture. Hand-drawn Canvas illustrations join the hero, the sections and Vesuvius with one continuous ink trace that follows the scroll. Light and dark themes. Motion can be paused and respects `prefers-reduced-motion`. |
| **GitHub issues as a CMS** | Every **closed** issue labelled `documentation` becomes an article. Its other labels become tags. No database and no admin panel. |
| **Fully static** | `next build` exports plain HTML to `out/`, served by GitHub Pages. Each article gets its own page, sitemap entry and Open Graph metadata. |
| **Archive search** | Search, tag filters and pagination live in the URL, so every view can be shared. |
| **Comments** | Giscus threads on GitHub Discussions, styled to match the site's themes. |
| **Rich articles** | Highlighted code with copy buttons, heading permalinks, GFM tables and Mermaid diagrams. |
| **Pakybot** | An assistant that answers questions about the author, the projects and the articles. It runs Gemma 4 on **WebGPU in your browser**: no server, no API keys, no data leaves the page. |
| **Keyboard first** | `Ctrl/⌘ K` opens the command menu, `Alt+Shift+T` switches theme, `Alt+Shift+A` opens the assistant. |
| **Diff editor** | A Monaco side-by-side or inline diff tool at [`/diffeditor`](https://pasquale-favella.github.io/diffeditor). |

## Writing an article

Publishing doesn't need a code change:

1. Open an issue in this repository and write the article in Markdown.
2. Optionally add YAML front matter with a `description` for the archive card.
3. Add the `documentation` label, plus any labels you want as tags.
4. **Close the issue.** Closing it starts the workflow, which rebuilds and redeploys the site.

```markdown
---
description: How I keep a static site fresh without a CMS.
---

Your article starts here…
```

## Quick start

You need **Node.js 20.9 or later** (CI uses Node 24).

```bash
npm ci
cp .env.example .env.local   # optional, see docs/configuration.md
npm run dev                  # http://localhost:3000
```

| Script | What it does |
|---|---|
| `npm run dev` | Compiles the assistant worker with source maps, then starts the dev server |
| `npm run lint` | Runs ESLint with the Next.js core-web-vitals and TypeScript rules |
| `npm run build` | Compiles the worker, exports the static site to `out/`, then generates `sitemap.xml` and `robots.txt` |
| `npx serve out` | Serves the production export locally |

## Stack

**Next.js 16** (App Router, static export, Turbopack) · **React 19** · **TypeScript** · **Tailwind CSS 4** · **shadcn/ui** & Radix · **Motion** · **Jotai** · **nuqs** · **Octokit** · **React Markdown** · **Mermaid** · **Monaco** · **Giscus** · **AI SDK 7** + **LiteRT-LM** · **Zod** & **T3 Env**

## Documentation

| Guide | Contents |
|---|---|
| [Architecture](docs/architecture.md) | Folder layout, routing, the blog pipeline, design system, state |
| [Pakybot](docs/assistant.md) | How the in-browser assistant works: models, worker, tools |
| [Configuration](docs/configuration.md) | `site.ts`, environment variables |
| [Deployment & SEO](docs/deployment.md) | The GitHub Actions workflow, GitHub Pages, sitemap and metadata |

## License

[MIT](LICENSE) © Pasquale Favella
