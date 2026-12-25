"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  BellRing,
  Check,
  CreditCard,
  Download,
  KeyRound,
  Loader2,
  Mail,
  ShieldCheck,
  Smartphone,
  Tag,
  Trash2,
  User as UserIcon,
} from "lucide-react";
import { PlanBadge } from "@/components/PlanBadge";
import { api, errorMessage } from "@/lib/client";
import { PLANS } from "@/lib/catalog";
import { cn, formatDate } from "@/lib/format";
import type { ImpactLevel, PlanId, PublicUser } from "@/lib/types";

interface KeywordItem {
  id: string;
  keyword: string;
  createdAt: number;
}

interface Usage {
  topics: number;
  holdings: number;
  keywords: number;
}

interface CheckoutResponse {
  mode: "demo" | "razorpay";
  orderId: string;
  plan: "pro" | "elite";
  amountPaise: number;
  currency: string;
  displayName: string;
  description: string;
  keyId?: string;
  prefill?: { name: string; email: string };
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, handler: (payload: unknown) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

type Notice = { kind: "ok" | "err"; text: string } | null;
type PushState = "checking" | "unsupported" | "subscribed" | "unsubscribed";

const TIMEZONES = [
  "Asia/Kolkata",
  "Asia/Dubai",
  "Asia/Singapore",
  "Asia/Hong_Kong",
  "Asia/Tokyo",
  "Europe/London",
  "Europe/Berlin",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Australia/Sydney",
  "UTC",
];

const IMPACT_OPTIONS: Array<{ id: ImpactLevel; label: string; hint: string }> = [
  { id: "low", label: "Everything", hint: "Include low-impact context stories" },
  { id: "medium", label: "Balanced", hint: "Medium and high impact only" },
  { id: "high", label: "High only", hint: "Only major, market-moving stories" },
];

function loadRazorpayScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) {
      resolve();
      return;
    }
    const existing = document.querySelector<HTMLScriptElement>('script[data-razorpay="1"]');
    if (existing) {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () => reject(new Error("Could not load the payment gateway.")));
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.dataset.razorpay = "1";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Could not load the payment gateway. Check your connection and try again."));
    document.head.appendChild(script);
  });
}

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const normalized = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(normalized);
  const output = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}

