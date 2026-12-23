"use client";

import { useState } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import api from "@/services/api";
import { Bot, Send, Sparkles, Code2, Lightbulb, BookOpen, ChevronRight, RefreshCw } from "lucide-react";
import { MobileCard, MobilePageHeader } from "@/components/mobile/MobileComponents";

interface Message {
  role: "user" | "coach";
  content: string;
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
      content: "👋 Welcome to your AI Coaching session! I'm your personal mentor for algorithmic thinking, system design, and interview prep. Ask me anything — or pick a topic below to get started!",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const sendMessage = async (text: string) => {
    if (!text.trim() || loading) return;

    const userMsg: Message = { role: "user", content: text };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const res = await api.post("/coach/chat", { message: text });
      const reply = res.data?.reply || res.data?.message;
      if (typeof reply !== "string" || !reply.trim()) {
        throw new Error("The AI Coach returned an empty response.");
      }
      setMessages((prev) => [...prev, { role: "coach", content: reply }]);
    } catch (error: any) {
      const detail = error?.response?.data?.detail;
      const unavailable = typeof detail === "string" ? detail : "AI Coach is unavailable right now. Please try again later.";
      setMessages((prev) => [...prev, { role: "coach", content: unavailable }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="mb-6 hidden lg:block">
        <h1 className="text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-teal-300 to-violet-500 tracking-tight">
          🤖 AI Coach
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Your personal mentor for algorithms, system design, and interview mastery.
        </p>
      </div>

      <div className="lg:hidden">
        <MobilePageHeader eyebrow="Personal mentor" title="AI Coach" description="Ask for guidance, feedback, or a focused next step." />
        <div className="-mx-3 mt-4 overflow-x-auto px-3 pb-2">
          <div className="flex w-max gap-2">
            {QUICK_TOPICS.slice(0, 5).map((topic) => (
              <button
                key={topic.label}
                type="button"
                onClick={() => void sendMessage(topic.prompt)}
                className="min-h-11 rounded-full border border-[var(--border-default)] bg-[var(--surface-card)] px-3 text-xs font-bold text-[var(--text-secondary)] active:scale-[0.98]"
              >
                {topic.icon} {topic.label}
              </button>
            ))}
          </div>
        </div>
        <MobileCard className="mt-2 flex h-[calc(100dvh-17rem)] min-h-[28rem] flex-col p-0">
          <div className="flex min-h-14 items-center justify-between border-b border-[var(--border-subtle)] px-4">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--accent)]/15 text-[var(--accent-strong)]"><Bot size={17} /></span>
              <div>
                <p className="text-xs font-black text-[var(--text-primary)]">BattleAI Coach</p>
                <p className="text-[10px] text-[var(--text-muted)]">{loading ? "Thinking…" : "Ready"}</p>
              </div>
            </div>
            <button type="button" onClick={() => setMessages([{ role: "coach", content: "Session cleared! Ready for a fresh start. What would you like to learn?" }])} aria-label="Start new coach session" className="grid h-10 w-10 place-items-center rounded-xl border border-[var(--border-default)] text-[var(--text-secondary)]">
              <RefreshCw size={15} />
            </button>
          </div>
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-4">
            {messages.map((msg, index) => (
              <div key={index} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[86%] rounded-2xl px-3.5 py-3 text-[13px] leading-relaxed ${msg.role === "coach" ? "rounded-tl-md border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--text-primary)]" : "rounded-tr-md bg-[var(--accent)] text-[var(--text-on-accent)]"}`}>
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                </div>
              </div>
            ))}
            {loading ? <div className="w-fit rounded-2xl rounded-tl-md border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-4 py-3 text-xs text-[var(--text-muted)]">Thinking…</div> : null}
          </div>
          <div className="border-t border-[var(--border-subtle)] p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
            <div className="flex items-end gap-2 rounded-2xl border border-[var(--border-default)] bg-[var(--surface-elevated)] p-2">
              <textarea value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void sendMessage(input); } }} rows={1} placeholder="Ask your coach…" className="min-h-11 flex-1 resize-none bg-transparent px-2 py-2.5 text-[13px] text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]" />
              <button type="button" onClick={() => void sendMessage(input)} disabled={!input.trim() || loading} aria-label="Send message" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[var(--accent)] text-[var(--text-on-accent)] disabled:opacity-40">
                <Send size={17} />
              </button>
            </div>
          </div>
        </MobileCard>
      </div>

      <div className="hidden gap-6 lg:grid lg:grid-cols-4">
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
                <p className="font-bold text-white text-sm">BattleAI Coach</p>
                <p className="text-xs text-slate-500">AI responses require a configured provider</p>
              </div>
            </div>
            <button
              onClick={() => setMessages([{ role: "coach", content: "Session cleared! Ready for a fresh start. What would you like to learn?" }])}
              className="flex items-center gap-1.5 rounded-lg bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-400 hover:bg-white/10 hover:text-white transition"
            >
              <RefreshCw className="h-3.5 w-3.5" /> New Session
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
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
                  <p className="whitespace-pre-wrap">{msg.content}</p>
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

          {/* Input */}
          <div className="border-t border-white/10 px-4 py-4">
            <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-slate-800/60 px-4 py-2.5">
              <Sparkles className="h-4 w-4 flex-shrink-0 text-violet-400" />
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && sendMessage(input)}
                placeholder="Ask anything — algorithms, complexity, system design..."
                className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none"
              />
              <button
                onClick={() => sendMessage(input)}
                disabled={!input.trim() || loading}
                className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 text-white hover:opacity-90 transition disabled:opacity-30"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-center text-[10px] text-slate-600">Press Enter to send</p>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
