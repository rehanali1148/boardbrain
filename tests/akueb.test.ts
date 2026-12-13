/**
 * AKU-EB board: the model-paper data, and that the two boards never mix.
 * Run: npm test
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { AKUEB_QUESTIONS } from "../src/lib/akuebPapers";
import { AKUEB_PAPER2 } from "../src/lib/akuebPaper2";
import { PAST_QUESTIONS, pastPaperIndex, papersFor } from "../src/lib/pastPapers";
import { akuebTopics, parseBoard } from "../src/lib/boards";
import { chaptersFor, questionsFor, questionBank, findQuestion, FALLBACK_QUESTIONS } from "../src/lib/curriculumData";
import { retrievePast, sourceLabel, sourcesForPrompt } from "../src/lib/pastRetrieval";
import { radarFor } from "../src/lib/radarTopics";
import { solveNumerical } from "../src/lib/guruSolver";

test("AKU-EB data: every question is complete, on a real syllabus topic, and its diagram file exists", () => {
  assert.ok(AKUEB_QUESTIONS.length >= 220, `only ${AKUEB_QUESTIONS.length} AKU-EB questions`);
  const ids = new Set<string>();
  for (const q of AKUEB_QUESTIONS) {
    assert.equal(q.board, "AKU-EB");
    assert.equal(q.kind, "model");
    assert.ok(!ids.has(q.id), `duplicate id ${q.id}`);
    ids.add(q.id);
    assert.equal(q.options?.length, 4, q.id);
    for (const o of q.options!) assert.ok(o.trim().length > 0, `${q.id}: empty option`);
    assert.equal(new Set(q.options!).size, 4, `${q.id}: repeated option`);
    assert.match(q.answer || "", /^[ABCD]$/, q.id);
    assert.ok(akuebTopics(q.subject, q.paperGrade).some((t) => t.name === q.chapter), `${q.id}: "${q.chapter}" is not an AKU-EB topic`);
    assert.doesNotMatch(q.text + q.options!.join(" "), /[-]|for Teaching/i, `${q.id}: leftover PDF junk`);
    if (q.figure) assert.ok(existsSync(join(__dirname, "..", "public", q.figure)), `${q.id}: missing ${q.figure}`);
  }
  // All six new-syllabus Paper I papers are present
  for (const [g, s, y] of [[9, "Physics", 2026], [9, "Chemistry", 2026], [9, "Biology", 2026], [10, "Physics", 2027], [10, "Chemistry", 2027], [10, "Biology", 2027]] as const) {
    const n = AKUEB_QUESTIONS.filter((q) => q.paperGrade === g && q.subject === s && q.year === y).length;
    assert.ok(n >= 35, `Class ${g} ${s} ${y}: only ${n} questions`);
  }
});

test("AKU-EB syllabus: Paper I topic MCQ counts add up to 40 (Maths 45) for every subject and class", () => {
  for (const s of ["Physics", "Chemistry", "Biology", "Mathematics", "Computer Science", "computer science"]) for (const g of [9, 10]) {
    const total = akuebTopics(s, g).reduce((a, t) => a + t.mcqs, 0);
    assert.equal(total, /math/i.test(s) ? 45 : 40, `${s} ${g}`);
  }
});

test("boards never mix: BSEK banks hold no AKU-EB questions, and AKU-EB banks only AKU-EB", () => {
  assert.ok(PAST_QUESTIONS.every((q) => q.board === "BSEK"));
  assert.ok(FALLBACK_QUESTIONS.every((q) => !q.question_id.startsWith("AKUEB")));
  assert.ok(questionBank("AKU-EB").every((q) => q.question_id.startsWith("AKUEB") && q.board === "AKUEB"));
  for (const s of ["Physics", "Chemistry", "Biology"]) for (const g of [9, 10]) {
    const aku = questionsFor("AKU-EB", s, g);
    assert.ok(aku.length > 0 && aku.every((q) => q.question_id.startsWith("AKUEB") && q.grade === g && q.subject === s), `AKU-EB ${s} ${g}`);
    assert.ok(questionsFor("BSEK", s, g).every((q) => !q.question_id.startsWith("AKUEB")), `BSEK ${s} ${g}`);
  }
  // The index and paper list per board
  assert.ok(pastPaperIndex("AKU-EB").every((p) => p.years.length === 0), "AKU-EB has no real exam years");
  assert.ok(papersFor("BSEK").every((q) => q.board === "BSEK"));
  assert.equal(parseBoard("AKUEB"), "AKU-EB");
  assert.equal(parseBoard("BSEK_KARACHI"), "BSEK");
  assert.equal(parseBoard(undefined), "BSEK");
});

test("AKU-EB chapters are the syllabus topics, with the real number of practice MCQs", () => {
  const ch = chaptersFor("AKU-EB", "chemistry", 9);
  assert.deepEqual(ch.map((c) => c.chapter_name), akuebTopics("Chemistry", 9).map((t) => t.name));
  assert.equal(ch.reduce((a, c) => a + c.question_count, 0), AKUEB_QUESTIONS.filter((q) => q.paperGrade === 9 && q.subject === "Chemistry").length);
  const stoich = questionsFor("AKU-EB", "Chemistry", 9, "Stoichiometry");
  assert.ok(stoich.length >= 4 && stoich.every((q) => q.chapter_name === "Stoichiometry"));
});

test("AKU-EB answers are marked against the AKU-EB key (not counted right by default)", () => {
  const q = AKUEB_QUESTIONS.find((x) => x.id === "AKUEB-9-CHE-2026-I-6")!;
  const item = findQuestion(q.id);
  assert.ok(item, "the AKU-EB question must be findable for marking");
  assert.equal(item!.correct_option, "A");
});

test("retrieval: an AKU-EB student gets AKU-EB model-paper sources; a BSEK student never does", () => {
  const aku = retrievePast("molarity of potassium sulphate solution", { grade: 9, board: "AKU-EB" });
  assert.ok(aku.length > 0, "AKU-EB source expected");
  assert.equal(aku[0].board, "AKU-EB");
  assert.match(sourceLabel(aku[0]), /^AKU-EB Model Paper (2023, )?2026 · Class 9 Chemistry$/);
  const prompt = sourcesForPrompt(aku, "AKU-EB");
  assert.match(prompt, /AKU-EB's official MODEL papers/);
  assert.doesNotMatch(prompt, /asked in/i);
  assert.match(sourcesForPrompt([], "AKU-EB"), /never mention AKU-EB exam years/);

  for (const q of ["What is a transformer", "Haber process ammonia", "double fertilisation endosperm", "molarity of potassium sulphate"]) {
    for (const s of retrievePast(q, { grade: 10 })) assert.notEqual(s.board, "AKU-EB", `BSEK retrieval returned AKU-EB for ${q}`);
  }
});

test("AKU-EB radar: ranked by AKU-EB's own mark split, never with invented exam years", () => {
  const r = radarFor(9, "Biology", "AKU-EB");
  assert.ok(r.length > 0);
  assert.equal(r[0].chapter_name, "Transport", "Transport has 10 of 40 MCQs");
  for (const t of r) {
    assert.deepEqual(t.years_appeared, []);
    assert.ok(akuebTopics("Biology", 9).some((x) => x.name === t.chapter_name));
  }
  assert.ok(radarFor(9, "Biology").every((t) => !t.id.startsWith("akueb")), "BSEK radar unchanged");
});

/** "3.01 × 10²³ molecules" → 3.01e23; "62500 J" → 62500 */
function optionNumber(o: string): number {
  const sup: Record<string, string> = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁻": "-" };
  const m = o.replace(/,(?=\d{3})/g, "").match(/(-?\d+(?:\.\d+)?)(?:\s*×\s*10([⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+))?/);
  if (!m) return NaN;
  const e = m[2] ? parseInt(m[2].split("").map((c) => sup[c]).join(""), 10) : 0;
  return parseFloat(m[1]) * Math.pow(10, e);
}

test("whenever the instant solver answers an AKU-EB MCQ, its number matches the worked-out answer", () => {
  const wrong: string[] = [];
  for (const q of AKUEB_QUESTIONS) {
    const r = solveNumerical(q.text);
    if (!r) continue;
    const keyNum = optionNumber(q.options!["ABCD".indexOf(q.answer!)]);
    if (!isFinite(keyNum)) continue;
    const line = (r.explanation.match(/ANSWER:[^\n]*/) || [""])[0];
    const got: number[] = [];
    const re = /(-?\d+(?:\.\d+)?)(?:\s*×\s*10\^(-?\d+))?/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(line))) got.push(parseFloat(m[1]) * (m[2] ? Math.pow(10, parseInt(m[2], 10)) : 1));
    if (!got.some((g) => Math.abs(g - keyNum) / Math.abs(keyNum || 1) < 0.05)) wrong.push(`${q.id}: ${q.text.slice(0, 90)} | key ${keyNum} | solver [${got.join(", ")}]`);
  }
  assert.deepEqual(wrong, []);
});

