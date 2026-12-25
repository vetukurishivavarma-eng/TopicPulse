import type { PlanId } from "@/lib/types";

const STYLES: Record<PlanId, { label: string; className: string }> = {
  free: { label: "Starter", className: "border-white/15 bg-white/5 text-ink-200" },
  pro: { label: "Pro", className: "border-gold-400/40 bg-gold-400/10 text-gold-300" },
  elite: { label: "Elite", className: "border-info/40 bg-info/10 text-info" },
};

export function PlanBadge({ plan, className = "" }: { plan: PlanId; className?: string }) {
  const style = STYLES[plan];
  return <span className={`chip ${style.className} ${className}`}>{style.label}</span>;
}
