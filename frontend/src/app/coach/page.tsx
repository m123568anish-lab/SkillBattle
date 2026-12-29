"use client";

import { useState, useEffect, useRef } from "react";
import { deviceReply } from "./deviceCoach";
import Link from "next/link";
import { practiceService } from "@/services/practice.service";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import api from "@/services/api";
import { Bot, Send, Sparkles, Lightbulb, BookOpen, ChevronRight, RefreshCw } from "lucide-react";

interface Message {
  role: "user" | "coach";
  content: string;
  source?: string;
}

const STARTER_PROMPTS = [
  "Explain Big O notation with examples",
  "How do I approach Dynamic Programming problems?",
  "What's the best way to prepare for FAANG interviews?",
  "Explain Dijkstra's algorithm step by step",
  "How do I optimize a slow SQL query?",
];

const QUICK_TOPICS = [
  { icon: "🧠", label: "DP Patterns", prompt: "Teach me the most common Dynamic Programming patterns used in FAANG interviews" },
  { icon: "🌲", label: "Trees & Graphs", prompt: "Give me a complete guide on Tree and Graph traversal algorithms with code" },
  { icon: "🔍", label: "Binary Search", prompt: "Explain all variants of Binary Search with examples" },
  { icon: "📊", label: "System Design", prompt: "How do I approach a system design interview for a URL shortener?" },
  { icon: "💾", label: "SQL Mastery", prompt: "Teach me advanced SQL: window functions, CTEs, and query optimization" },
  { icon: "⚡", label: "Time Complexity", prompt: "Walk me through how to analyze and improve time/space complexity" },
];

