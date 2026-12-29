import Challenge from "./Challenge";
import Link from "next/link";
import Footer from "@/components/Footer";

export const metadata = {
  title: "Placement Practice Questions",
  description:
    "Try three campus placement questions with worked answers. Practise aptitude, reasoning and coding without signing in.",
  alternates: { canonical: "/placement-preparation" },
  openGraph: {
    title: "Can you solve these three placement questions?",
    url: "/placement-preparation",
  },
};

import { paper } from "./papers";

export default async function PracticePreview({
  searchParams,
}: {
  searchParams: Promise<{ set?: string | string[] }>;
}) {
  const requested = (await searchParams).set;
  const day = Math.floor((Date.now() + 19800000) / 86400000);
  const today = day % 7;
  const set =
    typeof requested === "string" && /^[1-7]$/.test(requested)
      ? Number(requested) - 1
      : today;
  return (
    <>
      <main
        id="main-content"
        className="mx-auto max-w-3xl px-5 py-12 text-[var(--text-primary)]"
      >
        <Link href="/" className="font-bold text-[var(--accent)]">
          ← Qubira
        </Link>
        <h1 className="mt-10 text-4xl font-black tracking-tight sm:text-5xl">
          Campus placement practice
        </h1>
        <p className="my-6 text-lg">
          Three questions, three minutes. Choose an answer for each, then check
          your score and the worked solutions. No sign-in needed.
        </p>
        <Challenge key={set} set={set} today={today} questions={paper(set)} />
        <h2 className="mt-10 text-2xl font-bold">Ready for a timed mock?</h2>
        <p className="my-4">
          Try nine questions in 12 minutes and review your mistakes. Explore
          independent practice paths for TCS, Infosys and Amazon.
        </p>
        <Link
          className="inline-block rounded-xl bg-[var(--accent)] px-5 py-4 font-bold text-[var(--text-on-accent)]"
          href="/register?account_type=STUDENT"
        >
          Create a student account →
        </Link>
        <Link
          className="inline-block p-4 underline"
          href="/practice/placement?tab=mock"
        >
          Open mock
        </Link>
      </main>
      <Footer />
    </>
  );
}
