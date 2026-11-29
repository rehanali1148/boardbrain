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
import { buildBm25, searchBm25, type Bm25Index } from "./bm25";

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

let index: Bm25Index<Passage> | null = null;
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
    index = buildBm25(passages, (p) => tokens(p.t));
    return index;
  } catch (e: any) {
    failed = true;
    console.log(`[textbook-rag] could not unlock the textbook text: ${String(e?.message || e).slice(0, 80)}`);
    return null;
  }
}

/** The textbook passages that best explain the student's question ([] when nothing clearly matches). */
export function retrieveTextbook(question: string, opts: { grade?: number; subject?: string; k?: number } = {}): TextbookSource[] {
  const idx = load();
  if (!idx) return [];
  const scored = searchBm25(idx, Array.from(new Set(tokens(question)))).map(({ item: p, score }) => {
    // Prefer the student's own class and the science subject being discussed; exercises and outlines rank last
    if (opts.grade && (p.g === opts.grade || p.g === 0)) score *= 1.2;
    if (opts.subject && p.s === opts.subject) score *= 1.25;
    if (p.x) score *= 0.3;
    return { p, score };
  });
  scored.sort((x, y) => y.score - x.score);
  if (!scored.length || scored[0].score < 5) return [];

  const top = scored[0].score;
  const out: TextbookSource[] = [];
  const seenPages = new Set<string>();
  for (const { p, score } of scored) {
    if (score < top * 0.6 || out.length >= (opts.k ?? 3)) break;
    const key = `${p.s}${p.g}${p.pg}`;
    if (seenPages.has(key)) continue;
    seenPages.add(key);
    out.push({ subject: p.s, grade: p.g, page: p.pg, unit: p.u, text: p.t });
  }
  return out;
}

export function textbookLabel(s: Pick<TextbookSource, "subject" | "grade" | "page">) {
  return `${s.subject} ${s.grade ? `Class ${s.grade}` : "Class 9-10"} textbook, ${s.page}`;
}

/** Plain-text block for the AI prompt. */
export function textbookForPrompt(sources: TextbookSource[], board: "BSEK" | "AKU-EB" = "BSEK"): string {
  if (!sources.length) return "";
  return (
    (board === "AKU-EB"
      ? "Passages from the Sindh Textbook Board book, as a REFERENCE only (this AKU-EB student may study from a different textbook, so never tell them a page number of 'your book'; OCR text, may contain small scanning errors):\n"
      : "Passages from the student's Sindh Textbook Board book (OCR text; may contain small scanning errors):\n") +
    sources.map((s, i) => `(T${i + 1}) ${textbookLabel(s)}${s.unit ? `, ${s.unit}` : ""}: ${s.text}`).join("\n") +
    "\nBase definitions, laws and explanations on these passages, using the textbook's own wording where it helps the board answer. " +
    "Fix obvious scanning errors silently. If a passage is not really about the question, ignore it. Do not invent page numbers."
  );
}
