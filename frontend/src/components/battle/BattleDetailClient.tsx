"use client";

import shell from "@/components/arena/BattleShell.module.css";
import { useEffect, useCallback, useMemo, useRef, useState } from "react";
import AnswerReview from "@/components/assessment/AnswerReview";
import Link from "next/link";
import { api } from "@/lib/api";
import { useDashboardStore } from "@/store/dashboardStore";
import { useBattleSocket, type BattleSocketMessage } from "@/hooks/useBattleSocket";
import dynamic from "next/dynamic";
import type { TestCaseResult } from "@/components/assessment";
import type { BattleRecord } from "@/services/battle.service";
import { Play, Send, Wifi, WifiOff } from "lucide-react";

const AssessmentCodeEditor = dynamic(() => import("@/components/assessment/AssessmentCodeEditor").then(m => m.AssessmentCodeEditor));
const AssessmentConsole = dynamic(() => import("@/components/assessment/AssessmentConsole").then(m => m.AssessmentConsole));

interface BattleDetailClientProps {
  id: string;
  battle: BattleRecord;
  initialLanguage: string | undefined;
  onRefresh: () => Promise<void>;
}

const SUPPORTED_LANGUAGES = ["python", "javascript", "cpp", "java"] as const;
type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

const STARTER_CODE: Record<SupportedLanguage, string> = {
  python: "import sys\n\ndef solve():\n    data = sys.stdin.read().strip()\n    print(data)\n\nif __name__ == '__main__':\n    solve()\n",
  javascript: "const fs = require('fs');\nconst input = fs.readFileSync(0, 'utf8').trim();\nconsole.log(input);\n",
  cpp: "#include <iostream>\n#include <string>\nusing namespace std;\nint main() { string input; getline(cin, input); cout << input << endl; return 0; }\n",
  java: "import java.util.Scanner;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner scanner = new Scanner(System.in);\n        if (scanner.hasNextLine()) {\n            System.out.println(scanner.nextLine().trim());\n        }\n    }\n}\n",
};

function normalizeLanguage(language: string | undefined): SupportedLanguage {
  return SUPPORTED_LANGUAGES.find((supportedLanguage) => supportedLanguage === language) ?? "python";
}

function isSupportedLanguage(language: string): language is SupportedLanguage {
  return SUPPORTED_LANGUAGES.some((supportedLanguage) => supportedLanguage === language);
}

function optionData(option: string | { key?: string; text?: string }, index: number) {
  if (typeof option === "string") {
    return { key: option, label: option };
  }
  return {
    key: option.key || String.fromCharCode(65 + index),
    label: option.text || option.key || `Option ${index + 1}`,
  };
}

