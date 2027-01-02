import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import {SampleKit} from "./SampleKit";
import { drills } from "./companyDrills";
import Link from "next/link";
import { isAxiosError } from "axios";
import { AlertCircle, Check, CheckCircle2, Copy } from "lucide-react";
import {
  AssessmentHeader,
  AssessmentCodeEditor,
  AssessmentConsole,
  AssessmentActionFooter,
  type ConsoleTab,
  type TestCaseResult,
} from "@/components/assessment";
import { useDashboardStore } from "@/store/dashboardStore";
import { useAuthStore } from "@/store/authStore";
import {
  compilerStatus,
  practiceService,
  type PracticeProblemDetail,
  type PublicCase,
} from "@/services/practice.service";

const SOURCE_EXTENSIONS: Record<string, string> = {
  python: "py",
  javascript: "js",
  cpp: "cpp",
  java: "java",
};

function BrowserSample({code, samples, customInput, language}: {
  language: "javascript" | "python";
  code: string;
  samples: ReadonlyArray<{input: string; output: string}>;
  customInput?: string;
}) {
  const [index, setIndex] = useState(0);
  const chosen = samples[index] ? index : 0;
  const input = customInput ?? samples[chosen]?.input ?? "";
  const expected = customInput === undefined ? samples[chosen]?.output : undefined;
  const [pending, setPending] = useState(false);
  const [report, setReport] = useState("");
  const running = useRef<Worker | null>(null);
  useEffect(() => {
    setReport("");
    setPending(false);
    return () => { running.current?.terminate(); running.current = null; };
  }, [code, input, expected, chosen]);

  function runSample(batch = false, position = chosen, previous = "") {
    const input = batch ? samples[position].input : customInput ?? samples[position]?.input ?? "";
    const expected = batch || customInput === undefined ? samples[position]?.output : undefined;
    if (running.current) return;
    if (input.length > 65536 || code.length > 65536) {
      setPending(false);
      setReport("Use up to 65,536 characters each for code and input.");
      return;
    }
    try {
      const worker = language === "python"
        ? new Worker(new URL("./python.worker.ts", import.meta.url), { type: "module" })
        : new Worker(new URL("./sample.worker.ts", import.meta.url), { type: "module" });
      running.current = worker;
      setPending(true);
      setReport(batch ? previous + "Running example " + (position + 1) + " of " + samples.length : "");
      const finish = (message: string) => {
        window.clearTimeout(timer);
        if (running.current !== worker) return;
        worker.terminate();
        running.current = null;
        setPending(false);
        if (batch && position + 1 < samples.length && !message.startsWith("Browser runner")) {
          runSample(true, position + 1, previous + message.slice(0, 1024) + "\n\n");
        } else {
          setReport(previous + message);
        }
      };
      let timer = window.setTimeout(() => finish("Browser runner timed out."), language === "python" ? 60000 : 9000);
      worker.onerror = () => finish("This browser could not load the runner.");
      worker.onmessage = ({data}) => {
        if (data.started) {
          window.clearTimeout(timer);
          timer = window.setTimeout(() => finish("Python time limit reached."), 2500);
          return;
        }
        if (data.error) return finish("Example " + (position + 1) + ": " + data.error);
        const output = String(data.output);
        const normalize = (s: string) => s.replace(/\r\n/g, "\n").trimEnd();
        const title = expected === undefined ? "Custom output" :
          normalize(output) === normalize(expected) ? `Example ${position + 1} matches` : `Example ${position + 1} differs`;
        finish(title + "\n" + (output || "(no output)") +
          (expected !== undefined && normalize(output) !== normalize(expected) ? "\nExpected: " + expected.slice(0, 16384) : ""));
      };
      worker.postMessage({ code, input });
    } catch {
      running.current?.terminate();
      running.current = null;
      setPending(false);
      setReport("Browser runner unavailable.");
    }
  }
  return <div className="border-t border-white/10 bg-[#121a2c] px-4 py-2 text-xs text-[#c4d5f6]">
    {expected !== undefined && samples.length > 1 && (
      <select aria-label="Local practice example" disabled={pending} value={chosen}
        onChange={e => setIndex(Number(e.target.value))}
        className="mr-3 min-h-11 rounded-lg bg-[#202e49] px-3 text-white">
        {samples.map((_, i) => <option key={i} value={i}>Example {i + 1}</option>)}
      </select>
    )}
    <button type="button" disabled={pending} onClick={() => runSample()} className="mr-3 min-h-11 font-bold text-[#a9cdff] underline underline-offset-4">
      {pending ? "Running…" : expected === undefined ? "Run locally with stdin" : `Run example ${chosen + 1} locally`}
    </button>
    {expected !== undefined && samples.length > 1 && (
      <button type="button" disabled={pending} onClick={() => runSample(true, 0)}
        className="mr-3 min-h-11 rounded-lg bg-[#b5d6ff] px-3 font-bold text-[#10182b] disabled:opacity-50">
        Check all {samples.length} examples
      </button>
    )}
    {language === "python" ? "Python 3.12 · 12 MB first download" : "QuickJS · synchronous JavaScript"} · no XP
    {pending && <button type="button" className="ml-3 min-h-11 underline" onClick={() => {
      running.current?.terminate();
      running.current = null;
      setPending(false);
      setReport("Stopped.");
    }}>Stop</button>}
    <pre role="status" className="max-h-36 overflow-auto whitespace-pre-wrap break-all text-sm leading-6 text-slate-100">{report}</pre>
  </div>;
}

