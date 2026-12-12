# Homeboys* — Storefront (Stage 1)

Curated Nigerian thrift and secondhand fashion storefront (`Homeboys*`, signature `by Native Studios`). Stage 1 implements the static client-side storefront shell with sample archive data.

## Running Locally

```bash
npm install
npm run dev
```

## Building for Production

```bash
npm run build
```

The static bundle is generated in `dist/`. Cloudflare static hosting serves `index.html` as the SPA fallback automatically when no `404.html` is present (no wildcard `_redirects` rule needed).

## Data Layer & Future Supabase Swap

- Types live in `src/types.ts` (all prices stored as integer kobo; formatted via `formatNaira()` in `src/lib/money.ts`).
- Components only import `repository` from `src/data/repository.ts`.
- Stage 1 uses `src/data/mockRepository.ts` with clearly marked `SAMPLE` items and looks.
- To connect Supabase later, implement the `StoreRepository` interface in a new module and update the single export in `src/data/repository.ts`.

## Design Tokens & Placeholders

- Colours and fonts (`--font-logo`, `--font-signature`, `--font-display`, `--font-mono`) are centralized in `src/index.css` under `@theme`.
- Stage 1 copy/config placeholders are grouped in `src/lib/constants.ts`.