export function SettingsClient({
  initialUser,
  initialUsage,
  initialKeywords,
  keywordLimit,
  initialCheckoutPlan,
  welcome,
}: {
  initialUser: PublicUser;
  initialUsage: Usage;
  initialKeywords: KeywordItem[];
  keywordLimit: number;
  initialCheckoutPlan: PlanId | null;
  welcome: boolean;
}) {
  const router = useRouter();
  const [user, setUser] = useState(initialUser);
  const [usage, setUsage] = useState(initialUsage);
  const [notice, setNotice] = useState<Notice>(
    welcome ? { kind: "ok", text: "Welcome to TopicPulse! Finish activating your plan below." } : null,
  );
  const [busy, setBusy] = useState<string | null>(null);

  const [name, setName] = useState(initialUser.name);
  const [timezone, setTimezone] = useState(initialUser.timezone || "Asia/Kolkata");

  const [notifyPush, setNotifyPush] = useState(initialUser.notifyPush);
  const [notifyEmail, setNotifyEmail] = useState(initialUser.notifyEmail);
  const [notifyInapp, setNotifyInapp] = useState(initialUser.notifyInapp);
  const [minImpact, setMinImpact] = useState<ImpactLevel>(initialUser.minImpact);

  const [keywords, setKeywords] = useState<KeywordItem[]>(initialKeywords);
  const [keywordInput, setKeywordInput] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [deletePassword, setDeletePassword] = useState("");
  const [deleteAck, setDeleteAck] = useState(false);

  const [pushState, setPushState] = useState<PushState>("checking");
  const autoRan = useRef(false);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        if (active) setPushState("unsupported");
        return;
      }
      try {
        const reg = await navigator.serviceWorker.getRegistration("/sw.js");
        const sub = reg ? await reg.pushManager.getSubscription() : null;
        if (active) setPushState(sub ? "subscribed" : "unsubscribed");
      } catch {
        if (active) setPushState("unsubscribed");
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  /* eslint-disable react-hooks/exhaustive-deps */
  useEffect(() => {
    if (!initialCheckoutPlan || autoRan.current) return;
    if (initialCheckoutPlan !== "pro" && initialCheckoutPlan !== "elite") return;
    autoRan.current = true;
    const plan = initialCheckoutPlan;
    if (!user.trialing && user.effectivePlan === plan && user.planStatus === "active") return;
    void startCheckout(plan);
  }, [initialCheckoutPlan]);

  function ok(text: string) {
    setNotice({ kind: "ok", text });
  }
  function fail(error: unknown) {
    setNotice({ kind: "err", text: errorMessage(error) });
  }

  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    setBusy("profile");
    try {
      const res = await api<{ user: PublicUser }>("/api/account", { method: "PATCH", body: { name, timezone } });
      setUser(res.user);
      ok("Profile updated.");
      router.refresh();
    } catch (error) {
      fail(error);
    } finally {
      setBusy(null);
    }
  }

  async function saveNotifications(event: FormEvent) {
    event.preventDefault();
    setBusy("notifications");
    try {
      const res = await api<{ user: PublicUser }>("/api/account", {
        method: "PATCH",
        body: { notifyPush, notifyEmail, notifyInapp, minImpact },
      });
      setUser(res.user);
      ok("Notification preferences saved.");
    } catch (error) {
      fail(error);
    } finally {
      setBusy(null);
    }
  }

  async function enablePush() {
    setBusy("push");
    setNotice(null);
    try {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        throw new Error("This browser does not support web push notifications.");
      }
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        throw new Error("Notification permission was not granted. Allow notifications in your browser settings and try again.");
      }
      await navigator.serviceWorker.register("/sw.js");
      const reg = await navigator.serviceWorker.ready;
      const { publicKey } = await api<{ publicKey: string }>("/api/push/key");
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        });
      }
      const json = sub.toJSON();
      await api("/api/push/subscribe", {
        method: "POST",
        body: { endpoint: sub.endpoint, keys: { p256dh: json.keys?.p256dh ?? "", auth: json.keys?.auth ?? "" } },
      });
      setPushState("subscribed");
      ok("Browser push is enabled on this device.");
    } catch (error) {
      fail(error);
    } finally {
      setBusy(null);
    }
  }

  async function disablePush() {
    setBusy("push");
    setNotice(null);
    try {
      const reg = await navigator.serviceWorker.getRegistration("/sw.js");
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      if (sub) {
        const endpoint = sub.endpoint;
        await sub.unsubscribe().catch(() => {});
        await api("/api/push/subscribe", { method: "DELETE", body: { endpoint } }).catch(() => {});
      }
      setPushState("unsubscribed");
      ok("Browser push is disabled on this device.");
    } catch (error) {
      fail(error);
    } finally {
      setBusy(null);
    }
  }

  async function sendTestPush() {
    setBusy("push-test");
    setNotice(null);
    try {
      await api("/api/push/test", { method: "POST" });
      ok("Test push sent. Check your browser notifications.");
    } catch (error) {
      fail(error);
    } finally {
      setBusy(null);
    }
  }

  async function addKeyword(event: FormEvent) {
    event.preventDefault();
    setBusy("keyword-add");
    setNotice(null);
    try {
      const res = await api<{ ok: true; id: string; keyword: string; usage: Usage }>("/api/keywords", {
        body: { keyword: keywordInput },
      });
      setKeywords((current) => [...current, { id: res.id, keyword: res.keyword, createdAt: Date.now() }]);
      setUsage(res.usage);
      setKeywordInput("");
      ok(`Now tracking keyword “${res.keyword}”.`);
    } catch (error) {
      fail(error);
    } finally {
      setBusy(null);
    }
  }

  async function removeKeyword(id: string) {
    setBusy(`keyword-${id}`);
    setNotice(null);
    try {
      await api(`/api/keywords/${id}`, { method: "DELETE" });
      setKeywords((current) => current.filter((item) => item.id !== id));
      setUsage((current) => ({ ...current, keywords: Math.max(0, current.keywords - 1) }));
    } catch (error) {
      fail(error);
    } finally {
      setBusy(null);
    }
  }

  async function startCheckout(plan: "pro" | "elite") {
    setBusy(`checkout-${plan}`);
    setNotice(null);
    let keepBusy = false;
    try {
      const res = await api<CheckoutResponse>("/api/billing/checkout", { body: { plan } });
      if (res.mode === "demo") {
        const confirmed = window.confirm(
          `Demo checkout\n\nActivate ${PLANS[plan].name} for ₹${PLANS[plan].priceInr}/month using the demo gateway?\n\nNo real money is charged. In production this opens Razorpay.`,
        );
        if (!confirmed) return;
        const verified = await api<{ user: PublicUser }>("/api/billing/verify", {
          body: { plan, orderId: res.orderId },
        });
        setUser(verified.user);
        ok(`${PLANS[plan].name} is now active. Real-time alerts, push and email are unlocked.`);
        router.replace("/settings");
        router.refresh();
        return;
      }

      await loadRazorpayScript();
      if (!window.Razorpay || !res.keyId) throw new Error("Payment gateway is unavailable right now.");
      const RazorpayCtor = window.Razorpay;
      const instance = new RazorpayCtor({
        key: res.keyId,
        amount: res.amountPaise,
        currency: res.currency,
        name: res.displayName,
        description: res.description,
        order_id: res.orderId,
        prefill: res.prefill ?? {},
        theme: { color: "#e6b450" },
        retry: { enabled: true },
        handler: async (response: {
          razorpay_payment_id?: string;
          razorpay_order_id?: string;
          razorpay_signature?: string;
        }) => {
          try {
            setBusy(`checkout-${plan}`);
            const verified = await api<{ user: PublicUser }>("/api/billing/verify", {
              body: {
                plan,
                orderId: res.orderId,
                paymentId: response.razorpay_payment_id,
                signature: response.razorpay_signature,
              },
            });
            setUser(verified.user);
            ok(`Payment successful — ${PLANS[plan].name} is active.`);
            router.replace("/settings");
            router.refresh();
          } catch (error) {
            fail(error);
          } finally {
            setBusy(null);
          }
        },
        modal: {
          ondismiss: () => {
            setBusy(null);
            setNotice({ kind: "err", text: "Checkout was closed before payment. You can resume any time." });
          },
        },
      });
      instance.on("payment.failed", (payload: unknown) => {
        const description = (payload as { error?: { description?: string } })?.error?.description;
        setNotice({ kind: "err", text: description ? `Payment failed: ${description}` : "Payment failed. Please try again." });
        setBusy(null);
      });
      instance.open();
      keepBusy = true;
    } catch (error) {
      fail(error);
    } finally {
      if (!keepBusy) setBusy(null);
    }
  }

  async function cancelPlan() {
    if (!window.confirm("Cancel your subscription? You will keep paid features until the end of the current period and will not be charged again.")) {
      return;
    }
    setBusy("cancel");
    setNotice(null);
    try {
      const res = await api<{ user: PublicUser }>("/api/billing/cancel", { method: "POST" });
      setUser(res.user);
      ok("Subscription cancelled. Paid features remain active until the end of your current period.");
      router.refresh();
    } catch (error) {
      fail(error);
    } finally {
      setBusy(null);
    }
  }

  async function changePassword(event: FormEvent) {
    event.preventDefault();
    setNotice(null);
    if (newPassword !== confirmPassword) {
      setNotice({ kind: "err", text: "New password and confirmation do not match." });
      return;
    }
    setBusy("password");
    try {
      await api("/api/account/password", { body: { currentPassword, newPassword } });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      ok("Password changed. You stay signed in on this device and are signed out elsewhere.");
    } catch (error) {
      fail(error);
    } finally {
      setBusy(null);
    }
  }

  async function deleteAccount(event: FormEvent) {
    event.preventDefault();
    if (!deleteAck) return;
    if (!window.confirm("Permanently delete your account and all watchlists, holdings, keywords and alerts? This cannot be undone.")) {
      return;
    }
    setBusy("delete");
    setNotice(null);
    try {
      await api("/api/account", { method: "DELETE", body: { password: deletePassword } });
      router.push("/");
      router.refresh();
    } catch (error) {
      fail(error);
      setBusy(null);
    }
  }

  const impact = PLANS[user.effectivePlan];
  const trialing = user.trialing;
  const paidActive = user.effectivePlan !== "free" && !trialing;
  const canceled = paidActive && user.planStatus === "canceled";
  const trialDaysLeft =
    trialing && user.trialEndsAt ? Math.max(1, Math.ceil((user.trialEndsAt - Date.now()) / (24 * 3600 * 1000))) : 0;
  const priceFor = (plan: PlanId) => (PLANS[plan].priceInr === 0 ? "₹0" : `₹${PLANS[plan].priceInr}`);

  return (
    <div className="space-y-6">
      <div>
        <p className="section-title">Settings</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink-50 sm:text-3xl">Account, alerts &amp; billing</h1>
        <p className="mt-1 text-sm text-ink-400">Manage your profile, notification channels, keywords, plan and data.</p>
      </div>

      {notice ? (
        <div
          role={notice.kind === "err" ? "alert" : "status"}
          className={cn(
            "flex items-start justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-sm",
            notice.kind === "ok" ? "border-up/25 bg-up/10 text-up" : "border-down/25 bg-down/10 text-down",
          )}
        >
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)} className="cursor-pointer text-xs opacity-70 hover:opacity-100" aria-label="Dismiss">
            ✕
          </button>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-1.5 text-xs">
        {[
          ["profile", "Profile"],
          ["alerts", "Notifications"],
          ["keywords", "Keywords"],
          ["billing", "Plan & billing"],
          ["security", "Security & data"],
        ].map(([id, label]) => (
          <a
            key={id}
            href={`#${id}`}
            className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 font-semibold text-ink-300 transition hover:border-white/20 hover:text-ink-50"
          >
            {label}
          </a>
        ))}
      </div>

      {/* Profile */}
      <section id="profile" className="card scroll-mt-6 p-5 sm:p-6">
        <div className="flex items-center gap-2.5">
          <UserIcon className="h-4 w-4 text-gold-300" aria-hidden="true" />
          <h2 className="text-base font-semibold text-ink-50">Profile</h2>
        </div>
        <form onSubmit={saveProfile} className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="set-name" className="label">Full name</label>
            <input id="set-name" value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={60} className="input" />
          </div>
          <div>
            <label htmlFor="set-email" className="label">Email</label>
            <input id="set-email" value={user.email} readOnly disabled className="input opacity-60" />
            <p className="mt-1 text-[11px] text-ink-500">Email is your sign-in identity and cannot be changed here.</p>
          </div>
          <div>
            <label htmlFor="set-tz" className="label">Timezone</label>
            <select id="set-tz" value={timezone} onChange={(event) => setTimezone(event.target.value)} className="input">
              {TIMEZONES.includes(timezone) ? null : <option value={timezone}>{timezone}</option>}
              {TIMEZONES.map((zone) => (
                <option key={zone} value={zone} className="bg-ink-900">
                  {zone}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <button type="submit" disabled={busy === "profile"} className="btn-primary">
              {busy === "profile" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              Save profile
            </button>
          </div>
        </form>
      </section>

      {/* Notifications */}
      <section id="alerts" className="card scroll-mt-6 p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BellRing className="h-4 w-4 text-gold-300" aria-hidden="true" />
            <h2 className="text-base font-semibold text-ink-50">Notifications</h2>
          </div>
          {user.effectivePlan === "free" ? (
            <Link href="/pricing" className="text-xs font-semibold text-gold-300 hover:text-gold-200">
              Push &amp; email need Pro →
            </Link>
          ) : null}
        </div>

        <form onSubmit={saveNotifications} className="mt-5 space-y-5">
          <div className="space-y-2.5">
            <ToggleRow
              icon={BellRing}
              title="In-app alerts"
              hint="Show matched stories in your TopicPulse feed."
              checked={notifyInapp}
              onChange={setNotifyInapp}
            />
            <ToggleRow
              icon={Smartphone}
              title="Browser push"
              hint={user.effectivePlan === "free" ? "Available on Pro and Elite." : "Requires enabling push on each device below."}
              checked={notifyPush}
              onChange={setNotifyPush}
            />
            <ToggleRow
              icon={Mail}
              title="Email alerts"
              hint={user.effectivePlan === "free" ? "Available on Pro and Elite." : `Sent to ${user.email} for medium and high impact alerts.`}
              checked={notifyEmail}
              onChange={setNotifyEmail}
            />
          </div>

          <div>
            <p className="label">Minimum impact to notify</p>
            <div className="grid gap-2 sm:grid-cols-3">
              {IMPACT_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setMinImpact(option.id)}
                  className={cn(
                    "cursor-pointer rounded-xl border p-3 text-left transition",
                    minImpact === option.id
                      ? "border-gold-400/50 bg-gold-400/[0.08]"
                      : "border-white/10 bg-white/[0.02] hover:border-white/20",
                  )}
                >
                  <span className="flex items-center justify-between text-sm font-semibold text-ink-50">
                    {option.label}
                    {minImpact === option.id ? <Check className="h-4 w-4 text-gold-300" aria-hidden="true" /> : null}
                  </span>
                  <span className="mt-1 block text-[11px] text-ink-400">{option.hint}</span>
                </button>
              ))}
            </div>
          </div>

          <button type="submit" disabled={busy === "notifications"} className="btn-primary">
            {busy === "notifications" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            Save preferences
          </button>
        </form>

        <div className="mt-6 rounded-xl border border-white/10 bg-ink-950/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-ink-100">This browser / device</p>
              <p className="mt-0.5 text-xs text-ink-400">
                {pushState === "checking" && "Checking push support…"}
                {pushState === "unsupported" && "This browser does not support web push. Try Chrome, Edge or Firefox."}
                {pushState === "subscribed" && "Push is active on this device."}
                {pushState === "unsubscribed" && "Push is not enabled on this device yet."}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {pushState === "unsubscribed" ? (
                <button type="button" onClick={() => void enablePush()} disabled={busy === "push"} className="btn-primary btn-sm">
                  {busy === "push" ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <BellRing className="h-3.5 w-3.5" aria-hidden="true" />}
                  {user.effectivePlan === "free" ? "Enable push (needs Pro)" : "Enable push on this device"}
                </button>
              ) : null}
              {pushState === "subscribed" ? (
                <>
                  <button type="button" onClick={() => void sendTestPush()} disabled={busy === "push-test"} className="btn-primary btn-sm">
                    {busy === "push-test" ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
                    Send test push
                  </button>
                  <button type="button" onClick={() => void disablePush()} disabled={busy === "push"} className="btn-ghost btn-sm">
                    Turn off on this device
                  </button>
                </>
              ) : null}
            </div>
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-ink-500">
            Push is delivered even when TopicPulse is in a background tab. Notifications are sent only for alerts that pass your minimum
            impact threshold. Free accounts continue to receive in-app alerts after a 15-minute delay.
          </p>
        </div>
      </section>

      {/* Keywords */}
      <section id="keywords" className="card scroll-mt-6 p-5 sm:p-6">
        <div className="flex items-center gap-2.5">
          <Tag className="h-4 w-4 text-gold-300" aria-hidden="true" />
          <h2 className="text-base font-semibold text-ink-50">Custom keyword alerts</h2>
        </div>
        <p className="mt-2 text-sm text-ink-400">
          Get alerts for any word or phrase even if it is outside your watchlist.{" "}
          {keywordLimit === 0 ? (
            <>
              Keyword alerts are available on{" "}
              <Link href="/pricing" className="font-semibold text-gold-300 hover:text-gold-200">Pro and Elite</Link>.
            </>
          ) : (
            `${keywords.length} of ${keywordLimit} used on your plan.`
          )}
        </p>

        {keywordLimit > 0 ? (
          <>
            <div className="mt-4 flex flex-wrap gap-2">
              {keywords.length === 0 ? (
                <p className="text-xs text-ink-500">No keywords yet — try “fed”, “opec” or “q3 results”.</p>
              ) : (
                keywords.map((item) => (
                  <span key={item.id} className="inline-flex items-center gap-1.5 rounded-full border border-gold-400/25 bg-gold-400/[0.08] py-1 pr-1 pl-3 text-xs font-semibold text-gold-200">
                    {item.keyword}
                    <button
                      type="button"
                      onClick={() => void removeKeyword(item.id)}
                      disabled={busy === `keyword-${item.id}`}
                      className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-full text-gold-300 transition hover:bg-down/20 hover:text-down disabled:opacity-50"
                      aria-label={`Remove keyword ${item.keyword}`}
                    >
                      {busy === `keyword-${item.id}` ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" /> : <Trash2 className="h-3 w-3" aria-hidden="true" />}
                    </button>
                  </span>
                ))
              )}
            </div>
            <form onSubmit={addKeyword} className="mt-4 flex max-w-md gap-2">
              <input
                value={keywordInput}
                onChange={(event) => setKeywordInput(event.target.value)}
                minLength={2}
                maxLength={40}
                required
                placeholder="e.g. fed, opec, q3 results"
                className="input"
                aria-label="New keyword"
                disabled={keywords.length >= keywordLimit}
              />
              <button type="submit" disabled={busy === "keyword-add" || keywords.length >= keywordLimit} className="btn-primary shrink-0">
                {busy === "keyword-add" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                Add
              </button>
            </form>
            {keywords.length >= keywordLimit ? (
              <p className="mt-2 text-[11px] text-ink-500">
                Keyword limit reached.{" "}
                {user.effectivePlan === "pro" ? (
                  <Link href="/pricing" className="text-gold-300 hover:text-gold-200">Elite allows 10 keywords.</Link>
                ) : null}
              </p>
            ) : null}
          </>
        ) : null}
      </section>

      {/* Billing */}
      <section id="billing" className="card scroll-mt-6 p-5 sm:p-6">
        <div className="flex items-center gap-2.5">
          <CreditCard className="h-4 w-4 text-gold-300" aria-hidden="true" />
          <h2 className="text-base font-semibold text-ink-50">Plan &amp; billing</h2>
        </div>

        <div className="mt-5 rounded-2xl border border-white/10 bg-ink-950/50 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <PlanBadge plan={user.effectivePlan} trial={trialing} />
            <span className="text-sm font-semibold text-ink-50">{trialing ? "Pro trial" : impact.name}</span>
            <span className="text-xs text-ink-400">
              {trialing ? `Free for ${trialDaysLeft} more day${trialDaysLeft === 1 ? "" : "s"}` : `${priceFor(user.effectivePlan)} / month`}
            </span>
            {trialing ? (
              <span className="chip border-gold-400/30 bg-gold-400/10 text-gold-300">
                Trial · {trialDaysLeft}d left
              </span>
            ) : canceled ? (
              <span className="chip border-down/30 bg-down/10 text-down">Cancelled</span>
            ) : paidActive ? (
              <span className="chip border-up/30 bg-up/10 text-up">Active</span>
            ) : null}
          </div>
          <p className="mt-2 text-xs text-ink-300">
            {trialing && user.trialEndsAt
              ? `Your Pro trial ends on ${formatDate(user.trialEndsAt, timezone)}. Real-time alerts, push, email, holdings and keywords are unlocked. Add a paid plan to keep them after the trial.`
              : paidActive && !canceled && user.planRenewsAt
                ? `Active until ${formatDate(user.planRenewsAt, timezone)}. Renew manually any time; renewing before expiry extends from the current end date.`
                : canceled && user.planRenewsAt
                  ? `Cancelled — you keep ${impact.name} features until ${formatDate(user.planRenewsAt, timezone)}. Renew to stay on ${impact.name}.`
                  : "You are on the free Starter plan. In-app alerts arrive 15 minutes after publication."}
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-lg bg-white/[0.04] px-2 py-2">
              <p className="font-bold text-ink-50 tabular-nums">{usage.topics} / {impact.maxTopics}</p>
              <p className="text-[10px] tracking-wide text-ink-500 uppercase">Topics</p>
            </div>
            <div className="rounded-lg bg-white/[0.04] px-2 py-2">
              <p className="font-bold text-ink-50 tabular-nums">{usage.holdings} / {impact.maxHoldings}</p>
              <p className="text-[10px] tracking-wide text-ink-500 uppercase">Holdings</p>
            </div>
            <div className="rounded-lg bg-white/[0.04] px-2 py-2">
              <p className="font-bold text-ink-50 tabular-nums">{usage.keywords} / {impact.maxKeywords}</p>
              <p className="text-[10px] tracking-wide text-ink-500 uppercase">Keywords</p>
            </div>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {(["pro", "elite"] as const).map((planId) => {
            const plan = PLANS[planId];
            const isCurrent = !trialing && user.effectivePlan === planId;
            const isCanceledCurrent = isCurrent && canceled;
            const working = busy === `checkout-${planId}`;
            return (
              <div
                key={planId}
                className={cn(
                  "rounded-2xl border p-4",
                  isCurrent && !isCanceledCurrent ? "border-gold-400/40 bg-gold-400/[0.05]" : "border-white/10 bg-white/[0.02]",
                )}
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-ink-50">{plan.name}</p>
                  <p className="text-sm font-bold text-ink-50">
                    ₹{plan.priceInr}
                    <span className="text-[11px] font-normal text-ink-400">/mo</span>
                  </p>
                </div>
                <p className="mt-1 text-xs text-ink-400">{plan.tagline}</p>
                <ul className="mt-3 space-y-1 text-xs text-ink-300">
                  {plan.highlights.slice(0, 3).map((line) => (
                    <li key={line} className="flex gap-1.5">
                      <Check className="mt-0.5 h-3 w-3 shrink-0 text-gold-400" aria-hidden="true" />
                      {line}
                    </li>
                  ))}
                </ul>
                {isCurrent && !isCanceledCurrent ? (
                  <div className="btn-ghost btn-sm mt-4 w-full cursor-default border-gold-400/30 text-gold-300">Current plan</div>
                ) : (
                  <button
                    type="button"
                    onClick={() => void startCheckout(planId)}
                    disabled={busy !== null}
                    className={cn("mt-4 w-full", planId === "pro" ? "btn-primary btn-sm" : "btn-ghost btn-sm")}
                  >
                    {working ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
                    {working
                      ? "Opening checkout…"
                      : isCanceledCurrent
                        ? `Renew ${plan.name} — ₹${plan.priceInr}/mo`
                        : trialing
                          ? `Upgrade to ${plan.name} — ₹${plan.priceInr}/mo`
                          : user.effectivePlan === "pro" && planId === "elite"
                            ? "Switch to Elite"
                            : `Get ${plan.name} — ₹${plan.priceInr}/mo`}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {paidActive && !canceled ? (
          <button type="button" onClick={() => void cancelPlan()} disabled={busy === "cancel"} className="mt-4 cursor-pointer text-xs font-semibold text-ink-400 underline-offset-2 transition hover:text-down hover:underline disabled:opacity-50">
            {busy === "cancel" ? "Cancelling…" : "Cancel subscription"}
          </button>
        ) : null}

        <p className="mt-4 text-[11px] leading-relaxed text-ink-500">
          Payments are processed securely by Razorpay. Subscriptions are prepaid for 30 days; renewals are manual unless you choose to renew.
          Cancelling stops future charges and keeps access until the period ends. See{" "}
          <Link href="/terms" className="text-ink-300 underline underline-offset-2">Terms</Link>.
        </p>
      </section>

      {/* Security & data */}
      <section id="security" className="card scroll-mt-6 p-5 sm:p-6">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-4 w-4 text-gold-300" aria-hidden="true" />
          <h2 className="text-base font-semibold text-ink-50">Security &amp; data</h2>
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          <form onSubmit={changePassword} className="space-y-3">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-ink-100">
              <KeyRound className="h-3.5 w-3.5 text-ink-400" aria-hidden="true" /> Change password
            </p>
            <div>
              <label htmlFor="cur-pass" className="label">Current password</label>
              <input id="cur-pass" type="password" autoComplete="current-password" required value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className="input" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="new-pass" className="label">New password</label>
                <input id="new-pass" type="password" autoComplete="new-password" required minLength={8} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className="input" />
              </div>
              <div>
                <label htmlFor="confirm-pass" className="label">Confirm password</label>
                <input id="confirm-pass" type="password" autoComplete="new-password" required minLength={8} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="input" />
              </div>
            </div>
            <p className="text-[11px] text-ink-500">Use at least 8 characters with a letter and a number. Changing your password signs out other sessions.</p>
            <button type="submit" disabled={busy === "password"} className="btn-ghost btn-sm">
              {busy === "password" ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
              Update password
            </button>
          </form>

          <div className="space-y-3">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-ink-100">
              <Download className="h-3.5 w-3.5 text-ink-400" aria-hidden="true" /> Export your data
            </p>
            <p className="text-xs leading-relaxed text-ink-400">
              Download a JSON copy of your profile, watchlist, holdings, keywords, payment records and recent alerts. This is your
              portability right under India&apos;s DPDP Act and the GDPR.
            </p>
            <a href="/api/account/export" download className="btn-ghost btn-sm">
              <Download className="h-3.5 w-3.5" aria-hidden="true" /> Download JSON
            </a>
          </div>
        </div>

        <form onSubmit={deleteAccount} className="mt-6 rounded-2xl border border-down/25 bg-down/[0.05] p-4">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-down">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" /> Delete account
          </p>
          <p className="mt-1 text-xs leading-relaxed text-ink-300">
            This permanently removes your profile, sessions, watchlist, holdings, keywords, push subscriptions and alerts. Payment
            records are retained only in anonymised form where tax law requires it. This cannot be undone.
          </p>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="sm:max-w-xs sm:flex-1">
              <label htmlFor="del-pass" className="label">Confirm with your password</label>
              <input id="del-pass" type="password" autoComplete="current-password" required value={deletePassword} onChange={(event) => setDeletePassword(event.target.value)} className="input" />
            </div>
            <button type="submit" disabled={!deleteAck || busy === "delete" || deletePassword.length === 0} className="btn-danger">
              {busy === "delete" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Trash2 className="h-4 w-4" aria-hidden="true" />}
              Delete my account
            </button>
          </div>
          <label className="mt-3 flex cursor-pointer items-start gap-2 text-xs text-ink-300">
            <input type="checkbox" checked={deleteAck} onChange={(event) => setDeleteAck(event.target.checked)} className="mt-0.5 h-4 w-4 accent-[#fb7185]" />
            I understand this action is permanent and I will lose all data and access.
          </label>
        </form>
      </section>
    </div>
  );
}

function ToggleRow({
  icon: Icon,
  title,
  hint,
  checked,
  onChange,
}: {
  icon: typeof BellRing;
  title: string;
  hint: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.02] p-3.5">
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" aria-hidden="true" />
        <div>
          <p className="text-sm font-semibold text-ink-100">{title}</p>
          <p className="mt-0.5 text-xs text-ink-400">{hint}</p>
        </div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={title}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative h-6 w-11 shrink-0 cursor-pointer rounded-full border transition",
          checked ? "border-gold-400/50 bg-gold-400" : "border-white/15 bg-white/10",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 h-4.5 w-4.5 rounded-full bg-white shadow transition-all",
            checked ? "left-[22px]" : "left-0.5",
          )}
        />
      </button>
    </div>
  );
}
