"use client";

import ConceptLab from "./ConceptLab";
import React from "react";
import { BookOpenCheck, ExternalLink, Lightbulb } from "lucide-react";
import { learnFor, MATRIC_URDU_VIDEOS } from "@/lib/resources";
import WorldRefs from "./WorldRefs";
import VideoLessons from "./VideoLessons";

/** "Learn this chapter": one checked Karachi example + up to 3 free, checked links. Renders nothing when none is written yet. */
export default function LearnCard({ level, subject, chapter }: { level: "matric" | "inter"; subject: string; chapter: string }) {
  const card = learnFor(level, subject, chapter);
  const extra = level === "matric" ? MATRIC_URDU_VIDEOS : [];
  const [requested,request]=React.useState("");
  const key=[level,subject,chapter].join("|");
  const world = !chapter ? null : requested===key
    ? <WorldRefs key={key} query={`${chapter} ${subject}`} level={level} compact />
    : <button onClick={()=>request(key)} type="button" className="text-sm text-teal-200 py-3 underline">Find more international references</button>;
  const videos = chapter ? <VideoLessons key={subject+chapter} level={level} subject={subject} chapter={chapter} /> : null;
  if (!card && !extra.length) return (
    <>
      <ConceptLab key={subject+chapter} subject={subject} chapter={chapter}/>{videos}
      {world}
    </>
  );
  const links = [...(card?.links || []), ...extra].slice(0, 4);
  return (
    <>
    <ConceptLab key={subject+chapter} subject={subject} chapter={chapter}/>{videos}
    <div className="bg-[#0F1D2E] border border-sky-900/60 rounded-2xl p-4 space-y-2.5">
      <h3 className="text-sm font-bold text-sky-200 flex items-center gap-2">
        <BookOpenCheck className="w-4 h-4" /> Learn this chapter
      </h3>
      {card?.example && (
        <p className="text-xs text-slate-200 bg-emerald-950/30 border border-emerald-800/50 rounded-xl p-2.5 flex gap-2">
          <Lightbulb className="w-4 h-4 text-brand-emerald shrink-0" />
          <span>
            <b className="text-brand-emerald">Real-life example: </b>
            {card.example}
          </span>
        </p>
      )}
      <ul className="space-y-1.5">
        {links.map((l) => (
          <li key={l.url}>
            <a href={l.url} target="_blank" rel="noopener noreferrer" className="text-xs text-sky-300 hover:text-white inline-flex items-center gap-1.5">
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              <span>{l.title}</span>
              <span className="text-[10px] text-slate-500">
                {l.kind}
                {l.lang ? ` • ${l.lang}` : ""}
              </span>
            </a>
          </li>
        ))}
      </ul>
      <p className="text-[10px] text-slate-500">Free resources, checked by BoardBrain. They open on another website.</p>
      {world}
    </div>
    </>
  );
}

/** WhatsApp share link for a practice score (no personal data beyond what the student chooses to send). */
export function whatsappShare(text: string) {
  return `https://wa.me/?text=${encodeURIComponent(`${text}\nPractise free: https://boardbrain.schoolos.com.pk`)}`;
}
