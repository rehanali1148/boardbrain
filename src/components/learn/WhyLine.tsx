"use client";

import React, { useEffect, useState } from "react";
import { Lightbulb } from "lucide-react";

/** Short "why this answer" lines for the Matric MCQ bank, loaded once from /explain/matric.json (cached for offline use). */
let cache: Record<string, string> | null = null;
let loading: Promise<Record<string, string>> | null = null;
function load(): Promise<Record<string, string>> {
  if (cache) return Promise.resolve(cache);
  loading ||= fetch("/explain/matric.json")
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({}))
    .then((d) => (cache = d));
  return loading;
}

export default function WhyLine({ id }: { id: string }) {
  const [text, setText] = useState<string>(cache?.[id] || "");
  useEffect(() => {
    let live = true;
    load().then((d) => live && setText(d[id] || ""));
    return () => {
      live = false;
    };
  }, [id]);
  if (!text) return null;
  return (
    <p className="text-xs text-slate-200 bg-sky-950/30 border border-sky-800/50 rounded-lg p-2 flex gap-1.5">
      <Lightbulb className="w-3.5 h-3.5 text-sky-300 shrink-0 mt-0.5" />
      <span>
        <b className="text-sky-300">Why: </b>
        {text}
        <span className="block text-[10px] text-slate-500 mt-0.5">AI-written explanation, being checked by teachers.</span>
      </span>
    </p>
  );
}
