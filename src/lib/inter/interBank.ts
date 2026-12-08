/**
 * SERVER ONLY: the BIEK Inter question bank and its search index (the "R" of the Inter AI Guru's RAG).
 * Imported by the API route; never import this from a page.
 */
import bank from "./interBank.json";
import explanations from "./interExpl.json";
import type { InterClass, InterMetaSubject, InterRecord } from "./inter";
import { tokens } from "../pastRetrieval";
import { buildBm25, searchBm25, type Bm25Index } from "../bm25";

const ALL = bank as unknown as InterRecord[];
/** AI-written "why this answer" lines for MCQs, keyed by question id (shown labelled as AI-written). */
const WHY = explanations as Record<string, string>;

export function interMeta(): InterMetaSubject[] {
  const by = new Map<string, InterMetaSubject>();
  for (const r of ALL) {
    const key = `${r.c}|${r.s}`;
    let m = by.get(key);
    if (!m) by.set(key, (m = { subject: r.s, cls: r.c, mcqs: 0, questions: 0, years: [], topics: [] }));
    m.questions++;
    if (r.t === "mcq" && r.a) m.mcqs++;
    if (!m.years.includes(r.y)) m.years.push(r.y);
    let t = m.topics.find((x) => x.name === r.tp);
    if (!t) m.topics.push((t = { name: r.tp, mcqs: 0, questions: 0 }));
    t.questions++;
    if (r.t === "mcq" && r.a) t.mcqs++;
  }
  const out = Array.from(by.values());
  for (const m of out) {
    m.years.sort((a, b) => b - a);
    m.topics.sort((a, b) => b.questions - a.questions);
  }
  return out;
}

/**
 * Notes were written for the people checking the bank ("teacher to confirm", "I could not verify").
 * Students only see the parts that help them (misprints, why the answer is what it is).
 */
const INTERNAL = /teacher|\bI (could|am|think|have|cannot|can.t)\b|could not (be )?verif|to confirm|should confirm|unverified|not settled/i;
export function studentNote(n?: string): string | undefined {
  if (!n) return undefined;
  const kept = n.split(/(?<=[.;])\s+/).filter((part) => !INTERNAL.test(part)).join(" ").trim().replace(/[;,]\s*$/, "");
  return kept || undefined;
}

export function interQuestions(f: { cls?: number; subject?: string; topic?: string; year?: number; type?: string; limit?: number }): InterRecord[] {
  let r = ALL.filter(
    (q) =>
      (!f.cls || q.c === f.cls) &&
      (!f.subject || q.s === f.subject) &&
      (!f.topic || q.tp === f.topic) &&
      (!f.year || q.y === f.year) &&
      (!f.type || q.t === f.type)
  );
  if (f.limit) r = r.slice(0, f.limit);
  return r.map((q) => ({ ...q, ...(q.n ? { n: studentNote(q.n) } : {}), ...(WHY[q.id] ? { w: WHY[q.id] } : {}) }));
}

export interface InterSource {
  text: string;
  subject: string;
  cls: InterClass;
  type: InterRecord["t"];
  topic: string;
  years: number[];
  answer?: string;
}

let idx: Bm25Index<InterRecord> | null = null;
const index = () => (idx ??= buildBm25(ALL, (q) => [...tokens(q.x), ...tokens(q.x), ...tokens((q.o || []).join(" ")), ...tokens(q.tp)]));

const sameWording = (a: string, b: string) => {
  const A = new Set(tokens(a)), B = new Set(tokens(b));
  if (!A.size || !B.size) return false;
  let both = 0;
  A.forEach((t) => { if (B.has(t)) both++; });
  return both / Math.max(A.size, B.size) >= 0.8;
};

/** Real BIEK past-paper questions most related to the student's question ([] when nothing is clearly related). */
export function retrieveInter(question: string, opts: { cls?: number; subject?: string; k?: number } = {}): InterSource[] {
  const ix = index();
  const qToks = Array.from(new Set(tokens(question)));
  const known = qToks.filter((t) => ix.df.has(t)).length;
  const need = known <= 2 ? 1 : Math.max(2, Math.ceil(known * 0.4));
  const scored = searchBm25(ix, qToks)
    .filter((r) => r.hit >= need)
    .map(({ item, score }) => {
      if (opts.cls && item.c === opts.cls) score *= 1.15;
      if (opts.subject && item.s === opts.subject) score *= 1.15;
      return { item, score };
    })
    .sort((a, b) => b.score - a.score);
  if (!scored.length || scored[0].score < 4) return [];
  const top = scored[0].score;
  const out: InterSource[] = [];
  for (const { item: q, score } of scored) {
    if (score < top * 0.45) break;
    const twin = out.find((s) => s.subject === q.s && s.cls === q.c && sameWording(s.text, q.x));
    if (twin) {
      if (!twin.years.includes(q.y)) twin.years.push(q.y);
      continue;
    }
    if (out.length >= (opts.k ?? 4)) continue;
    out.push({
      text: q.x, subject: q.s, cls: q.c, type: q.t, topic: q.tp, years: [q.y],
      answer: q.a && q.o ? q.o["ABCD".indexOf(q.a)] : undefined,
    });
  }
  for (const s of out) s.years.sort((a, b) => a - b);
  return out;
}

export function interSourcesForPrompt(sources: InterSource[]): string {
  if (!sources.length) {
    return "No closely related BIEK past-paper question was found for this message. Do not claim it was asked in any year.";
  }
  return (
    "Real BIEK (Karachi Inter Board) past-paper questions related to this message. You may say it was asked in these years, and ONLY these:\n" +
    sources
      .map((s, i) => `${i + 1}. [Class ${s.cls} ${s.subject}, ${s.topic}, ${s.type === "mcq" ? "MCQ" : s.type === "short" ? "short question" : "long question"}, asked ${s.years.join(", ")}] ${s.text}${s.answer ? ` (correct answer: ${s.answer})` : ""}`)
      .join("\n")
  );
}
