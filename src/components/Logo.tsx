import Link from "next/link";

export function Logo({ href = "/", size = "md" }: { href?: string; size?: "sm" | "md" | "lg" }) {
  const dims = size === "lg" ? "h-10 w-10" : size === "sm" ? "h-7 w-7" : "h-8 w-8";
  const text = size === "lg" ? "text-2xl" : size === "sm" ? "text-base" : "text-lg";
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 focus-visible:rounded-lg">
      <span className={`${dims} inline-flex items-center justify-center rounded-xl border border-gold-400/30 bg-ink-900`}>
        <svg viewBox="0 0 40 40" className="h-[68%] w-[68%]" fill="none" aria-hidden="true">
          <path
            d="M4 22h6l3-9 5 16 4-22 4 17 3-6h7"
            stroke="#e6b450"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span className={`${text} font-bold tracking-tight text-ink-50`}>
        Topic<span className="text-gold-400">Pulse</span>
      </span>
    </Link>
  );
}