export default function CoachPage() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "coach",
      content: "Ask a placement question or pick a topic. Each reply shows whether it came from AI or a prepared study guide.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const [problem, setProblem] = useState<{id:number; title:string; statement:string} | null>(null);
  const [retry, setRetry] = useState("");
  const [contextError, setContextError] = useState(false);
  const pane = useRef<HTMLDivElement>(null);
  const active = useRef<AbortController | null>(null);
  useEffect(() => {
    const id = Number(new URLSearchParams(window.location.search).get("problem"));
    const request = new AbortController();
    if (Number.isSafeInteger(id) && id > 0) {
      practiceService.get(id, request.signal).then(item => {
        if (!request.signal.aborted) setProblem({id, title: item.title || "Practice problem", statement: (item.description || "").slice(0,600)});
      }).catch(() => { if (!request.signal.aborted) setContextError(true); });
    }
    return () => { request.abort(); active.current?.abort(); };
  }, []);
  useEffect(() => {
    if (pane.current) pane.current.scrollTop = pane.current.scrollHeight;
  }, [messages, loading]);

  const sendMessage = async (text: string) => {
    if (!text.trim() || active.current) return;
    const request = new AbortController();
    active.current = request;
    setRetry("");

    const userMsg: Message = { role: "user", content: text };
    setMessages((prev) => [...prev, userMsg]);
    if (text === input) setInput("");
    setLoading(true);

    try {
      const res = await api.post("/coach/chat", { message: text }, {signal:request.signal, timeout:30000});
      if (request.signal.aborted) return;
      const local = res.data?.source === "study_guide" ? await deviceReply(text, request.signal) : undefined;
      if (request.signal.aborted) return;
      const reply = local || res.data?.reply || res.data?.message;
      const source = local ? "On-device AI" : res.data?.source === "study_guide" ? "Study guide · prepared lesson" : "AI Coach";
      if (typeof reply !== "string" || !reply.trim()) {
        throw new Error("The AI Coach returned an empty response.");
      }
      setMessages((prev) => [...prev, { role: "coach", content: reply, source }]);
    } catch (error: unknown) {
      if (request.signal.aborted) return;
      setRetry(text);
      const detail = (error as {response?: {data?: {detail?: unknown}}})?.response?.data?.detail;
      const unavailable = typeof detail === "string" ? detail : "AI Coach is unavailable right now. Please try again later.";
      setMessages((prev) => [...prev, { role: "coach", content: unavailable }]);
    } finally {
      if (active.current === request) { active.current = null; setLoading(false); }
    }
  };

  return (
    <DashboardLayout>
      <div className="mb-6">
        <h1 className="text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-teal-300 to-violet-500 tracking-tight">
          🤖 AI Coach
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Your personal mentor for algorithms, system design, and interview mastery.
        </p>
      </div>

      {contextError && <p role="alert">Problem details unavailable. You can still ask a question below.</p>}
      {problem && <section className="mb-5 rounded-2xl border border-sky-300/20 bg-[#13223a] p-5 text-white">
        <Link href={`/practice/coding?problem=${problem.id}`} className="text-sm text-sky-200 underline">Return to practice</Link>
        <h2 className="mt-2 text-xl font-bold">{problem.title}</h2>
        <p className="my-2 text-sm text-slate-300">Choose a prompt to edit before sending. Your editor code stays private.</p>
        <div className="flex flex-wrap gap-2">{["Give one hint without solving it", "Suggest two edge cases", "Explain the target complexity"].map(goal =>
          <button key={goal} type="button" className="min-h-11 rounded-xl bg-sky-200 px-4 py-2 text-sm font-semibold text-slate-950"
            onClick={() => { setInput(goal + " for " + problem.title + ". " + problem.statement); document.getElementById("coach-input")?.focus(); }}>{goal}</button>)}</div>
      </section>}
      <div className="grid gap-6 lg:grid-cols-4">
        {/* Left Panel: Quick Topics */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-white/10 bg-slate-900/40 p-4 backdrop-blur-xl space-y-2">
            <h3 className="text-sm font-bold text-slate-300 flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-yellow-400" /> Quick Topics
            </h3>
            {QUICK_TOPICS.map((topic) => (
              <button
                key={topic.label}
                onClick={() => sendMessage(topic.prompt)}
                className="w-full flex items-center gap-2.5 rounded-xl border border-white/5 bg-slate-800/50 px-3 py-2.5 text-left text-sm font-medium text-slate-300 hover:bg-slate-700/60 hover:text-white transition"
              >
                <span className="text-base">{topic.icon}</span>
                <span className="flex-1">{topic.label}</span>
                <ChevronRight className="h-3.5 w-3.5 flex-shrink-0 text-slate-500" />
              </button>
            ))}
          </div>

          <div className="rounded-2xl border border-white/10 bg-slate-900/40 p-4 backdrop-blur-xl space-y-2">
            <h3 className="text-sm font-bold text-slate-300 flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-cyan-400" /> Try Asking...
            </h3>
            {STARTER_PROMPTS.map((p) => (
              <button
                key={p}
                onClick={() => sendMessage(p)}
                className="w-full rounded-lg bg-white/5 px-3 py-2 text-left text-xs text-slate-400 hover:bg-white/10 hover:text-slate-200 transition"
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {/* Right Panel: Chat Window */}
        <div className="lg:col-span-3 flex flex-col rounded-3xl border border-white/10 bg-slate-900/40 backdrop-blur-xl overflow-hidden" style={{ height: "75vh" }}>
          {/* Chat Header */}
          <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 shadow-lg shadow-violet-500/20">
                <Bot className="h-5 w-5 text-white" />
              </div>
              <div>
                <p className="font-bold text-white text-sm">Qubira Coach</p>
                <p className="text-xs text-slate-500">AI when available · Guided lessons otherwise</p>
              </div>
            </div>
            <button
              onClick={() => {active.current?.abort(); active.current = null; setRetry(""); setInput(""); setLoading(false); setMessages([{ role: "coach", content: "Session cleared! Ready for a fresh start. What would you like to learn?" }]); }}
              className="flex items-center gap-1.5 rounded-lg bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-400 hover:bg-white/10 hover:text-white transition"
            >
              <RefreshCw className="h-3.5 w-3.5" /> New Session
            </button>
          </div>

          {/* Messages */}
          <div ref={pane} role="log" aria-label="Coach messages" className="min-h-0 flex-1 overflow-y-auto px-4 py-4 space-y-4">
            {messages.map((msg, i) => (
              <div key={i} className={`flex gap-3 ${msg.role === "user" ? "flex-row-reverse" : ""}`}>
                {msg.role === "coach" && (
                  <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 mt-0.5">
                    <Bot className="h-4 w-4 text-white" />
                  </div>
                )}
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === "coach"
                      ? "bg-slate-800/80 text-slate-200 rounded-tl-none"
                      : "bg-gradient-to-br from-violet-600 to-indigo-600 text-white rounded-tr-none shadow-lg shadow-violet-500/20"
                  }`}
                >
                  {msg.source && <p className="mb-2 text-xs font-semibold text-[var(--accent-strong)]">{msg.source}</p>}
                  <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex gap-3">
                <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600">
                  <Bot className="h-4 w-4 text-white" />
                </div>
                <div className="rounded-2xl rounded-tl-none bg-slate-800/80 px-4 py-3">
                  <div className="flex gap-1">
                    <div className="h-2 w-2 rounded-full bg-slate-500 animate-bounce" style={{ animationDelay: "0ms" }} />
                    <div className="h-2 w-2 rounded-full bg-slate-500 animate-bounce" style={{ animationDelay: "150ms" }} />
                    <div className="h-2 w-2 rounded-full bg-slate-500 animate-bounce" style={{ animationDelay: "300ms" }} />
                  </div>
                </div>
              </div>
            )}
          </div>

          {retry && <button type="button" className="min-h-11 text-sky-200 underline" onClick={() => sendMessage(retry)}>Retry last question</button>}
          {/* Input */}
          <div className="border-t border-white/10 px-4 py-4">
            <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-slate-800/60 px-4 py-2.5">
              <Sparkles className="h-4 w-4 flex-shrink-0 text-violet-400" />
              <textarea id="coach-input" rows={2} aria-label="Message AI Coach"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {e.preventDefault(); void sendMessage(input);} }}
                placeholder="Ask anything — algorithms, complexity, system design..."
                className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none"
              />
              <button
                onClick={() => sendMessage(input)}
                aria-label="Send question" disabled={!input.trim() || loading}
                className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 text-white hover:opacity-90 transition disabled:opacity-30"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-center text-[10px] text-slate-600">Enter to send · Shift + Enter for a new line</p>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
