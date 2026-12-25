# TopicPulse

**News that moves your money — decoded before the market does.**

TopicPulse is a subscription news-intelligence app for Indian markets. It continuously reads public news wires, classifies each story with a deterministic rules-based engine, and delivers short, actionable alerts about **gold, silver, crude oil, indices, the rupee, macro drivers and 13 Indian stocks** — matched to what you watch, what you hold and keywords you track.

> TopicPulse is an information and educational tool. It is **not** SEBI-registered investment advice and cannot guarantee profits. Markets involve risk.

---

## Features

- **Live market pulse** — quotes + sparklines for commodities, indices, USD/INR and stocks (Yahoo Finance public chart API, seeded fallback).
- **Impact engine** — event detection (rate moves, inflation, rupee, earnings, upgrades/downgrades, geopolitics, regulation, commodity moves), direction, 0–100 impact score, confidence level, affected-asset map with reasons and a "what to consider" brief.
- **Alerts feed** — ranked, filterable (unread / high impact / bullish / bearish / topic), mark read, paginated, polling every 30s.
- **Watchlist** — follow topics from a curated 22-topic catalogue; adding a topic backfills the last 24h of relevant alerts.
- **Holdings tracker (Pro/Elite)** — enter quantity + average price; live P&L view and the latest direct/indirect signal per stock with a link to the underlying brief.
- **Keyword alerts (Pro/Elite)** — track themes like `fed`, `opec`, `q3 results`.
- **Delivery channels** — in-app feed for everyone; browser push (web-push/VAPID) and email (Resend) for paid plans; Free is delayed 15 minutes.
- **Free Pro trial** — every new signup gets 7 days of Pro (`TRIAL_DAYS`, set `0` to disable) with no card required: real-time alerts, push, email, holdings and keywords. Trial banner and billing UI show days left; when it ends the account simply drops to Starter with data kept. Buying any paid plan clears the trial.
- **Lifecycle emails** — branded HTML alert emails with one-click unsubscribe (`List-Unsubscribe` + signed token, no login needed), welcome email on signup (mentions the trial), payment receipts, automatic renewal reminders 3 days before a paid period ends, and a trial-ending reminder in the last 24 hours (all deduplicated in `email_reminders`; no auto-charge).
- **Automatic housekeeping** — the tick prunes expired sessions/password resets, expires lapsed paid plans, and applies retention (news/alerts 60 days, audit logs 180 days, stale reminders 1 year).
- **Plans & billing** — Starter (free), Pro ₹299/month, Elite ₹799/month. Razorpay checkout with signature verification + webhook reconciliation + idempotency; a built-in demo checkout for local evaluation.
- **Accounts & recovery** — email/password signup, sign-in, password change, and a self-serve **forgot password** flow (single-use hashed token, 30-minute expiry, emails a branded link; all sessions are revoked on reset).
- **Installable PWA** — manifest, icons, service worker with offline fallback page and web push handlers; works as an app on desktop and mobile.
- **SEO ready** — metadata/Open Graph/Twitter tags, `robots.txt` rules that exclude private app areas, and `sitemap.xml`.
- **Privacy & security** — scrypt password hashes, hashed session tokens in HTTP-only cookies, CSRF origin checks, rate limiting, zod validation, nonce-based CSP in production, audit log with hashed IPs, JSON data export, account deletion (DPDP/GDPR-aligned).

---

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 15 (App Router, Route Handlers) + React 19 + TypeScript |
| Styling | Tailwind CSS v4 |
| Database | SQLite (`better-sqlite3`) + Drizzle ORM, WAL mode |
| Cache / rate limit | In-memory, optional Redis (`ioredis`) via `REDIS_URL` |
| Validation | zod |
| News ingestion | RSS (Google News clusters + Economic Times, LiveMint, Business Standard) via `fast-xml-parser` |
| Market data | Yahoo Finance public chart endpoint |
| Push / email | `web-push` (VAPID) / Resend REST API (console fallback) |
| Payments | Razorpay REST API + webhook, or demo mode |
| Worker | `tsx` long-running process (`src/worker/index.ts`) + `/api/cron/tick` for serverless schedulers |
| Tests | vitest (impact engine, plans, passwords, rate limiting) |

No Docker/Postgres/Redis are required locally.

---

## Quick start

Requirements: Node 20+ (built on Node 22), npm.

