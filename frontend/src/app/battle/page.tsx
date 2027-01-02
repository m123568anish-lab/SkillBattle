"use client";

import { useEffect, useState } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import dynamic from "next/dynamic";
import styles from "@/components/student/LearningHub.module.css";
import StudentChoices from "@/components/student/StudentChoices";
import PlacementRounds from "@/components/battle/PlacementRounds";
import WeeklyLeague from "@/components/battle/WeeklyLeague";
import { battleService, type BattleHistoryItem } from "@/services/battle.service";
import { dashboardService } from "@/services/dashboard.service";

const BattleArenaCommandCenter = dynamic(() => import("@/components/battle/BattleArenaCommandCenter"), {
  loading: () => <p role="status">Loading battle statistics…</p>,
});

export default function BattlePage() {
  const [expanded, setExpanded] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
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
    if (!expanded) return;
    let active = true;

    const loadProfile = async () => {
      setLoading(true);
      try {
        const dashboardResponse = await dashboardService.getDashboard();
        if (!active) return;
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
          score: Number((value as { score?: number })?.score ?? NaN),
          attempts: Number((value as { evidence_count?: number })?.evidence_count ?? 0),
          verified: Number((value as { evidence_count?: number })?.evidence_count ?? 0) > 0,
          sources: [skill],
        })).filter(({ verified, score, attempts }) => verified && Number.isFinite(attempts) && Number.isFinite(score));
        const nextWeakSkills = [...skills].sort((a, b) => a.score - b.score).slice(0, 3);
        const scoreAvg = skills.length
          ? Math.round(skills.reduce((sum, skill) => sum + skill.score, 0) / skills.length)
          : 0;
        setSkillList(skills);
        setWeakSkills(nextWeakSkills);
        setAverageSkill(scoreAvg);
        setProfileLoadFailed(false);
      } catch {
        if (!active) return;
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
      } finally {
        if (active) setLoading(false);
      }
    };

    const loadHistory = async () => {
      setHistoryLoading(true);
      try {
        const result = await battleService.getHistory(5, 0);
        if (!active) return;
        setHistory(result.history);
        setHistoryLoadFailed(false);
      } catch {
        if (!active) return;
        setHistory([]);
        setHistoryLoadFailed(true);
      } finally {
        if (active) setHistoryLoading(false);
      }
    };

    void loadProfile();
    void loadHistory();
    return () => {
      active = false;
    };
  }, [reloadKey, expanded]);

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-7xl mx-auto pb-12">
        <StudentChoices battle />
        <WeeklyLeague />
        <PlacementRounds />
        <details onToggle={event => { if (event.currentTarget.open) setExpanded(true); }}
          className={styles.drawer}>
          <summary className="cursor-pointer py-1 font-semibold">Battle statistics, warm-up and runner status</summary>
          {expanded && (
        <BattleArenaCommandCenter
          skillList={skillList}
          averageSkill={averageSkill}
          weakSkills={weakSkills}
          loading={loading}
          historyLoading={historyLoading}
          profileLoadFailed={profileLoadFailed}
          historyLoadFailed={historyLoadFailed}
          userStats={userStats}
          history={history}
          onRetry={() => setReloadKey((key) => key + 1)}
        />
          )}
        </details>
      </div>
    </DashboardLayout>
  );
}