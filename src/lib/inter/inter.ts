/**
 * BIEK (Board of Intermediate Education Karachi), Class XI-XII. Kept SEPARATE from the Matric boards (BSEK, AKU-EB):
 * its own question bank, its own search index, its own pages under /inter.
 *
 * Types and constants here are safe for the browser. The bank itself (interBank.json) is only read by the server
 * (see interBank.ts), so the pages never download thousands of questions.
 */

import HAVE from "./interSubjects.json";

export type InterClass = 11 | 12;
export type InterGroup = "Pre-Engineering" | "Pre-Medical" | "Computer Science" | "Commerce" | "Humanities";
export const INTER_GROUPS: InterGroup[] = ["Pre-Engineering", "Pre-Medical", "Computer Science", "Commerce", "Humanities"];

/** Compulsory papers every group sits (Islamiat in XI, Pakistan Studies in XII). */
export const COMPULSORY = ["English", "Urdu", "Islamiat", "Pakistan Studies"];

/** Group subjects (Karachi Inter scheme of studies) whose past papers are typed; compulsory papers are added by subjectsOf. */
export const GROUP_SUBJECTS: Record<InterGroup, string[]> = {
  "Pre-Engineering": ["Physics", "Chemistry", "Mathematics"],
  "Pre-Medical": ["Physics", "Chemistry", "Botany", "Zoology"],
  "Computer Science": ["Physics", "Mathematics", "Computer Science"],
  Commerce: ["Accounting", "Business Mathematics", "Economics", "Commercial Geography"],
  // Humanities (Arts): students choose three electives
  Humanities: [
    "Economics", "Civics", "Islamic History", "General History", "Geography", "Education", "Sociology", "Psychology", "Logic",
    "Library Science", "Computer Science", "Urdu Elective", "Urdu Literature", "Persian", "Arabic",
  ],
};

/** The subjects this group+class can practise: its electives, then the compulsory papers, only those with typed questions. */
export function subjectsOf(group: InterGroup, cls: number): string[] {
  const have = new Set<string>((HAVE as Record<string, string[]>)[String(cls)] || []);
  return [...(GROUP_SUBJECTS[group] || []), ...COMPULSORY].filter((s) => have.has(s));
}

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

/** Every subject with typed BIEK questions in either class. */
export const INTER_SUBJECTS: readonly string[] = Array.from(new Set(Object.values(HAVE as Record<string, string[]>).flat()));

/** Urdu, Persian or Arabic script: show right-to-left. */
export const isRtl = (t?: string) => /[؀-ۿ]/.test(t || "");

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

/** Subjects with typed questions in one class (teacher paper generator). */
export const classSubjects = (cls: number): string[] => (HAVE as Record<string, string[]>)[String(cls)] || [];
