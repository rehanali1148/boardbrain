"use client";
/**
 * "Who are you?" profile from the welcome screen: student or teacher, name, class, board/group, school or college.
 * Kept ONLY on this device (localStorage); nothing is sent to the server. No password, no account.
 */
import type { Board } from "./boards";
import type { InterGroup } from "./inter/inter";

export interface Me {
  profileId?: string;
  type: "student" | "teacher";
  name: string;
  level: "matric" | "inter";
  /** Students: their class. Teachers: the class they mostly teach (optional). */
  cls?: 9 | 10 | 11 | 12;
  board?: Board;
  group?: InterGroup;
  college?: string;
  subject?: string;
}

export const ME_KEY = "boardbrain_me";

export function getMe(): Me | null {
  try {
    const v = JSON.parse(localStorage.getItem(ME_KEY) || "null");
    if (v && (v.type === "student" || v.type === "teacher") && typeof v.name === "string" && v.name.trim()) return v;
  } catch {
    /* storage blocked */
  }
  return null;
}

export function saveMe(me: Me) {
  try {
    localStorage.setItem(ME_KEY, JSON.stringify(me));
    window.dispatchEvent(new Event("boardbrain-me"));
  } catch {
    /* storage blocked */
  }
}

export function clearMe() {
  try {
    localStorage.removeItem(ME_KEY);
    window.dispatchEvent(new Event("boardbrain-me"));
  } catch {
    /* storage blocked */
  }
}

export const firstName = (name?: string) => (name || "").trim().split(/\s+/)[0] || "";
