"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CalendarClock, Compass, Target } from "lucide-react";
import { subjectsOf, interLabel, type InterMetaSubject } from "@/lib/inter/inter";
import { getInterMeta, useInterProfile } from "@/lib/inter/useInter";
import { oldSyllabusTopics, topicStats } from "@/lib/inter/interReview";

/** Entry tests and the Inter subjects their syllabus covers (subjects only; no weightings are claimed). */
const TESTS: Record<string, { label: string; subjects: string[] }> = {
  none: { label: "Board exam only", subjects: [] },
  MDCAT: { label: "MDCAT (medical)", subjects: ["Botany", "Zoology", "Chemistry", "Physics"] },
  ECAT: { label: "ECAT / NUST NET / FAST (engineering, computing)", subjects: ["Mathematics", "Physics", "Chemistry", "Computer Science"] },
  BUS: { label: "IBA / business-school tests", subjects: ["Mathematics"] },
};
const KEY = "bb_inter_plan";
const DAY = 86400000;
const REVISION_DAYS = 14;

interface Settings {
  date: string;
  test: string;
}
interface Row {
  subject: string;
  topic: string;
  questions: number;
  right: number;
  answered: number;
  score: number;
  inTest: boolean;
}

/**
 * Do-Raha ("two roads") planner: the board exam and the entry test on one plan.
 * Chapter priority = how often BIEK asked it (in the typed papers) x how weak this student is on it (this device only),
 * with a lift for subjects the chosen entry test also covers.
 */
