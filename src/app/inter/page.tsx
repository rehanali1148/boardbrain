"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { GraduationCap, Target, FileText, MessageSquareHeart, BookOpen, Info, Flame } from "lucide-react";
import { dueInterCards, interStreak, todaysDaily } from "@/lib/inter/interReview";
import { subjectsOf, INTER_GROUPS, interLabel, type InterMetaSubject } from "@/lib/inter/inter";
import { getInterMeta, useInterProfile, setLevel } from "@/lib/inter/useInter";
import { getMe, firstName } from "@/lib/me";

export default function InterHomePage() {
  const { profile, update, ready } = useInterProfile();
  const [meta, setMeta] = useState<InterMetaSubject[]>([]);
  const [hello, setHello] = useState("");
  const [daily, setDaily] = useState<{ streak: number; due: number; done: boolean }>({ streak: 0, due: 0, done: false });

  useEffect(() => {
    setLevel("inter");
    setHello(firstName(getMe()?.name));
    getInterMeta().then(setMeta).catch(() => setMeta([]));
    setDaily({ streak: interStreak(), due: dueInterCards().length, done: !!todaysDaily() });
  }, []);

  const subjects = subjectsOf(profile.group, profile.cls);
  const stat = (s: string) => meta.find((m) => m.subject === s && m.cls === profile.cls);

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <a href={"/learn?board=BIEK&grade="+profile.cls} className="block rounded-xl bg-emerald-950 border border-emerald-600 p-4 text-emerald-100"><b>Explore a topic →</b> · Urdu &amp; English videos, interactive charts and quick checks</a>
      <div className="rounded-2xl bg-gradient-to-br from-[#10192D] via-[#1E293B] to-[#0B1120] border border-slate-800 p-5 md:p-6 shadow-xl space-y-4">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-sky-500/15 text-sky-300 text-xs font-semibold border border-sky-500/30">
          <GraduationCap className="w-3.5 h-3.5" />
          <span>Inter • Karachi Board (BIEK)</span>
        </div>
        {hello && (
          <p className="text-sm text-slate-200">
            Assalam-o-Alaikum, <span className="font-bold text-brand-amber">{hello}</span>!
          </p>
        )}
        <h1 className="text-xl md:text-2xl font-bold text-white tracking-tight">Inter Board Prep: Class XI &amp; XII</h1>
        <p className="text-xs md:text-sm text-slate-300">
          Real BIEK past papers with worked-out answers, chapter-wise MCQ practice and an AI Guru for Inter students.
        </p>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Class">
          {([11, 12] as const).map((c) => (
            <button
              key={c}
              onClick={() => update({ cls: c })}
              aria-pressed={profile.cls === c}
              className={`px-4 py-2 rounded-xl text-sm font-bold border transition-all ${
                profile.cls === c ? "bg-sky-400 text-slate-950 border-sky-300" : "bg-slate-900/80 text-slate-200 border-slate-700 hover:border-sky-500"
              }`}
            >
              {interLabel(c)}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Group">
          {INTER_GROUPS.map((g) => (
            <button
              key={g}
              onClick={() => update({ group: g })}
              aria-pressed={profile.group === g}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                profile.group === g ? "bg-brand-emerald text-slate-950 border-emerald-300" : "bg-slate-900/80 text-slate-300 border-slate-700 hover:border-brand-emerald"
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      {ready && subjects.length === 0 && (
        <div className="bg-[#10192D] border border-amber-700/50 rounded-2xl p-4 text-sm text-slate-200 flex gap-3">
          <Info className="w-5 h-5 text-brand-amber shrink-0" />
          <p>{profile.group} questions are being added from the real BIEK past papers. Meanwhile you can ask the AI Guru about any subject.</p>
        </div>
      )}

      {ready && profile.group === "Commerce" && subjects.length > 0 && (
        <div className="bg-[#10192D] border border-amber-700/50 rounded-2xl p-4 text-sm text-slate-200 flex gap-3">
          <Info className="w-5 h-5 text-brand-amber shrink-0" />
          <p>Principles of Commerce, Banking and Statistics are still being added. Ask the AI Guru about them meanwhile.</p>
        </div>
      )}

      {subjects.length > 0 && (
        <div className="bg-[#10192D] border border-slate-800 rounded-2xl p-4 space-y-3">
          <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
            <Target className="w-4 h-4 text-brand-emerald" />
            <span>Practice by subject</span>
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
            {subjects.map((s) => {
              const m = stat(s);
              return (
                <Link
                  key={s}
                  href={`/inter/practice?subject=${encodeURIComponent(s)}`}
                  className="px-3 py-3 rounded-xl bg-slate-900/80 border border-slate-700 hover:border-brand-emerald hover:bg-brand-emerald/10 text-center transition-all"
                >
                  <span className="block text-sm font-bold text-slate-100">{s}</span>
                  <span className="block text-[10px] text-slate-400 mt-0.5">
                    {m ? `${m.mcqs} MCQs • ${m.years.length} years` : "being added"}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {subjects.length > 0 && (
        <Link
          href="/inter/daily"
          className="flex items-center gap-3 p-4 rounded-2xl bg-gradient-to-r from-amber-950/60 to-[#10192D] border border-amber-700/60 hover:border-brand-amber"
        >
          <Flame className="w-8 h-8 text-brand-amber shrink-0" />
          <div className="flex-1">
            <p className="text-sm font-bold text-white">{daily.done ? "Daily 10 done today ✓" : "Today's Daily 10"}</p>
            <p className="text-xs text-slate-300">
              {daily.streak} day streak
              {daily.due ? ` • ${daily.due} mistake${daily.due === 1 ? "" : "s"} due for re-test` : ""} • 10 real BIEK MCQs, about 10 minutes
            </p>
          </div>
        </Link>
      )}

      {subjects.length > 0 && (
        <Link
          href="/inter/plan"
          className="flex items-center gap-3 p-4 rounded-2xl bg-gradient-to-r from-sky-950/60 to-[#10192D] border border-sky-800/60 hover:border-sky-500"
        >
          <Flame className="w-8 h-8 text-sky-400 shrink-0" />
          <div className="flex-1">
            <p className="text-sm font-bold text-white">Do-Raha study plan</p>
            <p className="text-xs text-slate-300">Board exam + entry test (MDCAT, ECAT, NET, FAST, IBA) on one plan: today&apos;s chapters, ranked by BIEK frequency and your scores.</p>
          </div>
        </Link>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Link href="/inter/practice" className="p-4 rounded-2xl bg-[#10192D] border border-slate-800 hover:border-brand-emerald space-y-1">
          <Target className="w-6 h-6 text-brand-emerald" />
          <p className="text-sm font-bold text-white">MCQ Practice</p>
          <p className="text-xs text-slate-400">Chapter-wise, from real BIEK papers, with checked answers.</p>
        </Link>
        <Link href="/inter/past-papers" className="p-4 rounded-2xl bg-[#10192D] border border-slate-800 hover:border-sky-500 space-y-1">
          <FileText className="w-6 h-6 text-sky-400" />
          <p className="text-sm font-bold text-white">Past Papers</p>
          <p className="text-xs text-slate-400">Every year, Section A, B and C, as the board set them.</p>
        </Link>
        <Link href="/inter/guru" className="p-4 rounded-2xl bg-[#10192D] border border-slate-800 hover:border-brand-amber space-y-1">
          <MessageSquareHeart className="w-6 h-6 text-brand-amber" />
          <p className="text-sm font-bold text-white">AI Guru (Inter)</p>
          <p className="text-xs text-slate-400">Ask in English or Roman Urdu; it shows when the board asked it.</p>
        </Link>
      </div>

      <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
        <BookOpen className="w-3.5 h-3.5" />
        Doing Matric (Class 9-10)?{" "}
        <Link href="/student" onClick={() => setLevel("matric")} className="text-sky-400 underline">
          Switch to Matric
        </Link>
      </p>
    </div>
  );
}
