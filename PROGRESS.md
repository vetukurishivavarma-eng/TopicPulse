# TopicPulse — Progress Checkpoint

Saved: 2026-12-25 (work in progress)

## What is done

- **Scaffold**: Next.js 15.5 (App Router) + React 19 + TypeScript + Tailwind v4, SQLite via better-sqlite3 + Drizzle ORM, optional Redis cache, vitest config, env files, security headers + nonce CSP middleware pending (middleware not written yet), .gitignore.
- **Core libs** (`src/lib/`):
  - `catalog.ts` — 20+ topics (commodities, indices, macro, stocks), plan definitions (free/pro/elite).
  - `impact.ts` — rule-based event detection, scoring, affected-assets map, action briefs, alert drafting (pure, testable).
  - `db/` — schema, DDL, connection/bootstrap, demo seeding (`seed-core.ts`).
  - `auth/` — scrypt password hashing, cookie sessions, guard.
  - `cache.ts`, `rate-limit.ts` (in-memory + optional Redis), `http.ts`, `validation.ts` (zod), `audit.ts`, `plans.ts`, `account.ts`.
  - `news/feeds.ts` — 15 RSS feeds (Google News + ET/LiveMint/BS) ingestion.
  - `market/quotes.ts` — Yahoo Finance quotes with seed fallback.
  - `alerts/engine.ts` — news processing, fan-out to users (watchlist/holdings/keywords), backfill, push/email dispatch, cleanup.
  - `alerts/queries.ts` — feed, detail, holdings signals.
  - `notify/push.ts` (VAPID + web-push), `notify/email.ts` (Resend/console).
  - `billing.ts` — plans checkout (Razorpay + demo mode), verify/activate, cancel, webhook w/ idempotency.
  - `tick.ts` — orchestrated ingest tick; `worker/index.ts` — worker loop.
- **API routes** (`src/app/api/`): health, auth (signup/login/logout/me), account (PATCH/DELETE/export/password), topics, market, watchlist, holdings, keywords, alerts (+detail/read/read-all), push (key/subscribe/test), billing (checkout/verify/cancel), webhooks/razorpay, cron/tick.
- **Scripts**: `scripts/tick.ts`, `scripts/seed.ts`, `scripts/inspect.ts`.
- **Verified**: `tsc --noEmit` passes; `scripts/tick.ts --force` ran successfully (19/20 Yahoo quotes, 14/15 feeds, 49 news inserted, alerts + user_alerts generated). Demo data seeded (8 sample stories + demo Pro account `demo@topicpulse.app / DemoPass!2026`).

## Known quick fixes queued (not yet applied)

1. `catalog.ts`: Kalyan Yahoo symbol `KALYAN.NS` → `KALYANKJIL.NS` (the only failed quote).
2. `quotes.ts`: use `meta.regularMarketChangePercent` (futures returned chartPreviousClose == price, giving 0% change).
3. Reduce low-signal noise: default `minImpact` → `medium` (DDL/schema/seed), skip news with `score < 34` in `processNewsItem`.
4. `src/middleware.ts` (nonce CSP) is referenced in planning but **not yet written**; `next.config.ts` headers also not written yet.
5. Tests (`tests/*.test.ts`) not written yet.
6. All UI pages/components not started yet (`src/app/layout.tsx`, `globals.css`, landing, pricing, auth, onboarding, dashboard, alert detail, watchlist, settings, privacy/terms, `public/sw.js`, manifest, icons).
7. README not written yet.
8. Build (`next build`) not yet run; worker not yet run alongside Next.

## How to resume

- Read this file, then continue with the TODO list in the session.
- Reset demo data: delete `data/` folder, then `npm run tick` / start app.
- Commands: `npm run dev`, `npm run dev:worker`, `npm run check`.
