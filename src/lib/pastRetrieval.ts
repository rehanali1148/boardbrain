/**
 * Past-paper retrieval (the "R" in RAG) over the real BSEK questions in pastPapers.ts.
 * BM25 keyword search, no embeddings, no network: runs the same on the server (to ground the AI)
 * and in the browser (to show sources under instant answers).
 * Repeated questions (same wording in several years) are merged so a source shows every year it was asked.
 */
import { PAST_QUESTIONS, type PastQuestion } from "./pastPapers";
import { normalise } from "./guruBank";
import { buildBm25, searchBm25, type Bm25Index } from "./bm25";

export interface PastSource {
  text: string;
  subject: string;
  paperGrade: number;
  section: "A" | "B" | "C";
  chapter: string;
  years: number[];
  /** For MCQs: the correct option's text */
  answer?: string;
  /** From an official BSEK model paper (a sample, not an exam): `years` is then the model paper's year */
  model?: boolean;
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

let index: Bm25Index<PastQuestion> | null = null;

// Question wording counts double; options and chapter help short or numeric questions match
const buildIndex = () =>
  (index ??= buildBm25(PAST_QUESTIONS, (q) => [...tokens(q.text), ...tokens(q.text), ...tokens((q.options || []).join(" ")), ...tokens(q.chapter)]));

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
  const idx = buildIndex();
  const qToks = Array.from(new Set(tokens(question)));
  // Enough question words must match: 1 for 1-2 word questions, otherwise at least 2 and 40%
  const known = qToks.filter((t) => idx.df.has(t)).length;
  const need = known <= 2 ? 1 : Math.max(2, Math.ceil(known * 0.4));
  const scored = searchBm25(idx, qToks)
    .filter((r) => r.hit >= need)
    .map(({ item: q, score }) => {
      if (opts.grade && q.topicGrade === opts.grade) score *= 1.15;
      if (opts.subject && q.subject === opts.subject) score *= 1.15;
      return { q, score };
    });
  scored.sort((x, y) => y.score - x.score);
  if (!scored.length || scored[0].score < 4) return [];

  const top = scored[0].score;
  const out: PastSource[] = [];
  for (const { q, score } of scored) {
    if (score < top * 0.45) break;
    // A model paper is never merged into real exam years (or the other way round)
    const twin = out.find((s) => !!s.model === (q.kind === "model") && s.subject === q.subject && s.chapter === q.chapter && sameWording(s.text, q.text));
    if (twin) {
      if (!twin.years.includes(q.year)) twin.years.push(q.year);
      continue;
    }
    if (out.length >= (opts.k ?? 4)) continue; // keep scanning only to merge years into what we have
    const answer = q.answer && q.options ? q.options["ABCD".indexOf(q.answer)] : undefined;
    out.push({ text: q.text, subject: q.subject, paperGrade: q.paperGrade, section: q.section, chapter: q.chapter, years: [q.year], answer, ...(q.kind === "model" ? { model: true } : {}), score: Math.round(score * 10) / 10 });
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
    const where = s.model ? `from the official BSEK MODEL paper ${s.years.join(", ")} (a sample paper, not an exam)` : `asked in ${s.years.join(", ")}`;
    return `[${i + 1}] BSEK Class ${s.paperGrade} ${s.subject}, ${kind}, ${where}, chapter "${s.chapter}": ${s.text}${ans}`;
  });
  return (
    "Related BSEK questions (typed from the original papers):\n" +
    lines.join("\n") +
    "\nUse them to match the board's wording and what examiners ask. If you mention past-paper years, use ONLY the years listed here as 'asked in'. " +
    "Never call a model-paper question an exam question. " +
    "If a listed question is not really about the student's question, ignore it."
  );
}

/** Short label for a source chip: "BSEK Class 10 Physics · 2016, 2019" or "BSEK Model Paper 2023 · Class 10 Physics". */
export function sourceLabel(s: Pick<PastSource, "paperGrade" | "subject" | "years" | "model">) {
  return s.model ? `BSEK Model Paper ${s.years.join(", ")} · Class ${s.paperGrade} ${s.subject}` : `BSEK Class ${s.paperGrade} ${s.subject} · ${s.years.join(", ")}`;
}
