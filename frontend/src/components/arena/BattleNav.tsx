"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeft,
  ChevronDown,
  Swords,
  Users,
  History,
  Trophy,
  Target,
  ChartNoAxesColumn,
  BriefcaseBusiness,
} from "lucide-react";
import s from "./BattleShell.module.css";

const destinations = [
  ["Solo Challenges", "/battle/solo", Target],
  ["Multiplayer", "/battle/lobby", Users],
  ["Daily Clash", "/battle/championship", Trophy],
  ["Battle History", "/battle/history", History],
  ["Placement Prep", "/battle/placement-prep", BriefcaseBusiness],
  ["Qubira Rankings", "/leaderboard", ChartNoAxesColumn],
] as const;

export function BattleNav({
  title,
  className = "",
}: {
  title?: string;
  className?: string;
}) {
  const path = usePathname();
  return (
    <header className={s.head + " " + className}>
      <div className={s.row}>
        <Link
          href="/battle"
          aria-label="Back to Battle Arena"
          className={s.back}
        >
          <ArrowLeft size={19} />
        </Link>
        <h1>
          {title ??
            destinations.find(([, url]) => url === path)?.[0] ??
            "Battle Arena"}
        </h1>
        <details
          className={s.menu}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.currentTarget.open = false;
              event.currentTarget.querySelector("summary")?.focus();
            }
          }}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget))
              event.currentTarget.open = false;
          }}
        >
          <summary aria-label="Arena menu">
            <Swords size={17} />
            <ChevronDown size={15} />
          </summary>
          <nav aria-label="Qubira Arena Navigation">
            {destinations.map(([name, url, Icon]) => (
              <Link
                key={url}
                href={url}
                prefetch={false}
                aria-current={path === url ? "page" : undefined}
                onClick={(e) =>
                  e.currentTarget.closest("details")?.removeAttribute("open")
                }
              >
                <Icon size={17} />
                {name}
              </Link>
            ))}
          </nav>
        </details>
      </div>
    </header>
  );
}
export default BattleNav;
