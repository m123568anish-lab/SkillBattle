"use client";

import Link from "next/link";
import { Settings, Map } from "lucide-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import ProfileForm from "@/components/profile/ProfileForm";

export default function ProfilePage() {
  return (
    <DashboardLayout>
      <div className="mx-auto max-w-6xl space-y-5 pb-10">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="q-kicker">My account</p>
            <h1 className="mt-2 text-3xl font-bold sm:text-4xl">Profile &amp; portfolio</h1>
          </div>
          <nav aria-label="Profile shortcuts" className="flex flex-wrap gap-2 text-sm font-semibold">
            <Link href="/career/roadmap" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--surface-card)] px-3"><Map size={16}/>Roadmap</Link>
            <Link href="/settings" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--surface-card)] px-3"><Settings size={16}/>Settings</Link>
          </nav>
        </header>
        <ProfileForm />
      </div>
    </DashboardLayout>
  );
}
