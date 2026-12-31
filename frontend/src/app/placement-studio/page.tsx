"use client";

import { useEffect, useState } from "react";
import ui from "@/components/student/CareerPages.module.css";
import Link from "next/link";
import {
  BriefcaseBusiness,
  ScanSearch,
  Timer,
  Mic,
  RotateCcw,
  ArrowUpRight,
  Trash2,
} from "lucide-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { useAuthStore } from "@/store/authStore";

const views = ["applications", "skills", "aptitude", "interview", "revision"];
const tools = [
  ["Applications", BriefcaseBusiness],
  ["Skill check", ScanSearch],
  ["Aptitude", Timer],
  ["Interview", Mic],
  ["Revision", RotateCcw],
] as const;
const stages = [
  "Saved",
  "Applied",
  "Assessment",
  "Interview",
  "Offer",
  "Closed",
];
const prompts = [
  "Tell me about a project where your first approach failed.",
  "Describe a disagreement with a teammate. How did you resolve it?",
  "When did you have to learn a new technology under a deadline?",
  "Tell me about a time you improved a process or helped a user.",
];
const sections = ["Situation", "Task", "Action", "Result"];
const skills = [
  "Python",
  "Java",
  "JavaScript",
  "TypeScript",
  "C++",
  "C#",
  "SQL",
  "PostgreSQL",
  "MySQL",
  "MongoDB",
  "React",
  "Next.js",
  "Node.js",
  "HTML",
  "CSS",
  "Angular",
  "Spring Boot",
  "Git",
  "Docker",
  "AWS",
  "Azure",
  "Linux",
  "REST",
  "Kubernetes",
  "Excel",
  "Power BI",
  "Tableau",
  "Pandas",
  "NumPy",
  "Machine learning",
  "Data structures",
  "Algorithms",
  "Testing",
  "Communication",
  "Leadership",
  "Teamwork",
];
function mentions(s: string, term: string) {
  const value =
    " " +
    s
      .toLowerCase()
      .replace(/[^a-z0-9+#.]+/g, " ")
      .replace(/\.(?![a-z])/g, " ") +
    " ";
  return value.includes(" " + term.toLowerCase() + " ");
}
const drills: [string, string[], number, string][] = [
  [
    "A stipend rises from ₹12,000 to ₹15,000. What is the increase as a percentage?",
    ["20%", "25%", "30%", "35%"],
    1,
    "Divide the ₹3,000 gain by the original ₹12,000.",
  ],
  [
    "Five identical machines finish a batch in 12 hours. How long would eight take at the same rate?",
    ["6 hours", "8 hours", "7.5 hours", "9 hours"],
    2,
    "The batch needs 60 machine-hours. Divide by eight.",
  ],
  [
    "Complete the sequence using successive odd differences. 4, 9, 16, 25, …",
    ["36", "32", "35", "49"],
    0,
    "The differences are 5, 7, 9, then 11.",
  ],
  [
    "All analysts use spreadsheets. Some interns are analysts. Which conclusion follows?",
    [
      "All interns use spreadsheets",
      "No analysts are interns",
      "All analysts are interns",
      "Some interns use spreadsheets",
    ],
    3,
    "The interns who are analysts must use spreadsheets.",
  ],
  [
    "Choose the correct verb. Each of the candidates ___ a portfolio.",
    ["have", "has", "were", "are"],
    1,
    "Each is singular, so it takes has.",
  ],
  [
    "A fair die is rolled once. What is the probability of an even number greater than 2?",
    ["1/6", "1/2", "1/3", "2/3"],
    2,
    "Only 4 and 6 qualify, giving 2 out of 6.",
  ],
  [
    "A class averages 70 across four tests. What fifth score brings the average to 74?",
    ["90", "80", "85", "94"],
    0,
    "Five tests need 370 points. Subtract the first 280.",
  ],
  [
    "Which word most closely means concise?",
    ["Vague", "Brief", "Complex", "Lengthy"],
    1,
    "Concise writing uses few words while keeping its meaning.",
  ],
  [
    "A train travels 150 km in 2.5 hours. Find its average speed.",
    ["50 km/h", "55 km/h", "65 km/h", "60 km/h"],
    3,
    "Divide 150 kilometres by 2.5 hours.",
  ],
  [
    "Three seats face north. S sits immediately left of T. R is right of T. Who sits in the middle?",
    ["S", "R", "T", "Cannot tell"],
    2,
    "The order from left to right is S, T, R.",
  ],
];
type Application = {
  id: string;
  company: string;
  role: string;
  date: string;
  stage: string;
};
type Card = { name: string; due: string; level: number };
type RecordBook = {
  jobs: Application[];
  cards: Card[];
  notes: string[][];
  scores: number[];
};
const blank = (): RecordBook => ({
  jobs: [],
  cards: [],
  notes: prompts.map(() => sections.map(() => "")),
  scores: [],
});
function day(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
const field =
  "min-h-11 min-w-0 w-full rounded-xl border border-[var(--border-default)] bg-[var(--surface-elevated)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-slate-400 focus:outline-2 focus:outline-sky-300";
const primary =
  "min-h-11 rounded-xl bg-[var(--accent)] px-4 py-2 font-bold text-[var(--text-on-accent)] hover:brightness-95 disabled:opacity-60";
const secondary =
  "min-h-11 rounded-xl border border-[var(--border-default)] px-4 py-2 text-sm font-semibold hover:bg-white/10";
const panel = "q-panel min-w-0 break-words p-4 sm:p-6";
function remove(label: string) {
  return window.confirm("Remove " + label + " from this device?");
}

export default function PlacementStudio() {
  const id = useAuthStore((s) => s.user?.id);
  return (
    <DashboardLayout>
      {id ? (
        <Studio key={String(id)} storageKey={"qubira:placement:v1:" + id} />
      ) : (
        <p role="status">Loading your placement tools…</p>
      )}
    </DashboardLayout>
  );
}

function Studio({ storageKey }: { storageKey: string }) {
  const [tab, setTab] = useState(0);
  useEffect(() => {
    const sync = () => setTab(Math.max(0, views.indexOf(new URLSearchParams(window.location.search).get("view") || "")));
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);
  function chooseTool(index: number) {
    const url = new URL(window.location.href);
    if (index) url.searchParams.set("view", views[index]);
    else url.searchParams.delete("view");
    if (url.href !== window.location.href) window.history.pushState(null, "", url);
    setTab(index);
    setNotice("");
  }
  const [filter, setFilter] = useState("All");
  const [book, setBook] = useState<RecordBook>(blank);
  const [storage, setStorage] = useState("Loading…");
  const [role, setRole] = useState("");
  const [experience, setExperience] = useState("");
  const [prompt, setPrompt] = useState(0);
  const [round, setRound] = useState<number[]>([]);
  const [answers, setAnswers] = useState<number[]>([]);
  const [deadline, setDeadline] = useState(0);
  const [now, setNow] = useState(0);
  const [practiceUntil, setPracticeUntil] = useState(0);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    try {

      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (
          !["jobs", "cards", "notes", "scores"].every((k) =>
            Array.isArray(parsed[k]),
          )
        )
          throw Error();
        setBook(parsed);
      }
      setStorage(raw ? "Saved on this device" : "Local storage ready");
    } catch {
      setStorage("Session only · storage unavailable");
    }
  }, [storageKey]);
  function save(next: RecordBook) {
    setBook(next);
    if (storage.startsWith("Session")) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setStorage("Saved on this device");
    } catch {
      setStorage("Session only · storage unavailable");
    }
  }
  useEffect(() => {
    if (!deadline && !practiceUntil) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [deadline, practiceUntil]);
  const score = round.filter((id, i) => answers[i] === drills[id][2]).length;
  useEffect(() => {
    if (!deadline || (now < deadline && answers.length < round.length)) return;
    setDeadline(0);
    const next = { ...book, scores: [score, ...book.scores].slice(0, 10) };
    setBook(next);
    if (storage !== "Loading…" && !storage.startsWith("Session")) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
        setStorage("Saved on this device");
      } catch {
        setStorage("Session only · storage unavailable");
      }
    }
  }, [answers, book, deadline, now, round, score, storage, storageKey]);
  useEffect(() => {
    if (practiceUntil && now >= practiceUntil) setPracticeUntil(0);
  }, [now, practiceUntil]);
  const today = day();
  const due = book.cards.filter((c) => c.due <= today).length;
  const open = book.jobs.filter((j) => !["Closed", "Offer"].includes(j.stage));
  const wanted = skills.filter((x) => mentions(role, x));
  const missing = wanted.filter((x) => !mentions(experience, x));
  const current = round[answers.length];
  function addCards(names: string[]) {
    const fresh = names.filter(
      (name) =>
        name &&
        !book.cards.some((c) => c.name.toLowerCase() === name.toLowerCase()),
    );
    save({
      ...book,
      cards: [
        ...book.cards,
        ...fresh.map((name) => ({ name, due: today, level: 0 })),
      ],
    });
    setNotice(
      fresh.length
        ? "Added " + fresh.length + " to revision."
        : "Already in revision.",
    );
  }
  function begin() {
    const ids = drills.map((_, i) => i);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    const start = Date.now();
    setNow(start);
    setRound(ids.slice(0, 5));
    setAnswers([]);
    setDeadline(start + 180000);
  }
  const sorted = [...book.jobs].sort((a,b)=>a.date.localeCompare(b.date));
  const next = sorted.find(j=>open.includes(j));
  const visible = sorted.filter(j=>filter==="All" || (filter==="In progress" ? open.includes(j) : filter==="Due" ? open.includes(j)&&j.date<=today : j.stage===filter));
  const priority = next && next.date<=today ? 0 : due ? 4 : 0;
  const focus = () => {
    chooseTool(priority);
    setFilter("All");
    requestAnimationFrame(()=>{
      const target=document.getElementById(priority===4?"placement-work":next?"job-"+next.id:"new-company");
      target?.focus({preventScroll:true});
      target?.scrollIntoView({block:"center",behavior:"instant"});
    });
  };
  return (
    <div className={ui.studio}>
      <header className={ui.bar}>
        <h1>Placement Studio</h1>
        <nav aria-label="Placement shortcuts"><Link href="/dashboard">Dashboard</Link><Link href="/opportunities">Find opportunities <ArrowUpRight size={15}/></Link></nav>
      </header>
      <section className={ui.agenda} aria-label="Placement overview">
        <div>
          <small>{priority===4?"REVISION DUE":next?next.date<today?"OVERDUE":next.date===today?"DUE TODAY":"NEXT ACTION":"GET STARTED"}</small>
          <h2>{priority===4?due+" topics to review":next?next.company:"Track your next role"}</h2>
          <p>{priority===4?"Recall each topic, then schedule another review.":next?next.role+" · "+next.date:"Save a company, role and follow-up date."}</p>
          <button onClick={focus}>{priority===4?"Review now":next?"View application":"Add a role"} <ArrowUpRight size={16}/></button>
        </div>
        <div className={ui.counts}>
          {([[open.length,"In progress",0],[due,"Revision due",4],[book.scores.length?book.scores[0]+"/5":"—","Last drill",2]] as const).map(([value,label,i])=>
            <button key={label} onClick={()=>{if(i===0)setFilter("In progress");chooseTool(i)}}><b>{value}</b>{label}</button>)}
        </div>
      </section>
      <div className={ui.storage}>{storage}</div>
      <nav aria-label="Placement tools" className={ui.tools}>
        {tools.map(([title,Icon],i)=><button key={title} aria-label={title} onClick={()=>chooseTool(i)} aria-pressed={tab===i}><Icon size={19}/><span>{i===0?"Jobs":title}</span></button>)}
      </nav>
      <nav aria-label="More placement resources" className={ui.resources}>
        {[["Coding practice","/practice/coding"],["Career roadmap","/career/roadmap"],["Update profile","/profile"]].map(([title,href])=>
          <Link key={href} href={href} prefetch={false}>{title}<ArrowUpRight size={15}/></Link>)}
      </nav>
      <div className={ui.workgrid}>
      <div className={ui.work} id="placement-work" tabIndex={-1}>
      {tab === 0 && (
        <section className={panel}>
          <h2 className="text-xl font-bold">Application tracker</h2>
          <p className="my-3 text-sm text-slate-300">
            Set the date of your next action, such as an application deadline or
            interview.
          </p>
          <form
            className={ui.application}
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const company = String(f.get("company")).trim(),
                position = String(f.get("position")).trim();
              if (!company || !position) return;
              save({
                ...book,
                jobs: [
                  ...book.jobs,
                  {
                    id: crypto.randomUUID(),
                    company,
                    role: position,
                    date: String(f.get("date")),
                    stage: "Saved",
                  },
                ],
              });
              setFilter("All");
              e.currentTarget.reset();
            }}
          >
            <label>Company
            <input
              className={field}
              id="new-company" name="company"
              aria-label="Company"
              required
              maxLength={80}
              placeholder="Company"
            /></label>
            <label>Role
            <input
              className={field}
              name="position"
              aria-label="Role"
              required
              maxLength={100}
              placeholder="Role"
            /></label>
            <label>Next action date
            <input
              className={field}
              onFocus={event=>{if(window.innerWidth<760)event.currentTarget.scrollIntoView({block:"center",behavior:"instant"})}}
              name="date"
              aria-label="Next action date"
              required
              type="date"
            /></label>
            <button className={primary}>Add application</button>
          </form>
          {!book.jobs.length && (
            <p className="mt-6 text-sm">
              Start by saving a role from{" "}
              <Link className="text-[var(--accent-strong)] underline" href="/opportunities">
                Opportunities
              </Link>
              .
            </p>
          )}
          {book.jobs.length>0 && <div className={ui.filter}>
            <strong>{visible.length} of {book.jobs.length} roles</strong>
            <select aria-label="Filter applications" value={filter} onChange={e=>setFilter(e.target.value)}>
              {["All","In progress","Due",...stages].map(item=><option key={item}>{item}</option>)}
            </select>
          </div>}
          {book.jobs.length>0 && !visible.length && <p>No applications match this filter.</p>}
          {visible
            .map((j) => {
              const update = (v: Partial<Application>) =>
                save({
                  ...book,
                  jobs: book.jobs.map((x) =>
                    x.id === j.id ? { ...j, ...v } : x,
                  ),
                });
              return (
                <article
                  key={j.id} id={"job-"+j.id} tabIndex={-1}
                  className="mt-4 grid items-center gap-3 border-t border-white/10 pt-4 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_145px_160px_44px]"
                >
                  <div className="break-words">
                    <b>{j.company}</b>
                    <p className="text-sm text-slate-300">{j.role}</p>
                    {open.includes(j) && j.date <= today && (
                      <span className="text-sm text-[var(--text-secondary)]">
                        {j.date < today ? "Overdue" : "Due today"}
                      </span>
                    )}
                  </div>
                  <select
                    className={field}
                    aria-label={"Stage for " + j.company}
                    value={j.stage}
                    onChange={(e) => update({ stage: e.target.value })}
                  >
                    {stages.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                  <input
                    type="date"
                    className={field}
                    aria-label={"Date for " + j.company}
                    value={j.date}
                    onChange={(e) => {
                      if (e.target.value) update({ date: e.target.value });
                    }}
                  />
                  <button
                    className="grid h-11 w-11 place-content-center text-[var(--status-danger)]"
                    aria-label={"Remove " + j.company}
                    onClick={() => {
                      if (remove(j.company))
                        save({
                          ...book,
                          jobs: book.jobs.filter((x) => x.id !== j.id),
                        });
                    }}
                  >
                    <Trash2 size={17} />
                  </button>
                </article>
              );
            })}
        </section>
      )}
      {tab === 1 && (
        <section className={panel}>
          <h2 className="text-xl font-bold">Compare skills with a role</h2>
          <p className="my-3 text-sm text-slate-300">
            This checks common keywords only. It cannot predict hiring
            decisions. Both text boxes clear when you leave this page.
          </p>
          <div className="grid gap-3 md:grid-cols-2">
            <label>
              Job description
              <textarea
                className={field}
                rows={6}
                value={role}
                onChange={(e) => setRole(e.target.value)}
              />
            </label>
            <label>
              Your skills and projects
              <textarea
                className={field}
                rows={6}
                value={experience}
                onChange={(e) => setExperience(e.target.value)}
              />
            </label>
          </div>
          {wanted.length ? (
            <>
              <p className="my-3 text-[var(--accent-strong)]">
                Matched ·{" "}
                {wanted.filter((x) => !missing.includes(x)).join(", ") ||
                  "None yet"}
              </p>
              <p className="mb-4">
                Missing from your text · {missing.join(", ") || "None"}
              </p>
              {!!missing.length && (
                <button className={primary} onClick={() => addCards(missing)}>
                  Add missing skills to revision
                </button>
              )}
            </>
          ) : (
            <p>No recognised keywords yet. Try Python, SQL or React.</p>
          )}
        </section>
      )}
      {tab === 2 && (
        <section className={panel}>
          <h2 className="text-xl font-bold">Aptitude sprint</h2>
          {deadline > 0 && current !== undefined ? (
            <>
              <p className="my-4 text-[var(--accent-strong)]">
                Question {answers.length + 1}/5 ·{" "}
                {Math.max(0, Math.ceil((deadline - now) / 1000))} seconds left
              </p>
              <fieldset className="grid gap-3">
                <legend className="mb-4 font-semibold">
                  {drills[current][0]}
                </legend>
                {drills[current][1].map((a, i) => (
                  <button
                    className={secondary + " text-left"}
                    key={a}
                    onClick={() => {
                      if (Date.now() < deadline) setAnswers([...answers, i]);
                    }}
                  >
                    {a}
                  </button>
                ))}
              </fieldset>
            </>
          ) : (
            <>
              <p className="my-4">
                Five questions · three minutes · one point each
              </p>
              <button className={primary} onClick={begin}>
                Start sprint
              </button>
              {!!book.scores.length && (
                <p className="my-4">
                  Recent scores out of five · {book.scores.join(" · ")}
                </p>
              )}
              {!!round.length && (
                <h3 className="my-4 font-bold">Review · {score}/5</h3>
              )}
              {round.map((id, i) => {
                const [q, choices, key, why] = drills[id];
                return (
                  <article key={id} className="border-t border-white/10 py-3">
                    <b>{q}</b>
                    <p>Your answer · {choices[answers[i]] ?? "Skipped"}</p>
                    <p className="text-[var(--accent-strong)]">Correct · {choices[key]}</p>
                    <p className="text-sm text-slate-300">{why}</p>
                  </article>
                );
              })}
            </>
          )}
        </section>
      )}
      {tab === 3 && (
        <section className={panel}>
          <h2 className="text-xl font-bold">Interview rehearsal</h2>
          <select
            className={field + " my-3"}
            aria-label="Interview question"
            value={prompt}
            onChange={(e) => {
              setPrompt(Number(e.target.value));
              setPracticeUntil(0);
            }}
          >
            {prompts.map((q, i) => (
              <option key={q} value={i}>
                {q}
              </option>
            ))}
          </select>
          <p className="mb-4">{prompts[prompt]}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {sections.map((s, i) => (
              <label key={s}>
                {s}
                <textarea
                  aria-label={s}
                  rows={3}
                  className={field}
                  value={book.notes[prompt][i]}
                  onChange={(e) =>
                    save({
                      ...book,
                      notes: book.notes.map((row, j) =>
                        j === prompt
                          ? row.map((v, k) => (k === i ? e.target.value : v))
                          : row,
                      ),
                    })
                  }
                />
              </label>
            ))}
          </div>
          <p className="my-3 text-sm">
            {book.notes[prompt].join(" ").match(/\S+/g)?.length ?? 0} words ·
            Practise aloud. No audio is recorded.
          </p>
          <button
            className={primary}
            onClick={() => {
              const t = Date.now();
              setNow(t);
              setPracticeUntil(practiceUntil ? 0 : t + 90000);
            }}
          >
            {practiceUntil
              ? "Stop · " + Math.ceil((practiceUntil - now) / 1000) + "s left"
              : "Rehearse for 90 seconds"}
          </button>
        </section>
      )}
      {tab === 4 && (
        <section className={panel}>
          <h2 className="text-xl font-bold">Revision queue</h2>
          <p className="my-3 text-sm">
            Recall each topic without notes. Successful reviews move it ahead by
            1, 3, 7, 14 and then 30 days.
          </p>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const name = String(
                new FormData(e.currentTarget).get("topic"),
              ).trim();
              if (name) addCards([name]);
              e.currentTarget.reset();
            }}
          >
            <input
              name="topic"
              required
              maxLength={100}
              aria-label="Topic"
              placeholder="Try binary search"
              className={field}
            />
            <button className={primary}>Add</button>
          </form>
          {[...book.cards]
            .sort((a, b) => a.due.localeCompare(b.due))
            .map((c) => {
              const review = (ok: boolean) =>
                save({
                  ...book,
                  cards: book.cards.map((x) =>
                    x === c
                      ? {
                          ...c,
                          due: day(ok ? [1, 3, 7, 14, 30][c.level] : 0),
                          level: ok ? Math.min(4, c.level + 1) : 0,
                        }
                      : x,
                  ),
                });
              return (
                <article
                  key={c.name}
                  className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/10 pt-4"
                >
                  <div className="mr-auto min-w-0 break-words">
                    <b>{c.name}</b>
                    <p className="text-sm text-[var(--accent-strong)]">
                      {c.due <= today ? "Due now" : "Next review · " + c.due}
                    </p>
                  </div>
                  {c.due <= today && (
                    <>
                      <button
                        className={secondary}
                        onClick={() => {
                          review(false);
                          setNotice("Review " + c.name + " again today.");
                        }}
                      >
                        Again
                      </button>
                      <button
                        className={primary}
                        onClick={() => {
                          review(true);
                          setNotice("");
                        }}
                      >
                        Remembered
                      </button>
                    </>
                  )}
                  <button
                    className="grid h-11 w-11 place-content-center"
                    aria-label={"Remove " + c.name}
                    onClick={() => {
                      if (remove(c.name))
                        save({
                          ...book,
                          cards: book.cards.filter((x) => x !== c),
                        });
                    }}
                  >
                    <Trash2 size={17} />
                  </button>
                </article>
              );
            })}
          <Link
            href="/practice"
            className="mt-5 inline-flex items-center gap-2 text-[var(--accent-strong)]"
          >
            Practice & Learn <ArrowUpRight size={16} />
          </Link>
        </section>
      )}
      <p role="status" className="text-[var(--accent-strong)]">
        {notice}
      </p>
      <p className="text-xs text-slate-300">
        Applications, notes, revision and scores are stored in this browser for
        your account. Avoid sensitive details on shared devices.
      </p>
      </div>
      </div>
    </div>
  );
}