function RunnerTools({ language, code, block }: { language: string; code: string; block: (value: string) => void }) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<"checking" | "ready" | "offline" | "unsupported" | "unknown">("checking");

  useEffect(() => {
    const controller = new AbortController();
    let retry: number | undefined;
    async function probe(attempt = 0) {
      try {
        const response = await fetch("/api/v1/compiler/health", {
          cache: "no-store",
          signal: controller.signal,
        });
        const health = await response.json();
        if (controller.signal.aborted) return;
        const available = health?.languages?.[language]?.available;
        if ((response.ok || response.status === 503) && health?.languages?.[language]?.reason === "unsupported") {
          block(language);
          setState("unsupported");
          return;
        }
        if (response.status === 503 && health?.languages?.[language]?.reason === "worker_unavailable" && attempt < 3) {
          retry = window.setTimeout(() => void probe(attempt + 1), [3000, 8000, 16000][attempt]);
          return;
        }
        if (response.ok && available === true) { block(""); setState("ready"); }
        else if ((response.ok || response.status === 503) && available === false) setState("offline");
        else setState("unknown");
      } catch {
        if (!controller.signal.aborted) setState("unknown");
      }
    }
    const timeout = window.setTimeout(() => {
      controller.abort();
      setState(old => old === "checking" ? "unknown" : old);
    }, 65000);
    void probe();
    return () => {
      controller.abort();
      window.clearTimeout(timeout);
      window.clearTimeout(retry);
    };
  }, [language, revision, block]);

  function download() {
    const url = URL.createObjectURL(new Blob([code], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "Main." + SOURCE_EXTENSIONS[language];
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span
        aria-live="polite"
        className={state === "ready" ? "text-emerald-300" : state === "offline" ? "text-amber-200" : ""}
      >
        {state === "checking"
          ? "Checking runner…"
          : state === "ready"
            ? language === "javascript" ? "Runner ready · synchronous JS with stdin" : "Runner ready"
            : state === "unsupported" ? language === "javascript" ? "Local examples only · no server grading" : "Editor only · server grading unsupported"
            : state === "offline"
              ? "Runner offline · keep editing or download"
              : "Runner status unknown"}
      </span>
      <button
        type="button"
        disabled={state === "checking"}
        className="text-cyan-300 underline disabled:opacity-50"
        onClick={() => {
          setState("checking");
          setRevision((v) => v + 1);
        }}
      >
        Check again
      </button>
      <button
        type="button"
        disabled={!code.trim()}
        onClick={download}
        className="text-slate-200 underline disabled:opacity-50"
      >
        Download code
      </button>
    </div>
  );
}

const DEFAULT_STARTER_CODES: Record<string, string> = {
  python: `def solution():\n    # Read input from stdin\n    # line = input()\n    pass\n\nif __name__ == "__main__":\n    solution()\n`,
  javascript: `const fs = require("fs");\n\nfunction solution() {\n    const input = fs.readFileSync(0, "utf-8").trim();\n    // Parse input and print result\n}\nsolution();\n`,
  cpp: `#include <iostream>\nusing namespace std;\n\nint main() {\n    // Read input and print result\n    return 0;\n}\n`,
  java: `import java.util.Scanner;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        // Read input and print result\n    }\n}\n`,
};

const LANGUAGES = ["python", "javascript", "cpp", "java"];

function messageFor(error: unknown, action: "open" | "run" | "submit") {
  const http = isAxiosError(error) ? error.response : undefined;
  if (http?.status === 401 || http?.status === 403) return "Sign in again to continue.";
  if (http?.status === 503) return "The code runner is unavailable. Try again later.";
  if (http?.status === 429) return "Too many requests. Wait a moment before trying again.";
  if (http?.status === 404) return "This problem is no longer available.";
  if (http?.status === 422) {
    const detail = http.data?.detail;
    if (typeof detail === "string" && detail.startsWith("No hidden grading tests")) {
      return "Grading tests are missing. You can still run the public examples.";
    }
    return "Check the problem, language, and input before retrying.";
  }
  if (action === "open") return "Could not load this problem.";
  if (action === "submit")
    return "Submission could not be confirmed. Check your progress before retrying.";
  return "Could not run your code. Check the connection and try again.";
}

function submissionOutcomeIsUncertain(error: unknown) {
  if (!isAxiosError(error)) return true;
  if (!error.response) return true;
  return error.response.status >= 500 && error.response.status !== 503;
}

export default function CodingWorkspace({ id, onBack }: { id: number; onBack: () => void }) {
  const [selected, setSelected] = useState<PracticeProblemDetail | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void (id < 0 ? Promise.resolve(drills.find(d => d.id === id)) : practiceService.get(id, controller.signal))
      .then((problem) => {
        if (controller.signal.aborted) return;
        if (!problem || problem.id !== id) throw new Error("Problem mismatch.");
        const canSolve =
          problem.can_solve === true &&
          typeof problem.title === "string" &&
          !!problem.title.trim() &&
          typeof problem.description === "string" &&
          !!problem.description.trim();
        const warnings = Array.isArray(problem.metadata_warnings)
          ? problem.metadata_warnings.filter((warning): warning is string => typeof warning === "string")
          : [];
        if (!canSolve && warnings.length === 0) {
          warnings.push(
            problem.can_solve === undefined
              ? "Problem eligibility could not be verified; solving is disabled."
              : "A meaningful title and problem statement are required before solving.",
          );
        }
        const samples = (Array.isArray(problem.samples) ? problem.samples : [])
          .filter((sample) => typeof sample?.input === "string" && typeof sample.output === "string")
          .map((sample) => ({
            ...sample,
            explanation: typeof sample.explanation === "string" ? sample.explanation : "",
          }));
        setSelected({
          ...problem,
          title: typeof problem.title === "string" ? problem.title : null,
          description: typeof problem.description === "string" ? problem.description : "",
          input_format: typeof problem.input_format === "string" ? problem.input_format : "",
          output_format: typeof problem.output_format === "string" ? problem.output_format : "",
          constraints: typeof problem.constraints === "string" ? problem.constraints : "",
          explanation: typeof problem.explanation === "string" ? problem.explanation : "",
          starter_codes: problem.starter_codes ?? {},
          samples,
          tags: Array.isArray(problem.tags)
            ? problem.tags.filter((tag): tag is string => typeof tag === "string")
            : [],
          metadata_status:
            !canSolve || problem.metadata_status === "needs_repair" ? "needs_repair" : "ready",
          metadata_warnings: warnings,
          can_solve: canSolve,
        });
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(messageFor(e, "open"));
      });
    return () => controller.abort();
  }, [id, attempt]);

  if (!selected)
    return (
      <div className="grid min-h-dvh place-content-center gap-4 bg-[#070A0F] px-6 text-center text-sm text-slate-200">
        <p role={error ? "alert" : "status"}>{error || "Loading problem…"}</p>
        <div className="flex items-center justify-center gap-4">
          <button type="button" onClick={onBack} className="text-slate-300 underline">
            Back to problems
          </button>
          {error && (
            <button
              type="button"
              className="rounded-md bg-lime-300 px-4 py-2 font-bold text-black"
              onClick={() => {
                setError("");
                setAttempt((a) => a + 1);
              }}
            >
              Retry
            </button>
          )}
        </div>
      </div>
    );
  return <EditorSession selected={selected} onBack={onBack} />;
}

