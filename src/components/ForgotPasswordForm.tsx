"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ArrowLeft, CheckCircle2, Loader2, Mail } from "lucide-react";
import { api, errorMessage } from "@/lib/client";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [devResetUrl, setDevResetUrl] = useState<string | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await api<{ message?: string; devResetUrl?: string }>("/api/auth/forgot", { body: { email } });
      setSent(res.message ?? "If an account exists for that email, we've sent a password reset link.");
      setDevResetUrl(typeof res.devResetUrl === "string" ? res.devResetUrl : null);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="space-y-4">
        <div className="rounded-xl border border-up/25 bg-up/10 px-3.5 py-3 text-sm text-up">
          <p className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{sent}</span>
          </p>
        </div>
        {devResetUrl ? (
          <div className="rounded-xl border border-gold-400/20 bg-gold-400/[0.06] p-3.5 text-xs text-ink-300">
            <p className="font-semibold text-gold-300">Development mode</p>
            <p className="mt-1">Email delivery is not configured locally, so use the reset link directly:</p>
            <Link href={devResetUrl} className="mt-2 inline-block font-semibold text-gold-300 underline hover:text-gold-200">
              Open reset link
            </Link>
          </div>
        ) : null}
        <p className="text-sm text-ink-400">
          Didn&apos;t get anything? Check spam, or{" "}
          <button type="button" onClick={() => { setSent(null); setDevResetUrl(null); }} className="cursor-pointer font-semibold text-gold-300 hover:text-gold-200">
            try another email
          </button>
          .
        </p>
        <Link href="/login" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-300 hover:text-ink-50">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to sign in
        </Link>
      </div>
    );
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

      {error ? (
        <p role="alert" className="rounded-xl border border-down/25 bg-down/10 px-3.5 py-2.5 text-sm text-down">
          {error}
        </p>
      ) : null}

      <button type="submit" disabled={busy} className="btn-primary w-full">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Mail className="h-4 w-4" aria-hidden="true" />}
        {busy ? "Sending link…" : "Send reset link"}
      </button>

      <p className="text-center text-sm text-ink-400">
        Remembered it?{" "}
        <Link href="/login" className="font-semibold text-gold-300 hover:text-gold-200">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}
