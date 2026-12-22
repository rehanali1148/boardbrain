/**
 * Ask Ustad: the "Ask Ustad" button inside the Reference Lab labs (public/reference-lab/ustad/).
 * The button posts the student's question plus a description of the lab screen (shape: ustad-config.js);
 * we answer with { answer, followups } through the same free AI chain as the AI Guru (lib/gemini.ts).
 *
 * Nothing about the student is sent or stored: only the screen and the question.
 * A practice question's answer and worked steps reach the AI only after the student has checked them,
 * so Ustad cannot give the game away.
 */

export interface AskRequest {
  question: string;
  lang: "en" | "ur";
  style: "normal" | "simpler" | "example";
  context: Record<string, any>;
  history: { role: "student" | "ustad"; text: string }[];
}

const LABS = new Set(["body", "circuit", "graph", "molecule", "code", "practical"]);
const clip = (s: unknown, n: number) => {
  const t = String(s ?? "");
  return t.length > n ? t.slice(0, n) : t;
};

/** Keep only the fields the button sends, with sane sizes. Anything else is dropped. Throws on no question. */
export function cleanAsk(req: any): AskRequest {
  if (!req || typeof req !== "object") throw new Error("not JSON");
  const question = clip(req.question, 600).trim();
  if (!question) throw new Error("no question");
  const lang = req.lang === "ur" ? "ur" : "en";
  const style = req.style === "simpler" || req.style === "example" ? req.style : "normal";
  const c = req.context && typeof req.context === "object" ? req.context : {};
  const ctx: Record<string, any> = {};
  for (const k of ["lab", "labName", "mode", "screen", "title", "focus", "board", "subject", "chapter"])
    if (c[k] != null && c[k] !== "") ctx[k] = clip(c[k], 200);
  if (ctx.lab && !LABS.has(ctx.lab)) delete ctx.lab;
  if (c["class"] != null && /^\d{1,2}$/.test(String(c["class"]))) ctx["class"] = Number(c["class"]);
  if (c.note) ctx.note = clip(c.note, 900);
  if (c.code) ctx.code = clip(c.code, 4000);
  if (c.question && typeof c.question === "object" && c.question.text) {
    const q = c.question;
    ctx.question = { text: clip(q.text, 900), answered: q.answered === true };
    if (q.tip) ctx.question.tip = clip(q.tip, 400);
    if (q.answered === true && q.answer) ctx.question.answer = clip(q.answer, 300);
    if (q.answered === true && Array.isArray(q.steps)) ctx.question.steps = q.steps.slice(0, 12).map((x: unknown) => clip(x, 240));
  }
  if (c.details && typeof c.details === "object") {
    ctx.details = {};
    for (const [k, v] of Object.entries(c.details).slice(0, 40))
      if (["string", "number", "boolean"].includes(typeof v)) ctx.details[clip(k, 60)] = typeof v === "string" ? clip(v, 300) : v;
  }
  const history = Array.isArray(req.history)
    ? req.history
        .slice(-6)
        .filter((h: any) => h && (h.role === "student" || h.role === "ustad") && typeof h.text === "string")
        .map((h: any) => ({ role: h.role, text: clip(h.text, 2000) }))
    : [];
  return { question, lang, style, context: ctx, history };
}

export function askSystem(r: AskRequest): string {
  const ur = r.lang === "ur";
  return [
    "You are Ustad, BoardBrain's friendly study helper for Pakistani students in classes 9 to 12 (BSEK, BIEK and AKU-EB boards, Karachi).",
    "The student is using an interactive BoardBrain lab. You are given a description of exactly what is on their screen. Answer about that screen.",
    ur
      ? "Answer in Urdu, in Urdu script (never Hindi/Devanagari, never Roman Urdu). Use the terms of BSEK Urdu-medium textbooks and papers; where those papers use an English term written in Urdu script, do the same. Keep formulas, units, chemical formulas, numbers and program code in English/Latin letters."
      : "Answer in simple English that a class 9 to 12 student can follow.",
    "Keep it short: it is read on a phone. Usually 2 to 6 short sentences or a short list. Use Markdown (**bold**, lists). Write maths in LaTeX between $...$ (inline) or $$...$$ (own line); never use \\( \\) or \\[ \\].",
    "Be correct and say so if you are not sure. Use the numbers on the student's screen when they help.",
    "If a practice question is on screen and it is not answered yet (answered: no), do NOT give the final answer or the final number, even if asked directly and even if a reading on the screen shows it: do not substitute the numbers and work it out. Name the idea or formula to use and the next step, then ask the student to finish it themselves. Once it is answered, you may explain the answer fully.",
    r.style === "simpler" ? "The student asked you to explain your last answer again more simply: shorter sentences, an everyday comparison, no new terms." : "",
    r.style === "example" ? "The student asked for an example: give one short worked example or a real-life example about the same thing." : "",
    "Never ask for or mention personal details. Stay on school subjects; politely decline anything else.",
    `Output JSON only: "answer" (the Markdown answer) and "followups" (up to 3 short next questions the student might ask, in the same language).`,
  ]
    .filter(Boolean)
    .join("\n");
}

