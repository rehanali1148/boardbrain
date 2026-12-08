/**
 * BIEK (Board of Intermediate Education Karachi), Class XI-XII. Kept SEPARATE from the Matric boards (BSEK, AKU-EB):
 * its own question bank, its own search index, its own pages under /inter.
 *
 * Types and constants here are safe for the browser. The bank itself (interBank.json) is only read by the server
 * (see interBank.ts), so the pages never download thousands of questions.
 */

export type InterClass = 11 | 12;
export type InterGroup = "Pre-Engineering" | "Pre-Medical" | "Computer Science" | "Commerce" | "Humanities";
export const INTER_GROUPS: InterGroup[] = ["Pre-Engineering", "Pre-Medical", "Computer Science", "Commerce", "Humanities"];

/** Subjects with a typed question bank, per group (Karachi Inter scheme of studies). */
export const GROUP_SUBJECTS: Record<InterGroup, string[]> = {
  "Pre-Engineering": ["Physics", "Chemistry", "Mathematics"],
  "Pre-Medical": ["Physics", "Chemistry", "Botany", "Zoology"],
  "Computer Science": ["Physics", "Mathematics", "Computer Science"],
  // Commerce books are not freely available; commerce subjects come later from the past papers and the BIEK syllabus
  Commerce: [],
  // Humanities (Arts): only Computer Science (Arts Group) papers are typed so far; the other subjects come later
  Humanities: ["Computer Science"],
};

/** Class XII Computer Science has two options on the same paper; a student sits only one. */
export type CsOption = "C" | "VB";
export const csOptionOf = (group: string): CsOption | null =>
  /Programming using C/i.test(group) ? "C" : /Visual Basic/i.test(group) ? "VB" : null;

/** Two options printed with the same text: picking either copy is right. */
export function isRightOption(q: { o?: string[]; a?: string }, letter: string): boolean {
  if (!q.a) return false;
  if (letter === q.a) return true;
  const L = ["A", "B", "C", "D"];
  const norm = (t?: string) => (t || "").replace(/\s+/g, " ").trim().toLowerCase();
  const mine = norm(q.o?.[L.indexOf(letter)]);
  return !!mine && mine === norm(q.o?.[L.indexOf(q.a)]);
}

export const INTER_SUBJECTS = ["Physics", "Chemistry", "Botany", "Zoology", "Mathematics", "Computer Science"] as const;

/** One question as stored in interBank.json (short keys keep the file small). */
export interface InterRecord {
  id: string;
  c: InterClass;
  s: string; // subject
  y: number; // year
  g: string; // group printed on the paper
  sec: string; // A (MCQ) / B (short) / C (long)
  q: string; // question number as printed
  t: "mcq" | "short" | "long";
  x: string; // question text
  tp: string; // chapter / topic
  o?: string[]; // MCQ options (printed order)
  a?: "A" | "B" | "C" | "D"; // worked-out answer (absent when it could not be settled)
  m?: number; // marks
  n?: string; // note: misprint, scan mark was wrong, teacher should confirm...
  w?: string; // AI-written explanation of the answer (MCQs), pending teacher check
}

export interface InterMetaSubject {
  subject: string;
  cls: InterClass;
  mcqs: number;
  questions: number;
  years: number[];
  topics: { name: string; mcqs: number; questions: number }[];
}

export const interLabel = (c: InterClass) => (c === 11 ? "Class XI (Part I)" : "Class XII (Part II)");
