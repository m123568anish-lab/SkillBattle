import Link from "next/link";
import {
  ArrowUpRight,
  Brain,
  Braces,
  ListChecks,
  Swords,
  Users,
  History,
  Trophy,
  CalendarDays,
  ChartNoAxesColumn,
  Medal,
  BriefcaseBusiness,
  Bookmark,
  Layers,
  Target,
  Sparkles,
  Map,
  type LucideIcon,
} from "lucide-react";
import s from "./LearningHub.module.css";

type Choice = [string, string, string, LucideIcon];

export default function StudentChoices({
  battle = false,
  children,
}: {
  battle?: boolean;
  children?: React.ReactNode;
}) {
  const choices: Choice[] = battle
    ? [
        ["Solo", "Timed quiz or coding challenge", "/battle/solo", Swords],
        ["Multiplayer", "Find a rival or join a room", "/battle/lobby", Users],
        [
          "Aptitude & Reasoning",
          "5 MCQs with worked solutions",
          "/battle/round?track=Aptitude",
          Brain,
        ],
      ]
    : [
        [
          "Coding problems",
          "Write, test and submit code",
          "/practice/coding",
          Braces,
        ],
        [
          "MCQ practice",
          "Pick a topic and review answers",
          "/practice/mcq",
          ListChecks,
        ],
      ];
  return (
    <header className={s.head}>
      <div className={s.title}>
        <h1>{battle ? "Battle Arena" : "Practice & Learn"}</h1>
        <Link
          href={battle ? "/battle/history" : "/practice/saved"}
          prefetch={false}
        >
          {battle ? <History size={17} /> : <Bookmark size={17} />}
          {battle ? "Battle history" : "Saved problems"}
        </Link>
      </div>
      {children}
      <nav
        aria-label={battle ? "Choose a battle" : "Choose your practice"}
        className={s.modes}
      >
        {choices.map(([title, description, href, Icon]) => (
          <Link key={href} href={href} aria-label={title} className={s.mode}>
            <span className={s.orbit}>
              <Icon aria-hidden strokeWidth={1.8} />
            </span>
            <span>
              <strong>{title}</strong>
              <small>{description}</small>
            </span>
            <ArrowUpRight className={s.arrow} size={18} aria-hidden />
          </Link>
        ))}
      </nav>
    </header>
  );
}

export function HubLinks({ battle = false }: { battle?: boolean }) {
  const links: [string, string, LucideIcon][] = battle
    ? [
        ["Solo coding", "/battle/solo?mode=coding", Braces],
        ["Daily clash", "/battle/championship", CalendarDays],
        ["Tournaments", "/tournament", Trophy],
        ["Rankings", "/leaderboard", Medal],
        ["Placement prep", "/battle/placement-prep", BriefcaseBusiness],
        ["Analytics", "/analytics", ChartNoAxesColumn],
      ]
    : [
        ["Topics", "/practice/topics", Layers],
        ["My progress", "/practice/progress", ChartNoAxesColumn],
        ["Missions", "/practice/tasks", Target],
        ["AI guide", "/practice/recommendations", Sparkles],
      ];
  return (
    <nav aria-label="More activities" className={s.links}>
      {links.map(([title, url, Icon]) => (
        <Link key={url} prefetch={false} href={url}>
          <Icon size={17} />
          {title}
        </Link>
      ))}
    </nav>
  );
}

export function LearnPaths() {
  return (
    <section className={s.paths}>
      <h2>Placement preparation</h2>
      <div>
        <Link href="/practice/placement" prefetch={false}>
          <Map />
          <span>
            <strong>Company paths</strong>Timed mocks and revision
          </span>
          <ArrowUpRight size={18} />
        </Link>
        <Link href="/placement-preparation" prefetch={false}>
          <Users />
          <span>
            <strong>Challenge a friend</strong>3 questions in 3 minutes
          </span>
          <ArrowUpRight size={18} />
        </Link>
      </div>
    </section>
  );
}
