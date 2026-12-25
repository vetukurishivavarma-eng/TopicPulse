import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, BellRing, Briefcase, Zap } from "lucide-react";
import { Logo } from "./Logo";

const POINTS = [
  { icon: Zap, text: "Real-time alerts on gold, silver, crude, indices & Indian stocks" },
  { icon: Briefcase, text: "See how each story flows into the stocks you actually hold" },
  { icon: BellRing, text: "Push, email and in-app delivery — tuned to your threshold" },
];

export function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh">
      <aside className="relative hidden w-[46%] flex-col justify-between overflow-hidden border-r border-white/10 bg-ink-900/50 p-10 lg:flex">
        <div
          className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-gold-400/10 blur-3xl"
          aria-hidden="true"
        />
        <Logo href="/" />
        <div className="relative">
          <p className="section-title">Market intelligence</p>
          <h2 className="mt-3 max-w-md text-3xl leading-tight font-bold tracking-tight text-ink-50">
            Hear about the story while it is still a headline.
          </h2>
          <ul className="mt-8 space-y-4">
            {POINTS.map((point) => {
              const Icon = point.icon;
              return (
                <li key={point.text} className="flex items-start gap-3 text-sm text-ink-300">
                  <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gold-400/10 text-gold-300">
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  {point.text}
                </li>
              );
            })}
          </ul>
        </div>
        <p className="relative text-xs leading-relaxed text-ink-500">
          TopicPulse is an information tool, not investment advice. Markets involve risk.
        </p>
      </aside>

      <main className="flex flex-1 flex-col">
        <div className="flex items-center justify-between px-4 py-4 sm:px-8 lg:justify-end">
          <span className="lg:hidden">
            <Logo href="/" size="sm" />
          </span>
          <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-ink-300 hover:text-ink-50">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to home
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center px-4 pb-12 sm:px-8">
          <div className="w-full max-w-sm">
            <h1 className="text-2xl font-bold tracking-tight text-ink-50">{title}</h1>
            <p className="mt-1.5 text-sm text-ink-300">{subtitle}</p>
            <div className="mt-7">{children}</div>
          </div>
        </div>
      </main>
    </div>
  );
}
