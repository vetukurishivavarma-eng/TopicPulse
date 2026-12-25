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
- Email lifecycle (phase 2): branded alert emails with `List-Unsubscribe` + RFC 8058 one-click unsubscribe (HMAC token, GET confirm page + POST), welcome email on signup, payment receipts on verify/webhook, renewal reminders 3 days before expiry (deduped in `email_reminders`), shared HTML template shell.
- Free Pro trial (phase 3): new signups get `TRIAL_DAYS` (default 7, 0 disables) of Pro via `users.trial_ends_at` with no card required — `effectivePlan` grants Pro during an active trial, alerts/push/email/holdings/keywords unlock automatically. Trial banner in the app shell, "Pro trial" badge, trial-aware billing card and upgrade CTAs (Settings, pricing, landing, signup, onboarding); paying clears the trial; cancelling a trial is refused. Welcome email mentions the trial and a trial-ending reminder is sent once in the last 24 hours (`email_reminders` kind `trial_ending`, `tick` summary `trialReminders`).
- Housekeeping: tick now prunes expired password resets, applies retention (news/alerts 60d, audit 180d, stale reminders 365d) alongside session/plan cleanup; tick summary includes `reminders`, `trialReminders` and extended `maintenance`.
- CI: GitHub Actions workflow `.github/workflows/ci.yml` (typecheck + tests + build on Node 22). Remote `origin` → github.com/vetukurishivavarma-eng/TopicPulse (branch `main`).
- Deployment: `Dockerfile` + `docker-compose.yml` (web + worker sharing a SQLite volume, optional Redis profile), `.dockerignore`, README deployment guide. Docker not available in this workspace, so compose build is unverified locally.
- Tests: `npm run check` — 49 tests across 7 files pass (impact, plans incl. trial, password, rate-limit, auth-reset, billing lifecycle + webhooks + trial clearing, lifecycle/templates/unsubscribe/renewal+trial reminders/cleanup on in-memory SQLite). Production build passes.
- Smoke test: 65 checks against `npm run start` (auth, CSP, feed, plan limits, Pro trial banner + expiry fallback, forgot/reset password, one-click unsubscribe, demo checkout → Pro clearing trial, cancel/renew extension, VAPID key, export, account delete, cron 401/200).
- Docs: `README.md`, `.env.example`, `PROGRESS.md`.

## Notes / possible next steps
- Production needs `RESEND_API_KEY` for password-reset and alert emails, and `APP_URL` on https (Secure cookies).
- Serverless hosts: use `/api/cron/tick` + persistent storage for SQLite (or swap DB); VPS → Docker compose per README.
- Demo checkout in a local production build needs `ALLOW_DEMO_PAYMENTS=true` (local `.env.local` has it; `.env.example` default false).
- Optional future enhancements: email verification, nicer alert email HTML, Redis in production, Razorpay subscriptions/auto-renew, OpenAI-summarised briefs (env placeholders exist, unused).
- Profit is not guaranteed by the software; monetization requires acquisition (README estimate: ~335 Pro subscribers ≈ ₹1L/month gross).
