import Challenge from "./Challenge";
import Link from "next/link";
import Footer from "@/components/Footer";

export const metadata = {
  title: "Placement Practice Questions",
  description: "Try three campus placement questions with worked answers. Practise aptitude, reasoning and coding without signing in.",
  alternates: { canonical: "/placement-preparation" },
  openGraph: {title: "Can you solve these three placement questions?", url: "/placement-preparation"},
};

const questions = [
  ["Aptitude", "A team closes 72 tickets in 6 hours. At the same rate, how long will 114 tickets take?", "9 hours 30 minutes", "The team closes 12 tickets an hour. Divide 114 by 12 to get 9.5 hours. Half an hour is 30 minutes."],
  ["Reasoning", "Dev finishes before Mira. Ali finishes after Mira but before Sam. Who finishes second?", "Mira", "Write the conditions as a single order. Dev comes before Mira, followed by Ali, then Sam."],
  ["Coding", "In [4, 2, 4, 1, 2], which value occurs only once? How could you find it in one pass with constant extra space if every other value occurs twice?", "1 · Use XOR", "Start with zero and XOR each integer into the running result. Equal pairs cancel even when separated. Only 1 remains. This takes O(n) time and O(1) extra space for fixed-width integers."],
];

export default function PracticePreview() {
  return <><main id="main-content" className="mx-auto max-w-3xl px-5 py-12 text-[var(--text-primary)]">
    <Link href="/" className="font-bold text-[var(--accent)]">← Qubira</Link>
    <h1 className="mt-10 text-4xl font-black tracking-tight sm:text-5xl">Campus placement practice</h1>
    <p className="my-6 text-lg">Give yourself three minutes. Solve each question before opening the worked answer. No sign-in needed.</p>
    <Challenge />
    {questions.map(([topic, prompt, answer, why], i) => <article key={topic} className="mb-4 rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-6">
      <h2 className="font-bold text-[var(--accent)]">0{i+1} · {topic}</h2>
      <p className="my-4 text-lg">{prompt}</p>
      <details><summary className="cursor-pointer py-3 font-semibold underline">Show worked answer</summary>
      <strong>{answer}</strong><p className="mt-2">{why}</p></details>
    </article>)}
    <h2 className="mt-10 text-2xl font-bold">Ready for a timed mock?</h2>
    <p className="my-4">Try nine questions in 12 minutes and review your mistakes. Explore independent practice paths for TCS, Infosys and Amazon.</p>
    <Link className="inline-block rounded-xl bg-[var(--accent)] px-5 py-4 font-bold text-[var(--text-on-accent)]" href="/register?account_type=STUDENT">Create a student account →</Link>
    <Link className="inline-block p-4 underline" href="/practice/placement?tab=mock">Open mock</Link>
  </main><Footer/></>;
}
