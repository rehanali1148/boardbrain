"use client";

import React, { useState, useEffect, useRef } from "react";
import { useAuth } from "@/lib/authContext";
import { getChapters, getQuestions, getAiPractice, getAiStatus } from "@/lib/api";
import { recordAttempts, getVault, clearVaultItem, dueVaultIds } from "@/lib/learnerModel";
import LearnCard, { whatsappShare } from "@/components/learn/LearnCard";
import WhyLine from "@/components/learn/WhyLine";
import { track } from "@vercel/analytics";
import { chaptersFor, questionBank, findQuestion } from "@/lib/curriculumData";
import { parseBoard, subjectsFor } from "@/lib/boards";
import KaTeXRenderer from "@/components/math/KaTeXRenderer";
import NastaliqText from "@/components/urdu/NastaliqText";
import {
  Target,
  CheckCircle2,
  XCircle,
  AlertCircle,
  RotateCcw,
  Clock,
  Sparkles,
  BookOpen,
  HelpCircle,
  Flame,
  Award,
  ShieldAlert,
  Trash2,
  ArrowRight,
  ChevronDown
} from "lucide-react";

export default function PracticeBlitzPage() {
  const { user } = useAuth();
  // A subject the chosen board does not have (Maths/Computer Science are AKU-EB only) falls back to Physics
  useEffect(() => {
    if (!subjectsFor(parseBoard(user?.board)).includes(selectedSubject)) setSelectedSubject("Physics");
  }, [user?.board]); // eslint-disable-line react-hooks/exhaustive-deps
  const [selectedSubject, setSelectedSubject] = useState<string>("Physics");
  // The dashboard's subject buttons open this page as /student/practice?subject=Chemistry
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("subject");
    if (wanted && subjectsFor(parseBoard(user?.board)).includes(wanted)) setSelectedSubject(wanted);
  }, [user?.board]);
  const [chapters, setChapters] = useState<any[]>([]);
  const [selectedChapter, setSelectedChapter] = useState<string>("Simple Harmonic Motion & Waves");
  const [questions, setQuestions] = useState<any[]>([]);
  const [userAnswers, setUserAnswers] = useState<Record<string, string>>({});
  const [blitzResult, setBlitzResult] = useState<any>(null);
  const [vaultItems, setVaultItems] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [reviewMode, setReviewMode] = useState<boolean>(false);
  const [reloadKey, setReloadKey] = useState<number>(0);
  const [dueCount, setDueCount] = useState<number>(0);
  useEffect(() => {
    setDueCount(dueVaultIds().filter((id) => findQuestion(id)).length);
  }, [vaultItems]);

  /** Re-test the mistakes that are due today (spaced repetition: 1, 3, 7, then 21 days). */
  const startReview = () => {
    const qs = dueVaultIds()
      .map((id) => findQuestion(id))
      .filter(Boolean)
      .slice(0, 10);
    if (!qs.length) return;
    setQuestions(qs as any[]);
    setReviewMode(true);
    setUserAnswers({});
    setBlitzResult(null);
    setTimeLeft(60 * qs.length);
    setTimerActive(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // 5-Minute Timer State (300 seconds)
  const [timeLeft, setTimeLeft] = useState<number>(300);
  const [timerActive, setTimerActive] = useState<boolean>(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Initialize Timer
  useEffect(() => {
    if (timerActive && questions.length && timeLeft > 0 && !blitzResult) {
      timerRef.current = setTimeout(() => {
        setTimeLeft((prev) => prev - 1);
      }, 1000);
    } else if (timeLeft === 0 && !blitzResult && questions.length > 0) {
      // Auto submit on time expiry
      handleSubmitBlitz();
    }
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [timeLeft, timerActive, blitzResult, questions.length]);

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  // Load chapters and initial Mistake Vault
  useEffect(() => {
    async function initChapters() {
      setLoading(true);
      try {
        const boardKey = user?.board === "AKU-EB" ? "AKUEB" : "BSEK_KARACHI";
        const grade = user?.class_grade || 10;
        const chData = await getChapters(boardKey, grade, selectedSubject);
        setChapters(chData);
        if (chData.length > 0) {
          // The War Room opens this page as /student/practice?subject=Physics&chapter=Kinematics
          const wantedCh = new URLSearchParams(window.location.search).get("chapter");
          const exists = chData.some((c) => c.chapter_name === selectedChapter);
          if (wantedCh && chData.some((c) => c.chapter_name === wantedCh)) {
            setSelectedChapter(wantedCh);
          } else if (!exists) {
            setSelectedChapter(chData[0].chapter_name);
          }
        }
        setVaultItems(getVault());
      } catch (e) {
        console.warn("Curriculum fetch error:", e);
      } finally {
        setLoading(false);
      }
    }
    initChapters();
  }, [user, selectedSubject]);

  // Load questions when selectedChapter or selectedSubject changes
  useEffect(() => {
    async function loadQs() {
      if (!selectedChapter) return;
      setLoading(true);
      setUserAnswers({});
      setBlitzResult(null);
      setTimeLeft(300); // Reset timer to 5:00
      setTimerActive(false);
      try {
        const boardKey = user?.board === "AKU-EB" ? "AKUEB" : "BSEK_KARACHI";
        const grade = user?.class_grade || 10;
        const secKey = user?.board === "AKU-EB" ? "PAPER_I_MCQ" : "SECTION_A";
        const qData = await getQuestions(boardKey, grade, selectedSubject, secKey, selectedChapter);
        // A fresh random 5 each time (it used to be the same first 5 for a chapter)
        const mixed = [...qData];
        for (let i = mixed.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [mixed[i], mixed[j]] = [mixed[j], mixed[i]];
        }
        setQuestions(mixed.slice(0, 5));
        setReviewMode(false);
      } catch (e) {
        console.warn("Questions fetch error:", e);
      } finally {
        setLoading(false);
      }
    }
    loadQs();
  }, [selectedChapter, selectedSubject, user, reloadKey]);

  // Time each answer: how long the student thought before choosing (feeds the learner model)
  const lastEventAt = useRef<number>(Date.now());
  const answerMs = useRef<Record<string, number>>({});
  useEffect(() => {
    lastEventAt.current = Date.now();
    answerMs.current = {};
  }, [questions]);

  const handleSelectOption = (qId: string, opt: string) => {
    if (blitzResult) return; // Locked after submission
    const now = Date.now();
    if (answerMs.current[qId] === undefined) answerMs.current[qId] = now - lastEventAt.current;
    lastEventAt.current = now;
    setUserAnswers((prev) => ({ ...prev, [qId]: opt }));
  };

  const handleSubmitBlitz = async () => {
    if (questions.length === 0 || submitting) return;
    setSubmitting(true);
    setTimerActive(false);

    // Score in the browser: every question carries its key, and AI practice questions are not in the server bank.
    const results = questions.map((q) => {
      const chosen = userAnswers[q.question_id] || "NONE";
      const isCorrect = chosen.toUpperCase() === String(q.correct_option || "").toUpperCase();
      return {
        question_id: q.question_id,
        selected_option: chosen,
        correct_option: q.correct_option,
        is_correct: isCorrect,
        examiner_feedback: isCorrect
          ? `✓ Correct! ${q.solution_rubric || ""}`.trim()
          : chosen === "NONE"
          ? `Not answered. ${q.solution_rubric || ""}`.trim()
          : `${q.trap_note ? `⚠️ ${q.trap_note} ` : ""}${q.solution_rubric || ""}`.trim(),
      };
    });
    const correct = results.filter((r) => r.is_correct).length;
    const pct = Math.round((correct / Math.max(1, results.length)) * 100);
    const res = { total_questions: results.length, correct_answers: correct, score_percentage: pct, results };
    setBlitzResult(res);
    try {
      track("blitz_finished", { subject: selectedSubject, score_pct: pct });
    } catch {
      /* analytics off */
    }

    recordAttempts(
      questions.map((q, i) => ({
        qid: q.question_id,
        subject: selectedSubject,
        grade: user?.class_grade || 10,
        chapter: q.chapter_name || selectedChapter,
        text: q.text_en,
        chosen: results[i].selected_option,
        correct: q.correct_option,
        isCorrect: results[i].is_correct,
        ms: !timerActive ? 0 : answerMs.current[q.question_id] ?? 0,
        trap: q.trap_note,
        source: q.is_ai ? "ai" : "bank",
      }))
    );
    try {
      localStorage.setItem("boardbrain_last_score_pct", String(pct));
      localStorage.setItem("boardbrain_last_subject", selectedSubject);
    } catch (err) {}
    setVaultItems(getVault());
    setSubmitting(false);
  };

  const handleReset = () => {
    setUserAnswers({});
    setBlitzResult(null);
    setTimeLeft(300);
    setTimerActive(false);
    lastEventAt.current = Date.now();
    answerMs.current = {};
  };

  const handleClearVaultItem = async (qid: string) => {
    clearVaultItem(qid);
    setVaultItems(getVault());
  };

  // AI practice: fresh questions for this chapter when the bank runs out
  const [aiOn, setAiOn] = useState(false);
  useEffect(() => {
    getAiStatus().then(setAiOn);
  }, []);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiMessage, setAiMessage] = useState<string | null>(null);
  useEffect(() => {
    setAiMessage(null);
  }, [selectedChapter, selectedSubject]);
  const handleAiPractice = async () => {
    setAiLoading(true);
    setAiMessage(null);
    try {
      const qs = await getAiPractice(user?.class_grade || 10, selectedSubject, selectedChapter, 5, parseBoard(user?.board));
      if (qs.length) {
        setQuestions(qs);
        setUserAnswers({});
        setBlitzResult(null);
        setTimeLeft(300);
        setTimerActive(false);
      } else {
        setAiMessage("The AI could not make questions right now. Please try again in a minute.");
      }
    } catch (e: any) {
      setAiMessage(
        String(e?.message || "").includes("AI_OFF")
          ? "AI practice is not switched on yet. Your teacher will enable it soon."
          : "The AI could not make questions right now. Please try again in a minute."
      );
    } finally {
      setAiLoading(false);
    }
  };

  // Compute accurate question count per chapter from actual question store
  const getChapterQuestionCount = (chName: string) => {
    const grade = user?.class_grade || 10;
    const subLower = selectedSubject.toLowerCase();
    const matches = questionBank(parseBoard(user?.board)).filter(
      (q) =>
        q.grade === grade &&
        q.subject.toLowerCase() === subLower &&
        (q.chapter_name.toLowerCase().includes(chName.toLowerCase()) ||
          chName.toLowerCase().includes(q.chapter_name.toLowerCase()))
    );
    return matches.length;
  };

  // True when the chosen chapter has no questions yet and the list is filled from other chapters of the subject.
  const sameChapter = (a: string, b: string) =>
    a.toLowerCase().includes(b.toLowerCase()) || b.toLowerCase().includes(a.toLowerCase());
  const showingOtherChapters =
    !!selectedChapter && questions.length > 0 && !questions.some((q: any) => sameChapter(q.chapter_name || "", selectedChapter));

  const scorePct = blitzResult?.score_percentage ?? blitzResult?.percentage ?? 0;
  const correctCount = blitzResult?.correct_answers ?? blitzResult?.score ?? 0;
  const totalCount = blitzResult?.total_questions ?? blitzResult?.total ?? questions.length;

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Target className="w-5 h-5 text-brand-emerald" />
            <span>Practice at your pace</span>
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            {parseBoard(user?.board) === "AKU-EB" ? "AKU-EB Paper I style MCQs from the official model papers." : "Real BSEK past-paper and practice MCQs."} Incorrect options auto-save to Mistake Vault.
          </p>
        </div>

        {/* 5-Minute Active Countdown Timer */}
        <div className="flex flex-wrap items-center gap-3">
          {!blitzResult && !timerActive && <button type="button" disabled={!questions.length || Object.keys(userAnswers).length>0} onClick={()=>{ lastEventAt.current=Date.now(); setTimerActive(true) }} className="rounded-xl bg-sky-300 text-slate-950 font-bold px-4 py-3 disabled:hidden">Start timed quiz · {formatTimer(timeLeft)}</button>}
          <div
            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-mono font-bold transition-all shadow-sm ${
              blitzResult
                ? "bg-slate-900 border-slate-700 text-slate-400"
                : timeLeft < 60
                ? "bg-rose-950/80 border-rose-500/80 text-rose-300 animate-pulse"
                : "bg-emerald-950/60 border-emerald-500/50 text-emerald-300"
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>{blitzResult ? "Blitz Completed" : !timerActive ? "Untimed study" : `Time: ${formatTimer(timeLeft)}`}</span>
          </div>

          {/* Subject Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5 bg-[#10192D] p-1 rounded-xl border border-slate-800">
            {subjectsFor(parseBoard(user?.board)).map((sub) => (
              <button
                key={sub}
                onClick={() => {
                  setSelectedSubject(sub);
                  const grade = user?.class_grade || 10;
                  const defaultChs = chaptersFor(parseBoard(user?.board), sub, grade);
                  if (defaultChs.length > 0) {
                    setSelectedChapter(defaultChs[0].chapter_name);
                  }
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  selectedSubject === sub
                    ? "bg-brand-emerald text-slate-950 shadow-sm"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {sub}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Chapter Dropdown Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0B132B] p-3 rounded-xl border border-slate-800">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
          <BookOpen className="w-4 h-4 text-brand-emerald" />
          <span>Active Chapter:</span>
        </div>
        <select
          value={selectedChapter}
          onChange={(e) => setSelectedChapter(e.target.value)}
          className="bg-[#10192D] border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2 outline-none focus:border-brand-emerald flex-1 sm:max-w-md"
        >
          {chapters.map((ch) => {
            const count = getChapterQuestionCount(ch.chapter_name);
            return (
              <option key={ch.chapter_name} value={ch.chapter_name}>
                {ch.chapter_name} ({count} {count === 1 ? "question" : "questions"})
              </option>
            );
          })}
        </select>
      </div>
      {dueCount > 0 && !reviewMode && (
        <button
          onClick={startReview}
          className="w-full p-3 rounded-xl bg-amber-500/10 border border-amber-500/50 text-left text-xs text-amber-200 hover:bg-amber-500/20 flex items-center gap-2"
        >
          <Flame className="w-4 h-4 text-brand-amber shrink-0" />
          <span>
            <b>{dueCount} mistake{dueCount === 1 ? "" : "s"} due for re-test today.</b> Get {dueCount === 1 ? "it" : "them"} right and {dueCount === 1 ? "it comes" : "they come"} back after 3, 7 and 21 days, until learnt. Tap to start.
          </span>
        </button>
      )}
      {reviewMode && (
        <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-700/60 text-xs text-amber-200">
          Mistake re-test: these are questions you got wrong before.{" "}
          <button onClick={() => setReloadKey((k) => k + 1)} className="font-bold underline">
            Back to chapter practice
          </button>
        </div>
      )}
      {!timerActive && !reviewMode && <LearnCard level="matric" subject={selectedSubject} chapter={selectedChapter} />}
      {!reviewMode && showingOtherChapters && (
        <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-700/60 text-xs text-amber-200">
          No questions for &quot;{selectedChapter}&quot; yet, so these come from other {selectedSubject} chapters.
          <span className="block font-nastaliq mt-1" dir="rtl">اس باب کے سوالات ابھی موجود نہیں، اس لیے دوسرے ابواب کے سوالات دکھائے جا رہے ہیں۔</span>
        </div>
      )}

      {/* Main Blitz Questions Card Deck */}
      <div className="space-y-4">
        {loading ? (
          <div className="p-8 text-center text-slate-400 text-sm bg-[#10192D] border border-slate-800 rounded-2xl">
            <div className="w-8 h-8 border-2 border-brand-emerald border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            Loading Board Questions for {selectedSubject} — {selectedChapter}...
          </div>
        ) : questions.length === 0 ? (
          <div className="p-6 bg-[#10192D] border border-slate-800 rounded-xl text-center text-slate-400 text-xs">
            No {selectedSubject} questions for your class and board yet. They are being added; try another subject for now.
          </div>
        ) : (
          questions.map((q, idx) => {
            const resultItem = blitzResult?.results?.find((r: any) => r.question_id === q.question_id);
            const selectedOpt = userAnswers[q.question_id];
            let opts: Record<string, string> = {};
            try {
              opts = typeof q.options_json === "string" ? JSON.parse(q.options_json) : (q.options_json || {});
            } catch (err) {
              opts = { A: "Option A", B: "Option B", C: "Option C", D: "Option D" };
            }

            return (
              <div
                key={q.question_id || idx}
                className="bg-[#10192D] border border-slate-800 rounded-2xl p-5 space-y-4 transition-all"
              >
                {/* Question Metadata Header */}
                <div className="flex items-center justify-between text-xs border-b border-slate-800 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-slate-800 text-slate-300 font-mono font-bold flex items-center justify-center text-[11px]">
                      {idx + 1}
                    </span>
                    <span className="text-slate-400 font-medium">
                      {q.is_ai
                        ? "✨ AI practice question"
                        : q.akueb_model
                        ? `📜 AKU-EB Model Paper ${q.board_year}`
                        : q.board_year
                        ? `📜 Karachi Board ${q.board_year} paper`
                        : "BSEK syllabus"}
                    </span>
                    {q.asked_years && q.asked_years.length > 1 && !q.akueb_model && (
                      <span className="bg-amber-950/60 border border-amber-700/60 px-2 py-0.5 rounded text-[10px] font-bold text-amber-300">
                        Came {q.asked_years.length} times: {q.asked_years.join(", ")}
                      </span>
                    )}
                    {q.cognitive_level && (
                      <span className="bg-slate-800 px-2 py-0.5 rounded text-[10px] font-semibold text-sky-400">
                        {q.cognitive_level}
                      </span>
                    )}
                  </div>
                  <span className="text-brand-amber font-bold text-[11px]">1.0 Mark</span>
                </div>

                {/* Question Text */}
                <div className="space-y-1.5">
                  <div dir="auto" className="bb-auto text-sm md:text-base font-semibold text-slate-100">
                    <KaTeXRenderer math={q.text_en} />
                  </div>
                  {q.figure && (
                    // The original question from the official paper, for its diagram
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={q.figure} alt="Diagram from the official paper" loading="lazy" className="max-w-full sm:max-w-md rounded-lg bg-white p-1" />
                  )}
                  {q.text_ur && (
                    <div className="text-xs text-slate-400 text-right pt-0.5">
                      <NastaliqText>{q.text_ur}</NastaliqText>
                    </div>
                  )}
                </div>

                {/* 4 Interactive Options */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  {Object.entries(opts).map(([key, optText]) => {
                    const isSelected = selectedOpt === key;
                    const isCorrectAnswer = resultItem && (resultItem.correct_option === key || resultItem.correct_option?.toUpperCase() === key.toUpperCase());
                    const isWrongAnswer = resultItem && isSelected && !resultItem.is_correct;

                    let btnClass = "bg-slate-900 border-slate-700 hover:border-slate-500 text-slate-200";
                    if (isSelected && !blitzResult) {
                      btnClass = "bg-brand-emerald/15 border-brand-emerald text-brand-emerald font-bold shadow-sm";
                    } else if (blitzResult) {
                      if (isCorrectAnswer) {
                        btnClass = "bg-emerald-950/80 border-emerald-500 text-emerald-300 font-bold";
                      } else if (isWrongAnswer) {
                        btnClass = "bg-rose-950/80 border-rose-500 text-rose-300 font-bold";
                      } else {
                        btnClass = "bg-slate-900/50 border-slate-800 text-slate-500 opacity-60";
                      }
                    }

                    return (
                      <button
                        key={key}
                        onClick={() => handleSelectOption(q.question_id, key)}
                        disabled={!!blitzResult}
                        className={`flex items-start gap-3 p-3 rounded-xl border text-left text-xs transition-all ${btnClass}`}
                      >
                        <span className="w-5 h-5 rounded-md bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-[11px] shrink-0 mt-0.5">
                          {key}
                        </span>
                        <div dir="auto" className="bb-auto flex-1">
                          <KaTeXRenderer math={optText as string} />
                        </div>
                        {blitzResult && isCorrectAnswer && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        )}
                        {blitzResult && isWrongAnswer && (
                          <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Examiner Feedback & Trap Alert */}
                {resultItem && (
                  <div
                    className={`p-3.5 rounded-xl border text-xs space-y-1.5 animate-in fade-in ${
                      resultItem.is_correct
                        ? "bg-emerald-950/20 border-emerald-800/40 text-emerald-300"
                        : "bg-amber-950/20 border-amber-800/40 text-amber-200"
                    }`}
                  >
                    <div className="font-bold flex items-center gap-1.5">
                      {resultItem.is_correct ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                          <span>Board Examiner Rubric: Correct!</span>
                        </>
                      ) : (
                        <>
                          <AlertCircle className="w-4 h-4 text-amber-400" />
                          <span>Examiner Trap Alert (Saved to Mistake Vault):</span>
                        </>
                      )}
                    </div>
                    <p className="text-[11px] leading-relaxed">
                      {resultItem.examiner_feedback || resultItem.examiner_trap || q.solution_rubric}
                    </p>
                    {!q.is_ai && <WhyLine id={q.question_id} />}
                    {q.formula_used && (
                      <div className="font-mono text-[10px] text-slate-400 pt-1">
                        <b>Formula:</b> {q.formula_used}
                      </div>
                    )}
                    {!resultItem.is_correct && (
                      <a
                        href={`/student/ustad?q=${encodeURIComponent(`Explain simply why the answer to this MCQ is (${q.correct_option}) ${opts[q.correct_option] || ""}: ${q.text_en}`.slice(0, 450))}`}
                        className="inline-block text-[11px] font-bold text-sky-300 hover:text-white pt-1"
                      >
                        Still confused? Ask the AI Guru why →
                      </a>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Action Bar (Submit or Reset) */}
      {questions.length > 0 && !loading && (
        <div className="bg-[#10192D] border border-slate-800 p-4 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-xs text-slate-400">
            Answered:{" "}
            <span className="text-white font-bold">
              {Object.keys(userAnswers).length} / {questions.length}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
            {aiOn && (
            <button
              onClick={handleAiPractice}
              disabled={aiLoading}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-indigo-600/80 hover:bg-indigo-500 disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              <span>{aiLoading ? "Making new questions..." : "5 new AI questions on this chapter"}</span>
            </button>
            )}
            {blitzResult ? (
              <button
                onClick={handleReset}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Retry Blitz Drill</span>
              </button>
            ) : (
              <button
                onClick={handleSubmitBlitz}
                disabled={submitting || questions.length === 0}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/40 transition-all"
              >
                {submitting ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Grading Paper Against {parseBoard(user?.board) === "AKU-EB" ? "AKU-EB" : "BSEK"} Rubric...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Submit Section A (Instant Marksheet)</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      )}

      {aiMessage && (
        <div className="p-3 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-300">{aiMessage}</div>
      )}

      {/* Realistic BSEK Score Summary Modal Banner */}
      {blitzResult && (
        <div
          className={`p-5 rounded-2xl border shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            scorePct >= 80
              ? "bg-gradient-to-r from-emerald-950/80 to-slate-900 border-emerald-500/40"
              : scorePct >= 60
              ? "bg-gradient-to-r from-sky-950/80 to-slate-900 border-sky-500/40"
              : scorePct >= 33
              ? "bg-gradient-to-r from-amber-950/80 to-slate-900 border-amber-500/40"
              : "bg-gradient-to-r from-rose-950/80 to-slate-900 border-rose-500/40"
          }`}
        >
          <div className="space-y-1">
            <span
              className={`text-xs font-bold uppercase tracking-wider ${
                scorePct >= 80
                  ? "text-emerald-400"
                  : scorePct >= 60
                  ? "text-sky-400"
                  : scorePct >= 33
                  ? "text-amber-400"
                  : "text-rose-400"
              }`}
            >
              Blitz Score
            </span>
            <div className="text-2xl font-black text-white">
              {correctCount} / {totalCount}{" "}
              <span className="text-base font-normal text-slate-400">
                ({scorePct}%)
              </span>
            </div>
            <a
              href={whatsappShare(`I scored ${correctCount}/${totalCount} on ${selectedSubject} board MCQs on BoardBrain. Can you beat me?`)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block text-[11px] font-bold text-emerald-300 hover:text-white"
            >
              Share on WhatsApp →
            </a>
            <p className="text-xs text-slate-300">
              {scorePct >= 80
                ? "🌟 Outstanding! A-1 Shield Readiness level achieved on this chapter."
                : scorePct >= 60
                ? "👍 Solid Performance! Grade A / B Level. Review minor examiner traps."
                : scorePct >= 33
                ? "⚠️ Passing Benchmark Secured (above the 33% pass mark). Review mistakes below to reach A-1."
                : "🚨 Below the 33% pass mark. Review fundamentals in Dual Study Cards before retrying."}
            </p>
          </div>
          <div
            className={`w-14 h-14 rounded-2xl border flex items-center justify-center shrink-0 ${
              scorePct >= 80
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                : scorePct >= 60
                ? "bg-sky-500/10 border-sky-500/30 text-sky-400"
                : scorePct >= 33
                ? "bg-amber-500/10 border-amber-500/30 text-amber-400"
                : "bg-rose-500/10 border-rose-500/30 text-rose-400"
            }`}
          >
            {scorePct >= 80 ? (
              <Award className="w-8 h-8" />
            ) : scorePct >= 33 ? (
              <CheckCircle2 className="w-8 h-8" />
            ) : (
              <ShieldAlert className="w-8 h-8" />
            )}
          </div>
        </div>
      )}

      {/* Spaced-Repetition Mistake Vault Section */}
      <div className="bg-[#10192D] border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Flame className="w-5 h-5 text-brand-amber" />
            <h3 className="text-sm font-bold text-white">
              Spaced-Repetition Mistake Vault ({vaultItems.length} Saved)
            </h3>
          </div>
          <span className="text-[11px] text-slate-400">
            Wrong answers come back after 1, 3, 7 and 21 days until learnt
          </span>
        </div>

        {vaultItems.length === 0 ? (
          <div className="p-6 text-center text-slate-400 text-xs bg-slate-900/60 rounded-xl border border-slate-800">
            ✓ Your Mistake Vault is clear! Incorrect answers from any blitz drill automatically appear here.
          </div>
        ) : (
          <div className="space-y-3">
            {vaultItems.map((item, idx) => (
              <div
                key={item.id || idx}
                className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
              >
                <div className="space-y-1.5 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-950/60 border border-amber-700/60 text-amber-300 uppercase">
                      {item.subject} • {item.chapter_name}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-400">
                      {item.hours_left === 0 ? (
                        <span className="text-emerald-400 font-bold">⚡ Ready to Re-Test</span>
                      ) : (
                        `⏳ Re-test in ${item.hours_left >= 48 ? `${Math.ceil(item.hours_left / 24)} days` : `${item.hours_left || 24}h`}`
                      )}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-slate-200">
                    {item.text_en}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    <span className="text-rose-400 font-medium">Your answer: {item.user_answer}</span> •{" "}
                    <span className="text-emerald-400 font-medium">Correct: {item.correct_option}</span>
                  </p>
                  <p className="text-[11px] text-amber-300/90 bg-amber-950/30 p-2 rounded-lg border border-amber-900/40">
                    {item.examiner_trap}
                  </p>
                </div>

                <div className="flex sm:flex-col items-center gap-2 shrink-0">
                  <button
                    onClick={() => handleClearVaultItem(item.question_id)}
                    className="p-2 rounded-lg bg-slate-800 hover:bg-rose-950/60 hover:text-rose-400 text-slate-400 transition-colors text-xs flex items-center gap-1.5"
                    title="Mark Resolved"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span className="sm:hidden">Resolve</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
