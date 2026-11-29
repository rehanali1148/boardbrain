/**
 * Past-paper retrieval (the "R" in RAG) over the real BSEK questions in pastPapers.ts.
 * BM25 keyword search, no embeddings, no network: runs the same on the server (to ground the AI)
 * and in the browser (to show sources under instant answers).
 * Repeated questions (same wording in several years) are merged so a source shows every year it was asked.
 */
import { PAST_QUESTIONS, type PastQuestion } from "./pastPapers";
import { normalise } from "./guruBank";

export interface PastSource {
  text: string;
  subject: string;
  paperGrade: number;
  section: "A" | "B" | "C";
  chapter: string;
  years: number[];
  /** For MCQs: the correct option's text */
  answer?: string;
  score: number;
}

const STOP = new Set(
  ("a an the of to in on at for by with from and or is are was were be been being it its this that these those what which who whom how why when " +
    "where do does did can could will would shall should may might must has have had not no yes than then into as also any all each per write " +
    "define describe explain state give find calculate name mention list discuss differentiate between briefly short note notes following " +
    "terms term draw diagram labelled labeled marks mark answer question questions about tell me please sir madam ji use used using one two " +
    "you your yours we our us they them he she his her my mine mean meant by hello hi hey salam assalam alaikum thanks thank ok okay good " +
    "nice bad very much more most some other kindly help need want know get got make made like just only so if but " +
    // Roman Urdu fillers
    "kab kyun kyon kiun kaise kese kaisay kitna kitni kitne ko se say par pe ne tha thi the yeh ye woh wo jab agar kar karo karna karte " +
    "krna krte hum aap ap mujhe muje raha rahi rahe hota hoti hote hua hui hue jata jati jate wala wali wale kuch koi bhi sab acha achha " +
    "matlab yani bata bataye bataen samjha samjhay samjhaen sawal jawab chahiye likh likho likhein likhen likhna likhe likhain " +
    "board exam paper important imp aata aati aate ata ati ate parhna parho padhna yaad tarika tareeqa asaan aasan lafz lafzon alfaz " +
    "tarah hal karun karen karein kren parta padta parti padti lagta lagti batao samjhao " +
    "kis kise kisi kaun kon konsa konsi kaunsa kaunsi kahan kidhar kaam kam karta karti krta krti kia kiya kiye liye lie wajah " +
    "sakta sakti sakte skta hy hai hain he ho hon hona hogi hoga honge nahi nahin nhi na zara thoda thora sirf bas abhi phir fir " +
    "dono teeno saath sath andar bahar upar neeche niche zyada ziada matlb maloom pata chalta chalti diya diye gaya gayi gaye")
    .split(" ")
);

function stem(w: string) {
  if (w.length > 4 && w.endsWith("ies")) return w.slice(0, -3) + "y";
  if (w.length > 4 && w.endsWith("es") && !w.endsWith("ses")) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) return w.slice(0, -1);
  return w;
}

export function tokens(text: string): string[] {
  return normalise(text)
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP.has(w))
    .map(stem);
}

interface Doc {
  q: PastQuestion;
  tf: Map<string, number>;
  len: number;
}

let index: { docs: Doc[]; df: Map<string, number>; avgLen: number } | null = null;

function buildIndex() {
  if (index) return index;
  const docs: Doc[] = [];
  const df = new Map<string, number>();
  for (const q of PAST_QUESTIONS) {
    // Question wording counts double; options and chapter help short or numeric questions match
    const toks = [...tokens(q.text), ...tokens(q.text), ...tokens((q.options || []).join(" ")), ...tokens(q.chapter)];
    const tf = new Map<string, number>();
    for (const t of toks) tf.set(t, (tf.get(t) || 0) + 1);
    tf.forEach((_, t) => df.set(t, (df.get(t) || 0) + 1));
    docs.push({ q, tf, len: toks.length });
  }
  const avgLen = docs.reduce((s, d) => s + d.len, 0) / Math.max(docs.length, 1);
  index = { docs, df, avgLen };
  return index;
}

const sameWording = (a: string, b: string) => {
  const A = new Set(tokens(a)), B = new Set(tokens(b));
  if (!A.size || !B.size) return false;
  let both = 0;
  A.forEach((t) => { if (B.has(t)) both++; });
  return both / Math.max(A.size, B.size) >= 0.8;
};

