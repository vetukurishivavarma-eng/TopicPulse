# TopicPulse — Status

Last updated: 2026-12-25

**MVP complete and verified.** See `README.md` for setup, architecture, billing, security and production checklist.

## Done
- Backend: SQLite + Drizzle schema/DDL, demo seed, auth (scrypt + hashed cookie sessions), account (update/export/delete/password), watchlist, holdings, keywords, topics, market quotes, alerts feed/detail/read, push (VAPID + web-push), billing (Razorpay + demo, webhook, idempotent verify), cron tick, rate limiting, validation, audit logs.
- Intelligence: 15 RSS feeds, Yahoo quotes, rules-based impact engine (event detection, direction, 0-100 score, affected assets, action briefs; Fed/ECB separated from RBI), fan-out, 24h backfill, plan-aware push/email dispatch.
- Worker: 30s loop (`npm run dev:worker`) — tested; cron route requires secret.
- UI: landing, pricing, login, signup, onboarding, dashboard (feed, filters, polling, market pulse, holdings snapshot), alert brief page, watchlist, holdings, settings (profile, notifications, push registration/test, keywords, billing, password, export, delete), privacy, terms, 404/error, favicon/manifest/service worker.
- Tests: `npm run check` — 25 unit tests pass. Production build passes.
- Smoke test: 56/56 checks passed against `npm run start` (auth, CSP, feed, plan limits, demo checkout → Pro, cancel/renew extension, VAPID key, export, account delete, cron 401/200).
- Docs: `README.md`, `.env.example`, `PROGRESS.md`.
- DB reset for clean demo: 1 user (demo, 42 unread alerts), 61 alerts, 20 quotes.

## Notes / possible next steps
- Serverless deployment needs external scheduling (`/api/cron/tick`) and persistent storage for SQLite (or a DB swap).
- Optional: rename things if branding changes; add richer email templates; add Redis in production; add OpenAI summariser (env placeholders exist, unused).
- Demo checkout in a local production build needs `ALLOW_DEMO_PAYMENTS=true` (already in local `.env.local`; default in `.env.example` is false).
- Profit is not guaranteed by the software; monetization requires customer acquisition (see README estimate: ~335 Pro subscribers ≈ ₹1L/month gross).
