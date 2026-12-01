# Blogfolio di Pasquale Favella

Sito statico con Next.js App Router, TypeScript, Tailwind CSS 4 e shadcn/ui.

## Sviluppo e build

Con Node.js 20.9 o superiore, dalla root del repository esegui questi comandi.

```bash
cd webapp
npm ci
npm run dev
```

Per generare l’export di produzione e servirlo in locale dalla cartella `webapp`, esegui questi comandi.

```bash
npm run lint
npm run build
npx --yes serve@14.2.8 out
```

L’output è in `webapp/out/` e può essere pubblicato su un host statico che serva URL come `/blog/31` dal file `blog/31.html`. La pipeline GitHub Pages del sito attuale punta ancora alla root del repository.

## Blog e design

- `src/app/(site)` raggruppa `/`, `/blog` e `/blog/[slug]`. Archivio e articoli condividono il layout di `/blog`.
- `src/config/site.ts` raccoglie l’identità del sito, il repository GitHub, l’etichetta di pubblicazione e le dimensioni delle liste.
- `src/lib/github.ts` configura Octokit con i retry. `src/lib/blog.ts` carica le issue chiuse con etichetta `documentation` di `Pasquale-Favella/pasquale-favella.github.io` e legge l’eventuale front matter YAML. La build conserva il numero issue negli indirizzi e genera una pagina per ogni articolo.
- `siteConfig.featuredProject` seleziona il repository da mostrare in homepage. Octokit legge nome, link, descrizione e topic da GitHub.
- Il layout radice ospita l’adapter nuqs. L’archivio esporta una prima pagina di articoli e usa `search`, `tag` e `page` nell’URL per ricerca, filtri e paginazione. I tag degli articoli aprono l’archivio con il filtro corrispondente.
- Gli articoli usano [shadcn Typeset](https://ui.shadcn.com/docs/typeset) per la tipografia. React Markdown genera il codice evidenziato e i permalink durante la build. Ogni blocco ha un pulsante per copiare il sorgente. I blocchi con linguaggio `mermaid` diventano diagrammi nel browser e mostrano il sorgente se il rendering fallisce. Per le immagini usa la sintassi Markdown con testo alternativo e, se serve, il titolo come didascalia.
- `siteConfig.blog.comments` configura Giscus. Ogni articolo usa il titolo storico della discussione. I temi condividono gli stili di `public/giscus/editorial.css` e le palette `paper.css` e `night.css`. Il widget carica gli stessi temi anche nella preview locale.
- La homepage usa Bodoni Moda e illustrazioni Canvas ispirate alle reference Ink & Circuits in `newdesign/`. Un tracciato continuo collega hero, sezioni e Vesuvio. Motion sincronizza l’impulso con lo scroll. Il puntatore illumina le piste vicine nella hero e nelle illustrazioni topografiche. Il movimento si può mettere in pausa e rispetta la preferenza di sistema.
- Il pulsante del tema alterna chiaro e scuro. La stessa azione è disponibile con `Alt+Shift+T` tramite TanStack Hotkeys. La prima visita segue il tema di sistema e la scelta viene salvata nel browser.
- Il Command Menu è disponibile nella navbar e con `Ctrl+K` oppure `⌘K`. La landing comprende Work e Writing. I repository di Work sono configurati in `src/config/site.ts`.

## SEO

La build conserva titoli, descrizioni, metadati Open Graph, direttive di indicizzazione e URL del blog storico. Dopo l’export, `next-sitemap` genera `sitemap.xml`, `sitemap-0.xml` e `robots.txt` con le impostazioni del sito originale.

La sitemap di `webapp` elenca la homepage, l’archivio e gli articoli esportati da questa build.

Per pubblicare un articolo nuovo o aggiornato, rigenera e pubblica `out/`. Vedi la [guida all’export statico](https://nextjs.org/docs/app/guides/static-exports) e la [documentazione dei metadati](https://nextjs.org/docs/app/getting-started/metadata-and-og-images).

## Configurazione

Next.js carica i file `.env*` in `webapp/` come nel progetto originario. Usa `.env.example` come riferimento per `.env.local`. T3 Env valida i valori durante la build in `src/env.ts`.

- `NEXT_PUBLIC_GITHUB_CLIENTID` e `NEXT_PUBLIC_GITHUB_SECRET` autenticano il download degli articoli durante la build. Se mancano, la build legge le issue pubbliche senza autenticazione.
- `NEXT_PUBLIC_SITE_URL` imposta il dominio usato da Open Graph, sitemap e robots. Il valore predefinito è `https://pasquale-favella.github.io`.
- `NEXT_PUBLIC_GOOGLE_VERIFICATION_CONTENT` aggiunge il meta tag di verifica Search Console quando impostata.
