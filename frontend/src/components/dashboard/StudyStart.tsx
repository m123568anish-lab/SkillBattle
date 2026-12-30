"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowUpRight, Timer } from "lucide-react";
import { historyFor, weak, plans, modeLink, type Mode } from "@/components/battle/Revision";
import { useAuthStore } from "@/store/authStore";

export default function StudyStart() {
  const id = useAuthStore((s) => s.user?.id);
  const [resume,setResume]=useState<{mode:Mode;answered:number;total:number;end:number}>();
  const [rows, setRows] = useState<ReturnType<typeof historyFor>>([]);
  useEffect(() => {
    const load = () => {
      setRows(id ? historyFor(id) : []);
      setResume(undefined);
      if (!id) return;
      for (const mode of Object.keys(plans) as Mode[]) {
        try {
          const run=JSON.parse(sessionStorage.getItem("exam:v1:"+id+":"+mode)||"null");
          if (!run?.questions?.[run.index] || !Array.isArray(run.answers)) continue;
          setResume({mode,answered:run.answers.filter(Boolean).length,total:run.questions.length,end:run.end});
          break;
        } catch { /* Unavailable storage should not prevent the dashboard loading. */ }
      }
    };
    load();
    window.addEventListener("pageshow", load);
    return () => window.removeEventListener("pageshow", load);
  }, [id]);
  const priority = weak(rows)[0];
  const correct = rows.filter((x) => x.correct).length;
  const pct = rows.length ? Math.round((100 * correct) / rows.length) : 0;
  return (
    <div className="study-start flex flex-wrap justify-between items-center p-5 sm:p-8 gap-5">
      <div className="min-w-0 space-y-3">
        <p className="q-kicker">Placement preparation</p>
        {resume && (
          <Link href={modeLink(resume.mode)} className="flex flex-wrap gap-2 items-center rounded-xl border border-[var(--accent)] p-3 text-sm">
            <strong>{resume.end && resume.end<=Date.now()?"Review":"Resume"} {plans[resume.mode].title}</strong>
            <span>{resume.answered} / {resume.total} answered · This tab</span>
            <ArrowUpRight size={16} aria-hidden/>
          </Link>
        )}
        <h2
          id="placement-start"
          className="text-2xl sm:text-4xl font-bold tracking-tight"
        >
          {priority ? "Revisit " + priority.topic : "Ready for five questions?"}
        </h2>
        <p className="text-sm text-[var(--text-secondary)]">
          {priority
            ? priority.missed +
              " missed in this topic. Work through your revision list at your pace."
            : "Practise numerical ability and logical reasoning, then review each solution."}
        </p>
        <div className="flex gap-3 items-center flex-wrap">
          <Link
            className="rounded-xl font-bold py-3 px-4 bg-[var(--accent)] text-[var(--text-on-accent)]"
            href={
              priority
                ? "/battle/round?mode=revision"
                : "/battle/round?track=Aptitude"
            }
          >
            {priority ? "Personal revision" : "Start aptitude"}{" "}
            <ArrowUpRight size={17} className="inline" />
          </Link>
          <Link
            className="border border-[var(--border-default)] rounded-xl py-3 px-4 text-sm font-semibold"
            href="/battle/round?mode=sprint"
          >
            <Timer size={16} className="inline" /> 5 min sprint
          </Link>
        </div>
      </div>
      {rows.length > 0 && (
        <aside className="flex items-center gap-3">
          <div
            className="rounded-full p-1.5"
            style={{
              background:
                "conic-gradient(var(--accent) " +
                pct +
                "%,var(--surface-subtle) 0)",
            }}
          >
            <strong className="grid place-items-center size-16 bg-[var(--surface-card)] rounded-full">
              {pct}%
            </strong>
          </div>
          <div className="text-sm">
            <strong>
              {correct} / {rows.length} correct
            </strong>
            <p className="text-xs text-[var(--text-secondary)]">
              Latest answers · this device
            </p>
          </div>
        </aside>
      )}
    </div>
  );
}