test("AKU-EB Paper II: every question has its official image, marks, a real topic and a CRQ/ERQ section", () => {
  assert.ok(AKUEB_PAPER2.length >= 75, `only ${AKUEB_PAPER2.length} Paper II questions`);
  for (const q of AKUEB_PAPER2) {
    assert.ok(q.figure && existsSync(join(__dirname, "..", "public", q.figure)), `${q.id}: missing image`);
    assert.ok(q.marks && q.marks >= 1 && q.marks <= 8, `${q.id}: marks ${q.marks}`);
    assert.ok(["B", "C"].includes(q.section), q.id);
    assert.ok(akuebTopics(q.subject, q.paperGrade).some((t) => t.name === q.chapter), `${q.id}: "${q.chapter}"`);
    assert.ok(q.text.length > 20, `${q.id}: no text for search`);
  }
  // Each paper's marks add up to AKU-EB's 25 (Physics IX/X and Chemistry 25; ERQs counted once since students pick a or b)
  const byPaper = new Map<string, number>();
  for (const q of AKUEB_PAPER2) byPaper.set(`${q.paperGrade}-${q.subject}-${q.year}`, (byPaper.get(`${q.paperGrade}-${q.subject}-${q.year}`) || 0) + q.marks!);
  for (const [k, total] of Array.from(byPaper.entries())) assert.equal(total, k.includes("Mathematics") ? 30 : 25, `${k}: Paper II marks add to ${total}`);
  // Old and new syllabus papers are both listed, and no year is ever a real exam year
  const chem9 = pastPaperIndex("AKU-EB").find((p) => p.paperGrade === 9 && p.subject === "Chemistry")!;
  assert.deepEqual(chem9.models, [2026, 2023]);
  assert.deepEqual(chem9.years, []);
});

