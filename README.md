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

## Wishlist Alert and Contest API

Apply `supabase/migrations/20261213000000_wishlist_alerts_and_contests.sql`, `supabase/migrations/20261214000000_wishlist_bidding.sql`, and `supabase/migrations/20261214220000_wishlist_bid_runner_up_fallback.sql` to the Supabase database, in that order. The routes use the server-only `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`; never expose the service-role key to the browser. The client must generate and persist a random UUID as its `wishlist_id` and register each saved/removed garment with the items route. A wishlist ID identifies an anonymous browser wishlist, not an authenticated account.

- `POST /api/wishlist/items` with `{ "wishlist_id": "<uuid>", "product_id": "<uuid>", "saved": true|false }` registers or removes wishlist membership.
- `POST /api/wishlist/alerts` with `{ "wishlist_id": "<uuid>", "product_id": "<uuid>", "email": "optional", "instagram": "optional" }` stores one or both contact channels. Registration fails unless the garment is already on that wishlist.
- `POST /api/wishlist/contests` with `{ "wishlist_id": "<uuid>", "product_id": "<uuid>" }` starts a 30-minute contest only for a wishlisted, unsold garment. Other registered wishlisters receive a `contest_started` notification.
- `GET /api/wishlist/notifications?wishlist_id=<uuid>` returns the notifications for that browser wishlist.

The database trigger creates one sold notification event per garment, on its first transition to sold, and queues notifications for its registered wishlisters with any saved alert contact details. Contest and sold notification records are available through the notifications API; outbound email or Instagram delivery requires a separate delivery provider.

## Design Tokens & Placeholders

- Colours and fonts (`--font-logo`, `--font-signature`, `--font-display`, `--font-mono`) are centralized in `src/index.css` under `@theme`.
- Stage 1 copy/config placeholders are grouped in `src/lib/constants.ts`.
