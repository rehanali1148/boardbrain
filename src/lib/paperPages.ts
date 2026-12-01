/**
 * Public, search-indexable paper pages (/papers/<slug>): one page per paper BoardBrain holds,
 * e.g. "bsek-class-10-physics-2019" or "aku-eb-class-9-chemistry-model-paper-2026".
 */
import { papersFor, type PastQuestion } from "./pastPapers";
import type { Board } from "./boards";

export interface PaperPage {
  slug: string;
  board: Board;
  grade: number;
  subject: string;
  year: number;
  model: boolean;
  title: string;
  questions: PastQuestion[];
}

const slugOf = (board: Board, grade: number, subject: string, year: number, model: boolean) =>
  `${board === "AKU-EB" ? "aku-eb" : "bsek"}-class-${grade}-${subject.toLowerCase().replace(/\s+/g, "-")}-${model ? "model-paper-" : ""}${year}`;

export const boardLabel = (b: Board) => (b === "AKU-EB" ? "AKU-EB" : "BSEK Karachi Board");

let cache: PaperPage[] | null = null;

export function allPaperPages(): PaperPage[] {
  if (cache) return cache;
  const map = new Map<string, PaperPage>();
  (["BSEK", "AKU-EB"] as Board[]).forEach((board) =>
    papersFor(board).forEach((q) => {
      const model = q.kind === "model";
      const slug = slugOf(board, q.paperGrade, q.subject, q.year, model);
      if (!map.has(slug)) {
        map.set(slug, {
          slug, board, grade: q.paperGrade, subject: q.subject, year: q.year, model,
          title: `${boardLabel(board)} Class ${q.paperGrade} ${q.subject} ${model ? "Model Paper" : "Past Paper"} ${q.year}`,
          questions: [],
        });
      }
      map.get(slug)!.questions.push(q);
    })
  );
  const num = (s: string) => parseFloat(s) || 0;
  const sec = { A: 0, B: 1, C: 2 } as const;
  cache = Array.from(map.values()).map((p) => ({
    ...p,
    questions: [...p.questions].sort((a, b) => sec[a.section] - sec[b.section] || num(a.qno) - num(b.qno) || a.qno.localeCompare(b.qno)),
  }));
  cache.sort((a, b) => a.board.localeCompare(b.board) || b.grade - a.grade || a.subject.localeCompare(b.subject) || b.year - a.year);
  return cache;
}

export const findPaperPage = (slug: string) => allPaperPages().find((p) => p.slug === slug);
