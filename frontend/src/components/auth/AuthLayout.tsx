"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, BriefcaseBusiness, Building2, GraduationCap, ShieldCheck, Sparkles } from "lucide-react";
import { QubiraLogo } from "@/components/brand/QubiraLogo";
import { ThemeToggle } from "@/components/common/ExperienceEnhancements";

interface AuthLayoutProps {
  children: React.ReactNode;
  eyebrow?: string;
  title?: string;
  description?: string;
}

const ecosystemCards = [
  { label: "Student", detail: "Learn • Build • Compete", icon: GraduationCap },
  { label: "College", detail: "Assess • Train • Place", icon: Building2 },
  { label: "Company", detail: "Discover • Hire • Scale", icon: BriefcaseBusiness },
] as const;

export default function AuthLayout({
  children,
  eyebrow = "Qubira Ecosystem",
  title = "Build your competitive edge.",
  description = "One secure identity for students, campuses, and engineering teams mastering technical excellence together.",
}: AuthLayoutProps) {
  return (
    <main
      className="relative min-h-screen overflow-hidden bg-[#090B10] text-[#F4F6FC]"
      style={{
        "--surface-canvas": "#090B10",
        "--surface-card": "#121824",
        "--surface-elevated": "#192231",
        "--surface-subtle": "#202A3A",
        "--border-default": "#253044",
        "--border-subtle": "#1C2535",
        "--border-focus": "#45D6E8",
        "--text-primary": "#F4F6FC",
        "--text-secondary": "#A3AEC2",
        "--text-muted": "#718096",
        "--accent": "#8B7CFF",
        "--accent-strong": "#A89FFF",
        "--status-danger": "#F06B73",
      } as React.CSSProperties}
    >
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 opacity-[0.055] [background-image:linear-gradient(rgba(244,246,252,0.5)_1px,transparent_1px),linear-gradient(90deg,rgba(244,246,252,0.5)_1px,transparent_1px)] [background-size:48px_48px]" />
      <div aria-hidden="true" className="pointer-events-none fixed -left-52 top-[-18rem] h-[44rem] w-[44rem] rounded-full opacity-25 blur-[120px]" style={{ background: "radial-gradient(circle, #8B7CFF 0%, rgba(91,140,255,0.28) 42%, transparent 70%)" }} />
      <div aria-hidden="true" className="pointer-events-none fixed bottom-[-22rem] right-[-12rem] h-[40rem] w-[40rem] rounded-full opacity-20 blur-[140px]" style={{ background: "radial-gradient(circle, #45D6E8 0%, transparent 68%)" }} />

      <header className="relative z-30 flex h-[64px] items-center justify-between border-b border-white/[0.07] bg-[#090B10]/95 px-4 backdrop-blur-xl lg:hidden">
        <QubiraLogo variant="full" size="sm" href="/" showTagline />
        <ThemeToggle />
      </header>

      <div className="relative mx-auto grid min-h-[calc(100vh-64px)] max-w-[1600px] lg:min-h-screen lg:grid-cols-[minmax(0,0.92fr)_minmax(520px,0.68fr)]">
        <section className="relative hidden overflow-hidden border-r border-white/[0.07] bg-[#090B10] px-10 py-9 lg:flex lg:flex-col xl:px-16 xl:py-12">
          <div className="relative z-10 flex items-center justify-between gap-4">
            <QubiraLogo variant="full" size="md" href="/" showTagline />
            <Link href="/" className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/[0.09] bg-white/[0.035] px-3 text-xs font-semibold text-[var(--text-secondary)] transition hover:border-[var(--accent)]/50 hover:text-[var(--text-primary)]">
              Explore platform <ArrowRight size={14} />
            </Link>
          </div>
          <div className="relative z-10 my-auto max-w-[620px] py-10">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[var(--accent)]/25 bg-[var(--accent)]/[0.08] px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--accent-strong)]">
              <Sparkles size={12} /> {eyebrow}
            </div>
            <h1 className="max-w-xl text-[44px] font-extrabold leading-[1.04] tracking-[-0.045em] text-[var(--text-primary)] xl:text-[58px]">{title}</h1>
            <p className="mt-5 max-w-lg text-[15px] leading-7 text-[var(--text-secondary)] xl:text-[17px]">{description}</p>
            <div className="mt-9 grid gap-3 xl:grid-cols-3">
              {ecosystemCards.map(({ label, detail, icon: Icon }) => (
                <div key={label} className="rounded-[18px] border border-white/[0.075] bg-[#121824]/80 p-4 backdrop-blur-sm">
                  <span className="grid h-9 w-9 place-items-center rounded-xl border border-white/[0.08] bg-[var(--accent)]/[0.08] text-[var(--accent-strong)]"><Icon size={17} /></span>
                  <p className="mt-4 text-sm font-bold text-[var(--text-primary)]">{label} Space</p>
                  <p className="mt-1 text-[11px] leading-5 text-[var(--text-muted)]">{detail}</p>
                </div>
              ))}
            </div>
            <div className="mt-7 flex items-center gap-2 text-xs text-[var(--text-muted)]"><ShieldCheck size={14} className="text-[var(--accent-strong)]" /><span>Encrypted sessions · Protected role routing</span></div>
          </div>
          <div className="relative z-10 flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>© 2026 Qubira. Learn. Build. Compete.</span>
            <div className="flex items-center gap-4">
              <Link href="/privacy" className="hover:text-[var(--text-primary)]">Privacy</Link>
              <Link href="/terms" className="hover:text-[var(--text-primary)]">Terms</Link>
              <Link href="/support" className="hover:text-[var(--text-primary)]">Support</Link>
            </div>
          </div>
        </section>

        <section className="relative flex min-h-[calc(100vh-64px)] flex-col bg-[#090B10] px-5 py-7 sm:px-8 lg:min-h-screen lg:justify-center lg:px-10 xl:px-14">
          <div className="hidden items-center justify-end lg:absolute lg:right-10 lg:top-8 lg:flex xl:right-14"><ThemeToggle /></div>
          <div className="mx-auto my-auto w-full max-w-[470px] lg:my-0 lg:self-center">{children}</div>
          <footer className="mt-8 flex flex-col items-center justify-between gap-3 text-center text-xs text-[var(--text-muted)] sm:flex-row sm:text-left lg:absolute lg:bottom-8 lg:left-10 lg:right-10">
            <span>© 2026 Qubira Platform</span>
            <div className="flex items-center gap-4">
              <Link href="/privacy" className="hover:text-[var(--text-primary)]">Privacy Policy</Link>
              <Link href="/terms" className="hover:text-[var(--text-primary)]">Terms of Service</Link>
            </div>
          </footer>
        </section>
      </div>
    </main>
  );
}
