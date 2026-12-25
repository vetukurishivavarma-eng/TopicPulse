"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Eye, EyeOff, Loader2, LogIn } from "lucide-react";
import { api, errorMessage } from "@/lib/client";
import type { PublicUser } from "@/lib/types";

export function LoginForm({ next }: { next?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [demoMode, setDemoMode] = useState(false);

  useEffect(() => {
    let active = true;
    api<{ demoMode?: boolean }>("/api/health")
      .then((res) => {
        if (active) setDemoMode(Boolean(res.demoMode));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api<{ user: PublicUser }>("/api/auth/login", { body: { email, password } });
      const target = next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
      router.push(target);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  function fillDemo() {
    setEmail("demo@topicpulse.app");
    setPassword("DemoPass!2026");
    setError(null);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div>
        <label htmlFor="email" className="label">Email</label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="input"
          placeholder="you@example.com"
        />
      </div>
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label htmlFor="password" className="label mb-0">Password</label>
          <Link href="/forgot-password" className="text-xs font-medium text-ink-400 hover:text-gold-300">
            Forgot password?
          </Link>
        </div>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="input pr-11"
            placeholder="Your password"
          />
          <button
            type="button"
            onClick={() => setShowPassword((value) => !value)}
            className="absolute inset-y-0 right-0 flex cursor-pointer items-center px-3 text-ink-400 hover:text-ink-100"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {error ? (
        <p role="alert" className="rounded-xl border border-down/25 bg-down/10 px-3.5 py-2.5 text-sm text-down">
          {error}
        </p>
      ) : null}

      <button type="submit" disabled={busy} className="btn-primary w-full">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <LogIn className="h-4 w-4" aria-hidden="true" />}
        {busy ? "Signing in…" : "Sign in"}
      </button>

      {demoMode ? (
        <div className="rounded-xl border border-gold-400/20 bg-gold-400/[0.06] p-3.5 text-xs text-ink-300">
          <p className="font-semibold text-gold-300">Local demo mode</p>
          <p className="mt-1">
            Sign in with <span className="font-mono text-ink-100">demo@topicpulse.app</span> /{" "}
            <span className="font-mono text-ink-100">DemoPass!2026</span> to explore a seeded Pro account.
          </p>
          <button type="button" onClick={fillDemo} className="mt-2 cursor-pointer rounded-lg border border-gold-400/30 px-2.5 py-1 font-semibold text-gold-300 hover:bg-gold-400/10">
            Fill demo credentials
          </button>
        </div>
      ) : null}

      <p className="text-center text-sm text-ink-400">
        New to TopicPulse?{" "}
        <Link href="/signup" className="font-semibold text-gold-300 hover:text-gold-200">
          Create a free account
        </Link>
      </p>
    </form>
  );
}
