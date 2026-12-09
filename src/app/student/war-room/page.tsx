"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CalendarClock, CheckCircle2, Crosshair, Printer, Swords, Timer, XCircle } from "lucide-react";
import { useAuth } from "@/lib/authContext";
import { akuebTopics, daysUntil, MATRIC_EXAM_START, parseBoard, subjectsFor, type Board } from "@/lib/boards";
import { chaptersFor, questionsFor, type QuestionItem } from "@/lib/curriculumData";
import { papersFor, yearsForChapter } from "@/lib/pastPapers";
import { getInsights, recordAttempts } from "@/lib/learnerModel";
import KaTeXRenderer from "@/components/math/KaTeXRenderer";
import WhyLine from "@/components/learn/WhyLine";

const PAPER_SIZE = 15;
const PAPER_SECONDS = 20 * 60;

interface MustDo {
  chapter: string;
  why: string;
  accuracy: number | null;
}

/** Chapter weight from the board's own evidence: BSEK = years it came in real papers; AKU-EB = its published mark share. */
function chapterWeight(board: Board, subject: string, grade: number, chapter: string): { w: number; why: string } {
  if (board === "AKU-EB") {
    const t = akuebTopics(subject, grade).find((x) => x.name === chapter);
    if (!t) return { w: 0, why: "" };
    return { w: t.mcqs + t.crq + (t.erq ? 3 : 0), why: `AKU-EB gives it ${t.mcqs} MCQs${t.crq ? ` + a ${t.crq}-mark CRQ` : ""}${t.erq ? " + a long-question choice" : ""}` };
  }
  const ys = yearsForChapter(subject, chapter);
  // Number of questions BSEK asked from this chapter (most chapters come every year, so years alone do not separate them)
  const n = papersFor("BSEK").filter(
    (q) => q.kind !== "model" && q.topicGrade === grade && q.subject.toLowerCase() === subject.toLowerCase() && q.chapter.toLowerCase() === chapter.toLowerCase()
  ).length;
  return { w: n, why: n ? `${n} question${n > 1 ? "s" : ""} in the BSEK papers we have, in ${ys.length} different year${ys.length > 1 ? "s" : ""}` : "" };
}

