"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Eye, MessageSquareHeart } from "lucide-react";
import { subjectsOf, interLabel, type InterMetaSubject, type InterRecord } from "@/lib/inter/inter";
import { getInterMeta, getInterQuestions, useInterProfile } from "@/lib/inter/useInter";
import { MarkMyAnswer } from "@/components/learn/AiTools";

const L = ["A", "B", "C", "D"] as const;
const SECTION = { A: "Section A: Multiple Choice Questions", B: "Section B: Short-Answer Questions", C: "Section C: Detailed-Answer Questions" } as Record<string, string>;

export default function InterPastPapersPage() {
  const { profile, ready } = useInterProfile();
  const groupSubjects = subjectsOf(profile.group, profile.cls);
  const [meta, setMeta] = useState<InterMetaSubject[]>([]);
  const [subject, setSubject] = useState("");
  const [year, setYear] = useState<number | 0>(0);
  const [qs, setQs] = useState<InterRecord[]>([]);
  const [shown, setShown] = useState<Record<string, boolean>>({});

  useEffect(() => {
    getInterMeta().then(setMeta).catch(() => setMeta([]));
  }, []);
  useEffect(() => {
    if (ready && !subject) setSubject(groupSubjects[0] || "");
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

  const years = useMemo(() => meta.find((m) => m.subject === subject && m.cls === profile.cls)?.years || [], [meta, subject, profile.cls]);
  useEffect(() => {
    setYear(years[0] || 0);
  }, [years]);

  useEffect(() => {
    if (!subject || !year) {
      setQs([]);
      return;
    }
    getInterQuestions({ cls: profile.cls, subject, year, limit: 1000 }).then(setQs).catch(() => setQs([]));
    setShown({});
  }, [subject, year, profile.cls]);

  // One block per paper printed that year (e.g. 2025 Pre-Engineering & Pre-Medical vs Science General), then by section
  const papers = useMemo(() => {
    const groups = Array.from(new Set(qs.map((q) => q.g)));
    return groups.map((g) => ({ group: g, sections: ["A", "B", "C"].map((s) => ({ s, items: qs.filter((q) => q.g === g && q.sec === s) })).filter((x) => x.items.length) }));
  }, [qs]);

  if (ready && !groupSubjects.length) {
    return (
      <div className="space-y-5 max-w-3xl mx-auto">
        <Link href="/inter" className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" /> Inter home
        </Link>
        <p className="text-sm text-slate-300 bg-[#10192D] border border-slate-800 rounded-2xl p-6 text-center">
          {profile.group} past papers are being typed from the real BIEK papers and will appear here soon.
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
        <span className="text-xs text-slate-400">{interLabel(profile.cls)}</span>
      </div>

      <div className="bg-[#10192D] border border-slate-800 rounded-2xl p-4 space-y-3">
        <h1 className="text-lg font-bold text-white">BIEK Past Papers</h1>
        <p className="text-xs text-slate-400">
          Typed from the real Karachi Inter Board annual papers. MCQ answers were worked out by BoardBrain, not copied from the scans (many scans mark the wrong option).
        </p>
        <div className="flex flex-wrap gap-1.5">
          {groupSubjects.map((s) => (
            <button
              key={s}
              onClick={() => setSubject(s)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${subject === s ? "bg-sky-400 text-slate-950 border-sky-300" : "text-slate-300 border-slate-700 hover:border-sky-500"}`}
            >
              {s}
            </button>
          ))}
        </div>
        {years.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {years.map((y) => (
              <button
                key={y}
                onClick={() => setYear(y)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${year === y ? "bg-brand-amber text-slate-950 border-amber-300" : "text-slate-300 border-slate-700"}`}
              >
                {y}
              </button>
            ))}
          </div>
        )}
      </div>

      {subject && !years.length && (
        <p className="text-center text-sm text-slate-400 bg-[#10192D] border border-slate-800 rounded-2xl p-6">
          {subject} papers for {interLabel(profile.cls)} are still being typed. Please check back soon.
        </p>
      )}

      {papers.map((p) => (
        <div key={p.group} className="space-y-3">
          <h2 className="text-sm font-bold text-brand-amber">
            {subject} {year} • {interLabel(profile.cls)} • {p.group}
          </h2>
          {p.sections.map(({ s, items }) => (
            <div key={s} className="bg-[#10192D] border border-slate-800 rounded-2xl p-4 space-y-3">
              <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">{SECTION[s] || `Section ${s}`}</h3>
              {items.map((q) => (
                <div key={q.id} className="border-t border-slate-800 pt-3 first:border-0 first:pt-0 space-y-2">
                  <p dir="auto" className="bb-auto text-sm text-slate-100 whitespace-pre-line">
                    <span className="font-bold text-sky-400 mx-1.5">({q.q})</span>
                    {q.x}
                    {q.m ? <span className="text-[10px] text-slate-500 ml-1.5">[{q.m} marks]</span> : null}
                  </p>
                  {q.o && (
                    <ol className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-xs text-slate-300">
                      {q.o.map((o, k) => (
                        <li key={k} className={shown[q.id] && L[k] === q.a ? "text-emerald-300 font-bold" : ""}>
                          {L[k]}) {o}
                        </li>
                      ))}
                    </ol>
                  )}
                  <div className="flex flex-wrap gap-3 text-[11px]">
                    {q.t === "mcq" && (
                      <button onClick={() => setShown((x) => ({ ...x, [q.id]: !x[q.id] }))} className="text-emerald-400 inline-flex items-center gap-1">
                        <Eye className="w-3.5 h-3.5" /> {shown[q.id] ? "Hide answer" : "Show answer"}
                      </button>
                    )}
                    <Link rel="nofollow" href={`/inter/guru?q=${encodeURIComponent(q.x.slice(0, 600))}&subject=${encodeURIComponent(q.s)}`} className="text-brand-amber inline-flex items-center gap-1">
                      <MessageSquareHeart className="w-3.5 h-3.5" /> Ask the AI Guru
                    </Link>
                  </div>
                  {q.t !== "mcq" && <MarkMyAnswer question={q.x} marks={q.m} level="inter" />}
                  {shown[q.id] && (
                    <p className="text-xs text-emerald-300">
                      {q.a ? `Answer: ${q.a}) ${q.o?.[L.indexOf(q.a as any)]}` : "Answer not confirmed yet."}
                      {q.n ? <span className="block text-slate-400 mt-0.5">Note: {q.n}</span> : null}
                    </p>
                  )}
                  {!shown[q.id] && q.t !== "mcq" && q.n ? <p className="text-[11px] text-slate-500">Note: {q.n}</p> : null}
                </div>
              ))}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
