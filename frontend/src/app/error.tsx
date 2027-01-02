"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    document.title = "Something went wrong | Qubira";
  }, []);

  return (
    <main id="main-content" className="qb-recovery">
      <div role="alert">
        <AlertTriangle className="mx-auto h-12 w-12 text-[var(--accent-strong)]" />
        <h1 className="mt-5 text-3xl font-bold">We couldn’t open this page</h1>
        <p className="mt-3 text-[var(--text-secondary)]">Try again or return to Qubira to choose another page.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button onClick={reset} className="min-h-12 bg-[var(--accent)] px-5 font-bold text-[var(--text-on-accent)]">Try again</button>
          <Link href="/" className="inline-flex min-h-12 items-center border border-[var(--border-default)] px-5">Home</Link>
        </div>
      </div>
    </main>
  );
}
