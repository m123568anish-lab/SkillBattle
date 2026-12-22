import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, Code2, Trophy } from "lucide-react";
import Footer from "@/components/Footer";
import QubiraLogo from "@/components/brand/QubiraLogo";

export const metadata: Metadata = {
  title: "About Qubira",
  description: "Learn how Qubira brings technical practice, competition, and progress into one platform.",
  alternates: { canonical: "/about" },
};

const pillars = [
  {
    title: "Practice with purpose",
    description: "Work through coding tasks and focused challenges at your own pace.",
    icon: Code2,
  },
  {
    title: "Compete with intent",
    description: "Use timed challenges and battles to apply skills under pressure.",
    icon: Trophy,
  },
  {
    title: "Make progress visible",
    description: "Build a record of learning and assessment activity as you develop.",
    icon: BookOpen,
  },
];

export default function AboutPage() {
  return (
    <main id="main-content" tabIndex={-1} className="min-h-screen bg-[var(--surface-canvas)] text-[var(--text-primary)] outline-none">
      <div className="mx-auto max-w-5xl px-5 py-12 sm:px-8 sm:py-16">
        <Link href="/" className="inline-block transition-opacity hover:opacity-90">
          <QubiraLogo variant="full" size="sm" />
        </Link>
        <section className="mt-10">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--accent-strong)]">About Qubira</p>
          <h1 className="mt-3 max-w-3xl text-4xl font-black tracking-tight sm:text-6xl">
            Learn. Build. Compete.
          </h1>
          <p className="mt-5 max-w-3xl text-base leading-7 text-[var(--text-secondary)] sm:text-lg">
            Qubira brings technical practice, interview preparation, assessments, and developer competition together in one skill-development platform.
          </p>
        </section>
        <section aria-label="How Qubira works" className="mt-10 grid gap-4 sm:grid-cols-3">
          {pillars.map(({ title, description, icon: Icon }) => (
            <article key={title} className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-6">
              <Icon size={22} className="text-[var(--accent-strong)]" aria-hidden="true" />
              <h2 className="mt-5 text-lg font-bold">{title}</h2>
              <p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">{description}</p>
            </article>
          ))}
        </section>
        <div className="mt-9 flex flex-wrap gap-3">
          <Link href="/register" className="inline-flex min-h-11 items-center gap-2 rounded-md bg-[var(--accent)] px-4 text-sm font-bold text-[var(--text-on-accent)]">
            Get started <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <Link href="/faq" className="inline-flex min-h-11 items-center rounded-md border border-[var(--border-default)] px-4 text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
            Read the FAQ
          </Link>
        </div>
      </div>
      <Footer />
    </main>
  );
}
