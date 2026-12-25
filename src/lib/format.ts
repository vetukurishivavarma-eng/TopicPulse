import type { Direction, ImpactLevel } from "./types";

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function truncate(text: string, max: number): string {
  const clean = text.trim();
  if (clean.length <= max) return clean;
  return clean.slice(0, Math.max(0, max - 1)).trimEnd() + "…";
}

export function formatNumber(value: number, currency = "INR"): string {
  if (!Number.isFinite(value)) return "—";
  const locale = currency === "INR" ? "en-IN" : "en-US";
  const maximumFractionDigits = Math.abs(value) >= 1000 ? 0 : 2;
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits,
  }).format(value);
}

export function formatMoney(value: number, currency = "INR"): string {
  if (!Number.isFinite(value)) return "—";
  const symbol = currency === "INR" ? "₹" : currency === "USD" ? "$" : `${currency} `;
  return `${symbol}${formatNumber(value, currency)}`;
}

export function formatPct(value: number): string {
  if (!Number.isFinite(value)) return "—";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
}

export function formatDate(ms: number, timeZone = "Asia/Kolkata"): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone,
      timeZoneName: "short",
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toUTCString();
  }
}

export function timeAgo(ms: number, now = Date.now()): string {
  const diff = Math.max(0, now - ms);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(ms).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export const directionMeta: Record<Direction, { label: string; tone: string; bg: string; text: string; border: string; dot: string }> = {
  bullish: {
    label: "Bullish",
    tone: "up",
    bg: "bg-up/10",
    text: "text-up",
    border: "border-up/25",
    dot: "bg-up",
  },
  bearish: {
    label: "Bearish",
    tone: "down",
    bg: "bg-down/10",
    text: "text-down",
    border: "border-down/25",
    dot: "bg-down",
  },
  neutral: {
    label: "Neutral",
    tone: "flat",
    bg: "bg-white/5",
    text: "text-ink-200",
    border: "border-white/10",
    dot: "bg-ink-300",
  },
};

export const impactMeta: Record<ImpactLevel, { label: string; className: string }> = {
  high: { label: "High impact", className: "bg-gold-400/15 text-gold-300 border-gold-400/30" },
  medium: { label: "Medium impact", className: "bg-info/10 text-info border-info/25" },
  low: { label: "Low impact", className: "bg-white/5 text-ink-300 border-white/10" },
};

export function pnlTone(value: number): string {
  if (value > 0) return "text-up";
  if (value < 0) return "text-down";
  return "text-ink-200";
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}
