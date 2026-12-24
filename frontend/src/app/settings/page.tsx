"use client";

import Link from "next/link";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import SettingsPage from "@/components/settings/SettingsPage";
import { ArrowUpRight } from "lucide-react";

export default function SettingsRoutePage() {
  return (
    <DashboardLayout>
      <div className="mx-auto max-w-6xl space-y-5 pb-10">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="q-kicker">Account</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Settings</h1>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">Choose your theme, control what recruiters see and secure your account.</p>
          </div>
          <Link href="/profile" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--surface-card)] px-4 text-sm font-semibold">My profile <ArrowUpRight size={16}/></Link>
        </header>
        <SettingsPage />
      </div>
    </DashboardLayout>
  );
}
