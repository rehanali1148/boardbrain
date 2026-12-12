"use client";

import React, { useEffect, useRef, useState } from "react";
import WorldRefs from "@/components/learn/WorldRefs";
import Link from "next/link";
import { ArrowLeft, Send, Sparkles, FileText } from "lucide-react";
import { subjectsOf, INTER_SUBJECTS, interLabel } from "@/lib/inter/inter";
import { askInterGuru, useInterProfile } from "@/lib/inter/useInter";
import { PhotoQuestionButton } from "@/components/learn/AiTools";

interface Source {
  text: string;
  subject: string;
  cls: number;
  type: string;
  topic: string;
  years: number[];
  answer?: string;
}
interface Msg {
  role: "user" | "guru";
  text: string;
  data?: { detected_chapter?: string; detected_subject?: string; headline?: string; explanation?: string; real_life_example?: string; board_answer?: string; formula?: string; step_tip?: string; challenge_question?: string };
  sources?: Source[];
}

const errText = (e: any) => {
  const m = String(e?.message || "");
  if (m.includes("AI_OFF")) return "The AI Guru is switched off right now. Please try again later.";
  if (m.includes("Too many")) return m;
  return "Sorry, I could not answer just now. Please check your connection and try again.";
};

export default function InterGuruPage() {
  const { profile, ready } = useInterProfile();
  const [subject, setSubject] = useState<string>("");
  const [input, setInput] = useState("");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const subjects = subjectsOf(profile.group, profile.cls).length ? subjectsOf(profile.group, profile.cls) : [...INTER_SUBJECTS];

  useEffect(() => {
    if (!ready) return;
    const sp = new URLSearchParams(window.location.search);
    const s = sp.get("subject");
    if (s && (INTER_SUBJECTS as readonly string[]).includes(s)) setSubject(s);
    const q = sp.get("q");
    if (q) setInput(q);
  }, [ready]);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs]);

  const send = async () => {
    const message = input.trim();
    if (!message || busy) return;
    const history = msgs.slice(-8).map((m) => ({ role: m.role === "user" ? ("user" as const) : ("model" as const), text: m.role === "user" ? m.text : m.data?.explanation || m.text }));
    setMsgs((m) => [...m, { role: "user", text: message }]);
    setInput("");
    setBusy(true);
    try {
      const r = await askInterGuru({ message, history, class_grade: profile.cls, group: profile.group, subject: subject || undefined });
      setMsgs((m) => [...m, { role: "guru", text: r.explanation || "", data: r, sources: r.inter_sources || [] }]);
    } catch (e) {
      setMsgs((m) => [...m, { role: "guru", text: errText(e) }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="flex items-center justify-between gap-3">
        <Link href="/inter" className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" /> Inter home
        </Link>
        <span className="text-xs text-slate-400">{interLabel(profile.cls)} • {profile.group}</span>
      </div>

      <div className="bg-[#10192D] border border-slate-800 rounded-2xl p-4 space-y-2">
        <h1 className="text-lg font-bold text-white flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-brand-amber" /> AI Guru for Inter (BIEK)
        </h1>
        <p className="text-xs text-slate-400">Ask any Inter question in English or Roman Urdu. When the board asked something similar, the Guru shows the real years.</p>
        <div className="flex flex-wrap gap-1.5">
          <button onClick={() => setSubject("")} className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${!subject ? "bg-brand-amber text-slate-950 border-amber-300" : "text-slate-300 border-slate-700"}`}>
            Any subject
          </button>
          {subjects.map((s) => (
            <button key={s} onClick={() => setSubject(s)} className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${subject === s ? "bg-brand-amber text-slate-950 border-amber-300" : "text-slate-300 border-slate-700"}`}>
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {msgs.map((m, i) =>
          m.role === "user" ? (
            <div key={i} className="ml-auto max-w-[85%] bg-sky-500/15 border border-sky-500/30 rounded-2xl px-4 py-2 text-sm text-slate-100 whitespace-pre-line">
              {m.text}
            </div>
          ) : (
            <div key={i} className="max-w-[95%] bg-[#10192D] border border-slate-800 rounded-2xl p-4 space-y-2 text-sm text-slate-200">
              {m.data?.headline && <p className="font-bold text-white">{m.data.headline}</p>}
              <p className="whitespace-pre-line">{m.data?.explanation || m.text}</p>
              {m.data?.real_life_example ? (
                <p className="text-xs text-slate-200 bg-emerald-950/30 border border-emerald-800/50 rounded-xl p-2.5 whitespace-pre-line">
                  <span className="font-bold text-brand-emerald">Real-life example: </span>
                  {m.data.real_life_example}
                </p>
              ) : null}
              {m.data?.formula ? <p className="font-mono text-xs text-sky-300">{m.data.formula}</p> : null}
              {m.data?.board_answer ? (
                <div className="bg-slate-900/80 border border-slate-700 rounded-xl p-3">
                  <p className="text-[10px] font-bold text-brand-emerald uppercase tracking-wider mb-1">Board answer</p>
                  <p className="whitespace-pre-line text-slate-100">{m.data.board_answer}</p>
                </div>
              ) : null}
              {m.data?.step_tip ? <p className="text-xs text-brand-amber">Examiner tip: {m.data.step_tip}</p> : null}
              {m.data?.challenge_question ? <p className="text-xs text-slate-300">Check yourself: {m.data.challenge_question}</p> : null}
              {m.role === "guru" && m.data?.headline && (
                <WorldRefs
                  level="inter"
                  query={[m.data.detected_chapter && m.data.detected_chapter !== "General" ? m.data.detected_chapter : m.data.headline, m.data.detected_subject].filter(Boolean).join(" ")}
                />
              )}
              {m.sources && m.sources.length > 0 && (
                <div className="border-t border-slate-800 pt-2 space-y-1">
                  <p className="text-[10px] font-bold text-sky-300 uppercase tracking-wider flex items-center gap-1">
                    <FileText className="w-3 h-3" /> Asked in the Karachi Inter Board
                  </p>
                  {m.sources.map((s, k) => (
                    <p key={k} className="text-[11px] text-slate-400">
                      Class {s.cls} {s.subject} ({s.years.join(", ")}): {s.text.length > 160 ? s.text.slice(0, 157) + "…" : s.text}
                      {s.answer ? <span className="text-emerald-400"> Answer: {s.answer}</span> : null}
                    </p>
                  ))}
                </div>
              )}
            </div>
          )
        )}
        {busy && <p className="text-xs text-slate-400">The Guru is thinking…</p>}
        <div ref={end} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        className="flex gap-2 sticky bottom-20 md:bottom-4"
      >
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          rows={2}
          placeholder="e.g. Derive the expression for the energy stored in a capacitor"
          className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-100"
        />
        <PhotoQuestionButton onText={(t) => setInput(t)} />
        <button type="submit" disabled={busy || !input.trim()} className="px-4 rounded-xl bg-brand-amber text-slate-950 font-bold disabled:opacity-50" aria-label="Ask">
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
