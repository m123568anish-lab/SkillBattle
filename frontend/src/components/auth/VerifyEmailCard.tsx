"use client";

import Link from "next/link";
import { Sparkles } from "lucide-react";
import OTPForm from "./OTPForm";

export default function VerifyEmailCard() {
  return (
    <div className="w-full">
      {/* Intro Header */}
      <div className="mb-7 text-left">
        <div className="mb-2.5 inline-flex items-center gap-1.5 rounded-full border border-[var(--accent,#8B7CFF)]/25 bg-[var(--accent,#8B7CFF)]/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--accent-strong,#8B7CFF)]">
          <Sparkles size={11} />
          Optional verification
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-[var(--text-primary,#F5F5F5)] sm:text-4xl">
          Email verification.
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary,#999999)]">
          Verification is optional. Send a one-time code only if you want to confirm your email address.
        </p>
      </div>

      <OTPForm />

      <div className="mt-8 border-t border-[var(--border-default,#202022)] pt-6 text-center text-xs text-[var(--text-muted,#777777)]">
        You can continue using Qubira without verifying your email.{" "}
        <Link href="/settings?tab=security" className="font-bold text-[var(--accent-strong,#8B7CFF)] hover:underline">
          Return to account security
        </Link>
      </div>
    </div>
  );
}
