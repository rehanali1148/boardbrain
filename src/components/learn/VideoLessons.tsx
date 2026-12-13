"use client";

import React, { useState } from "react";
import { PlayCircle, X } from "lucide-react";
import VIDEOS from "@/lib/videos.json";

/** [provider, id, title, channel, lang, embed?] — built by scripts/videos/build_videos.py from checked (oEmbed-verified) videos. */
type V = [string, string, string, string, string, string?];
const MAP = VIDEOS as unknown as Record<string, V[]>;

const key = (level: string, subject: string, chapter: string) => `${level}|${subject}|${chapter}`.toLowerCase();

export function videosFor(level: string, subject: string, chapter: string): V[] {
  const direct=MAP[key(level, subject, chapter)];
  if(direct) return direct;
  if(level==="inter" && subject==="Biology")return [...(MAP[key(level,"botany",chapter)]||[]),...(MAP[key(level,"zoology",chapter)]||[])];
  return [];
}

function embedSrc([p, id, , , , embed]: V): string | null {
  if (p === "youtube") return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0`;
  if (p === "vimeo") return `https://player.vimeo.com/video/${encodeURIComponent(id)}?autoplay=1`;
  if (p === "dailymotion") return `https://www.dailymotion.com/embed/video/${encodeURIComponent(id)}?autoplay=1`;
  if (p === "ted") return `https://embed.ted.com/talks/${encodeURIComponent(id)}`;
  return embed || null;
}

/** "Watch & learn": checked videos for this chapter from YouTube, Vimeo, Dailymotion, TED and others, played inside BoardBrain. */
export default function VideoLessons({ level, subject, chapter }: { level: "matric" | "inter"; subject: string; chapter: string }) {
  const list = videosFor(level, subject, chapter);
  const [open, setOpen] = useState<number | null>(null);
  if (!list.length) return null;
  const cur = open === null ? null : list[open];
  const src = cur ? embedSrc(cur) : null;
  return (
    <div className="bg-[#0F1D2E] border border-violet-900/60 rounded-2xl p-4 space-y-2.5">
      <h3 className="text-sm font-bold text-violet-200 flex items-center gap-2">
        <PlayCircle className="w-4 h-4" /> Watch &amp; learn
      </h3>
      {src && (
        <div className="relative w-full overflow-hidden rounded-xl bg-black" style={{ paddingTop: "56.25%" }}>
          <iframe
            src={src}
            title={cur![2]}
            className="absolute inset-0 w-full h-full"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
          <button onClick={() => setOpen(null)} aria-label="Close video" className="absolute top-2 right-2 bg-black/70 rounded-full p-1 text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      <ul className="grid gap-2 sm:grid-cols-2">
        {list.map((v, i) => (
          <li key={v[0] + v[1]}>
            <button
              onClick={() => setOpen(i)}
              className={`w-full text-left flex gap-2.5 items-center rounded-xl border p-2 ${i === open ? "border-violet-500 bg-violet-950/40" : "border-slate-800 hover:border-violet-700"}`}
            >
              {v[0] === "youtube" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`https://i.ytimg.com/vi/${v[1]}/mqdefault.jpg`} alt="" loading="lazy" className="w-24 h-[54px] object-cover rounded-md shrink-0" />
              ) : (
                <span className="w-24 h-[54px] rounded-md bg-slate-800 grid place-items-center shrink-0">
                  <PlayCircle className="w-6 h-6 text-violet-300" />
                </span>
              )}
              <span className="min-w-0">
                <span dir="auto" className="block text-xs text-slate-100 line-clamp-2">{v[2]}</span>
                <span className="block text-[10px] text-slate-500">
                  {v[3]} • {v[4]} • {v[0]}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="text-[10px] text-slate-500">Free videos from other teachers, checked by BoardBrain. They play here; the video belongs to its channel.</p>
    </div>
  );
}
