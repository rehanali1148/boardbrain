"use client";

import React, { useEffect, useMemo, useState } from "react";
import { FileText, Printer, RefreshCw } from "lucide-react";
import { classSubjects, interLabel, type InterClass, type InterRecord } from "@/lib/inter/inter";
import { getInterQuestions } from "@/lib/inter/useInter";
import { mergeInterRepeats, oldSyllabusTopics } from "@/lib/inter/interReview";

type Q = InterRecord & { years: number[] };
const L = ["A", "B", "C", "D"] as const;

const PRESETS: Record<string, { mcq: number; short: number; long: number; mm: number; sm: number; lm: number; mins: number }> = {
  "Class test (30 marks)": { mcq: 10, short: 4, long: 0, mm: 1, sm: 5, lm: 0, mins: 40 },
  "Monthly test (50 marks)": { mcq: 15, short: 5, long: 1, mm: 1, sm: 5, lm: 10, mins: 75 },
  "Pre-board, BIEK pattern (85 marks)": { mcq: 17, short: 9, long: 3, mm: 1, sm: 4, lm: 10, mins: 180 },
};

function rng(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
function pick<T>(list: T[], n: number, rand: () => number, avoid: Set<string>, id: (x: T) => string): T[] {
  const a = list.filter((x) => !avoid.has(id(x)));
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  // Prefer questions from different chapters so the paper covers the syllabus, not one chapter
  const out: T[] = [];
  const seen = new Map<string, number>();
  const chap = (x: any) => x.tp as string;
  for (let round = 0; out.length < n && round < 50; round++) {
    for (const x of a) {
      if (out.length >= n) break;
      if (out.includes(x)) continue;
      if ((seen.get(chap(x)) || 0) > round) continue;
      out.push(x);
      seen.set(chap(x), (seen.get(chap(x)) || 0) + 1);
    }
  }
  return out;
}

/** BIEK (Inter) test-paper generator for teachers: real past-paper questions, Row A / Row B, answer key, printable. */
export default function InterPaperPage() {
  const [school, setSchool] = useState("");
  const [cls, setCls] = useState<InterClass>(11);
  const [subject, setSubject] = useState<string>("Physics");
  const [preset, setPreset] = useState(Object.keys(PRESETS)[0]);
  const [cfg, setCfg] = useState(PRESETS[Object.keys(PRESETS)[0]]);
  const [bank, setBank] = useState<Q[]>([]);
  const [loading, setLoading] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const [newOnly, setNewOnly] = useState(true);
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9));
  const [tab, setTab] = useState<"A" | "B" | "key">("A");

  useEffect(() => {
    setLoading(true);
    setChosen([]);
    getInterQuestions({ cls, subject, limit: 1000 })
      .then((qs) => setBank(mergeInterRepeats(qs)))
      .catch(() => setBank([]))
      .finally(() => setLoading(false));
  }, [cls, subject]);

  const old = oldSyllabusTopics(cls, subject);
  const usable = useMemo(() => bank.filter((q) => !(newOnly && old.includes(q.tp)) && (!chosen.length || chosen.includes(q.tp))), [bank, newOnly, old, chosen]);
  const chapters = useMemo(() => {
    const m = new Map<string, number>();
    bank.filter((q) => !(newOnly && old.includes(q.tp))).forEach((q) => m.set(q.tp, (m.get(q.tp) || 0) + 1));
    return Array.from(m.entries()).sort((a, b) => b[1] - a[1]);
  }, [bank, newOnly, old]);

  const rows = useMemo(() => {
    // Leave out MCQs whose paper printed the same option twice (they confuse students on a printed test)
    const distinct = (o: string[]) => new Set(o.map((x) => x.replace(/\s+/g, " ").trim().toLowerCase())).size === o.length;
    const mcqs = usable.filter((q) => q.t === "mcq" && q.a && q.o && distinct(q.o));
    const shorts = usable.filter((q) => q.t === "short");
    const longs = usable.filter((q) => q.t === "long");
    const make = (r: () => number, avoid: Set<string>) => ({
      mcq: pick(mcqs, cfg.mcq, r, avoid, (x) => x.id),
      short: pick(shorts, cfg.short, r, avoid, (x) => x.id),
      long: pick(longs, cfg.long, r, avoid, (x) => x.id),
    });
    const a = make(rng(seed), new Set());
    // Row B: different MCQs where the bank allows (students sitting side by side get different papers)
    const used = new Set(a.mcq.map((q) => q.id));
    const b = make(rng(seed + 7), used.size * 2 <= mcqs.length ? used : new Set());
    return { A: a, B: b };
  }, [usable, cfg, seed]);

  const total = cfg.mcq * cfg.mm + cfg.short * cfg.sm + cfg.long * cfg.lm;
  const short = (n: number, have: number) => (have < n ? ` (only ${have} available)` : "");
  const paper = tab === "B" ? rows.B : rows.A;

  const num = (k: keyof typeof cfg) => (
    <input
      type="number"
      min={0}
      max={k.endsWith("m") ? 20 : 40}
      value={cfg[k]}
      onChange={(e) => setCfg({ ...cfg, [k]: Math.max(0, Math.min(40, Number(e.target.value) || 0)) })}
      className="w-16 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100"
    />
  );

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <div className="no-print flex items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <h1 className="text-xl font-bold text-white flex items-center gap-2">
          <FileText className="w-5 h-5 text-brand-emerald" /> Inter (BIEK) Paper Generator
        </h1>
        <button onClick={() => window.print()} className="px-4 py-2 rounded-xl bg-brand-emerald text-slate-950 text-xs font-bold inline-flex items-center gap-1.5">
          <Printer className="w-4 h-4" /> Print
        </button>
      </div>

      <div className="no-print bg-[#10192D] border border-slate-800 rounded-2xl p-4 space-y-3 text-xs text-slate-300">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="block text-slate-400 font-semibold">College / school name (printed):</span>
            <input value={school} onChange={(e) => setSchool(e.target.value.slice(0, 80))} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-100" placeholder="e.g. Govt. Degree College" />
          </label>
          <label className="space-y-1">
            <span className="block text-slate-400 font-semibold">Paper type:</span>
            <select
              value={preset}
              onChange={(e) => {
                setPreset(e.target.value);
                setCfg(PRESETS[e.target.value]);
              }}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
            >
              {Object.keys(PRESETS).map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {([11, 12] as InterClass[]).map((c) => (
            <button key={c} onClick={() => setCls(c)} className={`px-3 py-1.5 rounded-lg font-bold border ${cls === c ? "bg-brand-emerald text-slate-950 border-emerald-300" : "border-slate-700"}`}>
              {c === 11 ? "Class XI" : "Class XII"}
            </button>
          ))}
          <span className="w-2" />
          {classSubjects(cls).map((s) => (
            <button key={s} onClick={() => setSubject(s)} className={`px-3 py-1.5 rounded-lg font-bold border ${subject === s ? "bg-brand-amber text-slate-950 border-amber-300" : "border-slate-700"}`}>
              {s}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span>MCQs {num("mcq")} × {num("mm")} mark</span>
          <span>Short {num("short")} × {num("sm")}</span>
          <span>Long {num("long")} × {num("lm")}</span>
          <span>Time (min) {num("mins")}</span>
          <b className="text-white">Total: {total} marks</b>
        </div>
        {old.length > 0 && (
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={newOnly} onChange={(e) => setNewOnly(e.target.checked)} />
            New syllabus only (leave out {old.join(", ")}, not asked since 2024)
          </label>
        )}
        <details>
          <summary className="cursor-pointer font-semibold text-slate-200">Chapters covered ({chosen.length ? `${chosen.length} chosen` : "all"})</summary>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 mt-2">
            {chapters.map(([name, n]) => (
              <label key={name} className="flex items-center gap-2">
                <input type="checkbox" checked={chosen.includes(name)} onChange={() => setChosen((c) => (c.includes(name) ? c.filter((x) => x !== name) : [...c, name]))} />
                {name} <span className="text-slate-500">({n})</span>
              </label>
            ))}
          </div>
        </details>
        <div className="flex items-center gap-2">
          <button onClick={() => setSeed(Math.floor(Math.random() * 1e9))} className="px-3 py-1.5 rounded-lg border border-slate-600 font-bold inline-flex items-center gap-1.5">
            <RefreshCw className="w-3.5 h-3.5" /> New paper
          </button>
          {(["A", "B", "key"] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`px-3 py-1.5 rounded-lg font-bold border ${tab === t ? "bg-sky-500 text-slate-950 border-sky-300" : "border-slate-700"}`}>
              {t === "key" ? "Answer key" : `Row ${t}`}
            </button>
          ))}
        </div>
        {loading && <p>Loading BIEK questions…</p>}
        {!loading && (
          <p className="text-slate-400">
            From {usable.length} real BIEK past-paper questions{short(cfg.mcq, rows.A.mcq.length)}
            {short(cfg.short, rows.A.short.length) && ` • short${short(cfg.short, rows.A.short.length)}`}
            {short(cfg.long, rows.A.long.length) && ` • long${short(cfg.long, rows.A.long.length)}`}
          </p>
        )}
      </div>

      <div className="bg-white text-black rounded-xl p-6 sm:p-8 text-[13px] leading-relaxed print:p-0 print:rounded-none">
        <div className="text-center border-b border-gray-400 pb-3 mb-4">
          <p className="text-lg font-bold uppercase">{school || "College / School Name"}</p>
          <p className="font-semibold">
            {interLabel(cls)} • {subject} • {preset.replace(/ \(.*\)/, "")} {tab === "key" ? "• ANSWER KEY (Row A and Row B)" : `• Row ${tab}`}
          </p>
          <p>
            Total marks: {total} &nbsp;•&nbsp; Time: {cfg.mins} minutes &nbsp;•&nbsp; Name: ____________ Roll no: ______
          </p>
        </div>

        {tab !== "key" ? (
          <>
            {paper.mcq.length > 0 && (
              <section className="mb-5">
                <p className="font-bold">SECTION A: Multiple Choice Questions ({paper.mcq.length * cfg.mm} marks). Choose the correct answer.</p>
                <ol className="list-decimal pl-6 space-y-2 mt-2">
                  {paper.mcq.map((q) => (
                    <li key={q.id}>
                      <span dir="auto" className="bb-auto whitespace-pre-line">{q.x}</span>
                      <div className="grid grid-cols-2 gap-x-4">
                        {(q.o || []).map((o, k) => (
                          <span key={k} dir="auto" className="bb-auto">
                            ({L[k].toLowerCase()}) {o}
                          </span>
                        ))}
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            )}
            {paper.short.length > 0 && (
              <section className="mb-5">
                <p className="font-bold">SECTION B: Short-Answer Questions ({paper.short.length * cfg.sm} marks, {cfg.sm} each)</p>
                <ol className="list-decimal pl-6 space-y-2 mt-2">
                  {paper.short.map((q) => (
                    <li key={q.id} dir="auto" className="bb-auto whitespace-pre-line">
                      {q.x}
                    </li>
                  ))}
                </ol>
              </section>
            )}
            {paper.long.length > 0 && (
              <section>
                <p className="font-bold">SECTION C: Detailed-Answer Questions ({paper.long.length * cfg.lm} marks, {cfg.lm} each)</p>
                <ol className="list-decimal pl-6 space-y-2 mt-2">
                  {paper.long.map((q) => (
                    <li key={q.id} dir="auto" className="bb-auto whitespace-pre-line">
                      {q.x}
                    </li>
                  ))}
                </ol>
              </section>
            )}
          </>
        ) : (
          (["A", "B"] as const).map((r) => (
            <section key={r} className="mb-5">
              <p className="font-bold">Row {r}: MCQ answers</p>
              <p>{rows[r].mcq.map((q, i) => `${i + 1}-${(q.a || "?").toLowerCase()}`).join("   ")}</p>
              <p className="font-bold mt-2">Row {r}: where each question came from (for marking against the textbook)</p>
              <ul className="list-disc pl-6">
                {[...rows[r].short, ...rows[r].long].map((q, i) => (
                  <li key={q.id}>
                    {q.t === "short" ? "B" : "C"}
                    {i + 1}: {q.tp} — BIEK {q.years.join(", ")}
                    {q.years.length > 1 ? ` (asked ${q.years.length} times)` : ""}
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
        <p className="text-[10px] text-gray-500 mt-6 text-center">Questions from real BIEK past papers • made free with BoardBrain (boardbrain.schoolos.com.pk)</p>
      </div>
    </div>
  );
}
