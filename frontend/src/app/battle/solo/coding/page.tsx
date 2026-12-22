"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  AssessmentHeader,
  AssessmentCodeEditor,
  AssessmentConsole,
  AssessmentActionFooter,
  type TestCaseResult,
} from "@/components/assessment";
import { practiceService, type PracticeProblemDetail } from "@/services/practice.service";
import {
  Swords,
  AlertTriangle,
  Award,
  CheckCircle2,
} from "lucide-react";
import { QubiraIcon } from "@/components/brand/QubiraLogo";

const STARTER_CODES: Record<string, string> = {
  python: `def solve():\n    # Enter competitive solution\n    pass\n\nif __name__ == "__main__":\n    solve()\n`,
  javascript: `const fs = require("fs");\nfunction solve() {\n    const input = fs.readFileSync(0, "utf-8").trim();\n}\nsolve();\n`,
  cpp: `#include <iostream>\nusing namespace std;\nint main() {\n    // Fast I/O\n    ios_base::sync_with_stdio(false);\n    cin.tie(NULL);\n    return 0;\n}\n`,
  java: `import java.util.Scanner;\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n    }\n}\n`,
};

const LANGUAGES = ["python", "javascript", "cpp", "java"];

function SoloCodingBattleInner() {
  const searchParams = useSearchParams();
  const problemIdParam = searchParams.get("id");

  const [problem, setProblem] = useState<PracticeProblemDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [language, setLanguage] = useState("python");
  const [code, setCode] = useState(STARTER_CODES.python);
  const [customInput, setCustomInput] = useState("");
  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [activeMobilePanel, setActiveMobilePanel] = useState<"problem" | "code" | "results">("problem");

  const [battleFinished, setBattleFinished] = useState(false);
  const [xpAwarded, setXpAwarded] = useState<number | null>(null);

  // Telemetry
  const [consoleStatus, setConsoleStatus] = useState<string>("idle");
  const [consoleStdout, setConsoleStdout] = useState<string>("");
  const [consoleStderr, setConsoleStderr] = useState<string>("");
  const [consoleRuntime, setConsoleRuntime] = useState<number | null>(null);
  const [consoleMemory, setConsoleMemory] = useState<number | null>(null);
  const [testCaseResults, setTestCaseResults] = useState<TestCaseResult[]>([]);

  useEffect(() => {
    // Fetch problem or default to first available
    const fetchTargetProblem = async () => {
      try {
        setLoading(true);
        if (problemIdParam) {
          const detail = await practiceService.get(Number(problemIdParam));
          setProblem(detail);
          setCode(detail.starter_codes?.[language] || STARTER_CODES[language]);
          if (detail.samples) {
            setTestCaseResults(
              detail.samples.map((s, idx) => ({
                id: idx + 1,
                input: s.input,
                expectedOutput: s.output,
              }))
            );
          }
        } else {
          const catalog = await practiceService.list({
            difficulty: "medium",
            page: 1,
            page_size: 1,
            ready_only: "true",
          });
          if (catalog.items && catalog.items.length > 0) {
            const detail = await practiceService.get(catalog.items[0].id);
            setProblem(detail);
            setCode(detail.starter_codes?.[language] || STARTER_CODES[language]);
            if (detail.samples) {
              setTestCaseResults(
                detail.samples.map((s, idx) => ({
                  id: idx + 1,
                  input: s.input,
                  expectedOutput: s.output,
                }))
              );
            }
          } else {
            setError("No battle problem available right now.");
          }
        }
      } catch {
        setError("Failed to load competitive challenge.");
      } finally {
        setLoading(false);
      }
    };

    void fetchTargetProblem();
  }, [problemIdParam]);

  const handleRunTests = async () => {
    if (!problem || !problem.can_solve || running || battleFinished) return;
    setActiveMobilePanel("results");
    setRunning(true);
    setConsoleStatus("running");
    try {
      const res = await practiceService.run({
        problem_id: problem.id,
        language,
        code,
        custom_input: customInput || undefined,
      });
      setConsoleStatus(res.status);
      setConsoleStdout(res.stdout || "");
      setConsoleStderr(res.stderr || "");
      setConsoleRuntime(res.execution_time ?? null);
      setConsoleMemory(res.memory_used ?? null);

      if (res.test_cases && res.test_cases.length > 0) {
        setTestCaseResults(
          res.test_cases.map((tc, idx) => ({
            id: idx + 1,
            input: tc.input,
            expectedOutput: tc.expected_output || "",
            actualOutput: tc.actual_output,
            passed: tc.passed,
            status: tc.status,
            runtimeMs: tc.execution_time,
          }))
        );
      }
    } catch {
      setConsoleStatus("failed");
      setConsoleStderr("Submission failed. Please retry.");
      setConsoleStderr("Execution failed.");
    } finally {
      setRunning(false);
    }
  };

  const handleSubmitSolution = async () => {
    if (!problem || !problem.can_solve || submitting || battleFinished) return;
    setActiveMobilePanel("results");
    setSubmitting(true);
    try {
      const res = await practiceService.submit({
        problem_id: problem.id,
        language,
        code,
      });

      setConsoleStatus(res.status);
      setConsoleStdout(res.stdout || "");
      setConsoleStderr(res.stderr || "");
      setConsoleRuntime(res.execution_time ?? null);
      setConsoleMemory(res.memory_used ?? null);

      if (res.test_cases && res.test_cases.length > 0) {
        setTestCaseResults(
          res.test_cases.map((tc, idx) => ({
            id: idx + 1,
            input: tc.input,
            expectedOutput: tc.expected_output || "",
            actualOutput: tc.actual_output,
            passed: tc.passed,
            status: tc.status,
            runtimeMs: tc.execution_time,
          }))
        );
      }

      if (res.status === "passed") {
        setXpAwarded(res.xp_awarded ?? null);
        setBattleFinished(true);
      }
    } catch {
      setConsoleStatus("failed");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[100svh] flex-col items-center justify-center bg-[#050505] px-4 text-center text-[#A1A1AA]">
        <Swords className="mb-3 h-10 w-10 animate-pulse text-[var(--accent)]" />
        <p className="text-sm font-semibold">Initializing Solo Coding Battle Arena...</p>
      </div>
    );
  }

  if (error || !problem) {
    return (
      <div className="flex min-h-[100svh] items-center justify-center bg-[#090B10] px-4 py-10 text-[#F4F6FC]">
        <section className="w-full max-w-xl rounded-[28px] border border-violet-300/20 bg-[radial-gradient(circle_at_top_right,rgba(91,140,255,0.15),transparent_40%),linear-gradient(145deg,#121824,#0b1020)] p-6 text-center shadow-2xl shadow-violet-950/20 sm:p-9">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-cyan-300/20 bg-cyan-300/[0.08]">
            <QubiraIcon size={34} />
          </div>
          <p className="mt-5 text-xs font-bold uppercase tracking-[0.22em] text-cyan-300">Battle Arena · Solo coding</p>
          <h1 className="mt-2 text-2xl font-black tracking-tight text-white sm:text-3xl">Challenge unavailable</h1>
          <p role="status" className="mx-auto mt-3 max-w-md text-sm leading-6 text-slate-300">
            {error || "Challenge not found."}
          </p>
          <Link
            href="/battle/solo"
            className="mt-6 inline-flex min-h-11 items-center justify-center rounded-xl bg-gradient-to-r from-violet-500 to-blue-500 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-violet-950/30 transition hover:brightness-110"
          >
            Return to Solo Arena
          </Link>
        </section>
      </div>
    );
  }

  return (
    <div className="flex h-[100svh] min-h-0 w-full flex-col overflow-hidden bg-[#050505] text-[#F5F5F5]">
      {/* Competitive Header */}
      <header className="flex min-h-14 shrink-0 items-center justify-between gap-3 border-b border-[#252525] bg-[#090909] px-3 sm:px-4">
        <div className="flex items-center gap-3">
          <div className="flex shrink-0 items-center gap-2 rounded-lg border border-[var(--accent)]/25 bg-[var(--accent)]/10 px-2.5 py-1.5 text-[10px] font-bold tracking-wide text-[var(--accent)] sm:text-xs">
            <QubiraIcon size={19} />
            <Swords className="h-4 w-4" aria-hidden="true" />
            <span>QUBIRA CODE</span>
          </div>
          <span className="text-sm font-bold text-white hidden sm:inline">
            {problem.title ?? "Metadata repair required"}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Link href="/battle/solo" className="inline-flex min-h-10 items-center rounded-lg border border-[#252525] bg-[#101010] px-3 py-1.5 text-[11px] font-bold text-[#F5F5F5] transition hover:border-[var(--accent)]/30 sm:text-xs">
            Exit
          </Link>
        </div>
      </header>

      <nav
        role="tablist"
        aria-label="Coding workspace panels"
        className="grid shrink-0 grid-cols-3 gap-1 border-b border-[#252525] bg-[#090909] p-1.5 lg:hidden"
      >
        {([
          ["problem", "Problem"],
          ["code", "Code"],
          ["results", "Test Results"],
        ] as const).map(([panel, label]) => (
          <button
            key={panel}
            id={`mobile-coding-tab-${panel}`}
            type="button"
            role="tab"
            aria-selected={activeMobilePanel === panel}
            aria-controls={`mobile-coding-panel-${panel}`}
            onClick={() => setActiveMobilePanel(panel)}
            className={`min-h-11 rounded-lg px-2 text-xs font-semibold transition-colors ${
              activeMobilePanel === panel
                ? "bg-[var(--accent)]/10 text-[var(--accent)]"
                : "text-[#A1A1AA] hover:bg-[#151515] hover:text-[#F5F5F5]"
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      {/* Main Split Body */}
      <div className="flex min-h-0 flex-1 overflow-hidden lg:flex-row">
        {/* Left: Problem Details Panel */}
        <aside
          id="mobile-coding-panel-problem"
          role="tabpanel"
          aria-labelledby="mobile-coding-tab-problem"
          tabIndex={0}
          className={`${activeMobilePanel === "problem" ? "flex" : "hidden"} min-w-0 w-full flex-col overflow-y-auto bg-[#090909] p-4 scrollbar-thin scrollbar-thumb-[#252525] sm:p-6 lg:flex lg:w-[45%] lg:min-w-[380px] lg:max-w-xl lg:border-r lg:border-[#252525]`}
        >
          <div className="space-y-3 pb-5 border-b border-white/[0.08]">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
                {problem.category}
              </span>
              <span className="text-slate-600">•</span>
              <span className="text-xs text-slate-400 flex items-center gap-1">
                <Award className="h-3.5 w-3.5 text-amber-400" /> Configured reward: {problem.xp_reward} XP
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              {problem.title ?? "Metadata repair required"}
            </h1>
          </div>

          {!problem.can_solve && (
            <div role="alert" className="mt-4 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-xs text-amber-200">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-semibold">This problem needs metadata repair.</p>
                  <p className="mt-1 text-amber-100/80">{problem.metadata_warnings.join(" ")}</p>
                  <p className="mt-1 text-amber-100/80">Run and submit are disabled until its title and statement are restored.</p>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-6 pt-5">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Description</h3>
              <div className="prose prose-invert prose-sm max-w-none text-slate-300 leading-relaxed whitespace-pre-wrap">
                {problem.description}
              </div>
            </div>

            {problem.constraints && (
              <div className="rounded-xl border border-white/[0.08] bg-[#0E1524] p-3.5">
                <div className="text-[10px] uppercase font-bold text-slate-400 mb-1">Constraints</div>
                <pre className="break-words whitespace-pre-wrap font-mono text-xs text-[var(--accent)]">{problem.constraints}</pre>
              </div>
            )}

            {problem.samples && problem.samples.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Sample Cases</h3>
                {problem.samples.map((ex, idx) => (
                  <div key={idx} className="rounded-xl border border-white/[0.08] bg-[#0E1524] p-3 space-y-1.5 font-mono text-xs">
                    <div className="text-slate-400">Example {idx + 1}</div>
                    <div className="break-words rounded bg-[#050505] p-2 text-[#F5F5F5]">
                      <span className="text-slate-500">Input: </span>{ex.input}
                    </div>
                    <div className="break-words rounded bg-[#050505] p-2 text-[var(--accent)]">
                      <span className="text-slate-500">Output: </span>{ex.output}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>

        {/* Right: Code Editor & Console */}
        <main className={`${activeMobilePanel === "problem" ? "hidden" : "flex"} min-w-0 flex-1 flex-col gap-3 overflow-hidden bg-[#050505] p-2 sm:p-4 lg:flex`}>
          <div
            id="mobile-coding-panel-code"
            role="tabpanel"
            aria-labelledby="mobile-coding-tab-code"
            tabIndex={0}
            className={`${activeMobilePanel === "code" ? "flex" : "hidden"} min-h-0 flex-1 flex-col lg:flex`}
          >
            <AssessmentCodeEditor
              value={code}
              onChange={setCode}
              language={language}
              onLanguageChange={setLanguage}
              availableLanguages={LANGUAGES}
              readOnly={battleFinished || !problem.can_solve}
            />
          </div>

          <div
            id="mobile-coding-panel-results"
            role="tabpanel"
            aria-labelledby="mobile-coding-tab-results"
            tabIndex={0}
            className={`${activeMobilePanel === "results" ? "flex" : "hidden"} min-h-0 flex-1 flex-col overflow-y-auto lg:block`}
          >
            <AssessmentConsole
              testCases={testCaseResults}
              customInput={customInput}
              onCustomInputChange={setCustomInput}
              stdout={consoleStdout}
              stderr={consoleStderr}
              status={consoleStatus}
              runtimeMs={consoleRuntime}
              memoryMb={consoleMemory}
            />
          </div>
        </main>
      </div>

      {/* Action Footer */}
      <AssessmentActionFooter
        onRunTests={handleRunTests}
        onSubmit={handleSubmitSolution}
        isRunningTests={running}
        isSubmitting={submitting}
        runLabel="Test Cases"
        submitLabel="Submit Final Solution"
        canRunTests={!battleFinished && problem.can_solve}
        canSubmit={!battleFinished && problem.can_solve}
      />

      {/* Persisted submission result */}
      {battleFinished && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 animate-fadeIn">
          <div className="w-full max-w-lg rounded-3xl border border-white/10 bg-gradient-to-br from-[#0E1524] via-[#0B0F17] to-[#141C2E] p-8 text-center space-y-6 shadow-2xl">
            <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-amber-500 text-white shadow-lg mx-auto">
              <CheckCircle2 className="h-8 w-8 text-yellow-300" />
            </div>

            <div>
              <h2 className="text-2xl sm:text-3xl font-black text-white">Submission accepted</h2>
              <p className="text-xs text-slate-400 mt-1">
                The server evaluated the submission and recorded its result.
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 text-center">
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">XP awarded by server</div>
              <div className="text-2xl font-black text-amber-300 mt-1">
                {xpAwarded === null ? "Not returned" : `${xpAwarded} XP`}
              </div>
            </div>

            <div className="flex items-center justify-center gap-3 pt-2">
              <Link
                href="/battle/solo"
                className="rounded-xl border border-white/10 bg-white/5 px-5 py-2.5 text-xs font-bold text-white hover:bg-white/10 transition"
              >
                Solo Arena
              </Link>
              <Link
                href="/leaderboard"
                className="rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 px-6 py-2.5 text-xs font-bold text-white shadow-lg shadow-rose-500/20 hover:opacity-95 transition"
              >
                View Leaderboard
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function SoloCodingBattlePage() {
  return (
    <Suspense fallback={<div className="h-screen w-screen bg-[#070A0F]" />}>
      <SoloCodingBattleInner />
    </Suspense>
  );
}
