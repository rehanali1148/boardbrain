"use client";

import React, { useMemo, useState, useEffect } from "react";
import { useAuth } from "@/lib/authContext";
import { papersFor, pastPaperIndex } from "@/lib/pastPapers";
import { parseBoard } from "@/lib/boards";
import { ScrollText, Eye, EyeOff, Calculator, Sparkles } from "lucide-react";
import { track } from "@vercel/analytics";
import { solveNumerical } from "@/lib/guruSolver";
import { MarkMyAnswer } from "@/components/learn/AiTools";

const LETTERS = ["A", "B", "C", "D"];

export default function PastPapersPage() {
  const { user } = useAuth();
  const board = parseBoard(user?.board);
  const aku = board === "AKU-EB";
  const index = useMemo(() => pastPaperIndex(board), [board]);
  const [grade, setGrade] = useState<number>(10);
  const [subject, setSubject] = useState<string>("Physics");
  const [year, setYear] = useState<number | null>(null);
  const [showAnswers, setShowAnswers] = useState(false);
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [openSolution, setOpenSolution] = useState<Record<string, boolean>>({});
  const [isModel, setIsModel] = useState(false);

  useEffect(() => {
    if (user?.class_grade) setGrade(user.class_grade);
  }, [user?.class_grade]);

  // Switching board starts again from that board's first paper
  useEffect(() => {
    setYear(null);
    setIsModel(false);
    setPicked({});
  }, [board]);

  const available = index.filter((p) => p.paperGrade === grade);
  const current = available.find((p) => p.subject === subject) || available[0];
  const years = current?.years || [];
  const models = current?.models || [];
  // A model paper is chosen with its own button; it never shares a year button with a real exam
  // (AKU-EB has only model papers, so they show without pressing anything)
  const showModel = (isModel || years.length === 0) && models.length > 0;
  const activeYear = showModel ? (year && models.includes(year) ? year : models[0]) : year && years.includes(year) ? year : years[0];

  const paper = papersFor(board).filter(
    (q) => q.paperGrade === grade && q.subject === current?.subject && q.year === activeYear && (q.kind === "model") === showModel
  );
  const secA = paper.filter((q) => q.section === "A");
  const secB = paper.filter((q) => q.section === "B");
  const secC = paper.filter((q) => q.section === "C");

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <div className="border-b border-slate-800 pb-4">
        <h1 className="text-xl font-bold text-white flex items-center gap-2">
          <ScrollText className="w-5 h-5 text-brand-amber" />
          <span>{aku ? "AKU-EB Model Papers" : "Karachi Board Past Papers"}</span>
        </h1>
        <p className="text-xs text-slate-400 mt-0.5">
          {aku ? (
            <>
              AKU-EB&apos;s official model papers for the new 2025 syllabus (Class IX exams from 2026, Class X from 2027), Paper I.
              AKU-EB publishes no answer key, so every answer was worked out by BoardBrain. Diagrams are shown from the original paper.
            </>
          ) : (
            <>
              Real BSEK annual papers, typed from the original papers, plus the board&apos;s official model papers (clearly marked).
              MCQ answers were worked out and checked by BoardBrain.
            </>
          )}
        </p>
      </div>

      <div className="bg-[#10192D] border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
        <div className="flex flex-wrap gap-2 items-center">
          <span className="text-slate-400 font-semibold">Class:</span>
          {[10, 9].map((g) => (
            <button key={g} onClick={() => { setGrade(g); setYear(null); setIsModel(false); }}
              className={`px-3 py-1 rounded-lg font-bold ${grade === g ? "bg-brand-emerald text-slate-950" : "bg-slate-900 text-slate-300 border border-slate-700"}`}>
              Class {g}
            </button>
          ))}
          <span className="text-slate-400 font-semibold ml-3">Subject:</span>
          {available.length === 0 && <span className="text-slate-500">Coming soon for Class {grade}.</span>}
          {available.map((p) => (
            <button key={p.subject} onClick={() => { setSubject(p.subject); setYear(null); setIsModel(false); }}
              className={`px-3 py-1 rounded-lg font-bold ${current?.subject === p.subject ? "bg-brand-sky text-slate-950" : "bg-slate-900 text-slate-300 border border-slate-700"}`}>
              {aku ? p.subject : `${p.subject} (${p.years.length} years${p.models.length ? ` + model` : ""})`}
            </button>
          ))}
        </div>
        {(years.length > 0 || models.length > 0) && (
          <div className="flex flex-wrap gap-1.5 items-center">
            <span className="text-slate-400 font-semibold mr-1">Year:</span>
            {years.map((y) => (
              <button key={y} onClick={() => { setIsModel(false); setYear(y); setPicked({}); try { track("past_paper_open", { cls: grade, subject: current?.subject || "", year: y }); } catch {} }}
                className={`px-2.5 py-1 rounded-lg font-mono font-bold ${!showModel && activeYear === y ? "bg-brand-amber text-slate-950" : "bg-slate-900 text-sky-300 border border-slate-700"}`}>
                {y}
              </button>
            ))}
            {models.map((y) => (
              <button key={`m${y}`} onClick={() => { setIsModel(true); setYear(y); setPicked({}); try { track("past_paper_open", { cls: grade, subject: current?.subject || "", year: y, model: true }); } catch {} }}
                className={`px-2.5 py-1 rounded-lg font-bold ${showModel && activeYear === y ? "bg-violet-400 text-slate-950" : "bg-slate-900 text-violet-300 border border-violet-700"}`}>
                Model {y}{aku ? (y === 2023 ? " (old syllabus)" : " (new syllabus)") : ""}
              </button>
            ))}
          </div>
        )}
      </div>

      {paper.length > 0 && (
        <div className="bg-white text-black rounded-2xl p-5 md:p-7 font-serif space-y-6 shadow-xl">
          <div className="text-center border-b-2 border-black pb-2">
            <h2 className="text-lg font-bold">{aku ? "AGA KHAN UNIVERSITY EXAMINATION BOARD" : "BOARD OF SECONDARY EDUCATION KARACHI"}</h2>
            <p className="text-sm font-semibold">
              {aku
                ? `Secondary School Certificate • Class ${grade === 9 ? "IX" : "X"} • Model Examination Paper ${activeYear} and onwards • ${current?.subject} Papers I and II`
                : `${showModel ? `New Model Question Paper • S.S.C. (Annual) Examinations ${activeYear}` : `SSC Annual Examination ${activeYear}`} • Class ${grade} • ${current?.subject}`}
            </p>
            {aku && (
              <p className="font-sans text-[11px] text-violet-800 bg-violet-50 border border-violet-300 rounded mt-2 px-2 py-1">
                Official AKU-EB <b>model paper</b> (a sample of the exam, not a past exam). Paper I: 40 MCQs, 1 hour 10 minutes.
                Paper II: 25 marks of constructed-response (CRQ) and either/or extended-response (ERQ) questions, shown as in the original paper.
                {activeYear === 2023 && <> This is the <b>old-syllabus</b> paper: a few of its topics are not in the 2025 syllabus.</>}
                AKU-EB gives no answer key: answers here were worked out by BoardBrain. A few questions that are unclear in the paper itself are left out.
                AKU-EB does not publish its real past papers free.
              </p>
            )}
            {showModel && !aku && (
              <p className="font-sans text-[11px] text-violet-800 bg-violet-50 border border-violet-300 rounded mt-2 px-2 py-1">
                Official BSEK <b>model paper</b>: it shows the pattern and the kind of questions to expect. It is not a past exam.
                Section A says only &quot;12 MCQs will be given from the whole syllabus&quot;, so practise MCQs in the 5-Min Blitz.
              </p>
            )}
          </div>

          {secA.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-black pb-1">
                <h3 className="font-bold text-sm">{aku ? "PAPER I — MULTIPLE CHOICE QUESTIONS" : <>SECTION &quot;A&quot; — MULTIPLE CHOICE QUESTIONS</>}</h3>
                <button onClick={() => setShowAnswers((s) => !s)} className="no-print font-sans text-[11px] px-2 py-1 rounded bg-slate-800 text-white flex items-center gap-1">
                  {showAnswers ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                  {showAnswers ? "Hide answers" : "Show answers"}
                </button>
              </div>
              <p className="text-[11px] font-sans text-gray-600">
                Tap an option to try it. {aku ? "Unclear questions in the paper are left out." : "Unclear questions from the original scan are left out."}
              </p>
              {secA.map((q) => {
                const mine = picked[q.id];
                return (
                  <div key={q.id} className="space-y-1 text-sm">
                    {q.options![0] === "Option A" ? (
                      <p className="font-semibold">({q.qno})</p>
                    ) : (
                      <p dir="auto" className="bb-auto font-semibold">({q.qno}) {q.text}</p>
                    )}
                    {q.figure && (
                      // The original question from the official paper, for its diagram
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={q.figure} alt={`Diagram for question ${q.qno} from the official paper`} loading="lazy"
                        className="max-w-full sm:max-w-lg border border-gray-300 rounded" />
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 pl-3 font-sans text-xs">
                      {q.options!.map((o, i) => {
                        const letter = LETTERS[i];
                        const isAns = letter === q.answer;
                        const reveal = showAnswers || !!mine;
                        const cls = reveal && isAns ? "bg-emerald-100 border-emerald-600" : mine === letter ? "bg-rose-100 border-rose-500" : "border-gray-300";
                        return (
                          <button key={letter} onClick={() => setPicked((p) => ({ ...p, [q.id]: letter }))}
                            dir="auto" className={`bb-auto text-left px-2 py-1 rounded border ${cls}`}>
                            <b>({letter})</b> {o}
                          </button>
                        );
                      })}
                    </div>
                    <div className="no-print flex flex-wrap items-center gap-2 font-sans text-[10px] text-gray-500 pl-3">
                      <span>{aku ? "Topic" : "Chapter"}: {q.chapter}</span>
                      {aku && (
                        <a rel="nofollow" href={`/student/ustad?q=${encodeURIComponent(`Explain this AKU-EB MCQ and why the answer is correct: ${q.text} Options: ${q.options!.map((o, i) => `(${LETTERS[i]}) ${o}`).join(" ")}`)}`}
                          className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 text-white font-bold">
                          <Sparkles className="w-3 h-3" /> Explain with the AI Guru
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {[
            { label: aku ? "PAPER II — CONSTRUCTED RESPONSE QUESTIONS (CRQs)" : "SECTION \"B\" — SHORT ANSWER QUESTIONS", list: secB },
            { label: aku ? "PAPER II — EXTENDED RESPONSE QUESTIONS (ERQs): attempt EITHER a OR b" : "SECTION \"C\" — DETAILED ANSWER QUESTIONS", list: secC },
          ].map(
            (s) =>
              s.list.length > 0 && (
                <div key={s.label} className="space-y-2">
                  <h3 className="font-bold text-sm border-b border-black pb-1">{s.label}</h3>
                  {s.list.map((q) => {
                    const solution = aku ? null : solveNumerical(q.text);
                    const open = !!openSolution[q.id];
                    return (
                      <div key={q.id} className="text-sm">
                        {aku && q.figure ? (
                          // Paper II is full of tables and graphs: show the question exactly as printed
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={q.figure} alt={`Question ${q.qno} from the official paper: ${q.text.slice(0, 120)}`} loading="lazy"
                            className="max-w-full border border-gray-300 rounded" />
                        ) : (
                          <p dir="auto" className="bb-auto">
                            <b>Q{q.qno}.</b> {q.text} {q.marks ? <span className="font-sans text-xs font-bold">[{q.marks}]</span> : null}
                          </p>
                        )}
                        <div className="no-print flex flex-wrap items-center gap-2 font-sans text-[10px] text-gray-500">
                          <span>{aku ? `Topic: ${q.chapter}${q.marks ? ` • ${q.marks} marks` : ""}` : `Chapter: ${q.chapter}`}</span>
                          {solution && (
                            <button
                              onClick={() => {
                                setOpenSolution((o) => ({ ...o, [q.id]: !open }));
                                if (!open) try { track("past_paper_solution", { cls: grade, subject: q.subject, year: q.year }); } catch {}
                              }}
                              className="flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-700 text-white font-bold"
                            >
                              <Calculator className="w-3 h-3" /> {open ? "Hide solution" : "Show solution"}
                            </button>
                          )}
                          <a rel="nofollow" href={`/student/ustad?q=${encodeURIComponent(aku ? `Help me answer this AKU-EB Paper II question (${q.marks || ""} marks) the way AKU-EB marks it: ${q.text.slice(0, 900)}` : q.text)}`} className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 text-white font-bold">
                            <Sparkles className="w-3 h-3" /> Ask the AI Guru
                          </a>
                        </div>
                        {solution && open && (
                          <pre className="mt-1 p-3 rounded-lg bg-emerald-50 border border-emerald-300 text-[11px] leading-relaxed font-mono whitespace-pre-wrap text-gray-900">
                            {solution.explanation}
                          </pre>
                        )}
                        <div className="no-print mt-1 font-sans rounded-lg bg-[#10192D] px-2 py-1.5">
                          <MarkMyAnswer question={q.text} marks={q.marks} level="matric" board={aku ? "AKU-EB" : "BSEK"} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
          )}
        </div>
      )}
    </div>
  );
}
