"use client";

import { useEffect } from "react";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <p className="section-title">Something broke</p>
      <h1 className="mt-3 text-2xl font-bold tracking-tight text-ink-50">We could not load this view.</h1>
      <p className="mt-2 max-w-md text-sm text-ink-300">
        The server returned an unexpected error. Try again — if it keeps happening, refresh the page.
      </p>
      <button type="button" onClick={reset} className="btn-primary mt-6">
        Try again
      </button>
    </div>
  );
}