export default function InterPlanPage() {
  const { profile, ready } = useInterProfile();
  const [meta, setMeta] = useState<InterMetaSubject[]>([]);
  const [settings, setSettings] = useState<Settings>({ date: "", test: "none" });
  const [stats, setStats] = useState<Record<string, Record<string, [number, number]>>>({});

  useEffect(() => {
    getInterMeta().then(setMeta).catch(() => setMeta([]));
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || "null");
      if (v && typeof v.date === "string" && TESTS[v.test]) setSettings(v);
    } catch {
      /* storage blocked */
    }
  }, []);
  const save = (p: Partial<Settings>) => {
    const next = { ...settings, ...p };
    setSettings(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* storage blocked */
    }
  };

  const subjects = subjectsOf(profile.group, profile.cls);
  useEffect(() => {
    if (!ready) return;
    const s: Record<string, Record<string, [number, number]>> = {};
    subjects.forEach((sub) => (s[sub] = topicStats(profile.cls, sub)));
    setStats(s);
  }, [ready, profile.cls, profile.group]); // eslint-disable-line react-hooks/exhaustive-deps

  const testSubjects = TESTS[settings.test]?.subjects || [];
  const rows: Row[] = useMemo(() => {
    const out: Row[] = [];
    for (const sub of subjects) {
      const m = meta.find((x) => x.subject === sub && x.cls === profile.cls);
      if (!m) continue;
      const old = oldSyllabusTopics(profile.cls, sub);
      const topics = m.topics.filter((t) => !old.includes(t.name) && t.mcqs > 0);
      const total = topics.reduce((a, t) => a + t.questions, 0) || 1;
      const inTest = testSubjects.includes(sub);
      for (const t of topics) {
        const [right, answered] = stats[sub]?.[t.name] || [0, 0];
        const weakness = answered >= 3 ? 1 - right / answered : 0.5;
        out.push({ subject: sub, topic: t.name, questions: t.questions, right, answered, inTest, score: (t.questions / total) * (0.4 + weakness) * (inTest ? 1.5 : 1) });
      }
    }
    return out.sort((a, b) => b.score - a.score);
  }, [meta, stats, subjects, profile.cls, testSubjects]);

  const daysLeft = settings.date ? Math.ceil((new Date(settings.date + "T09:00:00+05:00").getTime() - Date.now()) / DAY) : null;
  const studyDays = daysLeft === null ? null : Math.max(1, daysLeft - REVISION_DAYS);
  const perDay = studyDays === null ? 3 : Math.min(6, Math.max(2, Math.ceil(rows.length / studyDays)));
  const today = rows.slice(0, perDay);
  const mastered = rows.filter((r) => r.answered >= 5 && r.right / r.answered >= 0.8).length;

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

      <div className="bg-gradient-to-br from-[#10243a] to-[#0B1120] border border-sky-900/60 rounded-2xl p-4 space-y-1">
        <h1 className="text-lg font-bold text-white flex items-center gap-2">
          <Compass className="w-5 h-5 text-sky-400" /> Do-Raha study plan
        </h1>
        <p className="text-xs text-slate-300">
          One plan for both roads: the BIEK board exam and your entry test. Chapters are ranked by how often BIEK asks them and how you score on them here.
        </p>
      </div>

      <div className="bg-[#10192D] border border-slate-800 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="text-xs text-slate-300 space-y-1">
          <span className="font-bold flex items-center gap-1.5">
            <CalendarClock className="w-3.5 h-3.5" /> First board paper (from your date sheet)
          </span>
          <input
            type="date"
            value={settings.date}
            onChange={(e) => save({ date: e.target.value })}
            className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100"
          />
        </label>
        <label className="text-xs text-slate-300 space-y-1">
          <span className="font-bold flex items-center gap-1.5">
            <Target className="w-3.5 h-3.5" /> Entry test you are aiming for
          </span>
          <select value={settings.test} onChange={(e) => save({ test: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100">
            {Object.entries(TESTS).map(([k, t]) => (
              <option key={k} value={k}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <p className="sm:col-span-2 text-[11px] text-slate-400">
          {daysLeft === null
            ? "Add your exam date to get a day-by-day pace."
            : daysLeft <= 0
            ? "Your exam date has passed. Change it for your next exam."
            : `${daysLeft} days left. The last ${REVISION_DAYS} days are kept for revision, so you need about ${perDay} chapters a day to cover all ${rows.length}.`}
          {testSubjects.length ? ` Subjects in your entry test (${testSubjects.filter((s) => subjects.includes(s)).join(", ") || "none of your group's"}) get extra priority.` : ""}
        </p>
      </div>

      {!subjects.length && (
        <p className="text-center text-sm text-slate-400 bg-[#10192D] border border-slate-800 rounded-2xl p-6">{profile.group} questions are still being added, so there is no plan yet.</p>
      )}

      {today.length > 0 && (
        <section className="bg-[#10192D] border border-emerald-800/60 rounded-2xl p-4 space-y-2">
          <h2 className="text-sm font-bold text-white">Today&apos;s focus</h2>
          {today.map((r) => (
            <div key={r.subject + r.topic} className="flex items-center justify-between gap-3 bg-slate-900/60 border border-slate-800 rounded-xl p-3">
              <div>
                <p className="text-sm font-bold text-slate-100">
                  {r.subject}: {r.topic}
                </p>
                <p className="text-[11px] text-slate-400">
                  {r.questions} questions in the BIEK papers we have •{" "}
                  {r.answered ? `your score ${Math.round((r.right / r.answered) * 100)}% (${r.answered} answered)` : "not practised yet"}
                  {r.inTest ? " • also in your entry test" : ""}
                </p>
              </div>
              <Link
                href={`/inter/practice?subject=${encodeURIComponent(r.subject)}&topic=${encodeURIComponent(r.topic)}`}
                className="shrink-0 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold"
              >
                Practise
              </Link>
            </div>
          ))}
          <p className="text-[11px] text-slate-400">Do these, then come back: the list re-ranks as your scores change. Your mistakes return in the Daily 10.</p>
        </section>
      )}

      {rows.length > 0 && (
        <section className="bg-[#10192D] border border-slate-800 rounded-2xl p-4 space-y-2">
          <h2 className="text-sm font-bold text-white">
            Whole plan ({mastered} of {rows.length} chapters mastered)
          </h2>
          <p className="text-[11px] text-slate-400">Mastered = 80% or more over at least 5 questions. Chapters BIEK dropped in the 2024 syllabus are left out.</p>
          <ol className="space-y-1">
            {rows.map((r, i) => {
              const pct = r.answered ? Math.round((r.right / r.answered) * 100) : 0;
              return (
                <li key={r.subject + r.topic} className="flex items-center gap-2 text-xs">
                  <span className="w-6 text-right text-slate-500">{i + 1}.</span>
                  <Link href={`/inter/practice?subject=${encodeURIComponent(r.subject)}&topic=${encodeURIComponent(r.topic)}`} className="flex-1 text-slate-200 hover:text-white">
                    {r.subject}: {r.topic}
                  </Link>
                  <span className="w-20 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <span className={`block h-full ${pct >= 80 ? "bg-emerald-500" : pct >= 50 ? "bg-amber-500" : "bg-rose-500"}`} style={{ width: `${r.answered ? Math.max(pct, 4) : 0}%` }} />
                  </span>
                  <span className="w-10 text-right text-slate-400">{r.answered ? `${pct}%` : "–"}</span>
                </li>
              );
            })}
          </ol>
        </section>
      )}
      <p className="text-[10px] text-slate-500 text-center">Your plan and scores stay on this phone only.</p>
    </div>
  );
}