```bash
npm install
copy .env.example .env.local     # Windows (cp on macOS/Linux)
npm run dev:all                  # Next.js on :3000 + background worker (quotes + news)
# or in two terminals:
npm run dev
npm run dev:worker
```

On first start the SQLite database (`data/topicpulse.db`) is created and, with `DEMO_MODE=true` (dev default), seeded with:

- Demo account: **demo@topicpulse.app** / **DemoPass!2026** (Pro plan, 10 watched topics, 4 holdings, keywords `gold` and `fed`)
- 8 realistic sample stories with alerts, plus 21 seed quotes (replaced by live quotes within seconds)
- The demo account's VAPID keys are generated and stored in the DB if `VAPID_*` are left empty

Open http://localhost:3000 → **Log in** → “Fill demo credentials”.

Other scripts:

```bash
npm run tick          # run one ingest cycle now (quotes + feeds + alerts + dispatch)
npm run seed          # print DB status + demo credentials
npm run check         # typecheck + unit tests
npm run build && npm run start   # production build + server
```

> On a production build running locally (`npm run start`), demo checkout requires `ALLOW_DEMO_PAYMENTS="true"` in `.env.local` (it is already set in the sample local env). Never enable it on a public deployment. In development it is always allowed.

---

## How it works

```
RSS feeds ──► feed parser ──► dedupe (title fingerprint) ──► impact engine ──► alerts
Yahoo quotes ──► market_quotes (sparklines)                      │
                                                                 ▼
                                       fan-out to users: watchlist > holdings > keywords
                                       + plan checks (paid-only push/email, minImpact, delay)
                                                                 ▼
                                       worker dispatcher ──► web-push / Resend email
```

- **`src/lib/impact.ts`** — pure engine. `detectNews` classifies the event and direction, `matchTopics` maps text to catalogue topics, `buildAffectedMap` propagates primary moves to related assets (e.g. crude ↓ → ONGC ↓, Asian Paints ↑, Maruti ↑; rupee ↓ → TCS/Infosys ↑, gold ↑), `draftAlerts` writes one alert per primary topic (max 2). Foreign central banks (Fed/ECB/BoJ/BoE) are separated from RBI policy.
- **`src/lib/alerts/engine.ts`** — ingestion, alert persistence, fan-out, backfill (last 24h on watchlist/holdings add), push/email dispatch, cleanup.
- **`src/lib/tick.ts`** — one orchestrated cycle with re-entrancy guard and cadence checks (`QUOTE_INTERVAL_SEC`, `FEED_INTERVAL_SEC`, stored in DB `kv`).
- **Worker vs serverless** — `src/worker/index.ts` loops every 30s. On serverless (e.g. Vercel) run the read-only UI there and trigger `GET/POST /api/cron/tick` from a scheduler with `Authorization: Bearer <CRON_SECRET>` (or `x-cron-secret`); use Redis (`REDIS_URL`) for shared rate limits/cache across instances. SQLite needs a persistent filesystem, so on serverless use a host with a volume or swap the database layer.

### Project structure

```
src/
  app/
    page.tsx, pricing, login, signup, onboarding, privacy, terms
    forgot-password, reset-password, robots.ts, sitemap.ts
    (app)/dashboard, watchlist, holdings, settings, alerts/[id]
    api/… (auth [signup, login, logout, me, forgot, reset], account, watchlist,
           holdings, keywords, alerts, market, topics, push, billing,
           email/unsubscribe, webhooks/razorpay, cron/tick, health)
  components/        UI components (server + client)
  middleware.ts      production-only nonce CSP
  lib/
    catalog.ts       22 topics + PLANS (client-safe)
    impact.ts        detection / scoring / action briefs
    billing.ts       checkout, verify, cancel, webhook
    db/              schema, DDL, bootstrap, demo seed
    alerts/          engine + queries + cleanup
    market/, news/
    notify/          email (Resend), templates, lifecycle (welcome/receipt/reminders), unsubscribe, push
    auth/            session, password, reset
  worker/index.ts    background loop
scripts/             tick.ts, seed.ts, inspect.ts, reset-demo.ts
tests/               impact, plans, password, rate-limit, auth-reset, billing, lifecycle
public/              sw.js, offline.html, manifest.webmanifest, icon.svg
.github/workflows/   ci.yml (typecheck + tests + build on Node 22)
Dockerfile, docker-compose.yml
```

### Email lifecycle

