"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, XCircle, RotateCcw, Shuffle } from "lucide-react";
import { subjectsOf, INTER_SUBJECTS, csOptionOf, interLabel, isRightOption, type CsOption, type InterMetaSubject, type InterRecord } from "@/lib/inter/inter";
import { getInterMeta, getInterQuestions, useInterProfile } from "@/lib/inter/useInter";
import { dueInterCards, mergeInterRepeats, oldSyllabusTopics, recordInterAnswer } from "@/lib/inter/interReview";
import LearnCard from "@/components/learn/LearnCard";

const L = ["A", "B", "C", "D"] as const;
const ROUND = 10;

function shuffle<T>(a: T[]) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

export default function InterPracticePage() {
  const { profile, ready } = useInterProfile();
  const groupSubjects = subjectsOf(profile.group, profile.cls);
  const [subject, setSubject] = useState<string>("");
  const [topic, setTopic] = useState<string>("");
  const [meta, setMeta] = useState<InterMetaSubject[]>([]);
  const [pool, setPool] = useState<(InterRecord & { years: number[] })[]>([]);
  const [round, setRound] = useState<(InterRecord & { years: number[] })[]>([]);
  const [hideOld, setHideOld] = useState(true);
  const [due, setDue] = useState(0);
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [csOpt, setCsOpt] = useState<CsOption | "">("");
  const urlTopicUsed = useRef(false);

  useEffect(() => {
    getInterMeta().then(setMeta).catch(() => setMeta([]));
  }, []);

  // Subject from the dashboard link (?subject=Chemistry), else the group's first subject
  useEffect(() => {
    if (!ready) return;
    const wanted = new URLSearchParams(window.location.search).get("subject");
    setSubject(wanted && (INTER_SUBJECTS as readonly string[]).includes(wanted) ? wanted : groupSubjects[0] || "");
    try {
      const o = localStorage.getItem("boardbrain_cs_option");
      if (o === "C" || o === "VB") setCsOpt(o);
    } catch {
      /* storage blocked */
    }
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!subject) return;
    setLoading(true);
    getInterQuestions({ cls: profile.cls, subject, type: "mcq", limit: 1000 })
      .then((qs) => {
        setPool(mergeInterRepeats(qs.filter((q) => q.a && q.o)));
        // The Do-Raha planner opens this page as ?subject=Physics&topic=Kinematics (used once, on the first load)
        const url = new URLSearchParams(window.location.search);
        if (!urlTopicUsed.current && url.get("subject") === subject && url.get("topic")) setTopic(url.get("topic")!);
        urlTopicUsed.current = true;
      })
      .catch(() => setPool([]))
      .finally(() => setLoading(false));
    setTopic("");
  }, [subject, profile.cls]);

  // Chapters BIEK stopped asking after the 2024 syllabus change are hidden unless the student wants them
  const oldTopics = useMemo(() => oldSyllabusTopics(profile.cls, subject), [profile.cls, subject]);
  const topics = useMemo(
    () => meta.find((m) => m.subject === subject && m.cls === profile.cls)?.topics.filter((t) => t.mcqs > 0 && !(hideOld && oldTopics.includes(t.name))) || [],
    [meta, subject, profile.cls, hideOld, oldTopics]
  );
  useEffect(() => setDue(dueInterCards().length), [round]);
  // Class XII Computer Science: a student sits either C or Visual Basic, so drill only the option they chose
  const showCsOpt = subject === "Computer Science" && profile.cls === 12;
  const optPool = useMemo(
    () =>
      pool
        .filter((q) => !(hideOld && oldTopics.includes(q.tp)))
        .filter((q) => { const o = showCsOpt && csOpt ? csOptionOf(q.g) : null; return !o || o === csOpt; }),
    [pool, showCsOpt, csOpt, hideOld, oldTopics]
  );
  const filtered = useMemo(() => (topic ? optPool.filter((q) => q.tp === topic) : optPool), [optPool, topic]);
  const chooseCs = (o: CsOption | "") => {
    setCsOpt(o);
    try {
      localStorage.setItem("boardbrain_cs_option", o);
    } catch {
      /* storage blocked */
    }
  };

  const newRound = () => {
    setRound(shuffle(filtered).slice(0, ROUND));
    setPicked({});
  };
  useEffect(newRound, [filtered]); // eslint-disable-line react-hooks/exhaustive-deps

  const answered = round.filter((q) => picked[q.id]).length;
  const correct = round.filter((q) => picked[q.id] && isRightOption(q, picked[q.id])).length;

  if (ready && !groupSubjects.length) {
    return (
      <div className="space-y-5 max-w-3xl mx-auto">
        <Link href="/inter" className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" /> Inter home
        </Link>
        <p className="text-sm text-slate-300 bg-[#10192D] border border-slate-800 rounded-2xl p-6 text-center">
          {profile.group} MCQs are being typed from the real BIEK papers and will appear here soon. Meanwhile, the AI Guru answers {profile.group} questions.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <div className="flex items-center justify-between gap-3">
        <Link href="/inter" className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" /> Inter home
        </Link>
        <span className="text-xs text-slate-400">{interLabel(profile.cls)} • {profile.group}</span>
      </div>

      <div className="bg-[#10192D] border border-slate-800 rounded-2xl p-4 space-y-3">
        <h1 className="text-lg font-bold text-white">BIEK MCQ Practice</h1>
        <div className="flex flex-wrap gap-1.5">
          {groupSubjects.map((s) => (
            <button
              key={s}
              onClick={() => setSubject(s)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${subject === s ? "bg-brand-emerald text-slate-950 border-emerald-300" : "text-slate-300 border-slate-700 hover:border-brand-emerald"}`}
            >
              {s}
            </button>
          ))}
        </div>
        <select
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100"
          aria-label="Chapter"
        >
          <option value="">All chapters ({optPool.length} MCQs)</option>
          {topics.map((t) => (
            <option key={t.name} value={t.name}>
              {t.name} ({t.mcqs})
            </option>
          ))}
        </select>
        {oldTopics.length > 0 && (
          <label className="flex items-start gap-2 text-xs text-slate-300">
            <input type="checkbox" checked={hideOld} onChange={(e) => setHideOld(e.target.checked)} className="mt-0.5" />
            <span>
              New syllabus only: hide {oldTopics.join(", ")} (not asked by BIEK since the 2024 syllabus change{profile.cls === 12 ? "; now taught in Class XI" : ""}).
            </span>
          </label>
        )}
        {showCsOpt && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-slate-400">Your option:</span>
            {([["", "Both"], ["C", "C language"], ["VB", "Visual Basic"]] as const).map(([k, label]) => (
              <button
                key={k}
                onClick={() => chooseCs(k)}
                className={`px-2.5 py-1 rounded-lg font-bold border ${csOpt === k ? "bg-brand-amber text-slate-950 border-amber-300" : "text-slate-300 border-slate-700"}`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {due > 0 && (
        <Link href="/inter/daily" className="block p-3 rounded-xl bg-amber-500/10 border border-amber-500/50 text-xs text-amber-200 hover:bg-amber-500/20">
          <b>{due} mistake{due === 1 ? "" : "s"} due for re-test today.</b> Do them in today&apos;s Daily 10 →
        </Link>
      )}
      {topic && <LearnCard level="inter" subject={subject} chapter={topic} />}

      {loading && <p className="text-center text-xs text-slate-400">Loading BIEK questions…</p>}
      {!loading && !pool.length && subject && (
        <p className="text-center text-sm text-slate-400 bg-[#10192D] border border-slate-800 rounded-2xl p-6">
          {subject} for {interLabel(profile.cls)} is still being typed from the real papers. Please check back soon.
        </p>
      )}

      {round.map((q, i) => {
        const mine = picked[q.id];
        return (
          <div key={q.id} className="bg-[#10192D] border border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between text-[10px] text-slate-400">
              <span>
                {i + 1}. BIEK {q.years.length > 1 ? q.years.join(", ") : q.y} • {q.tp}
                {q.years.length > 1 ? <b className="text-amber-300"> • came {q.years.length} times</b> : null}
              </span>
              <span>{q.g}</span>
            </div>
            <p dir="auto" className="bb-auto text-sm font-semibold text-slate-100 whitespace-pre-line">{q.x}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(q.o || []).map((opt, k) => {
                const letter = L[k];
                const isRight = isRightOption(q, letter);
                const state = !mine ? "" : isRight ? "border-emerald-500 bg-emerald-500/10" : mine === letter ? "border-rose-500 bg-rose-500/10" : "opacity-60";
                return (
                  <button
                    key={k}
                    disabled={!!mine}
                    onClick={() => {
                      setPicked((p) => ({ ...p, [q.id]: letter }));
                      recordInterAnswer(q, isRightOption(q, letter));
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
              <div className={`text-xs flex items-start gap-1.5 ${isRightOption(q, mine) ? "text-emerald-300" : "text-rose-300"}`}>
                {isRightOption(q, mine) ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <XCircle className="w-4 h-4 shrink-0" />}
                <span>
                  {isRightOption(q, mine) ? "Correct!" : `Correct answer: ${q.a}) ${q.o?.[L.indexOf(q.a as any)]}`}
                  {q.n ? <span className="block text-slate-400 mt-1">Note: {q.n}</span> : null}
                  {q.w ? (
                    <span className="block text-slate-200 mt-1">
                      <b className="text-sky-300">Why: </b>
                      {q.w}
                      <span className="block text-[10px] text-slate-500">AI-written explanation, being checked by teachers.</span>
                    </span>
                  ) : null}
                  {!isRightOption(q, mine) && (
                    <Link
                      href={`/inter/guru?subject=${encodeURIComponent(q.s)}&q=${encodeURIComponent(`Explain simply why the answer to this BIEK MCQ is (${q.a}) ${q.o?.[L.indexOf(q.a as any)] || ""}: ${q.x}`.slice(0, 450))}`}
                      className="block font-bold text-sky-300 hover:text-white mt-1"
                    >
                      Still confused? Ask the AI Guru why →
                    </Link>
                  )}
                </span>
              </div>
            )}
          </div>
        );
      })}

      {round.length > 0 && (
        <div className="flex items-center justify-between bg-[#10192D] border border-slate-800 rounded-2xl p-4">
          <span className="text-sm text-slate-200">
            Score: <b className="text-brand-emerald">{correct}</b> / {answered} answered of {round.length}
          </span>
          <button onClick={newRound} className="px-3 py-2 rounded-xl bg-brand-emerald text-slate-950 text-xs font-bold inline-flex items-center gap-1.5">
            {answered === round.length ? <RotateCcw className="w-3.5 h-3.5" /> : <Shuffle className="w-3.5 h-3.5" />}
            New {ROUND} questions
          </button>
        </div>
      )}
    </div>
  );
}
