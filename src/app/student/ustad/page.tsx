"use client";

import React, { useState, useRef, useEffect } from "react";
import WorldRefs from "@/components/learn/WorldRefs";
import { useAuth } from "@/lib/authContext";
import { escalateDoubt, askGuru, getTextbookSources, type TextbookRef } from "@/lib/api";
import { PhotoQuestionButton } from "@/components/learn/AiTools";
import { learnerSummaryForAI, recordGuruQuestion } from "@/lib/learnerModel";
import { solveNumerical } from "@/lib/guruSolver";
import { matchBank } from "@/lib/guruBank";
import { queryAiGuruKnowledge } from "@/lib/curriculumData";
import { retrievePast, sourceLabel, type PastSource } from "@/lib/pastRetrieval";
import { parseBoard } from "@/lib/boards";
import { OPEN_PILOT, feedbackHref } from "@/lib/pilot";
import { track } from "@vercel/analytics";
import KaTeXRenderer from "@/components/math/KaTeXRenderer";
import {
  MessageSquareHeart,
  Send,
  Sparkles,
  HelpCircle,
  Mic,
  Share2,
  CheckCircle2,
  Lightbulb,
  BookOpen,
  Award,
  ArrowRight
} from "lucide-react";

interface Message {
  refQuery?: string;
  role: "user" | "ustad";
  text: string;
  isAi?: boolean;
  misconception?: string;
  /** Real BSEK past-paper questions related to this answer (RAG sources) */
  pastSources?: Omit<PastSource, "score">[];
  /** Pages of the student's Sindh textbook that explain this topic (textbook RAG) */
  textbookSources?: TextbookRef[];
  structuredData?: {
    headline: string;
    explanation: string;
    formula?: string;
    unit?: string;
    stepTip: string;
    challengeQuestion: string;
  };
}

