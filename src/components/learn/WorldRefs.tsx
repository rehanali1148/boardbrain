"use client";

import React, { useEffect, useState } from "react";
import { Globe2, ExternalLink } from "lucide-react";
import { fetchWithAuth } from "@/lib/api";

interface Ref {
  title: string;
  url: string;
  site: string;
  summary?: string;
  source: "wikipedia" | "web";
}

const memo = new Map<string, Ref[]>();

/** "Learn more from around the world": live Wikipedia + Google-found pages from trusted education sites. Renders nothing when none. */
export default function WorldRefs({ query, level = "matric", compact = false }: { query: string; level?: "matric" | "inter"; compact?: boolean }) {
  const q = (query || "").trim();
  const key = `${level}|${q}`;
  const [refs, setRefs] = useState<Ref[] | null>(memo.get(key) || null);

  useEffect(() => {
    if (q.length < 3) return;
    if (memo.has(key)) {
      setRefs(memo.get(key)!);
      return;
    }
    let alive = true;
    setRefs(null);
    fetchWithAuth("/student/world-refs", { method: "POST", body: JSON.stringify({ q, level }) })
      .then((r) => {
        const list: Ref[] = Array.isArray(r?.refs) ? r.refs : [];
        memo.set(key, list);
        if (alive) setRefs(list);
      })
      .catch(() => alive && setRefs([]));
    return () => {
      alive = false;
    };
  }, [key, q, level]);

  if(q.length<3)return null;
  if(refs&&!refs.length)return <p className="text-xs text-slate-300">No additional sources available right now.</p>;
  return (
    <div className="p-3 bg-slate-950/60 border border-sky-500/30 rounded-xl space-y-2">
      <span className="text-[10px] font-bold text-sky-300 uppercase tracking-wider flex items-center gap-1">
        <Globe2 className="w-3.5 h-3.5" />
        <span>Learn more from around the world</span>
      </span>
      {!refs ? (
        <p className="text-[11px] text-slate-500">Finding trusted pages…</p>
      ) : (
        <ul className="space-y-1.5">
          {refs.slice(0, compact ? 3 : 5).map((r) => (
            <li key={r.url} className="text-[11px] leading-snug">
              <a href={r.url} target="_blank" rel="noopener noreferrer" className="text-sky-300 hover:text-white inline-flex items-start gap-1.5">
                <ExternalLink className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span dir="auto" className="bb-auto">
                  <b>{r.title}</b> <span className="text-slate-500">· {r.site}</span>
                </span>
              </a>
              {!compact && r.summary && (
                <p dir="auto" className="bb-auto text-slate-400 pl-5">
                  {r.summary}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="text-[10px] text-slate-500">Found live on Wikipedia and trusted education sites. They open on another website.</p>
    </div>
  );
}
