/**
 * Textbook RAG: BM25 search over the Sindh Textbook Board books (English medium, Class 9-10).
 * SERVER ONLY (uses node:crypto and node:zlib, and the decrypted text must never reach a browser bundle).
 * The text ships encrypted in textbookData.enc.ts; BB_TEXTBOOK_KEY (Vercel env) unlocks it. Without the key
 * this module returns no passages and the Guru simply works as before.
 */
import crypto from "node:crypto";
import zlib from "node:zlib";
import { TEXTBOOK_BLOB } from "./textbookData.enc";
import { tokens } from "./pastRetrieval";

interface Passage {
  s: string; // subject
  g: number; // class (0 = Class 9-10 book)
  pg: string; // "p. 126", "p. ~146" (estimated) or "PDF p. 40"
  u: string; // unit heading, may be ""
  t: string; // text
  x?: 1; // exercise, objectives list or unit outline: mentions terms without explaining them
}

export interface TextbookSource {
  subject: string;
  grade: number;
  page: string;
  unit: string;
  text: string;
}

interface Doc {
  p: Passage;
  tf: Map<string, number>;
  len: number;
}

let index: { docs: Doc[]; df: Map<string, number>; avgLen: number } | null = null;
let failed = false;

function load() {
  if (index || failed) return index;
  const keyB64 = process.env.BB_TEXTBOOK_KEY || "";
  if (!keyB64) {
    failed = true;
    console.log("[textbook-rag] BB_TEXTBOOK_KEY not set: textbook passages are off");
    return null;
  }
  try {
    const buf = Buffer.from(TEXTBOOK_BLOB, "base64");
    const decipher = crypto.createDecipheriv("aes-256-gcm", Buffer.from(keyB64, "base64"), buf.subarray(0, 12));
    decipher.setAuthTag(buf.subarray(12, 28));
    const gz = Buffer.concat([decipher.update(buf.subarray(28)), decipher.final()]);
    const passages: Passage[] = JSON.parse(zlib.gunzipSync(gz).toString("utf8"));
    const docs: Doc[] = [];
    const df = new Map<string, number>();
    for (const p of passages) {
      const toks = tokens(p.t);
      const tf = new Map<string, number>();
      for (const t of toks) tf.set(t, (tf.get(t) || 0) + 1);
      tf.forEach((_, t) => df.set(t, (df.get(t) || 0) + 1));
      docs.push({ p, tf, len: toks.length });
    }
    index = { docs, df, avgLen: docs.reduce((s, d) => s + d.len, 0) / Math.max(docs.length, 1) };
    return index;
  } catch (e: any) {
    failed = true;
    console.log(`[textbook-rag] could not unlock the textbook text: ${String(e?.message || e).slice(0, 80)}`);
    return null;
  }
}

export function textbookRagEnabled() {
  return !!load();
}

/** The textbook passages that best explain the student's question ([] when nothing clearly matches). */
export function retrieveTextbook(question: string, opts: { grade?: number; subject?: string; k?: number } = {}): TextbookSource[] {
  const idx = load();
  if (!idx) return [];
  const { docs, df, avgLen } = idx;
  const qToks = Array.from(new Set(tokens(question)));
  const N = docs.length, k1 = 1.4, b = 0.75;
  const idfOf = (t: string) => {
    const n = df.get(t) || 0;
    return Math.log(1 + (N - n + 0.5) / (n + 0.5));
  };
  const knownToks = qToks.filter((t) => df.has(t));
  if (!knownToks.length) return [];
  const idfTotal = qToks.reduce((s, t) => s + (df.has(t) ? idfOf(t) : 3), 0);

  const scored: { d: Doc; score: number }[] = [];
  for (const d of docs) {
    let covered = 0, score = 0;
    for (const t of knownToks) {
      const f = d.tf.get(t);
      if (!f) continue;
      const idf = idfOf(t);
      covered += idf;
      score += idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * d.len) / avgLen)));
    }
    if (covered / idfTotal < 0.55) continue;
    // Prefer the student's own class and the science subject being discussed
    if (opts.grade && (d.p.g === opts.grade || d.p.g === 0)) score *= 1.2;
    if (opts.subject && d.p.s === opts.subject) score *= 1.25;
    if (d.p.x) score *= 0.3;
    scored.push({ d, score });
  }
  scored.sort((x, y) => y.score - x.score);
  if (!scored.length || scored[0].score < 5) return [];

  const top = scored[0].score;
  const out: TextbookSource[] = [];
  const seenPages = new Set<string>();
  for (const { d, score } of scored) {
    if (score < top * 0.6 || out.length >= (opts.k ?? 3)) break;
    const key = `${d.p.s}${d.p.g}${d.p.pg}`;
    if (seenPages.has(key)) continue;
    seenPages.add(key);
    out.push({ subject: d.p.s, grade: d.p.g, page: d.p.pg, unit: d.p.u, text: d.p.t });
  }
  return out;
}

export function textbookLabel(s: Pick<TextbookSource, "subject" | "grade" | "page">) {
  return `${s.subject} ${s.grade ? `Class ${s.grade}` : "Class 9-10"} textbook, ${s.page}`;
}

/** Plain-text block for the AI prompt. */
export function textbookForPrompt(sources: TextbookSource[]): string {
  if (!sources.length) return "";
  return (
    "Passages from the student's Sindh Textbook Board book (OCR text; may contain small scanning errors):\n" +
    sources.map((s, i) => `(T${i + 1}) ${textbookLabel(s)}${s.unit ? `, ${s.unit}` : ""}: ${s.text}`).join("\n") +
    "\nBase definitions, laws and explanations on these passages, using the textbook's own wording where it helps the board answer. " +
    "Fix obvious scanning errors silently. If a passage is not really about the question, ignore it. Do not invent page numbers."
  );
}