export default function SocraticUstadPage() {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "ustad",
      text: "Assalam-o-Alaikum! Main aap ka Board Exam AI Guru hoon. Sindh Board (BSEK) aur Aga Khan Board (AKU-EB) ke syllabus, numericals, definitions ya paper presentation mein koi bhi sawal poochein. Hum step-by-step master karein ge!",
    },
  ]);
  const [inputText, setInputText] = useState("");
  const [escalated, setEscalated] = useState(false);
  const [escalateMessage, setEscalateMessage] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const STARTER_CHIPS = [
    "Ohm ka qanoon samjhao",
    "A car starts from rest and reaches 20 m/s in 5 s. Find acceleration",
    "Mitosis aur meiosis mein farq",
    "Le Chatelier's principle kya hai?",
    "Moles in 9 g of H2O",
    "Three resistors 2 ohm, 3 ohm and 6 ohm in parallel",
    "Object 12 cm from concave mirror, focal length 8 cm, image?",
    "🎯 High-Yield Practice Paper (80/20 Strategy)",
    "✍️ Topper Paper Presentation Blueprint",
    "S.I Unit rules & list",
    "Sir concave mirror mein focal length kab negative hoti hai?",
    "Titration mein rough reading kyun discard karte hain?",
    "Pendulum ka mass triple karne se time period par kya farq parta hai?",
    "Ohm's law mein temperature constant rakhna kyun zaroori hai?",
    "Dynamic Equilibrium aur Kc ka formula",
  ];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  const [lastSubject, setLastSubject] = useState("Physics");
  const [rated, setRated] = useState<Record<number, "up" | "down">>({});
  const rate = (idx: number, v: "up" | "down", headline: string) => {
    setRated((r) => ({ ...r, [idx]: v }));
    try {
      track("guru_rating", { rating: v, topic: headline.slice(0, 80) });
    } catch {
      /* analytics off */
    }
  };

  /** Instant answers come from the phone; fetch the matching textbook pages afterwards and add them to that answer. */
  const attachTextbook = (msgIndex: number, question: string, subject?: string) => {
    getTextbookSources(question, user?.class_grade || 10, subject).then((refs) => {
      if (!refs.length) return;
      setMessages((list) => list.map((m, i) => (i === msgIndex && m.role === "ustad" ? { ...m, textbookSources: refs } : m)));
    });
  };

  const handleSend = async (textToSend?: string) => {
    const text = (textToSend || inputText).trim();
    if (!text || isTyping) return;

    const newMsgs: Message[] = [...messages, { role: "user", text }];
    setMessages(newMsgs);
    setInputText("");
    setIsTyping(true);
    recordGuruQuestion(text);

    // 0. Instant answers, no AI: numerical solver first, then the prepared answer bank
    const local = solveNumerical(text) || matchBank(text, user?.class_grade);
    try {
      track("guru_question", { answered_by: local ? local.source : "ai_or_fallback" });
    } catch {
      /* analytics off */
    }
    if (local) {
      const past = retrievePast(text, { grade: user?.class_grade, k: 3, board: parseBoard(user?.board) });
      attachTextbook(newMsgs.length, text, past[0]?.subject);
      setMessages([
        ...newMsgs,
        {
          role: "ustad",
          text: `${local.headline}\n\n${local.explanation}`,
          pastSources: past,
          structuredData: {
            headline: local.headline,
            explanation: local.explanation,
            formula: local.formula,
            unit: local.unit,
            stepTip: local.stepTip,
            challengeQuestion: local.challengeQuestion,
          },
        },
      ]);
      setIsTyping(false);
      return;
    }

    // 1. Real AI Guru (Gemini), personalised with this student's learner profile
    try {
      const history = messages.slice(1).map((m) => ({ role: m.role === "user" ? ("user" as const) : ("model" as const), text: m.text }));
      const ai = await askGuru({
        message: text,
        history,
        class_grade: user?.class_grade || 10,
        board: user?.board || "BSEK",
        learner_profile: learnerSummaryForAI(),
      });
      if (ai?.detected_subject) setLastSubject(ai.detected_subject);
      const explanation = [ai.explanation, ai.real_life_example ? `\n\n🌍 Real-life example:\n${ai.real_life_example}` : "", ai.board_answer ? `\n📝 Board answer:\n${ai.board_answer}` : ""].join("");
      setMessages([
        ...newMsgs,
        {
          role: "ustad",
          text: `${ai.headline}\n\n${explanation}`,
          isAi: true,
          misconception: ai.misconception_spotted || "",
          pastSources: Array.isArray(ai.past_sources) ? ai.past_sources : [],
          textbookSources: Array.isArray(ai.textbook_sources) ? ai.textbook_sources : [],
          refQuery: [ai.detected_chapter && ai.detected_chapter !== "General" ? ai.detected_chapter : ai.headline, ai.detected_subject].filter(Boolean).join(" "),
          structuredData: {
            headline: ai.headline,
            explanation,
            formula: ai.formula || undefined,
            unit: ai.unit || undefined,
            stepTip: ai.step_tip,
            challengeQuestion: ai.challenge_question,
          },
        },
      ]);
      setIsTyping(false);
      return;
    } catch (e: any) {
      const msg = String(e?.message || "");
      if (msg.includes("Too many")) {
        setMessages([...newMsgs, { role: "ustad", text: msg }]);
        setIsTyping(false);
        return;
      }
      // AI off or unreachable: fall through to the built-in answers
    }

    // 2. Built-in answer cards (used when the AI is off)
    const knowledge = queryAiGuruKnowledge(text);
    attachTextbook(newMsgs.length, text);
    setMessages([
      ...newMsgs,
      {
        role: "ustad",
        text: `${knowledge.headline}\n\n${knowledge.explanation}`,
        pastSources: retrievePast(text, { grade: user?.class_grade, k: 3, board: parseBoard(user?.board) }),
        structuredData: knowledge,
      },
    ]);
    setIsTyping(false);
  };

  // "Ask the AI Guru" from a past paper opens /student/ustad?q=<question>: ask it once, straight away
  const askedFromLink = useRef(false);
  useEffect(() => {
    if (askedFromLink.current) return;
    const fromLink = new URLSearchParams(window.location.search).get("q");
    // Search-engine crawlers render this page too: never spend an AI call on them.
    const isBot = /bot|crawl|spider|slurp|lighthouse|headless/i.test(navigator.userAgent);
    if (fromLink && !isBot) {
      askedFromLink.current = true;
      handleSend(fromLink.slice(0, 1500));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleEscalateToTeacher = async () => {
    try {
      const lastUserMsg = [...messages].reverse().find((m) => m.role === "user")?.text || "General Board Query";
      const lastAi = [...messages].reverse().find((m) => m.role === "ustad" && m.misconception);
      const res = await escalateDoubt(lastSubject, "Question from AI Guru", lastUserMsg, lastAi?.misconception || "");
      setEscalated(true);
      setEscalateMessage(res.message);
    } catch (e) {
      alert("Doubt ticket forwarded to Sir Farhan Ahmed.");
    }
  };

  return (
    <div className="space-y-4 max-w-3xl mx-auto flex flex-col h-[calc(100vh-140px)]">
      {/* Title Bar */}
      <div className="border-b border-slate-800 pb-3 flex items-center justify-between shrink-0">
        <div>
          <h1 className="text-lg font-bold text-white flex items-center gap-2">
            <MessageSquareHeart className="w-5 h-5 text-brand-emerald" />
            <span>Socratic AI Guru (Your Board Exam Guru)</span>
          </h1>
          <p className="text-xs text-slate-400">
            Ask any question in Roman Urdu or English. Complete board explanations with formulas & units.
          </p>
        </div>

        {/* Open pilot: no teacher behind the site yet, so ask for feedback instead */}
        {OPEN_PILOT ? (
          <a
            href={feedbackHref("BoardBrain AI Guru feedback")}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track("feedback_open", { from: "guru" })}
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-brand-amber text-slate-950 hover:bg-amber-400 shadow-sm flex items-center gap-1.5"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Give feedback</span>
          </a>
        ) : (
        <button
          onClick={handleEscalateToTeacher}
          disabled={escalated}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
            escalated
              ? "bg-emerald-950 border border-emerald-800 text-emerald-400"
              : "bg-brand-amber text-slate-950 hover:bg-amber-400 shadow-sm"
          }`}
        >
          {escalated ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Escalated to Teacher</span>
            </>
          ) : (
            <>
              <Share2 className="w-3.5 h-3.5" />
              <span>Ask My Teacher</span>
            </>
          )}
        </button>
        )}
      </div>

      {/* Escalation Success Alert */}
      {escalated && (
        <div className="bg-emerald-950/20 border border-emerald-800/50 p-2.5 rounded-xl text-xs text-emerald-300 flex items-center gap-2 shrink-0 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{escalateMessage || `Doubt ticket sent to your teacher.`}</span>
        </div>
      )}

      {/* Pre-scoped Starter Chips */}
      <div className="flex gap-1.5 overflow-x-auto py-1 scrollbar-none shrink-0">
        {STARTER_CHIPS.map((chip, idx) => (
          <button
            key={idx}
            onClick={() => handleSend(chip)}
            className="px-2.5 py-1 rounded-full bg-slate-900 border border-slate-800 hover:border-brand-emerald text-[11px] text-slate-300 whitespace-nowrap transition-all shrink-0 hover:text-white"
          >
            {chip}
          </button>
        ))}
      </div>

      {/* Chat Messages Feed */}
      <div className="flex-1 overflow-y-auto space-y-4 p-4 bg-[#10192D] border border-slate-800 rounded-2xl">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[85%] rounded-2xl p-4 text-xs space-y-2.5 shadow-md ${
                m.role === "user"
                  ? "bg-emerald-600 text-white rounded-tr-none font-medium text-sm"
                  : "bg-slate-900 border border-slate-800 text-slate-200 rounded-tl-none leading-relaxed"
              }`}
            >
              {/* User text */}
              {m.role === "user" && <p>{m.text}</p>}

              {/* Ustad AI response with Structured Board Knowledge Cards */}
              {m.role === "ustad" && (
                <div className="space-y-3">
                  {m.structuredData ? (
                    <>
                      <div className="flex items-center gap-1.5 text-brand-emerald font-bold text-sm border-b border-slate-800 pb-2">
                        <Sparkles className="w-4 h-4 text-brand-emerald shrink-0" />
                        <span>{m.structuredData.headline}</span>
                      </div>

                      <p className="text-slate-200 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap">
                        {m.structuredData.explanation}
                      </p>

                      {m.misconception && (
                        <div className="p-2.5 bg-rose-950/30 border border-rose-500/30 rounded-xl text-[11px] text-rose-200">
                          <b>🧠 I think this is where you got stuck:</b> {m.misconception}
                        </div>
                      )}

                      {/* Formula Box */}
                      {m.structuredData.formula && (
                        <div className="p-3 bg-slate-950/80 border border-emerald-500/30 rounded-xl space-y-1">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                            Board Standard Formula:
                          </span>
                          <div className="text-sm font-bold text-white font-mono">
                            <KaTeXRenderer math={m.structuredData.formula} />
                          </div>
                        </div>
                      )}

                      {/* SI Unit Box */}
                      {m.structuredData.unit && (
                        <div className="p-2.5 bg-slate-950/50 border border-sky-500/30 rounded-xl flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-medium">SI Unit & Dimensions:</span>
                          <span className="font-bold text-sky-300 font-mono">
                            {m.structuredData.unit}
                          </span>
                        </div>
                      )}

                      {/* Examiner Step-Marking Tip */}
                      <div className="p-2.5 bg-amber-950/20 border border-amber-500/30 rounded-xl text-[11px] text-amber-200 flex items-start gap-2">
                        <Lightbulb className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                        <p>{m.structuredData.stepTip}</p>
                      </div>

                      {/* Socratic Challenge Question */}
                      <div className="p-3 bg-blue-950/30 border border-blue-500/30 rounded-xl space-y-1.5">
                        <span className="text-[10px] font-bold text-sky-400 uppercase tracking-wider flex items-center gap-1">
                          <HelpCircle className="w-3.5 h-3.5" />
                          <span>AI Guru Socratic Challenge:</span>
                        </span>
                        <p className="text-xs font-semibold text-slate-100">
                          {m.structuredData.challengeQuestion}
                        </p>
                      </div>

                      {m.refQuery && <WorldRefs query={m.refQuery} level="matric" />}

                      {/* Textbook RAG: where to read this in the student's own Sindh textbook */}
                      {m.textbookSources && m.textbookSources.length > 0 && (
                        <div className="p-3 bg-slate-950/60 border border-emerald-500/30 rounded-xl space-y-2">
                          <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1">
                            <BookOpen className="w-3.5 h-3.5" />
                            <span>{parseBoard(user?.board) === "AKU-EB" ? "Also explained in the Sindh textbook (reference)" : "Read it in your Sindh textbook"}</span>
                          </span>
                          {m.textbookSources.map((t, ti) => (
                            <div key={ti} className="text-[11px] text-slate-300 leading-snug">
                              <span className="font-bold text-emerald-300">
                                {t.subject} {t.grade ? `Class ${t.grade}` : "Class 9-10"} · {t.page.replace("~", "about ")}
                              </span>
                              {t.unit && <span className="text-slate-500"> · {t.unit}</span>}
                              <p className="text-slate-400 italic">&ldquo;{t.excerpt}&rdquo;</p>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* RAG sources: the real past-paper questions this answer is grounded in */}
                      {m.pastSources && m.pastSources.length > 0 && (
                        <div className="p-3 bg-slate-950/60 border border-amber-500/30 rounded-xl space-y-2">
                          <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1">
                            <BookOpen className="w-3.5 h-3.5" />
                            <span>{m.pastSources.some((s) => s.board === "AKU-EB")
                                ? "In AKU-EB's official model papers"
                                : m.pastSources.every((s) => s.model) ? "In the Karachi Board model paper" : "Asked in the Karachi Board (real past papers)"}</span>
                          </span>
                          {m.pastSources.map((s, si) => (
                            <div key={si} className="text-[11px] text-slate-300 leading-snug">
                              <span className="font-mono font-bold text-amber-300">{sourceLabel(s)}</span>
                              <span className="text-slate-500"> · {s.section === "A" ? "MCQ" : s.section === "B" ? "Short Q" : "Long Q"}</span>
                              <p className="text-slate-200">
                                {s.text.length > 280 ? s.text.slice(0, 277) + "…" : s.text}
                                {s.answer ? <span className="text-emerald-400"> → {s.answer}</span> : null}
                              </p>
                            </div>
                          ))}
                          <a href="/student/past-papers" className="inline-block text-[10px] font-bold text-sky-400 underline">
                            Open the full past papers →
                          </a>
                        </div>
                      )}

                      {/* Was this helpful? (counted anonymously for the pilot report) */}
                      <div className="flex items-center gap-2 pt-1 text-[11px] text-slate-400">
                        {rated[idx] ? (
                          <span className="text-emerald-400">Thanks for the feedback!</span>
                        ) : (
                          <>
                            <span>Helpful?</span>
                            <button
                              onClick={() => rate(idx, "up", m.structuredData!.headline)}
                              className="px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-emerald-900"
                              aria-label="Helpful"
                            >
                              👍
                            </button>
                            <button
                              onClick={() => rate(idx, "down", m.structuredData!.headline)}
                              className="px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-rose-900"
                              aria-label="Not helpful"
                            >
                              👎
                            </button>
                            <a
                              href={feedbackHref("BoardBrain: wrong or unclear answer", `Question/answer: ${m.structuredData!.headline}\n\nWhat was wrong:`)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="underline hover:text-slate-200"
                            >
                              Report a mistake
                            </a>
                          </>
                        )}
                      </div>
                    </>
                  ) : (
                    <p className="whitespace-pre-wrap">{m.text}</p>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}

        {isTyping && (
          <div className="flex justify-start">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl rounded-tl-none p-3.5 flex items-center gap-2 text-xs text-slate-400">
              <div className="w-2 h-2 rounded-full bg-brand-emerald animate-bounce" />
              <div className="w-2 h-2 rounded-full bg-brand-emerald animate-bounce delay-150" />
              <div className="w-2 h-2 rounded-full bg-brand-emerald animate-bounce delay-300" />
              <span>AI Guru is thinking...</span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Bar */}
      <div className="bg-[#10192D] border border-slate-800 rounded-2xl p-2 flex items-center gap-2 shrink-0">
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSend()}
          placeholder="Ask in Roman Urdu or English (e.g. 'Velocity Formula', 'Concave mirror focal length')..."
          className="flex-1 bg-transparent border-none text-xs text-slate-100 placeholder:text-slate-500 outline-none px-3 py-2"
        />

        <PhotoQuestionButton onText={(t) => handleSend(t)} />
        <button
          onClick={() => handleSend()}
          disabled={!inputText.trim()}
          className="w-9 h-9 rounded-xl bg-brand-emerald text-slate-950 hover:bg-emerald-400 disabled:opacity-40 disabled:hover:bg-brand-emerald flex items-center justify-center transition-all shadow-md shrink-0"
        >
          <Send className="w-4 h-4" />
        </button>
      </div>
      <p className="text-[10px] text-slate-500 text-center shrink-0">
        The AI Guru can make mistakes. Check important answers with your textbook or teacher.
      </p>
    </div>
  );
}
