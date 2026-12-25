"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Bell, Briefcase, LayoutDashboard, LogOut, Settings, Sparkles, Star } from "lucide-react";
import { api } from "@/lib/client";
import { cn, initials } from "@/lib/format";
import type { PublicUser } from "@/lib/types";
import { Logo } from "./Logo";
import { PlanBadge } from "./PlanBadge";

const NAV = [
  { href: "/dashboard", label: "Pulse", icon: LayoutDashboard },
  { href: "/watchlist", label: "Watchlist", icon: Star },
  { href: "/holdings", label: "Holdings", icon: Briefcase },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({ user, children }: { user: PublicUser; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  async function logout() {
    setLoggingOut(true);
    try {
      await api("/api/auth/logout", { method: "POST" });
    } catch {
      /* cookie is cleared server-side even if the call fails mid-flight */
    }
    router.push("/");
    router.refresh();
  }

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const trialDaysLeft =
    user.trialing && user.trialEndsAt ? Math.max(1, Math.ceil((user.trialEndsAt - Date.now()) / (24 * 3600 * 1000))) : 0;

  return (
    <div className="min-h-dvh">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-white/10 bg-ink-950/80 px-4 py-6 backdrop-blur lg:flex">
        <div className="px-2">
          <Logo href="/dashboard" />
        </div>
        <nav className="mt-8 flex flex-1 flex-col gap-1" aria-label="Main">
          {NAV.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
                  active ? "bg-gold-400/10 text-gold-300" : "text-ink-300 hover:bg-white/5 hover:text-ink-50",
                )}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {item.label}
                {item.href === "/dashboard" ? (
                  <Bell className="ml-auto h-3.5 w-3.5 text-ink-500" aria-hidden="true" />
                ) : null}
              </Link>
            );
          })}
        </nav>
        <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold-400/15 text-xs font-bold text-gold-300">
              {initials(user.name)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink-50">{user.name}</p>
              <p className="truncate text-[11px] text-ink-400">{user.email}</p>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between">
            <PlanBadge plan={user.effectivePlan} trial={user.trialing} />
            <button
              type="button"
              onClick={logout}
              disabled={loggingOut}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-ink-300 transition hover:bg-white/5 hover:text-down disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              {loggingOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </div>
      </aside>

      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-white/10 bg-ink-950/85 px-4 py-3 backdrop-blur lg:hidden">
        <Logo href="/dashboard" size="sm" />
        <div className="flex items-center gap-3">
          <PlanBadge plan={user.effectivePlan} trial={user.trialing} />
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-gold-400/15 text-[11px] font-bold text-gold-300">
            {initials(user.name)}
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 pt-5 pb-24 sm:px-6 lg:pt-8 lg:pb-12 lg:pl-72 lg:pr-8 xl:pl-80">
        {trialDaysLeft > 0 ? (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold-400/30 bg-gold-400/[0.08] px-4 py-3">
            <div className="flex items-center gap-2 text-sm text-ink-100">
              <Sparkles className="h-4 w-4 shrink-0 text-gold-300" aria-hidden="true" />
              <span>
                <strong className="font-semibold text-gold-300">Pro trial</strong> · {trialDaysLeft} day
                {trialDaysLeft === 1 ? "" : "s"} left — real-time alerts, push, email, holdings &amp; keywords are unlocked.
              </span>
            </div>
            <Link href="/pricing" className="btn-primary btn-sm shrink-0">
              Upgrade
            </Link>
          </div>
        ) : null}
        {children}
      </main>

      <nav
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-white/10 bg-ink-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
        aria-label="Main mobile"
      >
        {NAV.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center gap-1 py-2.5 text-[10px] font-semibold transition",
                active ? "text-gold-300" : "text-ink-400 hover:text-ink-100",
              )}
            >
              <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
