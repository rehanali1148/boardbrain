"use client";
/**
 * Inter mistakes deck (spaced repetition) and daily streak, kept ONLY on this device.
 * A wrong answer comes back after 1 day; each right re-test waits longer (3, 7, 21 days); right after 21 days = learnt.
 */
import type { InterRecord } from "./inter";

import { studyKey } from "../studyKey";
const reviewKey=()=>studyKey("bb_inter_review");
const DAYS = [1, 3, 7, 21];
const DAY = 24 * 3600 * 1000;

interface Card {
  q: InterRecord;
  box: number;
  due: number;
}
interface Store {
  cards: Card[];
  days: string[];
  daily?: { date: string; score: number; total: number };
  /** Per chapter: [right, answered], key "cls|subject|topic". Feeds the Do-Raha planner. */
  stats?: Record<string, [number, number]>;
}

function load(): Store {
  try {
    const s = JSON.parse(localStorage.getItem(reviewKey()) || "null");
    if (s && Array.isArray(s.cards)) return { cards: s.cards, days: s.days || [], daily: s.daily, stats: s.stats || {} };
  } catch {
    /* storage blocked */
  }
  return { cards: [], days: [], stats: {} };
}
function save(s: Store) {
  try {
    s.cards = s.cards.slice(-150);
    s.days = s.days.slice(-120);
    localStorage.setItem(reviewKey(), JSON.stringify(s));
  } catch {
    /* storage full or blocked */
  }
}
const today = () => new Date().toISOString().slice(0, 10);

/** Record one practice answer: wrong -> into the deck (due tomorrow); right on a due card -> next box. */
export function recordInterAnswer(q: InterRecord, correct: boolean) {
  const s = load();
  const now = Date.now();
  const card = s.cards.find((c) => c.q.id === q.id);
  if (!correct) {
    if (card) {
      card.box = 0;
      card.due = now + DAYS[0] * DAY;
    } else s.cards.push({ q, box: 0, due: now + DAYS[0] * DAY });
  } else if (card && now >= card.due) {
    const next = card.box + 1;
    if (next >= DAYS.length) s.cards = s.cards.filter((c) => c !== card);
    else {
      card.box = next;
      card.due = now + DAYS[next] * DAY;
    }
  }
  if (!s.days.includes(today())) s.days.push(today());
  const k = `${q.c}|${q.s}|${q.tp}`;
  const st = (s.stats ||= {})[k] || [0, 0];
  s.stats[k] = [st[0] + (correct ? 1 : 0), st[1] + 1];
  save(s);
}

/** This device's accuracy per chapter: { topic: [right, answered] } for one class and subject. */
export function topicStats(cls: number, subject: string): Record<string, [number, number]> {
  const out: Record<string, [number, number]> = {};
  const pre = `${cls}|${subject}|`;
  for (const [k, v] of Object.entries(load().stats || {})) if (k.startsWith(pre)) out[k.slice(pre.length)] = v;
  return out;
}

export function dueInterCards(): InterRecord[] {
  const now = Date.now();
  return load()
    .cards.filter((c) => now >= c.due)
    .sort((a, b) => a.due - b.due)
    .map((c) => c.q);
}

export function deckSize(): number {
  return load().cards.length;
}

/** Days in a row with practice, counting today or (if nothing yet today) yesterday. */
export function interStreak(): number {
  const set = new Set(load().days);
  const d = new Date();
  if (!set.has(d.toISOString().slice(0, 10))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (set.has(d.toISOString().slice(0, 10))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export function saveDaily(score: number, total: number) {
  const s = load();
  s.daily = { date: today(), score, total };
  save(s);
}
export function todaysDaily(): { score: number; total: number } | null {
  const d = load().daily;
  return d && d.date === today() ? d : null;
}

/** Chapters BIEK stopped asking after the 2024 syllabus change (checked in the 2024-25 papers). */
const OLD_SYLLABUS: Record<string, string[]> = {
  "11|Physics": ["Optical Instruments"],
  "11|Mathematics": ["Quadratic Equations", "Fundamentals of Trigonometry"],
  // Moved to Class XI in the new syllabus
  "12|Physics": ["Electrostatics", "Current Electricity"],
};
export const oldSyllabusTopics = (cls: number, subject: string): string[] => OLD_SYLLABUS[`${cls}|${subject}`] || [];

const norm = (t: string) => t.toLowerCase().replace(new RegExp("[^\\p{L}\\p{N}]+", "gu"), " ").trim();

/** The board repeats MCQs word for word: keep one (newest), with every year it came. */
export function mergeInterRepeats(list: InterRecord[]): (InterRecord & { years: number[] })[] {
  const by = new Map<string, InterRecord & { years: number[] }>();
  for (const q of list) {
    const k = norm(q.x) + "|" + norm((q.o || []).join("|"));
    const prev = by.get(k);
    if (!prev) by.set(k, { ...q, years: [q.y] });
    else {
      const years = Array.from(new Set([...prev.years, q.y])).sort((a, b) => a - b);
      by.set(k, { ...(q.y > prev.y ? q : prev), years });
    }
  }
  return Array.from(by.values());
}
