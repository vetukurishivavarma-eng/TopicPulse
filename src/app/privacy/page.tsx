import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { Logo } from "@/components/Logo";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <div className="min-h-dvh">
      <header className="border-b border-white/5">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Logo href="/" />
          <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-ink-300 hover:text-ink-50">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Home
          </Link>
        </div>
      </header>
      <main className="prose-legal mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <p className="section-title">Legal</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-ink-50">Privacy Policy</h1>
        <p className="mt-2 text-xs text-ink-400">Last updated: 25 December 2026</p>

        <h2>1. What we collect</h2>
        <ul>
          <li>Account details: your name, email address, timezone and a password stored only as a one-way cryptographic hash.</li>
          <li>Your preferences: watchlist topics, holdings (stock quantities and average prices you enter), custom keywords, notification settings and minimum impact threshold.</li>
          <li>Billing records: plan, amount, currency, status, provider order/payment identifiers and period dates. Card, UPI and bank credentials are handled by Razorpay and never reach our servers.</li>
          <li>Operational logs: audit events (for example sign-in, plan changes), shortened/hashed IP addresses for security and rate limiting, and browser push subscription endpoints if you enable push notifications.</li>
        </ul>

        <h2>2. Why we use it</h2>
        <ul>
          <li>To run your account, match breaking news to your watchlist, holdings and keywords, and deliver alerts by in-app feed, browser push and email according to your settings.</li>
          <li>To process subscriptions and prevent fraud or abuse.</li>
          <li>To provide support and to comply with legal obligations. We do not sell your personal data and we do not use it for third-party advertising.</li>
        </ul>

        <h2>3. Third-party services</h2>
        <ul>
          <li>News headlines and links are fetched from public RSS feeds (Google News, Economic Times, LiveMint, Business Standard).</li>
          <li>Market quotes are fetched from Yahoo Finance public chart endpoints.</li>
          <li>Payments are processed by Razorpay. Emails, when enabled, are sent through Resend. Browser push is delivered through the push service of your browser vendor (for example Google, Mozilla or Apple).</li>
        </ul>

        <h2>4. Retention</h2>
        <p>
          Account data is kept while your account exists. Aggregated news items and alert snapshots may be retained to power
          the feed. Sessions expire after 30 days. Security audit events are retained for a limited period and contain at most
          a hashed IP address.
        </p>

        <h2>5. Your rights</h2>
        <ul>
          <li>Access and portability: download a JSON copy of your account, watchlist, holdings, keywords, payments and recent alerts from Settings → Export data.</li>
          <li>Correction: update your name, timezone, preferences, holdings and keywords at any time in Settings.</li>
          <li>Deletion: delete your account from Settings. Your sessions, watchlist, holdings, keywords, push subscriptions and alerts are removed immediately; billing records are retained in anonymised form where required by tax and accounting law.</li>
          <li>Withdraw consent: turn off push, email or in-app alerts, or unsubscribe from browser notifications, at any time.</li>
        </ul>
        <p>These rights are offered in line with India&apos;s Digital Personal Data Protection Act, 2023 and, where applicable, the GDPR.</p>

        <h2>6. Security</h2>
        <p>
          We use hashed passwords (scrypt), hashed session tokens in HTTP-only cookies, request origin checks, rate limiting,
          input validation, audit logging and security headers including a nonce-based Content Security Policy. No system is
          perfectly secure; use a unique password.
        </p>

        <h2>7. Children</h2>
        <p>TopicPulse is not directed to children under 18. Do not create an account if you are under 18.</p>

        <h2>8. Changes and contact</h2>
        <p>
          Material changes will be announced in the app before they take effect. For privacy requests, contact the operator
          through the support details published in your account or on the website.
        </p>
      </main>
    </div>
  );
}