function starter(problem: PracticeProblemDetail, lang: string) {
  return problem.starter_codes?.[lang] || DEFAULT_STARTER_CODES[lang] || "";
}

function storageRead(key: string) {
  if (typeof window === "undefined") return undefined;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return undefined;
  }
}

function storageWrite(key: string, value: string | null) {
  if (typeof window === "undefined") return false;
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function useCodingDraft(problem: PracticeProblemDetail, accountId: string) {
  const base = `skillbattle_draft_user_${encodeURIComponent(accountId)}_task_${problem.id}`;
  const legacyBase = `skillbattle_draft_task_${problem.id}`;
  const initial = () => {
    const requested = typeof window === "undefined" ? "" :
      new URLSearchParams(window.location.search).get("draftLanguage") ?? "";
    const last = LANGUAGES.includes(requested) && typeof storageRead(base + ":" + requested) === "string"
      ? requested : storageRead(base + ":language") ?? "";
    const options = Object.keys(problem.starter_codes ?? {}).filter((name) => LANGUAGES.includes(name));
    const language = LANGUAGES.includes(last)
      ? last
      : options.includes("python")
        ? "python"
        : options[0] || "python";
    const saved = storageRead(base + ":" + language);
    const legacyLanguageDrafts = LANGUAGES.some(
      (name) =>
        typeof storageRead(legacyBase + ":" + name) === "string" &&
        typeof storageRead(base + ":" + name) !== "string",
    );
    const legacySingleDraft = typeof storageRead(legacyBase) === "string" && typeof saved !== "string";
    return {
      language,
      code: typeof saved === "string" ? saved : starter(problem, language),
      info:
        saved === undefined
          ? "Storage unavailable · copy your code"
          : typeof saved === "string"
            ? "Draft restored"
            : "",
      legacyAvailable: legacyLanguageDrafts || legacySingleDraft,
    };
  };
  const [draft, setDraft] = useState(initial);
  const cache = useRef(new Map<string, string>());
  const unsaved = useRef(new Map<string, string>());
  const timer = useRef<number | undefined>(undefined);
  const flush = useCallback(() => {
    window.clearTimeout(timer.current);
    for (const [key, text] of unsaved.current) {
      if (storageWrite(key, text)) {
        unsaved.current.delete(key);
        storageWrite(base + ":language", key.slice(base.length + 1));
      }
    }
    if (unsaved.current.size) setDraft(d => ({ ...d, info: "Storage unavailable · copy your code" }));
    return !unsaved.current.size;
  }, [base]);
  useEffect(() => {
    const leave = (event: BeforeUnloadEvent) => {
      if (!flush()) {
        event.preventDefault();
        event.returnValue = true;
      }
    };
    window.addEventListener("pagehide", flush);
    window.addEventListener("beforeunload", leave);
    return () => {
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("beforeunload", leave);
      flush();
    };
  }, [flush]);

  const key = base + ":" + draft.language;
  function setCode(code: string) {
    if (!problem.can_solve || code === draft.code) return;
    cache.current.set(key, code);
    unsaved.current.set(key, code);
    setDraft((d) => ({ ...d, code, info: "Saving…" }));
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const ok = flush();
      setDraft((d) => ({ ...d, info: ok ? "Draft saved" : "Storage unavailable · copy your code" }));
    }, 400);
  }

  function importLegacy() {
    let importedCurrent: string | undefined;
    let succeeded = true;
    for (const language of LANGUAGES) {
      const oldKey = legacyBase + ":" + language;
      const oldCode = storageRead(oldKey);
      if (typeof oldCode !== "string") continue;
      const accountKey = base + ":" + language;
      const existing = storageRead(accountKey);
      if (existing === undefined) {
        succeeded = false;
        continue;
      }
      if (existing !== null) continue;
      if (!storageWrite(accountKey, oldCode)) {
        succeeded = false;
        continue;
      }
      cache.current.set(accountKey, oldCode);
      if (language === draft.language) importedCurrent = oldCode;
    }

    const oldSingleDraft = storageRead(legacyBase);
    if (typeof oldSingleDraft === "string") {
      const currentKey = base + ":" + draft.language;
      const existing = storageRead(currentKey);
      if (existing === null) {
        if (storageWrite(currentKey, oldSingleDraft)) {
          cache.current.set(currentKey, oldSingleDraft);
          importedCurrent = oldSingleDraft;
        } else {
          succeeded = false;
        }
      } else if (existing === undefined) {
        succeeded = false;
      }
    }

    if (!succeeded) {
      setDraft((d) => ({ ...d, info: "Storage unavailable · copy your code" }));
      return;
    }
    if (!storageWrite(base + ":language", draft.language)) {
      setDraft((d) => ({ ...d, info: "Storage unavailable · copy your code" }));
      return;
    }
    setDraft((d) => ({
      ...d,
      code: importedCurrent ?? d.code,
      info: "Previous unassigned draft imported for this account",
      legacyAvailable: false,
    }));
  }

  function changeLanguage(language: string) {
    if (!LANGUAGES.includes(language) || language === draft.language) return;
    cache.current.set(key, draft.code);
    const ok = flush();
    storageWrite(base + ":language", language);
    const name = base + ":" + language;
    const cached = cache.current.get(name);
    const saved = cached !== undefined ? cached : storageRead(name);
    setDraft({
      language,
      code: typeof saved === "string" ? saved : starter(problem, language),
      info: !ok
        ? "Storage unavailable · copy your code"
        : saved === undefined
          ? "Storage unavailable · copy your code"
          : typeof saved === "string"
            ? "Draft restored"
            : "",
      legacyAvailable: draft.legacyAvailable,
    });
  }
  function clearSaved() {
    unsaved.current.delete(key);
    cache.current.delete(key);
    storageWrite(base + ":language", draft.language);
    const ok = storageWrite(key, null);
    if (!ok) setDraft((d) => ({ ...d, info: "Could not clear the saved draft" }));
    return ok;
  }
  function resetCode() {
    const code = starter(problem, draft.language);
    if (draft.code !== code && !window.confirm("Reset this language to its starter code?")) return false;
    const ok = clearSaved();
    setDraft((d) => ({ ...d, code, info: ok ? "Starter restored" : d.info }));
    return true;
  }
  function accepted() {
    if (clearSaved()) setDraft((d) => ({ ...d, info: "Solution submitted" }));
  }
  return { ...draft, setCode, changeLanguage, importLegacy, resetCode, flush, accepted };
}

