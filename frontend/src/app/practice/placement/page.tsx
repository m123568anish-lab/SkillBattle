"use client";
import { Suspense, useSyncExternalStore } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { useAuthStore } from "@/store/authStore";
import { drills } from "../coding/companyDrills";
import { useSaved } from "./saved";
import Mock from "./Mock";
import Revision from "./Revision";
import s from "./prep.module.css";

const tracks = [
  [
    "TCS",
    "Start with numerical accuracy. Practise counting and prefix sums before attempting the final drill.",
  ],
  [
    "Amazon",
    "Explain your data structure choice, test boundary cases and compare time and space costs.",
  ],
  [
    "Infosys",
    "Trace each loop on paper. Check small inputs before optimising your solution.",
  ],
];
function Path({ account, company }: { account: string; company: string }) {
  const match = tracks.find(([name]) =>
    company.toLowerCase().includes(name.toLowerCase()),
  );
  const [name, description] = match || tracks[0];
  const [done, set, error] = useSaved<string[]>(account + ":path:" + name, []);
  const stages = [
    ["Aptitude warm-up", "/placement-studio?view=aptitude"],
    ...drills
      .filter((d) => d.tags[0] === name + " prep")
      .map((d) => [
        d.difficulty + " · " + d.title,
        "/practice/coding?drill=" + d.slug,
      ]),
    ["Timed placement mock", "/practice/placement?tab=mock"],
    ["Interview rehearsal", "/placement-studio?view=interview"],
  ];
  const count = stages.filter(([, url]) => done.includes(url)).length;
  return (
    <>
      <div className={s.row}>
        {tracks.map(([label]) => (
          <Link
            key={label}
            aria-current={name === label ? "page" : undefined}
            href={"?company=" + label}
          >
            {label}
          </Link>
        ))}
      </div>
      {company && !match && (
        <p>
          Your target doesn’t have a dedicated path yet. Choose any track to
          build transferable skills.
        </p>
      )}
      <section className={s.card}>
        <h2>
          {name} preparation · {count}/{stages.length}
        </h2>
        <p>{description}</p>
        <progress
          aria-label="Path completion"
          max={stages.length}
          value={count}
        />
        <div className={s.list}>
          {stages.map(([title, url], i) => (
            <div key={url}>
              <label>
                <input
                  type="checkbox"
                  aria-label={"Done: " + title}
                  checked={done.includes(url)}
                  onChange={(e) =>
                    set(
                      e.target.checked
                        ? [...done, url]
                        : done.filter((x) => x !== url),
                    )
                  }
                />
              </label>
              <Link href={url}>
                {i + 1}. {title} →
              </Link>
            </div>
          ))}
        </div>
        <p>
          {error
            ? "Couldn’t save progress."
            : "Tick each step when you finish."}{" "}
          Original practice material, independent of employer assessments.
        </p>
      </section>
    </>
  );
}
const subscribe = () => () => {};
function Content() {
  const id = useAuthStore((state) => state.user?.id);
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const params = useSearchParams(),
    company = params.get("company") || "",
    tab = params.get("tab") || "paths";
  if (!ready || !id) return <p>Loading your plan…</p>;
  const account = "qubira:prep:v2:" + id;
  return (
    <div className={s.lab} key={account}>
      <h1>Placement practice</h1>
      <nav aria-label="Placement practice">
        {[
          ["paths", "Company paths"],
          ["mock", "Timed mock"],
          ["review", "Revision"],
        ].map(([key, label]) => (
          <Link
            key={key}
            href={"?tab=" + key}
            aria-current={tab === key ? "page" : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
      {tab === "mock" ? (
        <Mock account={account} />
      ) : tab === "review" ? (
        <Revision account={account} />
      ) : (
        <Path key={company} account={account} company={company} />
      )}
      <p>Progress is stored for your account in this browser.</p>
      <Link href="/practice">← Practice hub</Link>
    </div>
  );
}
export default function Placement() {
  return (
    <DashboardLayout>
      <Suspense fallback={<p>Loading…</p>}>
        <Content />
      </Suspense>
    </DashboardLayout>
  );
}