test("AKU-EB Maths and Computer Science: on the board, with chapters, practice and radar; board banks stay separate", async () => {
  const { subjectsFor } = await import("../src/lib/boards");
  assert.deepEqual([...subjectsFor("BSEK")], ["Physics","Chemistry","Biology","Mathematics","English","Urdu","Islamiat","Pakistan Studies"]);
  assert.ok(subjectsFor("AKU-EB").includes("Mathematics") && subjectsFor("AKU-EB").includes("Computer Science"));
  for (const s of ["Mathematics", "Computer Science"]) for (const g of [9, 10]) {
    const ch = chaptersFor("AKU-EB", s.toLowerCase(), g);
    assert.ok(ch.length > 0 && ch.reduce((a, c) => a + c.question_count, 0) >= 30, `${s} ${g} practice`);
    assert.ok(radarFor(g, s, "AKU-EB").length > 0, `${s} ${g} radar`);
    const local = questionsFor("BSEK", s, g).filter(q=>q.subject===s);
    assert.ok(local.every(q=>!q.question_id.startsWith("AKUEB")));
    if (s==="Mathematics") assert.ok(local.length>0);
    else assert.equal(local.length,0);
  }
  // Text-only items have four typed choices. Diagram questions must ship the matching asset.
  const { existsSync } = await import("node:fs");
  for (const q of AKUEB_QUESTIONS.filter(x=>x.subject==="Mathematics")) {
    if(q.figure) assert.ok(existsSync("public"+q.figure),q.id);
    else {
      assert.ok(q.text.trim().length && !/diagram|figure|shown|given graph|graph below/i.test(q.text),q.id);
      assert.equal(q.options?.length,4,q.id);
      assert.ok(q.options?.every(o=>o.trim().length>0),q.id);
    }
  }
});

test("teacher generator: AKU-EB papers use only AKU-EB questions in Paper I/II format; BSEK unchanged", async () => {
  const { generateExamPaper } = await import("../src/lib/examGenerator");
  for (const subject of ["Physics", "Chemistry", "Biology", "Mathematics", "Computer Science"]) for (const grade of [9, 10]) {
    const p: any = generateExamPaper({ board: "AKUEB", grade, subject, exam_format: "40-Mark Term Exam", seed: 7 });
    const mcq = p.row_a_questions.filter((q: any) => q.section === "Section A");
    assert.ok(mcq.length >= 15 && mcq.every((q: any) => q.question_id.startsWith("AKUEB")), `${subject} ${grade}: Paper I`);
    assert.ok(p.total_marks <= 40 && p.total_marks >= 30, `${subject} ${grade}: ${p.total_marks} marks`);
    for (const q of p.row_a_questions.filter((x: any) => x.section !== "Section A")) assert.ok(q.figure && q.key, `${subject} ${grade}: Paper II item`);
    // Row B has the same MCQs with the key moved correctly
    const keyA = new Map<string, string>(mcq.map((q: any) => [q.question_id, JSON.parse(q.options)[q.correct_option]]));
    for (const q of p.row_b_questions.filter((x: any) => x.section === "Section A")) assert.equal(JSON.parse(q.options)[q.correct_option], keyA.get(q.question_id));
  }
  const b: any = generateExamPaper({ board: "BSEK_KARACHI", grade: 10, subject: "Physics", exam_format: "20-Mark Monthly Test", seed: 7 });
  assert.ok(b.row_a_questions.every((q: any) => !String(q.question_id || "").startsWith("AKUEB")));
  assert.equal(b.board, undefined);
});

test("AKU-EB practicals: the official activity list for every science and Computer Science class", async () => {
  const { AKUEB_PRACTICALS } = await import("../src/lib/akuebPracticals");
  for (const s of ["Physics", "Chemistry", "Biology", "Computer Science"]) for (const g of [9, 10]) {
    const list = AKUEB_PRACTICALS.filter((p) => p.subject === s && p.grade === g);
    assert.ok(list.length >= 8, `${s} ${g}: ${list.length} practicals`);
    for (const p of list) assert.ok(p.activity.length > 15 && !/Scheme of Assessment|Topic.?Wise/i.test(p.activity), `${s} ${g} #${p.no}`);
  }
});
