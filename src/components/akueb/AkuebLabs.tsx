"use client";

import React, { useMemo, useState } from "react";
import { FlaskConical, Sparkles } from "lucide-react";
import { AKUEB_PRACTICALS } from "@/lib/akuebPracticals";
import { useAuth } from "@/lib/authContext";

/** AKU-EB Paper III: the official practical activities, with an AI Guru drill for each. */
export default function AkuebLabs() {
  const { user } = useAuth();
  const subjects = useMemo(() => Array.from(new Set(AKUEB_PRACTICALS.map((p) => p.subject))), []);
  const [subject, setSubject] = useState<string>("Physics");
  const [grade, setGrade] = useState<number>(user?.class_grade === 9 ? 9 : 10);
  const list = AKUEB_PRACTICALS.filter((p) => p.subject === subject && p.grade === grade);
  const topics = Array.from(new Set(list.map((p) => p.topic)));

  const drill = (activity: string) =>
    `/student/ustad?q=${encodeURIComponent(
      `Prepare me for the AKU-EB Paper III practical (Class ${grade} ${subject}): "${activity}". ` +
        "Give the method in steps, the precautions, what the examiner watches for, and 3 short questions like the Stage II and III tasks, with answers."
    )}`;

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <div className="border-b border-slate-800 pb-4">
        <h1 className="text-xl font-bold text-white flex items-center gap-2">
          <FlaskConical className="w-5 h-5 text-brand-emerald" />
          <span>AKU-EB Practicals (Paper III)</span>
        </h1>
        <p className="text-xs text-slate-400 mt-0.5">
          The official list of practical activities from AKU-EB&apos;s 2025 syllabus. Paper III is set only from this list.
        </p>
      </div>

      <div className="bg-violet-950/40 border border-violet-700/50 rounded-2xl p-4 text-xs text-violet-100 space-y-1">
        <p className="font-bold text-violet-300">How Paper III works (10 marks, 40 minutes)</p>
        <p>
          You do one practical in front of the examiner in three stages: Stage I, set up and perform (examiner watches); Stage II and III, short written
          tasks such as a precaution, a reading, a diagram or a reason. 2 marks come from your practical journal, signed by your teacher, so keep it complete.
        </p>
      </div>

      <div className="bg-[#10192D] border border-slate-800 rounded-2xl p-4 flex flex-wrap gap-2 items-center text-xs">
        <span className="text-slate-400 font-semibold">Class:</span>
        {[9, 10].map((g) => (
          <button key={g} onClick={() => setGrade(g)}
            className={`px-3 py-1 rounded-lg font-bold ${grade === g ? "bg-brand-emerald text-slate-950" : "bg-slate-900 text-slate-300 border border-slate-700"}`}>
            Class {g}
          </button>
        ))}
        <span className="text-slate-400 font-semibold ml-3">Subject:</span>
        {subjects.map((s) => (
          <button key={s} onClick={() => setSubject(s)}
            className={`px-3 py-1 rounded-lg font-bold ${subject === s ? "bg-brand-sky text-slate-950" : "bg-slate-900 text-slate-300 border border-slate-700"}`}>
            {s}
          </button>
        ))}
      </div>

      {topics.map((t) => (
        <div key={t} className="bg-[#10192D] border border-slate-800 rounded-2xl p-4 space-y-3">
          <h2 className="text-sm font-bold text-white">Topic: {t}</h2>
          {list.filter((p) => p.topic === t).map((p) => (
            <div key={`${p.no}-${p.activity.slice(0, 20)}`} className="border-t border-slate-800 pt-3 first:border-0 first:pt-0 space-y-1.5">
              <p className="text-sm text-slate-100"><span className="font-mono text-amber-300 mr-1">{p.no}.</span>{p.activity}</p>
              {p.apparatus && <p className="text-[11px] text-slate-400"><span className="font-semibold text-slate-300">Apparatus/ materials:</span> {p.apparatus}</p>}
              <a href={drill(p.activity)} className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 text-white text-[11px] font-bold hover:bg-slate-700">
                <Sparkles className="w-3 h-3" /> Practise this practical with the AI Guru
              </a>
            </div>
          ))}
        </div>
      ))}
      {list.length === 0 && <p className="text-xs text-slate-400">No practical activities listed for this class and subject.</p>}
    </div>
  );
}
