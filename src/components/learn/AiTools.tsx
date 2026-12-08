"use client";

import React, { useRef, useState } from "react";
import { Camera, ClipboardCheck } from "lucide-react";
import { fetchWithAuth } from "@/lib/api";

/** Shrink a phone photo to at most 1280 px JPEG so it uploads fast on mobile data. */
async function shrink(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, bad) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = bad;
      i.src = url;
    });
    const scale = Math.min(1, 1280 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * scale);
    c.height = Math.round(img.height * scale);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.8);
  } finally {
    URL.revokeObjectURL(url);
  }
}

const problem = (e: any) => {
  const m = String(e?.message || "");
  if (m.includes("AI_OFF")) return "The AI is switched off right now. Please try later.";
  if (m.includes("limit") || m.includes("Too many") || m.includes("could not read") || m.includes("Write your answer") || m.includes("clear photo")) return m;
  return "Sorry, that did not work. Check your connection and try again.";
};

/** Camera button: photo of a question -> the question as text (put into the Guru box by the page). */
export function PhotoQuestionButton({ onText }: { onText: (text: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <span className="inline-flex flex-col">
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          setBusy(true);
          setErr("");
          try {
            const r = await fetchWithAuth("/student/read-photo", { method: "POST", body: JSON.stringify({ image: await shrink(f) }) });
            onText(r.question);
          } catch (x) {
            setErr(problem(x));
          } finally {
            setBusy(false);
          }
        }}
      />
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        className="px-3 py-2 rounded-xl border border-sky-600/60 text-sky-200 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
        title="Take a photo of a question"
      >
        <Camera className="w-4 h-4" /> {busy ? "Reading photo…" : "Photo"}
      </button>
      {err && <span className="text-[11px] text-rose-300 mt-1">{err}</span>}
    </span>
  );
}

interface Marked {
  score: number;
  out_of: number;
  got_right: string[];
  missing: string[];
  model_answer: string;
  tip: string;
}

/** Examiner mode: the student writes an answer to a board short/long question and gets it marked like a board examiner. */
export function MarkMyAnswer({ question, marks, level, board }: { question: string; marks?: number; level: "matric" | "inter"; board?: string }) {
  const [open, setOpen] = useState(false);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Marked | null>(null);
  const [err, setErr] = useState("");
  const outOf = marks && marks > 0 ? marks : 5;
  if (!open)
    return (
      <button onClick={() => setOpen(true)} className="text-[11px] font-bold text-emerald-300 hover:text-white inline-flex items-center gap-1">
        <ClipboardCheck className="w-3.5 h-3.5" /> Write your answer and get it marked
      </button>
    );
  return (
    <div className="mt-2 space-y-2 bg-slate-900/70 border border-slate-700 rounded-xl p-3">
      <textarea
        value={answer}
        onChange={(e) => setAnswer(e.target.value.slice(0, 4000))}
        rows={5}
        placeholder="Write your answer as you would in the exam…"
        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100"
      />
      <button
        disabled={busy || answer.trim().length < 10}
        onClick={async () => {
          setBusy(true);
          setErr("");
          try {
            setRes(await fetchWithAuth("/student/mark-answer", { method: "POST", body: JSON.stringify({ question, answer, marks: outOf, level, board }) }));
          } catch (x) {
            setErr(problem(x));
          } finally {
            setBusy(false);
          }
        }}
        className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold disabled:opacity-50"
      >
        {busy ? "The examiner is marking…" : `Mark my answer (out of ${outOf})`}
      </button>
      {err && <p className="text-[11px] text-rose-300">{err}</p>}
      {res && (
        <div className="space-y-1.5 text-xs text-slate-200">
          <p className="text-base font-black text-white">
            {res.score} / {res.out_of}
          </p>
          {res.got_right?.length > 0 && <p className="text-emerald-300">✓ {res.got_right.join(" • ")}</p>}
          {res.missing?.length > 0 && <p className="text-amber-300">Lost marks: {res.missing.join(" • ")}</p>}
          {res.tip && <p className="text-sky-300">Examiner tip: {res.tip}</p>}
          <details>
            <summary className="cursor-pointer font-bold text-slate-300">Full-marks answer</summary>
            <p className="whitespace-pre-line mt-1 text-slate-300">{res.model_answer}</p>
          </details>
          <p className="text-[10px] text-slate-500">AI marking, a guide only; your teacher&apos;s marking is final.</p>
        </div>
      )}
    </div>
  );
}