function screenText(ctx: Record<string, any>): string {
  const lines: string[] = [];
  if (ctx.labName || ctx.lab) lines.push(`Lab: ${ctx.labName || ctx.lab}${ctx.screen ? ` · tab: ${ctx.screen}` : ""}`);
  if (ctx.board || ctx["class"] || ctx.chapter)
    lines.push(`Student's board/class/chapter: ${[ctx.board, ctx["class"] ? "class " + ctx["class"] : "", ctx.subject, ctx.chapter].filter(Boolean).join(", ")}`);
  if (ctx.title) lines.push(`On screen: ${ctx.title}`);
  if (ctx.focus) lines.push(`Selected / current: ${ctx.focus}`);
  if (ctx.note) lines.push(`The lab's own note: ${ctx.note}`);
  if (ctx.question) {
    lines.push(`Practice question on screen: ${ctx.question.text}`);
    if (ctx.question.tip) lines.push(`Lab's tip: ${ctx.question.tip}`);
    lines.push(`Answered by the student yet: ${ctx.question.answered ? "yes" : "no"}`);
    if (ctx.question.answer) lines.push(`Correct answer: ${ctx.question.answer}`);
    if (ctx.question.steps) lines.push(`Worked solution: ${ctx.question.steps.join(" / ")}`);
  }
  for (const [k, v] of Object.entries(ctx.details || {})) lines.push(`${k}: ${v}`);
  if (ctx.code) lines.push("Program on screen:\n```\n" + ctx.code + "\n```");
  return lines.join("\n");
}

export function askUserText(r: AskRequest): string {
  const guard =
    r.context.question && !r.context.question.answered
      ? "\n\nREMINDER: the practice question is NOT answered yet. Give only a hint or the next step. Do not put the numbers into the formula and do not state the final value, even if the question or a reading mentions it."
      : "";
  return `WHAT IS ON THE STUDENT'S SCREEN\n${screenText(r.context)}\n\nSTUDENT'S QUESTION\n${r.question}${guard}`;
}

/** Conversation for aiJSON: earlier turns, then the screen + question as the last user turn. */
export function askTurns(r: AskRequest): { role: "user" | "model"; text: string }[] {
  const turns = r.history.map((h) => ({ role: (h.role === "student" ? "user" : "model") as "user" | "model", text: h.text }));
  while (turns.length && turns[0].role !== "user") turns.shift(); // Gemini wants a user turn first
  return [...turns, { role: "user", text: askUserText(r) }];
}

export const ASK_SCHEMA = {
  type: "OBJECT",
  properties: {
    answer: { type: "STRING", description: "The answer in Markdown, maths in $...$" },
    followups: { type: "ARRAY", items: { type: "STRING" }, description: "Up to 3 short next questions" },
  },
  required: ["answer"],
};

/** Tidy what the AI returned into the button's reply shape. */
export function askReply(data: any): { answer: string; followups: string[] } | null {
  // The button draws $...$ and $$...$$ only, so turn \( \) and \[ \] into those
  const answer =
    typeof data?.answer === "string"
      ? data.answer
          .replace(/\\\[([\s\S]+?)\\\]/g, (_: string, m: string) => `$$${m}$$`)
          .replace(/\\\(([\s\S]+?)\\\)/g, (_: string, m: string) => `$${m}$`)
          .trim()
      : "";
  if (!answer) return null;
  const followups = Array.isArray(data?.followups)
    ? data.followups.filter((f: unknown) => typeof f === "string" && f.trim()).map((f: string) => clip(f.trim(), 160)).slice(0, 3)
    : [];
  return { answer, followups };
}