export default function BattleDetailClient({ id, battle, initialLanguage, onRefresh }: BattleDetailClientProps) {
  const [language, setLanguage] = useState<SupportedLanguage>(() => normalizeLanguage(initialLanguage));
  const [sourceCode, setSourceCode] = useState(() => STARTER_CODE[normalizeLanguage(initialLanguage)]);
  const [choice, setChoice] = useState<{ id: number; value: string } | null>(null);
  const [localSubmittedIds, setLocalSubmittedIds] = useState<number[]>([]);
  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<string | null>(null);
  const [score, setScore] = useState<number | null>(null);
  const [stdout, setStdout] = useState("");
  const [stderr, setStderr] = useState("");
  const [runtime, setRuntime] = useState<number | null>(null);
  const [memory, setMemory] = useState<number | null>(null);
  const [testCases, setTestCases] = useState<TestCaseResult[]>([]);
  const submissionInFlight = useRef(false);
  const lastNetworkFailurePayload = useRef<string | null>(null);

  const section = battle.questions_data?.[battle.current_section_index ?? 0];
  const assignedQuestions = section?.questions ?? [];
  const submittedIds = useMemo(
    () => new Set([...(battle.submitted_question_ids ?? []), ...localSubmittedIds]),
    [battle.submitted_question_ids, localSubmittedIds],
  );
  const currentQuestion = assignedQuestions.find((question) => !submittedIds.has(question.id));
  const questionHeading = useRef<HTMLHeadingElement>(null);
  const previousId = useRef(currentQuestion?.id);
  useEffect(() => {
    const id = currentQuestion?.id;
    if (section?.question_type === "mcq" && id != null && previousId.current != null && previousId.current !== id) {
      questionHeading.current?.focus({preventScroll:true});
      questionHeading.current?.scrollIntoView({block:"start"});
    }
    previousId.current = id;
  }, [currentQuestion?.id, section?.question_type]);
  const selectedOption = choice && choice.id === currentQuestion?.id ? choice.value : null;
  const allQuestionsSubmitted = assignedQuestions.length > 0 && !currentQuestion;
  const examples = currentQuestion?.examples ?? [];

  const handleSocketMessage = useCallback((message: BattleSocketMessage) => {
    if (message.event === "score_updated" && section?.question_type === "mcq") return;
    if ([
      "player_joined",
      "player_left",
      "battle_started",
      "score_updated",
      "battle_finished",
      "state_sync",
    ].includes(message.event)) {
      void onRefresh();
    }
  }, [onRefresh, section?.question_type]);
  const { connected } = useBattleSocket({ battleId: id, onMessage: handleSocketMessage });

  const submitAnswer = async () => {
    if (!section || !currentQuestion || submitting || submissionInFlight.current || battle.status !== "running") return;
    if (section.question_type === "mcq" && !selectedOption) return;
    if (section.question_type === "coding" && !sourceCode.trim()) return;

    const payload = {
      battle_id: id,
      question_id: currentQuestion.id,
      section_index: section.section_index,
      question_type: section.question_type,
      mcq_option: section.question_type === "mcq" ? selectedOption : undefined,
      source_code: section.question_type === "coding" ? sourceCode : undefined,
      language,
    };
    const payloadSignature = JSON.stringify(payload);
    const retryingAfterNetworkFailure = lastNetworkFailurePayload.current === payloadSignature;
    submissionInFlight.current = true;
    setSubmitting(true);
    setError(null);
    setNotice(null);
    const restorePersistedAnswer = async () => {
      const { data: persistedSubmission } = await api.post<{
        verified: boolean;
        submission_id?: string | null;
        verdict?: string | null;
        score_earned?: number | null;
        detail: string;
      }>(
        `/battle/${encodeURIComponent(id)}/submission/${currentQuestion.id}/verify`,
        {
          question_type: payload.question_type,
          mcq_option: payload.mcq_option,
          source_code: payload.source_code,
          language: payload.language,
        },
      );
      if (!persistedSubmission.verified) {
        setError(
          persistedSubmission.detail ||
          "The server could not confirm this saved answer. Refresh the battle before retrying.",
        );
        return true;
      }
      lastNetworkFailurePayload.current = null;
      setLocalSubmittedIds((previous) => [...new Set([...previous, currentQuestion.id])]);
      setChoice(null);
      setVerdict(persistedSubmission.verdict ?? "Submitted");
      setScore(persistedSubmission.score_earned ?? null);
      setNotice("Your previous answer was saved. Battle state has been restored.");
      if (section.question_type !== "mcq" || assignedQuestions.every(q => q.id === currentQuestion.id || submittedIds.has(q.id))) {
        await onRefresh();
        if (section.question_type !== "mcq") void useDashboardStore.getState().refresh();
      }
      return true;
    };
    try {
      const { data } = await api.post<{
        id: string;
        verdict: string;
        score_earned: number;
        passed_tests: number;
        total_tests: number;
      }>("/battle/submit-answer", payload);
      lastNetworkFailurePayload.current = null;
      setVerdict(data.verdict);
      setScore(data.score_earned);
      setLocalSubmittedIds((previous) => [...new Set([...previous, currentQuestion.id])]);
      setChoice(null);
      if (section.question_type !== "mcq" || assignedQuestions.every(q => q.id === currentQuestion.id || submittedIds.has(q.id))) {
        await onRefresh();
        if (section.question_type !== "mcq") void useDashboardStore.getState().refresh();
      }
    } catch (submitError: unknown) {
      let recoveryError = submitError;
      let detail = apiErrorDetail(submitError);
      const status = apiErrorStatus(submitError);
      const transientNetworkFailure = status === null || [502, 503, 504].includes(status);
      if (transientNetworkFailure) {
        lastNetworkFailurePayload.current = payloadSignature;
        try {
          const { data } = await api.post<{
            verdict: string;
            score_earned: number;
          }>("/battle/submit-answer", payload);
          lastNetworkFailurePayload.current = null;
          setVerdict(data.verdict);
          setScore(data.score_earned);
          setLocalSubmittedIds((previous) => [...new Set([...previous, currentQuestion.id])]);
          setChoice(null);
          setNotice("Submission retry succeeded.");
          await onRefresh();
          if (section.question_type !== "mcq") void useDashboardStore.getState().refresh();
          return;
        } catch (retryError: unknown) {
          recoveryError = retryError;
          detail = apiErrorDetail(retryError);
          if (
            apiErrorStatus(retryError) === 400 &&
            detail === "This question has already been submitted."
          ) {
            try {
              if (await restorePersistedAnswer()) return;
            } catch {
              // Keep the duplicate response visible if the persisted room cannot be checked.
            }
          }
        }
      } else if (
        retryingAfterNetworkFailure &&
        status === 400 &&
        detail === "This question has already been submitted."
      ) {
        try {
          if (await restorePersistedAnswer()) return;
        } catch {
          // Keep the duplicate response visible if the persisted room cannot be checked.
        }
      }
      if (apiErrorStatus(recoveryError) === null) {
        lastNetworkFailurePayload.current = payloadSignature;
      } else {
        lastNetworkFailurePayload.current = null;
      }
      setError(detail || "Submission failed.");
    } finally {
      submissionInFlight.current = false;
      setSubmitting(false);
    }
  };

  const runSamples = async () => {
    if (!section || running || submitting || section.question_type !== "coding") return;
    const cases = examples.length
      ? examples.filter((example) => example.input !== undefined && example.output !== undefined)
      : [{ input: "", output: "" }];
    if (!cases.length) {
      setError("This question has no complete public sample cases.");
      return;
    }
    setRunning(true);
    setError(null);
    setTestCases([]);
    try {
      const results: TestCaseResult[] = [];
      for (const [index, sample] of cases.entries()) {
        const { data } = await api.post("/compiler/run", {
          language,
          source_code: sourceCode,
          stdin: sample.input || "",
          custom_input: true,
        });
        const actualOutput = String(data.stdout ?? "").trim();
        const expectedOutput = String(sample.output ?? "").trim();
        results.push({
          id: index + 1,
          input: sample.input || "",
          expectedOutput,
          actualOutput,
          passed: !data.stderr && actualOutput === expectedOutput,
          runtimeMs: data.execution_time,
        });
        setStdout(data.stdout || "");
        setStderr(data.stderr || "");
        setRuntime(data.execution_time ?? null);
        setMemory(data.memory_used ?? null);
      }
      setTestCases(results);
    } catch (runError: unknown) {
      setError(apiErrorDetail(runError) || "Sample execution failed.");
    } finally {
      setRunning(false);
    }
  };

  const finishBattle = async () => {
    if (finishing || !allQuestionsSubmitted) return;
    setFinishing(true);
    setError(null);
    setNotice(null);
    try {
      await api.post(`/battle/${encodeURIComponent(id)}/finish`);
      await onRefresh();
      void useDashboardStore.getState().refresh();
    } catch (finishError: unknown) {
      const detail = apiErrorDetail(finishError);
      setNotice(
        detail || "Your submissions are saved. Waiting for the other participants to finish.",
      );
    } finally {
      setFinishing(false);
    }
  };

  const consoleStatus = running
    ? "running"
    : testCases.length > 0
      ? testCases.every((testCase) => testCase.passed) ? "accepted" : "wrong_answer"
      : verdict ?? "idle";

  if (battle.status === "completed" || battle.status === "finished" || battle.status === "finalized") {
    return (
      <>
      <div role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">
        Battle results are saved. View your individual score and reward in <Link className="underline" href="/battle/history">battle history</Link>.
        <Link className="block underline py-3" href={`/battle/lobby?question_type=${battle.questions_data?.some(s=>s.question_type==="coding")?"coding":"mcq"}&difficulty=${encodeURIComponent(battle.difficulty?.toLowerCase() || "medium")}#invite`}>Set up a rematch · invite your opponent</Link>
      </div>
      <AnswerReview items={(battle.questions_data ?? []).filter(s => s.question_type === "mcq").flatMap(s =>
        s.questions.map(q => {
          const options = (q.options ?? []).map(optionData);
          const label = (value?: string | null) => {
            if (!value) return undefined;
            const match = (v: string) => v.trim().toLowerCase() === value.trim().toLowerCase();
            return (options.find(o => match(o.key)) ?? options.find(o => match(o.label)))?.label ?? value;
          };
          return { prompt: q.description, topic: q.skill_category, selected: label(q.my_answer),
            answer: label(q.correct_option), correct: Boolean(q.my_correct), explanation: q.explanation };
        })
      )} />
      </>
    );
  }

  if (battle.status !== "running") {
    return (
      <div role="status" className="rounded-xl border border-[var(--border-default)] bg-[var(--surface-elevated)] p-4 text-sm text-[var(--text-secondary)]">
        <span className="mb-2 flex items-center gap-2 text-xs font-semibold">
          {connected ? <Wifi size={15} aria-hidden /> : <WifiOff size={15} aria-hidden />}
          {connected ? "Live sync" : "Refreshing room"}
        </span>
        {battle.status === "ready" ? "The host can start the battle now." : "Gameplay will appear when the host starts the battle."}
      </div>
    );
  }

  if (!section || !assignedQuestions.length) {
    return <p role="alert" className="text-sm text-rose-300">This battle has no assigned questions for its selected type.</p>;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
        <span className="font-semibold capitalize">{section.question_type} · {assignedQuestions.length} assigned</span>
        <span className={connected ? "inline-flex items-center gap-1 text-emerald-300" : "inline-flex items-center gap-1 text-amber-300"}>
          {connected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
          {connected ? "Live sync" : "Refreshing room"}
        </span>
      </div>

      {currentQuestion ? (
        <article className={shell.question}>
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-widest text-[var(--accent-strong)]">Question {assignedQuestions.indexOf(currentQuestion)+1} / {assignedQuestions.length}</p>
            <h3 ref={questionHeading} tabIndex={-1} className="scroll-mt-44 text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl">{currentQuestion.title}</h3>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[var(--text-secondary)]">{currentQuestion.description}</p>
            {currentQuestion.constraints && (
              <p className="mt-3 whitespace-pre-wrap text-xs text-[var(--text-muted)]">{currentQuestion.constraints}</p>
            )}
          </div>

          {section.question_type === "mcq" ? (
            <fieldset disabled={submitting} className="min-w-0 space-y-3">
              <legend className="mb-2 text-xs font-semibold text-[var(--text-secondary)]">Select one answer · Results after the match</legend>
              <progress className="mb-3 h-1.5 w-full accent-[var(--accent)]" aria-label="Questions saved" max={assignedQuestions.length} value={assignedQuestions.filter(q => submittedIds.has(q.id)).length} />
              {(currentQuestion.options ?? []).map((option, index) => {
                const normalized = optionData(option, index);
                return (
                  <label key={`${currentQuestion.id}-${normalized.key}`} className="has-[:checked]:border-[var(--accent)] has-[:checked]:bg-[var(--accent)]/10 flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--accent)] border border-[var(--border-default)] bg-[var(--surface-card)] p-3 text-sm text-[var(--text-primary)]">
                    <input
                      type="radio" className="size-4 shrink-0 accent-[var(--accent)]"
                      name={`battle-question-${currentQuestion.id}`}
                      value={normalized.key}
                      checked={selectedOption === normalized.key}
                      onChange={() => setChoice({ id: currentQuestion.id, value: normalized.key })}
                    />
                    <span className={"grid size-8 shrink-0 place-items-center rounded-lg font-mono font-bold "+(selectedOption === normalized.key?"bg-[var(--accent)] text-[var(--text-on-accent)]":"bg-[var(--surface-subtle)]")}>{String.fromCharCode(65 + index)}</span><span className="whitespace-pre-wrap [overflow-wrap:anywhere]">{normalized.label}</span>
                  </label>
                );
              })}
            </fieldset>
          ) : section.question_type === "coding" ? (
            <>
              {examples.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">Public sample cases</h4>
                  {examples.map((example, index) => (
                    <pre key={index} className="overflow-x-auto rounded-lg bg-black/40 p-3 text-xs text-[var(--text-secondary)]">
                      Input: {example.input ?? ""}{"\n"}Output: {example.output ?? ""}
                    </pre>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                {SUPPORTED_LANGUAGES.map((item) => (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={language === item}
                    onClick={() => {
                      setLanguage(item);
                      setSourceCode(STARTER_CODE[item]);
                    }}
                    className={`min-h-9 rounded-lg border px-3 text-xs font-semibold capitalize ${language === item ? "border-[var(--accent)] bg-[var(--accent)]/10 text-[var(--accent-strong)]" : "border-[var(--border-default)] text-[var(--text-secondary)]"}`}
                  >
                    {item}
                  </button>
                ))}
              </div>
              <div className="h-[min(50svh,420px)] min-h-[280px]">
                <AssessmentCodeEditor
                  value={sourceCode}
                  onChange={setSourceCode}
                  language={language}
                  onLanguageChange={(value) => {
                    if (isSupportedLanguage(value)) {
                      setLanguage(value);
                      setSourceCode(STARTER_CODE[value]);
                    }
                  }}
                  availableLanguages={[...SUPPORTED_LANGUAGES]}
                  draftKey={`battle_${id}_${currentQuestion.id}`}
                  onReset={() => setSourceCode(STARTER_CODE[language])}
                />
              </div>
              <AssessmentConsole
                testCases={testCases}
                customInput=""
                onCustomInputChange={() => undefined}
                stdout={stdout}
                stderr={stderr}
                status={consoleStatus}
                runtimeMs={runtime}
                memoryMb={memory}
              />
            </>
          ) : (
            <p role="alert" className="text-sm text-rose-300">The assigned question type cannot be played in this arena.</p>
          )}

          {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
          {notice && <p role="status" className="text-xs text-amber-200">{notice}</p>}
          <div className={shell.submit}>
            {section.question_type === "coding" && (
              <button type="button" onClick={runSamples} disabled={running || submitting} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[var(--border-default)] px-4 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-50">
                <Play className="h-3.5 w-3.5" /> {running ? "Running samples…" : "Run public samples"}
              </button>
            )}
            <button
              type="button"
              onClick={submitAnswer}
              disabled={submitting || running || (section.question_type === "mcq" && !selectedOption)}
              className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-sm font-bold text-[var(--text-on-accent)] disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" /> {submitting ? "Saving…" : section.question_type === "mcq" ? "Next question" : "Submit to Battle"}
            </button>
          </div>
        </article>
      ) : (
        <div className="space-y-3 rounded-xl border border-[var(--border-default)] bg-[var(--surface-elevated)] p-4">
          <p className="text-sm text-[var(--text-secondary)]">All your assigned questions are submitted.</p>
          {notice && <p role="status" className="text-xs text-amber-200">{notice}</p>}
          {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
          <button type="button" onClick={finishBattle} disabled={finishing} className="min-h-10 rounded-lg bg-[var(--accent)] px-4 text-xs font-bold text-black disabled:opacity-50">
            {finishing ? "Finalizing…" : "Finalize Results"}
          </button>
        </div>
      )}
      {section.question_type !== "mcq" && verdict && (
        <p role="status" className="text-sm font-semibold text-[var(--accent-strong)]">
          Last verdict: {verdict}{score === null ? "" : ` · ${score} points`}
        </p>
      )}
    </div>
  );
}

function apiErrorDetail(error: unknown): string | null {
  if (typeof error !== "object" || error === null || !("response" in error)) return null;
  const response = (error as { response?: { data?: { detail?: unknown } } }).response;
  return typeof response?.data?.detail === "string" ? response.data.detail : null;
}

function apiErrorStatus(error: unknown): number | null {
  if (typeof error !== "object" || error === null || !("response" in error)) return null;
  const status = (error as { response?: { status?: unknown } }).response?.status;
  return typeof status === "number" ? status : null;
}
