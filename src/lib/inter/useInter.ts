"use client";
/**
 * The Inter student's choices (class XI/XII and group), remembered on this device, plus the Inter API calls.
 * Matric uses lib/authContext's board picker; Inter never touches it.
 */
import { useEffect, useState } from "react";
import { fetchWithAuth } from "../api";
import { INTER_GROUPS, type InterClass, type InterGroup, type InterMetaSubject, type InterRecord } from "./inter";

const KEY = "boardbrain_inter";
export const LEVEL_KEY = "boardbrain_level";

export interface InterProfile {
  cls: InterClass;
  group: InterGroup;
}
const DEFAULT: InterProfile = { cls: 11, group: "Pre-Engineering" };

function read(): InterProfile {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "null");
    if (v && (v.cls === 11 || v.cls === 12) && INTER_GROUPS.includes(v.group)) return v;
    // Lost or never saved: use what the student typed on the welcome screen, not a silent Class XI
    const me = JSON.parse(localStorage.getItem("boardbrain_me") || "null");
    if (me && (me.cls === 11 || me.cls === 12)) {
      return { cls: me.cls, group: INTER_GROUPS.includes(me.group) ? me.group : DEFAULT.group };
    }
  } catch {
    /* storage blocked */
  }
  return DEFAULT;
}

/** "matric" | "inter" chosen at login (absent = Matric, as before Inter existed). */
export function setLevel(level: "matric" | "inter") {
  try {
    localStorage.setItem(LEVEL_KEY, level);
  } catch {
    /* storage blocked */
  }
}

export function useInterProfile() {
  const [profile, setProfile] = useState<InterProfile>(DEFAULT);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setProfile(read());
    setReady(true);
  }, []);
  const update = (p: Partial<InterProfile>) => {
    const next = { ...profile, ...p };
    setProfile(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* storage blocked */
    }
  };
  return { profile, update, ready };
}

export async function getInterMeta(): Promise<InterMetaSubject[]> {
  return fetchWithAuth("/inter/meta");
}

export async function getInterQuestions(f: { cls: number; subject: string; topic?: string; year?: number; type?: string; limit?: number; sample?: number }): Promise<InterRecord[]> {
  const q = new URLSearchParams({ class: String(f.cls), subject: f.subject });
  if (f.topic) q.set("topic", f.topic);
  if (f.year) q.set("year", String(f.year));
  if (f.type) q.set("type", f.type);
  if (f.limit) q.set("limit", String(f.limit));
  if (f.sample) q.set("sample", String(f.sample));
  return fetchWithAuth(`/inter/questions?${q.toString()}`);
}

export async function askInterGuru(payload: {
  message: string;
  history: { role: "user" | "model"; text: string }[];
  class_grade: number;
  group: string;
  subject?: string;
}) {
  return fetchWithAuth("/student/guru", { method: "POST", body: JSON.stringify({ ...payload, level: "inter", learner_profile: "" }) });
}
