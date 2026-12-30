"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import Link from "next/link";
const AdminOverview = dynamic(
  () => import("@/components/admin/AdminOverview"),
  { loading: () => <p role="status">Loading panel…</p> },
);
const DailyChallengeForm = dynamic(
  () => import("@/components/admin/DailyChallengeForm"),
  { loading: () => <p role="status">Loading panel…</p> },
);
const UserManagement = dynamic(
  () => import("@/components/admin/UserManagement"),
  { loading: () => <p role="status">Loading panel…</p> },
);
const BattleLogs = dynamic(() => import("@/components/admin/BattleLogs"), {
  loading: () => <p role="status">Loading panel…</p>,
});
const BattleSettingsForm = dynamic(
  () => import("@/components/admin/BattleSettingsForm"),
  { loading: () => <p role="status">Loading panel…</p> },
);
const SystemHealthPanel = dynamic(
  () => import("@/components/admin/SystemHealthPanel"),
  { loading: () => <p role="status">Loading panel…</p> },
);
const AdminVerificationPanel = dynamic(
  () => import("@/components/admin/AdminVerificationPanel"),
  { loading: () => <p role="status">Loading panel…</p> },
);
const PlacementIntelligencePanel = dynamic(
  () => import("@/components/admin/PlacementIntelligencePanel"),
  { loading: () => <p role="status">Loading panel…</p> },
);
const SeoGrowthCenter = dynamic(
  () => import("@/components/admin/seo/SeoGrowthCenter"),
  { loading: () => <p role="status">Loading panel…</p> },
);
const SecurityTrustCenter = dynamic(
  () => import("@/components/admin/security/SecurityTrustCenter"),
  { loading: () => <p role="status">Loading panel…</p> },
);

const copy: Record<string, { title: string; description: string }> = {
  overview: {
    title: "Command center",
    description:
      "A verified view of Qubira platform activity, dependencies, and operational signals.",
  },
  users: {
    title: "User activity",
    description:
      "Find an account to review matches, tasks and learning progress.",
  },
  challenge: {
    title: "Daily challenges",
    description:
      "Publish the current challenge using the existing challenge service.",
  },
  placement: {
    title: "Placement intelligence",
    description:
      "Inspect catalogue coverage, ingestion jobs, shortages, and provider availability.",
  },
  seo: {
    title: "SEO & growth",
    description:
      "Review production SEO configuration and connected provider status.",
  },
  server: {
    title: "Server health",
    description:
      "Separate runtime connectivity, dependency state, and recorded migration information.",
  },
  logs: {
    title: "System logs",
    description:
      "Review recent battle and platform events returned by the admin API.",
  },
  security: {
    title: "Security trust center",
    description:
      "Inspect security controls and evidence without exposing secrets.",
  },
  verification: {
    title: "Verification",
    description:
      "Review platform verification signals from live backend health data.",
  },
  settings: {
    title: "Global settings",
    description:
      "Manage supported battle settings through the existing protected API.",
  },
};

function AdminPageContent() {
  const params = useSearchParams();
  const tab = params.get("tab") || "overview";
  const active = copy[tab] || copy.overview;

  return (
    <div className="mx-auto max-w-[1600px] space-y-8">
      <section className="flex flex-col justify-between gap-5 border-b border-white/[0.07] pb-7 xl:flex-row xl:items-end">
        <div>
          <div className="mb-3 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-lime-300">
            <span className="h-1.5 w-1.5 rounded-full bg-lime-300" /> Platform
            operations
          </div>
          <h2 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            {active.title}
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400">
            {active.description}
          </p>
        </div>
        <nav aria-label="Quick views" className="flex flex-wrap gap-2">
          {[
            ["overview", "Overview"],
            ["users", "User activity"],
            ["logs", "Battle logs"],
          ].map(([key, label]) => (
            <Link
              key={key}
              href={"/admin?tab=" + key}
              aria-current={tab === key ? "page" : undefined}
              style={{
                background: tab === key ? "#6ae3d3" : "#171d21",
                color: tab === key ? "#081a16" : "#eff5fa",
              }}
              className="rounded-full border border-white/15 px-4 py-3 text-sm"
            >
              {label}
            </Link>
          ))}
        </nav>
      </section>
      {tab === "overview" && <AdminOverview />}
      {tab === "users" && <UserManagement />}
      {tab === "challenge" && (
        <div className="max-w-3xl">
          <DailyChallengeForm />
        </div>
      )}
      {tab === "placement" && <PlacementIntelligencePanel />}
      {tab === "seo" && <SeoGrowthCenter />}
      {tab === "server" && <SystemHealthPanel />}
      {tab === "logs" && <BattleLogs />}
      {tab === "security" && <SecurityTrustCenter />}
      {tab === "verification" && <AdminVerificationPanel />}
      {tab === "settings" && (
        <div className="max-w-3xl">
          <BattleSettingsForm />
        </div>
      )}
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-2xl border border-white/[0.06] bg-white/[0.03]" />
      }
    >
      <AdminPageContent />
    </Suspense>
  );
}