function pickMustDo(board: Board, subject: string, grade: number): MustDo[] {
  const mine = getInsights().chapters.filter((c) => c.subject.toLowerCase() === subject.toLowerCase());
  return chaptersFor(board, subject, grade)
    .map((c) => {
      const { w, why } = chapterWeight(board, subject, grade, c.chapter_name);
      const me = mine.find((m) => m.chapter.toLowerCase() === c.chapter_name.toLowerCase() && m.attempts >= 2);
      // Unknown chapters count as half-weak, so a chapter you never practised is not treated as safe
      const weakness = me ? (100 - me.accuracy) / 100 : 0.5;
      const reason = [why, me ? `your score here is ${me.accuracy}%` : "you have not practised it yet"].filter(Boolean).join("; ");
      return { chapter: c.chapter_name, why: reason, accuracy: me ? me.accuracy : null, score: (w + 1) * (0.5 + weakness) };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(({ score, ...m }) => m); // eslint-disable-line @typescript-eslint/no-unused-vars
}

/** Round-robin by chapter so the mini-paper covers the whole subject, like the real paper. */
function buildPaper(board: Board, subject: string, grade: number): QuestionItem[] {
  const pool = questionsFor(board, subject, grade).filter((q) => q.options_json && q.correct_option);
  const by = new Map<string, QuestionItem[]>();
  pool.forEach((q) => by.set(q.chapter_name, [...(by.get(q.chapter_name) || []), q]));
  const lists = Array.from(by.values()).map((l) => [...l].sort(() => Math.random() - 0.5));
  const out: QuestionItem[] = [];
  for (let i = 0; out.length < PAPER_SIZE && lists.some((l) => l.length); i++) {
    const l = lists[i % lists.length];
    if (l.length) out.push(l.pop()!);
  }
  return out;
}

const opts = (q: QuestionItem): Record<string, string> => {
  try {
    return JSON.parse(q.options_json);
  } catch {
    return {};
  }
};
const norm = (t: string) => t.toLowerCase().replace(new RegExp("[^\\p{L}\\p{N}]+", "gu"), " ").trim();

/** Board Exam War Room: countdown, 3 must-do chapters, a 20-minute mini-paper and a printable last-night sheet. */
export default function WarRoomPage() {
  const { user } = useAuth();
  const board = parseBoard(user?.board);
  const grade = user?.class_grade || 10;
  const subjects = subjectsFor(board);
  const [subject, setSubject] = useState<string>("Physics");
  useEffect(() => {
    if (!subjects.includes(subject)) setSubject(subjects[0]);
  }, [board]); // eslint-disable-line react-hooks/exhaustive-deps

  const [mustDo, setMustDo] = useState<MustDo[]>([]);
  useEffect(() => setMustDo(pickMustDo(board, subject, grade)), [board, subject, grade]);

  // Mini-paper
  const [paper, setPaper] = useState<QuestionItem[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [left, setLeft] = useState(0);
  const [done, setDone] = useState(false);
  const running = paper.length > 0 && !done;
  useEffect(() => {
    if (!running) return;
    if (left <= 0) {
      finish();
      return;
    }
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [running, left]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = () => {
    setPaper(buildPaper(board, subject, grade));
    setAnswers({});
    setDone(false);
    setLeft(PAPER_SECONDS);
  };
  function finish() {
    setDone(true);
    recordAttempts(
      paper.map((q) => ({
        qid: q.question_id,
        subject,
        grade,
        chapter: q.chapter_name,
        text: q.text_en,
        chosen: answers[q.question_id] || "NONE",
        correct: q.correct_option,
        isCorrect: answers[q.question_id] === q.correct_option,
        ms: 0,
        trap: q.trap_note,
        source: "bank" as const,
      }))
    );
    setMustDo(pickMustDo(board, subject, grade));
  }
  const score = paper.filter((q) => answers[q.question_id] === q.correct_option).length;

  // Last-night sheet: questions the board has asked in two or more different years
  const repeats = useMemo(() => {
    const by = new Map<string, { text: string; chapter: string; section: string; years: Set<number>; answer?: string }>();
    papersFor(board)
      .filter((q) => q.kind !== "model" && q.topicGrade === grade && q.subject.toLowerCase() === subject.toLowerCase())
      .forEach((q) => {
        const k = norm(q.text);
        const cur = by.get(k) || { text: q.text, chapter: q.chapter, section: q.section, years: new Set<number>(), answer: q.answer && q.options ? `${q.answer}) ${q.options["ABCD".indexOf(q.answer)]}` : undefined };
        cur.years.add(q.year);
        by.set(k, cur);
      });
    return Array.from(by.values())
      .filter((r) => r.years.size >= 2)
      .sort((a, b) => b.years.size - a.years.size)
      .slice(0, 40);
  }, [board, grade, subject]);

  const days = daysUntil(MATRIC_EXAM_START);

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <div className="no-print rounded-2xl bg-gradient-to-br from-[#2a1020] via-[#1E293B] to-[#0B1120] border border-rose-900/50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-white flex items-center gap-2">
            <Swords className="w-5 h-5 text-rose-400" /> Board Exam War Room
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            Class {grade} • {board}. Your 3 must-do chapters, a 20-minute mini-paper and a last-night sheet.
          </p>
        </div>
        <div className="text-center shrink-0">
          <CalendarClock className="w-6 h-6 text-rose-300 mx-auto" />
          <p className="text-2xl font-black text-white">{days}</p>
          <p className="text-[10px] text-slate-400">days to the board exam (expected from 1 April 2027)</p>
        </div>
      </div>

      <div className="no-print flex flex-wrap gap-2">
        {subjects.map((s) => (
          <button
            key={s}
            disabled={running}
            onClick={() => {
              setSubject(s);
              setPaper([]);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border disabled:opacity-50 ${s === subject ? "bg-rose-600 border-rose-500 text-white" : "border-slate-700 text-slate-300 hover:border-rose-500"}`}
          >
            {s}
          </button>
        ))}
      </div>

      {/* Must-do chapters */}
      <section className="no-print bg-[#10192D] border border-slate-800 rounded-2xl p-4 space-y-3">
        <h2 className="text-sm font-bold text-white flex items-center gap-2">
          <Crosshair className="w-4 h-4 text-rose-400" /> Your 3 must-do chapters in {subject}
        </h2>
        <p className="text-[11px] text-slate-400">
          Chosen from how often the board asks each chapter and how you scored on it on this device. Practise more and this list updates.
        </p>
        {!mustDo.length && <p className="text-xs text-slate-400">No chapters for {subject} yet.</p>}
        <ol className="space-y-2">
          {mustDo.map((m, i) => (
            <li key={m.chapter} className="flex items-start justify-between gap-3 bg-slate-900/60 border border-slate-800 rounded-xl p-3">
              <div>
                <p className="text-sm font-bold text-slate-100">
                  {i + 1}. {m.chapter}
                </p>
                <p className="text-[11px] text-slate-400">{m.why}</p>
              </div>
              <Link
                href={`/student/practice?subject=${encodeURIComponent(subject)}&chapter=${encodeURIComponent(m.chapter)}`}
                className="shrink-0 px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold"
              >
                Practise
              </Link>
            </li>
          ))}
        </ol>
      </section>

      {/* Mini-paper */}
      <section className="no-print bg-[#10192D] border border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Timer className="w-4 h-4 text-amber-400" /> 20-minute mini-paper ({PAPER_SIZE} MCQs across {subject})
          </h2>
          {running && (
            <span className={`font-mono text-sm font-bold ${left < 120 ? "text-rose-400" : "text-amber-300"}`}>
              {String(Math.floor(left / 60)).padStart(2, "0")}:{String(left % 60).padStart(2, "0")}
            </span>
          )}
        </div>
        {!paper.length && (
          <button onClick={start} className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold">
            Start the mini-paper
          </button>
        )}
        {paper.length === 0 ? null : (
          <div className="space-y-3">
            {paper.map((q, i) => {
              const mine = answers[q.question_id];
              const o = opts(q);
              return (
                <div key={q.question_id} className="border border-slate-800 rounded-xl p-3 space-y-2">
                  <p className="text-[10px] text-slate-500">
                    {i + 1}. {q.chapter_name}
                    {q.asked_years?.length ? ` • came in ${q.asked_years.join(", ")}` : ""}
                  </p>
                  <div dir="auto" className="bb-auto text-sm text-slate-100">
                    <KaTeXRenderer math={q.text_en} />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {Object.entries(o).map(([k, v]) => {
                      const state = !done ? (mine === k ? "border-sky-500 bg-sky-500/10" : "") : k === q.correct_option ? "border-emerald-500 bg-emerald-500/10" : mine === k ? "border-rose-500 bg-rose-500/10" : "opacity-60";
                      return (
                        <button
                          key={k}
                          disabled={done}
                          onClick={() => setAnswers((a) => ({ ...a, [q.question_id]: k }))}
                          className={`text-left px-3 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-200 flex gap-2 ${state}`}
                        >
                          <b className="text-sky-400">{k}</b>
                          <KaTeXRenderer math={String(v)} />
                        </button>
                      );
                    })}
                  </div>
                  {done && (
                    <p className={`text-[11px] flex items-center gap-1 ${mine === q.correct_option ? "text-emerald-300" : "text-rose-300"}`}>
                      {mine === q.correct_option ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                      {mine === q.correct_option ? "Correct" : `${mine ? "Wrong" : "Not answered"}. Answer: ${q.correct_option}`}
                      {q.trap_note && mine !== q.correct_option ? <span className="text-slate-400"> • {q.trap_note}</span> : null}
                    </p>
                  )}
                  {done && <WhyLine id={q.question_id} />}
                </div>
              );
            })}
            {!done ? (
              <button onClick={finish} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">
                Submit ({Object.keys(answers).length}/{paper.length} answered)
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-lg font-black text-white">
                  {score} / {paper.length}
                </p>
                <button onClick={start} className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold">
                  New mini-paper
                </button>
                <span className="text-[11px] text-slate-400">Your must-do chapters above have been updated from this score.</span>
              </div>
            )}
          </div>
        )}
        {paper.length === 0 && !questionsFor(board, subject, grade).length && <p className="text-xs text-slate-400">{subject} MCQs are still being added.</p>}
      </section>

      {/* Last-night sheet */}
      <section className="print-sheet bg-[#10192D] border border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-white">
            Last-night sheet: Class {grade} {subject} ({board})
          </h2>
          <button onClick={() => window.print()} className="no-print px-3 py-1.5 rounded-lg border border-slate-600 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5">
            <Printer className="w-3.5 h-3.5" /> Print / save as PDF
          </button>
        </div>
        <p className="text-[11px] text-slate-400">
          {board === "AKU-EB"
            ? "AKU-EB does not publish past papers, so there are no repeated questions to list. Revise your must-do chapters and the topics with the biggest mark share."
            : `Questions the board has asked in two or more different years, most repeated first (${repeats.length}). Opened once, this page also works offline.`}
        </p>
        {mustDo.length > 0 && (
          <p className="text-xs text-slate-200">
            <b>My must-do chapters:</b> {mustDo.map((m) => m.chapter).join(" • ")}
          </p>
        )}
        <ol className="space-y-2 list-decimal pl-5">
          {repeats.map((r) => (
            <li key={r.text} className="text-xs text-slate-200">
              <span className="whitespace-pre-line">{r.text}</span>
              <span className="block text-[10px] text-slate-400">
                {r.chapter} • came in {Array.from(r.years).sort().join(", ")}
                {r.answer ? ` • Answer: ${r.answer}` : ""}
              </span>
            </li>
          ))}
        </ol>
        {board !== "AKU-EB" && !repeats.length && <p className="text-xs text-slate-400">No repeated {subject} questions found in the papers we have yet.</p>}
      </section>
    </div>
  );
}
