# Architecture

The site is a Next.js App Router project exported as static HTML (`output: "export"` in `next.config.ts`). All data comes from GitHub at build time, so the deployed site has no backend.

## Folder layout

```text
src/
├── app/
│   ├── layout.tsx                  root layout: theme, Jotai store, nuqs adapter
│   ├── (site)/                     pages that share the navbar and footer
│   │   ├── page.tsx                landing page (hero, Work, Writing)
│   │   ├── blog/                   archive (/blog) and articles (/blog/[slug])
│   │   └── diffeditor/             Monaco diff tool
│   └── assistant-knowledge.json/   build-time JSON index for Pakybot
├── components/
│   ├── ink/                        Canvas ink and circuit illustrations
│   ├── assistant/                  Pakybot UI, worker and AI SDK provider
│   └── ui/                         shadcn/ui components
├── config/                         site.ts, assistant.ts
├── hooks/                          shared hooks
├── lib/                            GitHub client, blog loader, knowledge index
├── stores/                         Jotai atoms
└── env.ts                          T3 Env validation
```

## The blog pipeline

- `src/lib/github.ts` configures Octokit with the retry plugin.
- `src/lib/blog.ts` loads the **closed** issues of `Pasquale-Favella/pasquale-favella.github.io` labelled `documentation` (see `siteConfig.blog.publicationLabel`).
  - The YAML front matter is optional and parsed safely. Its `description` feeds the archive card and the excerpt. Without it, the first 160 characters of the body are used.
  - Every label except `documentation` becomes a tag.
  - In production the result is fetched once and shared within each build worker.
- `/blog/[slug]` uses the issue number as the slug, which keeps the URLs of the old blog (`/blog/31`). `generateStaticParams` exports one page per article.
- The archive exports a first page of articles. `search`, `tag` and `page` live in the URL (nuqs) for search, filters and pagination. The tags on an article open the archive with that filter.
- Articles use [shadcn Typeset](https://ui.shadcn.com/docs/typeset) for typography. React Markdown highlights code and adds heading permalinks at build time. Each code block has a copy button. `mermaid` blocks are rendered in the browser and fall back to their source if rendering fails. Images use Markdown syntax: the alt text is required, and the title becomes the caption.
- `siteConfig.blog.comments` configures Giscus. Each article reuses the discussion title of the old blog. The themes share `public/giscus/editorial.css` and the `paper.css` and `night.css` palettes.

## Design

- **Ink & Circuits**: Bodoni Moda and Instrument Serif headings, Inter body text, a paper grain texture and a vermilion accent.
- `src/components/ink/` draws the illustrations on Canvas. A continuous trace joins the hero, the sections and Vesuvius, and Motion keeps its pulse in sync with the scroll. The pointer lights up nearby traces in the hero and in the topographic illustrations. A worker (`ink-bake-worker.ts`) bakes the inked traces into bitmaps off the main thread.
- Animations can be paused (`stores/motion.ts`, remembered between visits) and respect the system's reduced motion setting.
- The theme button switches between light and dark, also with `Alt+Shift+T` via TanStack Hotkeys. The first visit follows the system theme.
- The command menu (`Ctrl+K` or `⌘K`) lists recent articles (or search results), navigation, tools, the assistant and preferences. The Work repositories are configured in `src/config/site.ts`. `siteConfig.featuredProject` reads the name, link, description and topics of the featured repository from GitHub.

## State

- `src/stores/` holds global state with [Jotai](https://jotai.org). `app-store.ts` creates the single store, which is passed to `<StoreProvider>` in the root layout and also read outside React (the chat transport uses `appStore.get`).
- `storage.ts` defines `atomWithSchemaStorage`: `atomWithStorage` on localStorage, validated with a Zod schema and synced across tabs. An invalid value falls back to the initial value.
- `stores/assistant.ts` keeps the model and thinking mode chosen in the prompt (persisted), the panel's open state and the derived atoms. `stores/diff-editor.ts` keeps the diff editor's preferences.
- `src/hooks/` holds the shared hooks: `use-assistant`, `use-still-motion`, `use-webgpu`, `use-footer-end-visible`, `use-toggle-theme`. Hooks used by a single module stay next to it (for example `components/ink` and `blog/[slug]/_hooks`).
