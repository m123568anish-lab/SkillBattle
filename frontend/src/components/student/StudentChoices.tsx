import Link from "next/link";
import { ArrowUpRight, Brain, Braces, ListChecks, Swords, Users, type LucideIcon } from "lucide-react";

type Choice = [string, string, string, LucideIcon];

export default function StudentChoices({ battle = false }: { battle?: boolean }) {
  const choices: Choice[] = battle ? [
    ["Solo", "Choose a timed quiz or a coding problem.", "/battle/solo", Swords],
    ["Multiplayer", "Find an opponent or join a room.", "/battle/lobby", Users],
    ["Aptitude & Reasoning", "550 MCQs · 20 topics · Worked solutions", "/battle/round?track=Aptitude", Brain],
  ] : [
    ["Coding problems", "Run examples and submit a solution.", "/practice/coding", Braces],
    ["MCQ practice", "Choose a topic and review your answers.", "/practice/mcq", ListChecks],
  ];
  const shortcuts = battle ? [
    ["Solo coding", "/battle/solo?mode=coding"], ["Battle history", "/battle/history"],
    ["Daily clash", "/battle/championship"], ["Tournaments", "/tournament"],
    ["Rankings", "/leaderboard"], ["Placement prep", "/battle/placement-prep"], ["Analytics", "/analytics"],
  ] : [
    ["Topics", "/practice/topics"], ["Saved problems", "/practice/saved"],
    ["My progress", "/practice/progress"], ["Missions", "/practice/tasks"], ["AI guide", "/practice/recommendations"],
  ];
  return (
    <header className="space-y-5 text-[var(--text-primary)]">
      <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">{battle ? "Battle Arena" : "Practice & Learn"}</h1>
      <nav aria-label={battle ? "Choose a battle" : "Choose your practice"} className={battle ? "grid gap-3 sm:grid-cols-3" : "grid gap-3 sm:grid-cols-2"}>
        {choices.map(([title, description, href, Icon], i) => (
          <Link key={href} href={href} aria-label={title}
            className="study-choice group flex items-center gap-4 rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-4 transition-colors hover:border-[var(--accent)] sm:flex-col sm:items-start sm:p-6">
            <span className="flex shrink-0 items-center sm:w-full sm:justify-between">
              <span className={`grid size-11 place-items-center rounded-xl ${i === 2 ? "bg-orange-200 text-orange-950" : i ? "bg-[var(--surface-subtle)] text-[var(--accent-secondary)]" : "bg-[var(--accent)] text-[var(--text-on-accent)]"}`}>
                <Icon size={23} aria-hidden />
              </span>
              <ArrowUpRight aria-hidden className="hidden text-[var(--text-muted)] group-hover:text-[var(--accent)] sm:block"/>
            </span>
            <span className="min-w-0 flex-1">
              <strong className="block text-lg sm:text-xl">{title}</strong>
              <span className="mt-1 block text-sm leading-5 text-[var(--text-secondary)]">{description}</span>
            </span>
            <ArrowUpRight size={18} aria-hidden className="shrink-0 sm:hidden"/>
          </Link>
        ))}
      </nav>
      <nav aria-label="More activities" className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
        {shortcuts.slice(0, 3).map(([title, href]) => <Link key={href} href={href} prefetch={false}
          className="inline-flex min-h-11 items-center font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] hover:underline">{title}</Link>)}
        <details className="min-w-0">
          <summary className="cursor-pointer py-3 text-[var(--accent)]">More</summary>
          <div className="grid">
            {shortcuts.slice(3).map(([name, href]) => <Link key={href} href={href} prefetch={false}
              className="flex min-h-11 items-center hover:underline">{name}</Link>)}
          </div>
        </details>
      </nav>
    </header>
  );
}
