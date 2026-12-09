"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Flame, XCircle } from "lucide-react";
import { subjectsOf, interLabel, isRightOption, type InterRecord } from "@/lib/inter/inter";
import { getInterQuestions, useInterProfile } from "@/lib/inter/useInter";
import { dueInterCards, interStreak, oldSyllabusTopics, recordInterAnswer, saveDaily, todaysDaily } from "@/lib/inter/interReview";
import { whatsappShare } from "@/components/learn/LearnCard";

const L = ["A", "B", "C", "D"] as const;
const SIZE = 10;

/** Daily 10: today's due mistakes first, then fresh BIEK MCQs from the student's group. Same streak idea as Duolingo. */
export default function InterDailyPage() {
  const { profile, ready } = useInterProfile();
  const [qs, setQs] = useState<(InterRecord & { review?: boolean })[]>([]);
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [streak, setStreak] = useState(0);
  const [doneToday, setDoneToday] = useState<{ score: number; total: number } | null>(null);

  useEffect(() => {
    if (!ready) return;
    setStreak(interStreak());
    setDoneToday(todaysDaily());
    const subjects = subjectsOf(profile.group, profile.cls);
    const due = dueInterCards().slice(0, SIZE).map((q) => ({ ...q, review: true }));
    const need = SIZE - due.length;
    if (!need || !subjects.length) {
      setQs(due);
      setLoading(false);
      return;
    }
    const per = Math.ceil(need / subjects.length) + 2;
    Promise.all(subjects.map((s) => getInterQuestions({ cls: profile.cls, subject: s, sample: per }).catch(() => [] as InterRecord[])))
      .then((lists) => {
        const fresh = lists
          .flat()
          .filter((q) => !oldSyllabusTopics(q.c, q.s).includes(q.tp) && !due.some((d) => d.id === q.id));
        for (let i = fresh.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [fresh[i], fresh[j]] = [fresh[j], fresh[i]];
        }
        setQs([...due, ...fresh.slice(0, need)]);
      })
      .finally(() => setLoading(false));
  }, [ready, profile.cls, profile.group]);

  const answered = qs.filter((q) => picked[q.id]).length;
  const correct = qs.filter((q) => picked[q.id] && isRightOption(q, picked[q.id])).length;
  const finished = qs.length > 0 && answered === qs.length;

  useEffect(() => {
    if (finished) {
      saveDaily(correct, qs.length);
      setDoneToday({ score: correct, total: qs.length });
      setStreak(interStreak());
    }
  }, [finished]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="space-y-4 max-w-3xl mx-auto">
      <div className="flex items-center justify-between gap-3">
        <Link href="/inter" className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" /> Inter home
        </Link>
        <span className="text-xs text-slate-400">
          {interLabel(profile.cls)} • {profile.group}
        </span>
      </div>

      <div className="bg-[#10192D] border border-slate-800 rounded-2xl p-4 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-white">Daily 10</h1>
          <p className="text-xs text-slate-400">Your due mistakes first, then fresh real BIEK MCQs. About 10 minutes.</p>
        </div>
        <div className="text-center shrink-0">
          <Flame className="w-6 h-6 text-brand-amber mx-auto" />
          <p className="text-xs font-bold text-amber-300">
            {streak} day{streak === 1 ? "" : "s"}
          </p>
        </div>
      </div>

      {doneToday && !finished && (
        <p className="text-xs text-emerald-300 bg-emerald-950/30 border border-emerald-800/50 rounded-xl p-3">
          Done today: {doneToday.score}/{doneToday.total}. You can do another set for extra practice.
        </p>
      )}
      {loading && <p className="text-center text-xs text-slate-400">Picking today&apos;s questions…</p>}
      {!loading && !qs.length && (
        <p className="text-center text-sm text-slate-400 bg-[#10192D] border border-slate-800 rounded-2xl p-6">
          {profile.group} questions are still being added. Try the AI Guru meanwhile.
        </p>
      )}

      {qs.map((q, i) => {
        const mine = picked[q.id];
        const right = mine ? isRightOption(q, mine) : false;
        return (
          <div key={q.id} className="bg-[#10192D] border border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between text-[10px] text-slate-400">
              <span>
                {i + 1}. {q.s} • BIEK {q.y} • {q.tp}
              </span>
              {q.review ? <span className="font-bold text-amber-300">Mistake re-test</span> : null}
            </div>
            <p dir="auto" className="bb-auto text-sm font-semibold text-slate-100 whitespace-pre-line">{q.x}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(q.o || []).map((opt, k) => {
                const letter = L[k];
                const ok = isRightOption(q, letter);
                const state = !mine ? "" : ok ? "border-emerald-500 bg-emerald-500/10" : mine === letter ? "border-rose-500 bg-rose-500/10" : "opacity-60";
                return (
                  <button
                    key={k}
                    disabled={!!mine}
                    onClick={() => {
                      setPicked((p) => ({ ...p, [q.id]: letter }));
                      recordInterAnswer(q, ok);
                    }}
                    className={`text-left px-3 py-2 rounded-xl border border-slate-700 text-sm text-slate-200 flex items-start gap-2 ${state} ${!mine ? "hover:border-sky-500" : ""}`}
                  >
                    <span className="font-bold text-sky-400">{letter}</span>
                    <span dir="auto" className="bb-auto whitespace-pre-line">{opt}</span>
                  </button>
                );
              })}
            </div>
            {mine && (
              <div className={`text-xs flex items-start gap-1.5 ${right ? "text-emerald-300" : "text-rose-300"}`}>
                {right ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <XCircle className="w-4 h-4 shrink-0" />}
                <span>
                  {right ? "Correct!" : `Correct answer: ${q.a}) ${q.o?.[L.indexOf(q.a as any)]}. It will come back tomorrow.`}
                  {q.n ? <span className="block text-slate-400 mt-1">Note: {q.n}</span> : null}
                  {q.w ? (
                    <span className="block text-slate-200 mt-1">
                      <b className="text-sky-300">Why: </b>
                      {q.w}
                      <span className="block text-[10px] text-slate-500">AI-written explanation, being checked by teachers.</span>
                    </span>
                  ) : null}
                  {!right && (
                    <Link
                      href={`/inter/guru?subject=${encodeURIComponent(q.s)}&q=${encodeURIComponent(`Explain simply why the answer to this BIEK MCQ is (${q.a}) ${q.o?.[L.indexOf(q.a as any)] || ""}: ${q.x}`.slice(0, 450))}`}
                      className="block font-bold text-sky-300 hover:text-white mt-1"
                    >
                      Ask the AI Guru why →
                    </Link>
                  )}
                </span>
              </div>
            )}
          </div>
        );
      })}

      {finished && (
        <div className="bg-[#10192D] border border-emerald-700/60 rounded-2xl p-4 space-y-2 text-center">
          <p className="text-lg font-black text-white">
            {correct} / {qs.length} today
          </p>
          <p className="text-xs text-slate-300">
            Streak: {streak} day{streak === 1 ? "" : "s"}. Come back tomorrow to keep it going; your mistakes will be waiting.
          </p>
          <a
            href={whatsappShare(`I scored ${correct}/${qs.length} on today's BIEK Daily 10 on BoardBrain (${streak}-day streak). Can you beat me?`)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
          >
            Share on WhatsApp
          </a>
        </div>
      )}
    </div>
  );
}
