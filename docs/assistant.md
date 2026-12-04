# Pakybot

Pakybot answers questions about Pasquale, his projects and his articles. It runs entirely in the browser on WebGPU. Where WebGPU isn't available, its button doesn't appear.

## Models

- Gemma 4 E2B (the default, about 2.3 GB) and E4B (about 3.3 GB) from `litert-community`, loaded from Hugging Face through `hf://` URIs.
- LiteRT-LM resolves the repository to its web file (`-gpu.litertlm`), pinned to a specific commit. The choice and the model data live in `src/config/assistant.ts`.

## Runtime

- [LiteRT-LM](https://developers.google.com/edge/litert-lm/js) (`@litert-lm/core`), Google's WebGPU runtime, runs in a Web Worker (`src/components/assistant/litert-worker.ts`).
- The worker loads the WASM runtime and downloads the model once into Cache Storage, in LiteRT-LM's cache format (SHA-256 keys, with a Web Lock shared across tabs). It then compiles the model and generates.
- The WASM runtime comes from jsDelivr, at the same version as the installed `@litert-lm/core`, Brotli-compressed and cached as immutable for a year.
- Before `dev` and `build`, `npm run build:worker` compiles the worker with esbuild to `public/workers/litert-worker.js`. The output is git-ignored and has source maps only in development. This step is needed because Turbopack's production build would copy `new URL("./worker.ts", import.meta.url)` as a raw file.

## AI SDK integration

- `src/components/assistant/litert-language-model.ts` is an [AI SDK](https://ai-sdk.dev) v7 provider (`LanguageModelV4`). It translates prompts and responses and uses LiteRT-LM's `Conversation` instead of `AutoToolChat`, so tool calls go back to the AI SDK, which runs them. Gemma's reasoning comes through as native reasoning.
- The `searchArticles`, `readArticle` and `listArticles` tools read `/assistant-knowledge.json`. The build generates this file with the title, tags, outline and excerpt of every article, plus the projects. The tools make no API calls.
- Zod schemas validate the index at build time and in the browser, the messages between page and worker, the tool outputs and the chat's data parts.

## Interface

- The profile used in the system prompt is `assistantProfile`.
- The UI is built from the shadcn Message, Bubble, Message Scroller, Trace, Input Group and Dropdown Menu components.
- It opens from the medallion in the bottom right, from the command menu, or with `Alt+Shift+A`.
