# TopicPulse — Status

Last updated: 2026-12-25

**Complete and launch-ready.** See `README.md` for setup, architecture, billing, security, Docker deployment and the production checklist.

## Done
- Backend: SQLite + Drizzle schema/DDL, demo seed, auth (scrypt + hashed cookie sessions), password reset (single-use hashed token, 30-min expiry, branded email, session revocation), account (update/export/delete/password), watchlist, holdings, keywords, topics, market quotes, alerts feed/detail/read, push (VAPID + web-push), billing (Razorpay + demo, webhook, idempotent verify), cron tick, rate limiting, validation, audit logs.
- Intelligence: 15 RSS feeds, Yahoo quotes, rules-based impact engine (event detection, direction, 0-100 score, affected assets, action briefs; Fed/ECB separated from RBI), fan-out, 24h backfill, plan-aware push/email dispatch.
- Worker: 30s loop (`npm run dev:worker` / `start:worker`) — tested; cron route requires secret.
- UI: landing, pricing, login, signup, forgot-password, reset-password, onboarding, dashboard (feed, filters, polling, market pulse, holdings snapshot), alert brief page, watchlist, holdings, settings (profile, notifications, push registration/test, keywords, billing, password, export, delete), privacy, terms, 404/error, offline page, favicon/manifest/service worker.
- PWA: manifest + icons + service worker (push, notification clicks, offline navigation fallback) registered app-wide.
- SEO: metadata/OpenGraph/Twitter, `robots.ts` (private areas disallowed), `sitemap.ts`.
- Deployment: `Dockerfile` + `docker-compose.yml` (web + worker sharing a SQLite volume, optional Redis profile), `.dockerignore`, README deployment guide. Docker not available in this workspace, so compose build is unverified locally.
- Tests: `npm run check` — 38 tests across 6 files pass (impact, plans, password, rate-limit, auth-reset flow, billing lifecycle + webhooks on in-memory SQLite). Production build passes.
- Smoke test: 60 checks against `npm run start` (auth, CSP, feed, plan limits, forgot/reset password, demo checkout → Pro, cancel/renew extension, VAPID key, export, account delete, cron 401/200).
- Docs: `README.md`, `.env.example`, `PROGRESS.md`.

## Notes / possible next steps
- Production needs `RESEND_API_KEY` for password-reset and alert emails, and `APP_URL` on https (Secure cookies).
- Serverless hosts: use `/api/cron/tick` + persistent storage for SQLite (or swap DB); VPS → Docker compose per README.
- Demo checkout in a local production build needs `ALLOW_DEMO_PAYMENTS=true` (local `.env.local` has it; `.env.example` default false).
- Optional future enhancements: email verification, nicer alert email HTML, Redis in production, Razorpay subscriptions/auto-renew, OpenAI-summarised briefs (env placeholders exist, unused).
- Profit is not guaranteed by the software; monetization requires acquisition (README estimate: ~335 Pro subscribers ≈ ₹1L/month gross).
