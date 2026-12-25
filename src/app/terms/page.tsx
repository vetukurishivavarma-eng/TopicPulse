import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { Logo } from "@/components/Logo";

export const metadata: Metadata = { title: "Terms of Use" };

export default function TermsPage() {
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
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-ink-50">Terms of Use</h1>
        <p className="mt-2 text-xs text-ink-400">Last updated: 25 December 2026</p>

        <h2>1. The service</h2>
        <p>
          TopicPulse monitors publicly available news feeds, classifies stories with a rules-based engine, and alerts you about
          stories that match the topics, holdings and keywords you choose. Alerts include an impact score, a directional view
          and a suggested consideration.
        </p>

        <h2>2. Not investment advice</h2>
        <p>
          TopicPulse is an information and educational tool. We are not a SEBI-registered investment adviser, research analyst
          or broker. Nothing on the service is a recommendation, solicitation or offer to buy or sell any security or
          commodity. Automated classifications can be wrong, incomplete or delayed. Market data may be delayed or inaccurate.
          You are solely responsible for your investment decisions and should consult a qualified adviser. We do not guarantee
          any profit or outcome.
        </p>

        <h2>3. Accounts</h2>
        <ul>
          <li>You must provide accurate signup details and keep your password confidential. You are responsible for activity under your account.</li>
          <li>One person or entity per account. Do not share access or scrape, resell or redistribute alerts or market data.</li>
          <li>We may suspend accounts that abuse the service, attempt to bypass plan limits, or disrupt the platform.</li>
        </ul>

        <h2>4. Plans, billing and cancellation</h2>
        <ul>
          <li>Starter is free with a 15-minute alert delay and up to 3 topics.</li>
          <li>Pro (₹299/month) and Elite (₹799/month) are prepaid monthly subscriptions that remove the delay and unlock additional features as described on the pricing page. Each successful payment adds 30 days from the later of the payment date or your current period end.</li>
          <li>Payments are processed by Razorpay. Prices include applicable taxes unless stated otherwise. Renewal is manual unless a recurring mandate is explicitly enabled.</li>
          <li>You can cancel at any time from Settings. Cancellation stops future renewals; access to paid features continues until the paid period ends. Unless required by law, fees already paid are non-refundable.</li>
        </ul>

        <h2>5. Acceptable use</h2>
        <p>
          Do not use TopicPulse for unlawful purposes, to manipulate markets, to send spam, or to reverse engineer, overload or
          probe the service. Automated access to the API other than through the product is prohibited unless authorised.
        </p>

        <h2>6. Third-party content and availability</h2>
        <p>
          News headlines link to third-party publishers, and market data comes from third-party providers. We do not control
          and are not responsible for that content. The service is provided &quot;as is&quot; and may be interrupted, changed
          or discontinued. To the maximum extent permitted by law, our aggregate liability is limited to the fees you paid to us
          in the three months before the claim.
        </p>

        <h2>7. Termination and changes</h2>
        <p>
          You may delete your account at any time in Settings. We may update these terms and will notify material changes in the
          app. Continued use after the effective date means you accept the updated terms.
        </p>

        <h2>8. Governing law</h2>
        <p>These terms are governed by the laws of India, with exclusive jurisdiction of the courts of Mumbai, Maharashtra.</p>
      </main>
    </div>
  );
}