| Email | Trigger | Notes |
| --- | --- | --- |
| Password reset | `POST /api/auth/forgot` | Single-use token, 30-min TTL, branded HTML; in dev without Resend the link is returned as `devResetUrl` |
| Welcome | Signup | Links to onboarding + dashboard; mentions the Pro trial when active |
| Alert | Worker dispatch for Pro/Elite with `notifyEmail` | Branded HTML with direction/impact, "what to consider", `List-Unsubscribe` + `List-Unsubscribe-Post` (RFC 8058 one-click) |
| Payment receipt | After successful verify or `payment.captured` webhook | Plan, amount, period end, order & payment IDs |
| Renewal reminder | Tick, when an active paid plan expires within 3 days | Deduplicated per user/plan/period in `email_reminders`; links straight to checkout |
| Trial ending | Tick, when a Pro trial ends within 24 hours | Deduplicated per user/trial end in `email_reminders`; explains what changes and links to upgrade |

One-click unsubscribe uses an HMAC token derived from `CRON_SECRET` (no session required): `GET` shows a confirmation page (so mail scanners can't accidentally unsubscribe anyone) and `POST` — including mail clients' one-click `POST` — turns `notifyEmail` off. Rotating `CRON_SECRET` invalidates old unsubscribe links.

---

## Plans & billing

| | Starter (₹0) | Pro (₹299/mo) | Elite (₹799/mo) |
| --- | --- | --- | --- |
| Watchlist topics | 3 | 30 | 200 |
| Alert delay | 15 minutes | Real-time | Real-time |
| In-app alerts | ✓ | ✓ | ✓ |
| Push + email | — | ✓ | ✓ |
| Holdings | — | 10 | 100 |
| Keyword alerts | — | 2 | 10 |

Limits are enforced in the API routes and in fan-out/dispatch.

**Razorpay (production):**
1. Set `PAYMENTS_MODE="razorpay"` with `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`.
2. In the Razorpay dashboard configure webhook `https://<your-domain>/api/webhooks/razorpay` with events `payment.captured` and `payment.failed`.
3. Flow: `POST /api/billing/checkout` creates an order and payment row → Razorpay Checkout → `POST /api/billing/verify` verifies the HMAC signature and fetches the payment to confirm amount/order/status before activating. Webhooks reconcile server-side and are idempotent (`billing_events`). Each payment adds 30 days; renewing the same plan before expiry extends from the current end date.

**Demo mode** (`PAYMENTS_MODE="demo"` or missing keys): checkout returns `demo_*` order ids; the UI shows a simulated confirmation. Blocked in production unless `ALLOW_DEMO_PAYMENTS=true`.

---

## Security & privacy

- Passwords: scrypt (N=16384, r=8, p=1) with per-user salt, constant-time verification, timing-equalised login failures.
- Sessions: random 256-bit token; only SHA-256 hash stored; `tp_session` cookie is `HttpOnly`, `SameSite=Lax`, and `Secure` when `APP_URL` is https in production; 30-day expiry; logout and password change invalidate sessions.
- Password reset: random 256-bit token, stored only as SHA-256 hash, single-use, 30-minute expiry; requesting a new link invalidates the previous one; a successful reset revokes all sessions and signs the user back in on the current device. `POST /api/auth/forgot` always returns the same generic response so account existence is not leaked, and is rate-limited per IP and per email. In local dev (no `RESEND_API_KEY`) the reset link is returned as `devResetUrl` and shown on the page; in production it is only ever emailed.
- CSRF: mutating API requests require `x-requested-with: topicpulse` plus same Origin/Host; cookies are same-site.
- Rate limits: login, signup, password change, account deletion, billing, push, keyword mutation, cron; in-memory or Redis.
- Validation: zod schemas on every API input; parameterised SQL / Drizzle.
- Headers: `X-Frame-Options: DENY`, `nosniff`, referrer policy, permissions policy, HSTS in production; nonce-based Content Security Policy in production (via `src/middleware.ts`), dev stays permissive for HMR.
- Audit: auth, billing, account and admin-relevant events logged with hashed IPs (no raw IPs, no secrets).
- Data rights: Settings → export JSON; delete account (cascades; payment rows anonymised). Policy at `/privacy`, terms at `/terms`.

Secrets belong only in `.env.local` (gitignored) or your host's environment. Rotate keys if leaked.

---

## Production checklist

- [ ] `APP_URL="https://your-domain"` (https enables Secure cookies + HSTS)
- [ ] `DEMO_MODE="false"` and remove the demo account/data before launch
- [ ] `CRON_SECRET` set to a long random value; schedule worker or cron tick
- [ ] Decide worker topology: long-running worker (needs persistent disk for SQLite) or `/api/cron/tick` + external SQLite volume; add `REDIS_URL` for multi-instance cache/rate limits
- [ ] Razorpay live keys + webhook secret; `PAYMENTS_MODE="razorpay"`; test `payment.captured` and `payment.failed`
- [ ] `VAPID_*` keys generated once (`npx web-push generate-vapid-keys`) and kept stable
- [ ] `RESEND_API_KEY` + verified sender domain (required for password-reset emails and alert emails; without it emails are only logged)
- [ ] Back up the SQLite file (`data/`) regularly (or migrate to a managed DB for scale)
- [ ] `TRUST_PROXY="true"` only behind a trusted proxy
- [ ] Health check `/api/health`

---

## Deploying with Docker (recommended for a VPS)

The repo ships a `Dockerfile` and `docker-compose.yml` that run the web app and the ingest worker as two services sharing a SQLite volume.

```bash
cp .env.example .env    # edit: APP_URL=https://your-domain, DEMO_MODE=false, CRON_SECRET, RESEND_API_KEY, Razorpay keys, VAPID keys
docker compose up -d --build
docker compose logs -f web worker
```

- `web` serves the Next.js app on port 3000; `worker` runs `src/worker/index.ts` (quotes every 60s, feeds every 180s) on the same `topicpulse-data` volume.
- Put Caddy/Nginx (or your host's HTTPS proxy) in front for TLS, and set `TRUST_PROXY=true` plus `APP_URL=https://…` so cookies get the `Secure` flag.
- Optional Redis for shared cache/rate limits: set `REDIS_URL="redis://redis:6379"` in `.env` and start with `docker compose --profile redis up -d` (the app falls back to in-memory automatically if Redis is unreachable).
- No Docker? Run `npm ci && npm run build`, then keep `npm run start` and `npm run start:worker` alive with systemd or pm2 behind a TLS reverse proxy, with `DB_PATH` on a persistent disk.
- Serverless hosts (Vercel-style): host the web app there and trigger `/api/cron/tick` from a scheduler with `CRON_SECRET`; note SQLite needs a persistent filesystem, so pair with a volume/VM or swap the DB layer.

> The Docker files are provided as a production template; they were written for Node 22 / Debian slim and are not built in this offline workspace (Docker is not installed here). Run `docker compose up --build` and check `/api/health` after deploying.

## What "₹1 lakh profit" would actually require (honest note)

This repository ships the **product** that can earn subscription revenue: real-time alerts gated behind Pro/Elite plans, a working checkout, and plan enforcement. Whether it produces ₹1 lakh in profit depends on distribution, retention and conversion — not on code. Back-of-envelope: ₹1 lakh/month gross needs roughly **335 Pro subscribers** (₹299) or ~125 Elite (₹799), before payment fees, taxes and infra. TopicPulse cannot promise trading profits for you or for customers, and nothing in the alerts should be presented as guaranteed returns.

---

## Testing

```bash
npm run check     # tsc + vitest
```

49 unit/integration tests across 7 files: impact engine, plans (including trial precedence/expiry), password hashing, rate limiting, password-reset flow, billing lifecycle (demo checkout, idempotent verify, same-plan renewal extension, cancellation + renewal, plan switch, trial clearing on payment, webhook signature/dedupe/amount checks/failure marking — on in-memory SQLite) and lifecycle (email templates incl. trial-ending, unsubscribe tokens, renewal/trial-reminder dedupe, welcome/receipt emails, cleanup/retention).

A 65-check end-to-end smoke test is run against the production build covering auth, feed, plan limits, Pro trial banner + expiry fallback, forgot/reset password, one-click email unsubscribe, demo checkout, cancellation/renewal extension, VAPID key, export, deletion, cron auth and CSP headers.

CI runs `npm run check` and `npm run build` on Node 22 for every push/PR to `main` via `.github/workflows/ci.yml`.

## Disclaimer

TopicPulse provides automated, rules-based news analysis for educational purposes. It is not investment advice, research, or a solicitation. Data from public feeds and Yahoo Finance may be delayed or inaccurate. Always do your own research.
