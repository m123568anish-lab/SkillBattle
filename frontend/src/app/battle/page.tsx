"use client";

import { useEffect, useState } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import BattleArenaCommandCenter from "@/components/battle/BattleArenaCommandCenter";
import { BattleNav } from "@/components/arena";
import { battleService, type BattleHistoryItem } from "@/services/battle.service";
import { dashboardService } from "@/services/dashboard.service";
import Link from "next/link";
import { Swords, Users, CalendarDays, Trophy, History, Zap } from "lucide-react";
import { MobileCard, MobilePageHeader } from "@/components/mobile/MobileComponents";

export default function BattlePage() {
  const [loading, setLoading] = useState(true);
  const [profileLoadFailed, setProfileLoadFailed] = useState(false);
  const [historyLoadFailed, setHistoryLoadFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [skillList, setSkillList] = useState<Array<{ skill: string; score: number; attempts: number; verified: boolean; sources: string[] }>>([]);
  const [weakSkills, setWeakSkills] = useState<Array<{ skill: string; score: number; attempts: number; verified: boolean; sources: string[] }>>([]);
  const [averageSkill, setAverageSkill] = useState(0);
  const [history, setHistory] = useState<BattleHistoryItem[]>([]);
  const [userStats, setUserStats] = useState({
    rating: null as number | null,
    total_xp: null as number | null,
    level: null as number | null,
    battles_count: null as number | null,
    xp_to_next_level: null as number | null,
    level_progress_percent: null as number | null,
  });
  useEffect(() => {
    let active = true;

    const loadBattleData = async () => {
      setLoading(true);
      const [dashboardResult, historyResult] = await Promise.allSettled([
        dashboardService.getDashboard(),
        battleService.getHistory(5, 0),
      ]);

      if (!active) return;

      if (dashboardResult.status === "fulfilled") {
        const dashboardResponse = dashboardResult.value;
        const stats = dashboardResponse.stats;
        setUserStats({
          rating: stats.rating,
          total_xp: stats.xp,
          level: stats.level,
          battles_count: stats.battles_completed,
          xp_to_next_level: stats.xp_to_next_level,
          level_progress_percent: stats.level_progress_percent,
        });

        const readinessMatrix = dashboardResponse.command_center?.placement_readiness?.matrix ?? {};
        const skills = Object.entries(readinessMatrix).map(([skill, value]) => ({
          skill,
          score: Number((value as { score?: number })?.score ?? 0),
          attempts: Number((value as { evidence_count?: number })?.evidence_count ?? 0),
          verified: Number((value as { evidence_count?: number })?.evidence_count ?? 0) > 0,
          sources: [skill],
        }));
        const nextWeakSkills = [...skills].sort((a, b) => a.score - b.score).slice(0, 3);
        const scoreAvg = skills.length
          ? Math.round(skills.reduce((sum, skill) => sum + skill.score, 0) / skills.length)
          : 0;
        setSkillList(skills);
        setWeakSkills(nextWeakSkills);
        setAverageSkill(scoreAvg);
        setProfileLoadFailed(false);
      } else {
        setUserStats({
          rating: null,
          total_xp: null,
          level: null,
          battles_count: null,
          xp_to_next_level: null,
          level_progress_percent: null,
        });
        setSkillList([]);
        setWeakSkills([]);
        setAverageSkill(0);
        setProfileLoadFailed(true);
      }

      if (historyResult.status === "fulfilled") {
        setHistory(historyResult.value.history);
        setHistoryLoadFailed(false);
      } else {
        setHistory([]);
        setHistoryLoadFailed(true);
      }

      setLoading(false);
    };

    void loadBattleData();
    return () => {
      active = false;
    };
  }, [reloadKey]);

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-7xl space-y-4 lg:space-y-6 lg:p-7">
        <div className="lg:hidden">
          <MobilePageHeader eyebrow="Battle Arena" title="Choose your match" description="Compete, improve, and climb the rankings." />
          <section className="mt-4 grid grid-cols-2 gap-2.5">
            <Link href="/battle/solo/mcq?count=10&difficulty=medium" className="flex min-h-28 flex-col justify-between rounded-2xl border border-[var(--accent)]/30 bg-[var(--accent)]/10 p-4">
              <Swords size={22} className="text-[var(--accent-strong)]" />
              <div><p className="text-sm font-black text-[var(--text-primary)]">Quick MCQ</p><p className="mt-1 text-[10px] text-[var(--text-muted)]">10 questions</p></div>
            </Link>
            <Link href="/battle/solo/coding" className="flex min-h-28 flex-col justify-between rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.08] p-4">
              <Zap size={22} className="text-emerald-400" />
              <div><p className="text-sm font-black text-[var(--text-primary)]">Solo coding</p><p className="mt-1 text-[10px] text-[var(--text-muted)]">Timed challenge</p></div>
            </Link>
            <Link href="/battle/lobby" className="flex min-h-24 items-center gap-3 rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-3.5">
              <Users size={18} className="text-cyan-400" /><span className="text-xs font-black">Multiplayer</span>
            </Link>
            <Link href="/battle/placement-prep" className="flex min-h-24 items-center gap-3 rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-3.5">
              <CalendarDays size={18} className="text-amber-400" /><span className="text-xs font-black">Daily challenge</span>
            </Link>
          </section>
          <MobileCard className="mt-3">
            <div className="flex items-center justify-between">
              <div><p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">Your standing</p><p className="mt-1 text-xl font-black text-[var(--text-primary)]">{userStats.rating ?? "—"} rating</p></div>
              <Trophy size={22} className="text-amber-400" />
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-[var(--surface-elevated)] p-2 text-center"><p className="text-[10px] text-[var(--text-muted)]">Battles</p><p className="mt-1 text-sm font-black">{userStats.battles_count ?? "—"}</p></div>
              <div className="rounded-xl bg-[var(--surface-elevated)] p-2 text-center"><p className="text-[10px] text-[var(--text-muted)]">Level</p><p className="mt-1 text-sm font-black">{userStats.level ?? "—"}</p></div>
              <div className="rounded-xl bg-[var(--surface-elevated)] p-2 text-center"><p className="text-[10px] text-[var(--text-muted)]">XP</p><p className="mt-1 text-sm font-black">{userStats.total_xp ?? "—"}</p></div>
            </div>
          </MobileCard>
          <Link href="/battle/history" className="mt-3 flex min-h-12 items-center justify-between rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] px-4 text-xs font-black">
            <span className="flex items-center gap-2"><History size={16} className="text-[var(--accent-strong)]" />Recent results</span><span className="text-[var(--text-muted)]">{history.length}</span>
          </Link>
        </div>
        <div className="hidden lg:block"><BattleNav /></div>
        <div className="hidden lg:block"><BattleArenaCommandCenter
          skillList={skillList}
          averageSkill={averageSkill}
          weakSkills={weakSkills}
          loading={loading}
          profileLoadFailed={profileLoadFailed}
          historyLoadFailed={historyLoadFailed}
          userStats={userStats}
          history={history}
          onRetry={() => setReloadKey((key) => key + 1)}
        /></div>
      </div>
    </DashboardLayout>
  );
}