/**
 * Past-paper questions most related to the student's question.
 * Returns [] when nothing is clearly related, so the caller never shows a weak "source".
 */
export function retrievePast(question: string, opts: { grade?: number; subject?: string; k?: number } = {}): PastSource[] {
  const { docs, df, avgLen } = buildIndex();
  const qToks = Array.from(new Set(tokens(question)));
  if (!qToks.length) return [];
  const N = docs.length, k1 = 1.4, b = 0.75;

  const idfOf = (t: string) => {
    const n = df.get(t) || 0;
    return Math.log(1 + (N - n + 0.5) / (n + 0.5));
  };
  const knownToks = qToks.filter((t) => df.has(t));
  const known = knownToks.length;
  if (!known) return [];
  // A subject word the papers never use (e.g. "chatelier") weighs against a match as heavily as the rarest word,
  // so "Le Chatelier's principle" does not match every question containing "principle"
  // (a fixed, moderate weight, because an unknown word may also be a Roman Urdu filler we do not list)
  const idfTotal = qToks.reduce((s, t) => s + (df.has(t) ? idfOf(t) : 3), 0);

  const scored: { d: Doc; score: number; hit: number }[] = [];
  for (const d of docs) {
    // At least ~half of the question's meaning (weighted by how distinctive each word is) must be in the paper question
    let covered = 0;
    for (const t of knownToks) if (d.tf.has(t)) covered += idfOf(t);
    if (covered / idfTotal < 0.5) continue;
    let score = 0, hit = 0;
    for (const t of qToks) {
      const f = d.tf.get(t);
      if (!f) continue;
      hit++;
      const n = df.get(t) || 0;
      const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
      score += idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * d.len) / avgLen)));
    }
    if (!hit) continue;
    // Enough of the question must be covered: 1 word for 1-2 word questions, otherwise at least 2 and half
    const need = known <= 2 ? 1 : Math.max(2, Math.ceil(known * 0.4));
    if (hit < need) continue;
    if (opts.grade && d.q.topicGrade === opts.grade) score *= 1.15;
    if (opts.subject && d.q.subject === opts.subject) score *= 1.15;
    scored.push({ d, score, hit });
  }
  scored.sort((x, y) => y.score - x.score);
  if (!scored.length || scored[0].score < 4) return [];

  const top = scored[0].score;
  const out: PastSource[] = [];
  for (const { d, score } of scored) {
    if (score < top * 0.45) break;
    const q = d.q;
    const twin = out.find((s) => s.subject === q.subject && s.chapter === q.chapter && sameWording(s.text, q.text));
    if (twin) {
      if (!twin.years.includes(q.year)) twin.years.push(q.year);
      continue;
    }
    if (out.length >= (opts.k ?? 4)) continue; // keep scanning only to merge years into what we have
    const answer = q.answer && q.options ? q.options["ABCD".indexOf(q.answer)] : undefined;
    out.push({ text: q.text, subject: q.subject, paperGrade: q.paperGrade, section: q.section, chapter: q.chapter, years: [q.year], answer, score: Math.round(score * 10) / 10 });
  }
  for (const s of out) s.years.sort((a, b) => a - b);
  return out;
}

/** Plain-text block for the AI prompt. */
export function sourcesForPrompt(sources: PastSource[]): string {
  if (!sources.length) {
    return "Related real BSEK past-paper questions: none found in BoardBrain's typed papers. Do not mention any past-paper years.";
  }
  const lines = sources.map((s, i) => {
    const kind = s.section === "A" ? "MCQ" : s.section === "B" ? "short question" : "long question";
    const ans = s.answer ? ` (correct option: ${s.answer})` : "";
    return `[${i + 1}] BSEK Class ${s.paperGrade} ${s.subject}, ${kind}, asked in ${s.years.join(", ")}, chapter "${s.chapter}": ${s.text}${ans}`;
  });
  return (
    "Related real BSEK past-paper questions (typed from the original papers):\n" +
    lines.join("\n") +
    "\nUse them to match the board's wording and what examiners ask. If you mention past-paper years, use ONLY the years listed here. " +
    "If a listed question is not really about the student's question, ignore it."
  );
}

/** Short label for a source chip: "BSEK Class 10 Physics · 2016, 2019". */
export function sourceLabel(s: Pick<PastSource, "paperGrade" | "subject" | "years">) {
  return `BSEK Class ${s.paperGrade} ${s.subject} · ${s.years.join(", ")}`;
}