type Result = {
  status: string;
  summary: string;
  cases?: TestCaseResult[];
  stdout?: string;
  stderr?: string;
  runtime?: number;
  memory?: number;
  submission?: boolean;
};
const idle: Result = { status: "idle", summary: "" };
function examples(problem: PracticeProblemDetail): TestCaseResult[] {
  return problem.samples.map((row, i) => ({ id: i + 1, input: row.input, expectedOutput: row.output }));
}

function EditorSession({ selected, onBack }: { selected: PracticeProblemDetail; onBack: () => void }) {
  const accountId = useAuthStore((state) => (state.isAuthenticated ? (state.user?.id ?? null) : null));
  if (!accountId) {
    return (
      <div
        role="status"
        className="grid min-h-dvh place-content-center gap-4 bg-[#070A0F] px-6 text-center text-sm text-slate-200"
      >
        <p>Verifying your account before opening saved drafts…</p>
        <button type="button" onClick={onBack} className="text-slate-300 underline">
          Back to problems
        </button>
      </div>
    );
  }
  return (
    <AccountEditorSession
      key={`${selected.id}:${accountId}`}
      selected={selected}
      onBack={onBack}
      accountId={accountId}
    />
  );
}

function AccountEditorSession({
  selected,
  onBack,
  accountId,
}: {
  selected: PracticeProblemDetail;
  onBack: () => void;
  accountId: string;
}) {
  const draft = useCodingDraft(selected, accountId);
  const { language, code } = draft;
  const [customInput, setCustomInput] = useState("");
  const [tab, setTab] = useState<ConsoleTab>(selected.samples.length ? "results" : "custom_input");
  const [custom, setCustom] = useState(!selected.samples.length);
  const [job, setJob] = useState<"run" | "submit" | null>(null);
  const [result, setResult] = useState<Result>(idle);
  const [bannerMessage, setBannerMessage] = useState("");
  const [bannerIsSuccess, setBannerIsSuccess] = useState(false);
  const [submissionUncertain, setSubmissionUncertain] = useState(false);
  const [historyChecking, setHistoryChecking] = useState(false);
  const [activeMobileView, setActiveMobileView] = useState<"problem" | "editor">("editor");
  const [copiedCaseIdx, setCopiedCaseIdx] = useState<number | null>(null);
  const [consoleKey, setConsoleKey] = useState(0);
  const [layout, setLayout] = useState<"split" | "read" | "focus">("split");
  const statementBox = useRef<HTMLElement>(null);
  const exampleBox = useRef<HTMLHeadingElement>(null);
  const limitsBox = useRef<HTMLDivElement>(null);
  const formatsBox = useRef<HTMLDivElement>(null);
  const editorBox = useRef<HTMLElement>(null);
  const consoleBox = useRef<HTMLDivElement>(null);
  const current = useRef<AbortController | null>(null);
  const copyTimer = useRef<number | undefined>(undefined);
  const revision = useRef(0);
  const running = job === "run";
  const submitting = job === "submit";
  const [blockedLanguage, setBlockedLanguage] = useState("");
  const canExecute = blockedLanguage !== language && selected.can_solve && !!code.trim() && !job;

  useEffect(
    () => () => {
      current.current?.abort();
      window.clearTimeout(copyTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (result.status !== "idle" || tab === "custom_input") {
      consoleBox.current?.scrollIntoView({ block: "nearest" });
    }
  }, [result, tab]);

  function canLeaveWorkspace() {
    if (draft.flush()) return true;
    return window.confirm("Draft storage is unavailable. Copy your code before leaving. Leave without saving?");
  }
  function closeProblem() {
    if (canLeaveWorkspace()) onBack();
  }
  function guardNavigation(event: { preventDefault: () => void }) {
    if (!canLeaveWorkspace()) event.preventDefault();
  }
  function clearResults() {
    revision.current++;
    setResult(idle);
    setBannerMessage("");
  }
  function changeLanguage(next: string) {
    if (next === language) return;
    if (submitting) {
      setBannerIsSuccess(false);
      setBannerMessage("Wait for submission to finish before changing languages.");
      return;
    }
    current.current?.abort();
    current.current = null;
    setJob(null);
    clearResults();
    draft.changeLanguage(next);
  }
  function resetCode() {
    if (draft.resetCode()) clearResults();
  }
  async function copyTestCase(text: string, idx: number) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCaseIdx(idx);
      window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopiedCaseIdx(null), 1500);
    } catch {
      setBannerIsSuccess(false);
      setBannerMessage("Copy is unavailable. Select and copy the example input manually.");
    }
  }
  function selectTab(next: ConsoleTab) {
    const nextCustom = next !== "terminal" && (next === "custom_input" || !selected.samples.length);
    if (!job && next !== "terminal" && nextCustom !== custom) clearResults();
    setTab(next);
    if (next !== "terminal") setCustom(nextCustom);
  }
  function applyExampleInput(input: string) {
    setCustomInput(input);
    selectTab("custom_input");
    setActiveMobileView("editor");
    setConsoleKey((n) => n + 1);
  }

  async function runExamples(signal: AbortSignal) {
    const cases = examples(selected);
    const rows: PublicCase[] = [];
    for (let i = 0; i < cases.length; i += 4) {
      const chunk = selected.samples.slice(i, i + 4);
      const part = await practiceService.runSamples({ code, language, samples: chunk }, signal);
      if (signal.aborted) return idle;
      rows.push(...part);
      if (
        part.length < chunk.length ||
        part.some((tc) => tc.status !== "Success" && tc.status !== "Wrong Answer")
      )
        break;
    }
    rows.forEach((row, i) => {
      cases[i] = {
        ...cases[i],
        actualOutput: row.actual_output,
        passed: row.passed,
        runtimeMs: row.execution_time,
        error:
          row.error ||
          (row.status !== "Success" && row.status !== "Wrong Answer" ? row.status : undefined),
      };
    });
    const passed = rows.filter((tc) => tc.passed).length;
    const failure = rows.find((tc) => tc.status !== "Success" && tc.status !== "Wrong Answer");
    const status = failure
      ? compilerStatus(failure.status ?? "failed")
      : passed === cases.length
        ? "accepted"
        : "wrong_answer";
    return {
      cases,
      status,
      summary: [
        failure?.status,
        `${passed}/${cases.length} examples passed`,
        rows.length < cases.length ? `${cases.length - rows.length} not run` : "",
      ]
        .filter(Boolean)
        .join(" · "),
      stdout: rows.map((tc, i) => `Case ${i + 1}\n${tc.actual_output ?? ""}`).join("\n\n"),
      stderr: rows
        .map((tc, i) => (tc.error ? `Case ${i + 1}\n${tc.error}` : ""))
        .filter(Boolean)
        .join("\n\n"),
      runtime: Math.max(...rows.map((row) => row.execution_time ?? 0)),
      memory: rows.every((row) => row.memory_used != null)
        ? Math.max(...rows.map((row) => row.memory_used ?? 0))
        : undefined,
    };
  }

  async function checkSubmissionHistory() {
    if (historyChecking) return;
    setHistoryChecking(true);
    try {
      const latest = await practiceService.latestSubmissionForProblem(selected.id);
      setSubmissionUncertain(false);
      if (latest) {
        const summary = `Most recent recorded attempt #${latest.id}: ${latest.verdict} · ${latest.passed_tests}/${latest.total_tests} tests passed`;
        setResult({
          status: compilerStatus(latest.verdict),
          summary,
          submission: true,
        });
        setTab("results");
        setBannerIsSuccess(latest.verdict === "Accepted");
        setBannerMessage(summary);
      } else {
        setBannerIsSuccess(false);
        setBannerMessage("No submission for this problem appears in your history. You can retry.");
      }
    } catch {
      setBannerIsSuccess(false);
      setBannerMessage("Submission history could not be checked. Try again before submitting.");
    } finally {
      setHistoryChecking(false);
    }
  }

  async function execute(kind: "run" | "submit") {
    if (!canExecute || current.current || (kind === "submit" && (selected.has_hidden_tests === false || selected.id < 0 || submissionUncertain))) return;
    const controller = new AbortController();
    current.current = controller;
    const { signal } = controller;
    const original = revision.current;
    const isSubmit = kind === "submit";
    setJob(kind);
    setActiveMobileView("editor");
    setTab(!isSubmit && custom ? "terminal" : "results");
    setConsoleKey((n) => n + 1);
    if (isSubmit) setSubmissionUncertain(false);
    setBannerMessage("");
    setBannerIsSuccess(false);
    setResult({
      status: "running",
      summary: isSubmit ? "Judging submission…" : custom ? "Running custom input…" : "Running examples…",
      submission: isSubmit,
    });
    try {
      let next: Result;
      if (isSubmit) {
        const res = await practiceService.submit({ problem_id: selected.id, language, code });
        if (res.status === "passed") {
          // Refresh is independent of the submission. A cache error cannot reverse a verdict.
          void Promise.resolve()
            .then(() => useDashboardStore.getState().refresh())
            .catch(() => {});
        }
        if (signal.aborted) return;
        const passed = res.status === "passed";
        const evaluated = res.evaluation_status === "evaluated";
        const failed = res.failed_test_index;
        const summary = evaluated
          ? [
              res.verdict,
              `${res.passed_tests}/${res.total_tests} tests passed`,
              failed != null && failed >= 0 && failed < (res.total_tests ?? 0)
                ? `First failure at test ${failed + 1}`
                : "",
            ]
              .filter(Boolean)
              .join(" · ")
          : "Evaluation pending";
        next = {
          status: evaluated ? compilerStatus(res.verdict ?? "") : "pending",
          summary,
          submission: true,
          runtime: res.execution_time,
          memory: res.memory_used,
        };
        setBannerIsSuccess(passed);
        if (passed) {
          setBannerMessage(
            res.xp_status === "granted" && res.xp_awarded
              ? `Challenge accepted. ${res.xp_awarded} XP was awarded and saved.`
              : res.xp_status === "not_eligible"
                ? "Challenge accepted. No additional XP was awarded for this problem."
                : "Challenge accepted. Your XP update is pending.",
          );
          if (original === revision.current) draft.accepted();
        } else {
          setBannerMessage(
            evaluated
              ? "Try the examples and compare the output before resubmitting."
              : "This submission is still being evaluated.",
          );
        }
      } else if (custom) {
        const res = await practiceService.run(
          { problem_id: selected.id, language, code, custom_input: customInput },
          signal,
        );
        next = {
          status: res.status,
          stdout: res.stdout,
          stderr: res.stderr,
          runtime: res.execution_time,
          memory: res.memory_used,
          summary: res.status === "accepted" ? "Custom run complete" : res.status.replaceAll("_", " "),
        };
      } else {
        next = await runExamples(signal);
      }
      if (!signal.aborted) {
        if (original !== revision.current) next.summary += " · Previous edit";
        setTab(!isSubmit && custom ? "terminal" : "results");
        setResult(next);
      }
    } catch (error) {
      if (!signal.aborted) {
        const message = messageFor(error, kind);
        const uncertain = kind === "submit" && submissionOutcomeIsUncertain(error);
        setSubmissionUncertain(uncertain);
        const cases = kind === "run" && !custom ? examples(selected) : undefined;
        const summary =
          cases && cases.length > 0
            ? `Run unavailable · 0/${cases.length} examples passed · ${cases.length} not run`
            : kind === "submit"
              ? uncertain
                ? "Submission outcome unknown"
                : "Submission not completed"
              : "No result returned";
        setResult({ status: "failed", summary, cases, submission: kind === "submit" });
        setBannerMessage(message);
      }
    } finally {
      if (current.current === controller) {
        current.current = null;
        if (!signal.aborted) setJob(null);
      }
    }
  }
  const handleRunTests = () => execute("run");
  const handleSubmitSolution = () => execute("submit");
  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-[#070A0F] text-slate-100">
      <AssessmentHeader
        title={selected.title ?? "Metadata repair required"}
        category={selected.category}
        difficulty={selected.difficulty}
        syncFullscreenState
        className="shrink-0"
        onBack={closeProblem}
      />

      {bannerMessage && (
        <div
          role="status"
          className={`flex shrink-0 items-center justify-between border-y px-4 py-2.5 text-xs font-semibold ${
            bannerIsSuccess
              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
              : "border-rose-500/40 bg-rose-500/15 text-rose-300"
          }`}
        >
          <div className="flex flex-wrap items-center gap-2">
            {bannerIsSuccess ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            )}
            <span>{bannerMessage}</span>
            {submissionUncertain && (
              <button
                type="button"
                disabled={historyChecking}
                onClick={checkSubmissionHistory}
                className="rounded border border-white/20 px-2 py-1 text-[11px] underline decoration-dotted underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 disabled:opacity-60"
              >
                {historyChecking ? "Checking history…" : "Check submission history"}
              </button>
            )}
          </div>
          <button
            onClick={() => setBannerMessage("")}
            className="text-xs opacity-70 hover:opacity-100 ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      <nav
        aria-label="Workspace layout"
        className="hidden shrink-0 items-center justify-between gap-3 border-y border-white/10 bg-[#101827] px-4 py-2 text-xs text-slate-200 lg:flex"
      >
        <div className="flex items-center gap-2">
          <span className="mr-2 font-mono font-bold uppercase tracking-widest text-teal-300">
            Coding lab
          </span>
          {(["read", "split", "focus"] as const).map((mode) => (
            <button
              type="button"
              key={mode}
              aria-pressed={layout === mode}
              onClick={() => setLayout(mode)}
              className={
                "rounded-lg px-4 py-2 font-semibold " +
                (layout === mode ? "bg-teal-200 text-slate-950" : "hover:bg-white/10")
              }
            >
              {mode === "read" ? "Wide statement" : mode === "focus" ? "Focus editor" : "Split view"}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-4">
          <button
            type="button"
            className="py-2 hover:text-teal-200"
            onClick={() => {
              if (layout === "focus") setLayout("split");
              statementBox.current?.scrollTo({ top: 0 });
            }}
          >
            Statement
          </button>
          {!!selected.samples.length && (
            <button
              type="button"
              className="hover:text-teal-200"
              onClick={() => {
                if (layout === "focus") setLayout("split");
                requestAnimationFrame(() => exampleBox.current?.scrollIntoView({ block: "start" }));
              }}
            >
              Examples ({selected.samples.length})
            </button>
          )}
          <button
            type="button"
            className="hover:text-teal-200"
            onClick={() => editorBox.current?.scrollTo({ top: 0 })}
          >
            Editor
          </button>
          <button
            type="button"
            className="hover:text-teal-200"
            onClick={() => consoleBox.current?.scrollIntoView({ block: "nearest" })}
          >
            Console ↓
          </button>
        </div>
      </nav>
      {/* Mobile View Toggle */}
      <div className="flex shrink-0 gap-2 border-b border-[var(--border-default)] bg-[var(--surface-card)] p-2 lg:hidden">
        <button
          type="button"
          aria-pressed={activeMobileView === "problem"}
          onClick={() => setActiveMobileView("problem")}
          className={`min-h-11 flex-1 rounded-xl border border-[var(--border-default)] py-1.5 text-xs font-bold transition ${
            activeMobileView === "problem"
              ? "bg-[var(--accent)] text-[var(--text-on-accent)] shadow-sm"
              : "text-slate-400 hover:text-white"
          }`}
        >
          Problem Description
        </button>
        <button
          type="button"
          aria-pressed={activeMobileView === "editor"}
          onClick={() => setActiveMobileView("editor")}
          className={`min-h-11 flex-1 rounded-xl border border-[var(--border-default)] py-1.5 text-xs font-bold transition ${
            activeMobileView === "editor"
              ? "bg-[var(--accent)] text-[var(--text-on-accent)] shadow-sm"
              : "text-slate-400 hover:text-white"
          }`}
        >
          Code Editor & Console
        </button>
      </div>

      {/* Main Split Body */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left: Problem Details Panel */}
        <aside
          ref={statementBox}
          className={`w-full ${layout === "read" ? "lg:w-[54%]" : "lg:w-[40%]"} lg:min-w-[360px] [overflow-wrap:anywhere] flex-col border-r border-[var(--border-default)] bg-[var(--surface-card)] overflow-y-auto p-4 sm:p-6 scrollbar-thin scrollbar-thumb-white/10 ${
            (activeMobileView === "problem" ? "flex" : "hidden") +
            (layout === "focus" ? " lg:hidden" : " lg:flex")
          }`}
        >
          <div className="space-y-3 rounded-2xl border border-teal-300/20 bg-gradient-to-br from-teal-300/10 to-indigo-300/5 p-5">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-cyan-400">
                {selected.category}
              </span>
              <span className="rounded bg-white/5 px-2 py-1 text-xs capitalize text-slate-300">
                {selected.difficulty}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              {selected.title ?? "Metadata repair required"}
            </h2>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-400">{selected.id < 0 ? "Practice drill · no XP" : "Problem ID #" + selected.id}</p>
              {selected.id > 0 && <Link href={`/coach?problem=${selected.id}`} target="_blank" rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center rounded-xl border border-sky-300/30 bg-sky-300/10 px-4 text-sm font-semibold text-sky-200">
                Ask Coach for a hint ↗
              </Link>}
            </div>
            {selected.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {selected.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-lime-400/20 bg-lime-400/5 px-2 py-0.5 text-[10px] text-lime-300"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>

          {selected.metadata_status === "needs_repair" && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-xs text-amber-200"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-semibold">This problem needs metadata repair.</p>
                  <p className="mt-1 text-amber-100/80">{selected.metadata_warnings.join(" ")}</p>
                  {!selected.can_solve && (
                    <p className="mt-1 text-amber-100/80">
                      Run and submit are disabled until a meaningful title and statement are restored.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
          {selected.has_hidden_tests === false && (
            <div
              role="status"
              className="mt-4 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-xs text-amber-200"
            >
              No hidden grading tests are configured. You can run public examples, but submissions are
              unavailable.
            </div>
          )}

          <nav aria-label="Problem sections" className="mt-3 flex flex-wrap gap-x-4 text-sm font-semibold text-[var(--accent)]">
            {(selected.input_format || selected.output_format) && (
              <button type="button" className="min-h-11" onClick={() => formatsBox.current?.scrollIntoView({block:"nearest"})}>Input / output</button>
            )}
            {selected.constraints && <button type="button" className="min-h-11" onClick={() => limitsBox.current?.scrollIntoView({block:"nearest"})}>Limits</button>}
            {selected.samples.length > 0 && <button type="button" className="min-h-11" onClick={() => exampleBox.current?.scrollIntoView({block:"start"})}>View samples</button>}
          </nav>
          <div className="space-y-6 pt-3">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                Description
              </h3>
              <div className="prose prose-invert prose-sm max-w-none text-slate-300 leading-relaxed whitespace-pre-wrap">
                {selected.description}
              </div>
            </div>

            {(selected.input_format || selected.output_format) && (
              <div ref={formatsBox} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {selected.input_format && (
                  <div className="rounded-xl border border-[var(--border-default)] bg-[var(--surface-elevated)] p-3.5">
                    <div className="text-[10px] uppercase font-bold text-slate-400 mb-1">
                      Input Format
                    </div>
                    <p className="whitespace-pre-wrap text-sm leading-6 text-slate-300">{selected.input_format}</p>
                  </div>
                )}
                {selected.output_format && (
                  <div className="rounded-xl border border-[var(--border-default)] bg-[var(--surface-elevated)] p-3.5">
                    <div className="text-[10px] uppercase font-bold text-slate-400 mb-1">
                      Output Format
                    </div>
                    <p className="whitespace-pre-wrap text-sm leading-6 text-slate-300">{selected.output_format}</p>
                  </div>
                )}
              </div>
            )}

            {selected.constraints && (
              <div ref={limitsBox} className="rounded-xl border border-[var(--border-default)] bg-[var(--surface-elevated)] p-3.5">
                <div className="text-[10px] uppercase font-bold text-slate-400 mb-1">Constraints</div>
                <pre className="text-xs font-mono text-cyan-200 whitespace-pre-wrap">
                  {selected.constraints}
                </pre>
              </div>
            )}

            {selected.samples && selected.samples.length > 0 && (
              <div className="space-y-3">
                <h3
                  ref={exampleBox}
                  className="scroll-mt-4 text-xs font-bold uppercase tracking-wider text-teal-200"
                >
                  Examples
                </h3>
                {selected.samples.map((ex, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-[var(--border-default)] bg-[var(--surface-elevated)] p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-200">Example {idx + 1}</span>
                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          disabled={!selected.can_solve || !!job}
                          className="text-[11px] font-semibold text-cyan-300 hover:underline disabled:opacity-50"
                          onClick={() => applyExampleInput(ex.input)}
                        >
                          Use as input
                        </button>
                        <button
                          type="button"
                          onClick={() => copyTestCase(ex.input, idx)}
                          className="flex items-center gap-1 text-[10px] text-slate-400 hover:text-cyan-300 transition"
                        >
                          {copiedCaseIdx === idx ? (
                            <Check className="h-3 w-3 text-emerald-400" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          <span>{copiedCaseIdx === idx ? "Copied" : "Copy Input"}</span>
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2 font-mono text-sm whitespace-pre-wrap [overflow-wrap:anywhere]">
                      <div className="rounded-lg bg-[var(--surface-canvas)] p-3 text-[var(--text-primary)]">
                        <span className="text-slate-500 select-none">Input: </span>
                        {ex.input}
                      </div>
                      <div className="rounded-lg bg-[var(--surface-canvas)] p-3 text-[var(--accent)]">
                        <span className="text-slate-500 select-none">Output: </span>
                        {ex.output}
                      </div>
                      {ex.explanation && (
                        <div className="text-sm leading-6 text-[var(--text-secondary)] font-sans pt-1">
                          <span className="font-semibold text-slate-300">Explanation: </span>
                          {ex.explanation}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
            {selected.explanation && (
              <details className="rounded-xl border border-white/10 p-4 text-sm text-slate-300">
                <summary className="cursor-pointer font-medium text-cyan-200">Explanation</summary>
                <p className="mt-3 whitespace-pre-wrap">{selected.explanation}</p>
              </details>
            )}
            <nav
              aria-label="More practice"
              className="flex flex-wrap gap-4 border-t border-white/10 pt-4 text-xs text-cyan-300"
            >
              <Link href="/practice" onNavigate={guardNavigation} prefetch={false} className="hover:underline">
                Practice Hub
              </Link>
              <Link href="/battle/solo?mode=coding" onNavigate={guardNavigation} prefetch={false} className="hover:underline">
                Solo coding battle
              </Link>
              <Link href="/battle" onNavigate={guardNavigation} prefetch={false} className="hover:underline">
                Battle arena
              </Link>
              <Link href="/dashboard" onNavigate={guardNavigation} prefetch={false} className="hover:underline">
                Dashboard
              </Link>
            </nav>
          </div>
        </aside>

        {/* Right: Code Editor & Console */}
        <main
          ref={editorBox}
          className={`min-w-0 flex-1 flex-col overflow-y-auto bg-[#070A0F] p-2 sm:p-4 gap-2 ${
            activeMobileView === "editor" ? "flex" : "hidden lg:flex"
          }`}
        >
          <div className="flex shrink-0 items-center justify-between gap-3 rounded-xl border border-[var(--border-default)] bg-[var(--surface-elevated)] px-4 py-2 text-xs">
            <span className="font-mono font-semibold text-[var(--accent-strong)]">Main.{SOURCE_EXTENSIONS[language]}</span>
            <span className="text-slate-300">
              {job
                ? "Judge request in progress"
                : selected.can_solve
                  ? "Practice workspace"
                  : "Read only"}
            </span>
          </div>
          <div className="flex-1 min-h-[375px]">
            <AssessmentCodeEditor
              value={code}
              onChange={(text) => {
                if (text === code) return;
                // Monaco edits the model before notifying React. Commit this
                // value before a subsequent edit can overtake the prop update.
                flushSync(() => {
                  if (job) revision.current++;
                  else clearResults();
                  draft.setCode(text);
                });
              }}
              language={language}
              onLanguageChange={changeLanguage}
              availableLanguages={LANGUAGES}
              onReset={resetCode}
              readOnly={!selected.can_solve}
            />
          </div>

          <div ref={consoleBox} className="shrink-0">
            <div className="mb-2 rounded-xl border border-white/10 bg-[#111b2b] p-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-slate-400">
              <span aria-live="polite">{draft.info}</span>
              {selected.can_solve && (language === "javascript" || language === "python") && (
                <BrowserSample key={selected.id + ":" + language} language={language} code={code} samples={selected.samples} customInput={custom ? customInput : undefined} />
              )}
              {selected.can_solve && <RunnerTools block={setBlockedLanguage} key={language} language={language} code={code} />}
              {selected.can_solve && <SampleKit language={language} code={code} samples={selected.samples} />}
              {draft.legacyAvailable && (
                <span className="flex flex-wrap items-center gap-2 text-amber-200" role="status">
                  Older drafts on this browser are not linked to an account. Import only if they belong
                  to you.
                  <button type="button" className="font-semibold underline" onClick={draft.importLegacy}>
                    Import previous drafts for this account
                  </button>
                </span>
              )}
              <span>
                {!selected.can_solve
                  ? "Read only"
                  : !code.trim()
                    ? "Enter code to run or submit"
                    : custom
                      ? "Run uses custom input"
                      : "Run checks public examples"}
              </span>
            </div>
            <AssessmentConsole
              key={consoleKey}
              practice={{
                tab,
                onTabChange: selectTab,
                summary: result.summary,
                submission: result.submission,
                reuseInput: job ? undefined : applyExampleInput,
              }}
              testCases={result.cases ?? examples(selected)}
              customInput={customInput}
              onCustomInputChange={(value) => {
                if (!job) clearResults();
                else revision.current++;
                setCustomInput(value);
                setCustom(true);
              }}
              stdout={result.stdout}
              stderr={result.stderr}
              status={result.status}
              runtimeMs={result.runtime}
              memoryMb={result.memory}
            />
          </div>
        </main>
      </div>

      <AssessmentActionFooter
        className="shrink-0"
        onRunTests={handleRunTests}
        onSubmit={handleSubmitSolution}
        isRunningTests={running}
        isSubmitting={submitting}
        runLabel={custom ? "Run Input" : "Run Tests"}
        submitLabel={selected.id < 0 ? "Practice only" : "Submit Solution"}
        canRunTests={canExecute}
        canSubmit={canExecute && !submissionUncertain && selected.has_hidden_tests !== false}
      />
    </div>
  );
}
