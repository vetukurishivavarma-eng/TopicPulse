import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 text-center">
      <p className="section-title">404</p>
      <h1 className="mt-3 text-3xl font-bold tracking-tight text-ink-50">This page is off the tape.</h1>
      <p className="mt-3 max-w-md text-sm text-ink-300">
        The page you are looking for does not exist, or the alert is not part of your feed.
      </p>
      <div className="mt-7 flex gap-3">
        <Link href="/dashboard" className="btn-primary">Back to dashboard</Link>
        <Link href="/" className="btn-ghost">Go home</Link>
      </div>
    </div>
  );
}
