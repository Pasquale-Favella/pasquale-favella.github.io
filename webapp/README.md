# Webapp di Pasquale Favella

Base Next.js con App Router, TypeScript, Tailwind CSS 4 e shadcn/ui. Il progetto usa npm e ha un proprio `package-lock.json`.

## Avvio locale

Con Node.js 20.9 o superiore, esegui dalla root del repository i seguenti comandi.

```bash
cd webapp
npm ci
npm run dev
```

Apri l’indirizzo `Local` stampato da Next.js, di norma [localhost:3000](http://localhost:3000).

## Struttura

- `src/app` contiene le route, il layout e gli stili globali con i token del tema.
- `src/components/ui` contiene i componenti shadcn/ui. La pagina iniziale usa `Button`.
- `components.json` configura il preset Nova con Radix, la palette Neutral e gli alias `@/` verso `src/`.

Per aggiungere un componente dalla cartella `webapp`, usa la CLI installata nel progetto.

```bash
npm exec -- shadcn add input
```

Esegui `npm run lint` per il lint e `npm run build` per la build di produzione. Per avviare la build in locale, esegui `npm start`.
