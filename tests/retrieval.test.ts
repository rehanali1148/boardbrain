/**
 * RAG retrieval: the past-paper and textbook sources shown under AI Guru answers.
 * A source shown to a student must really be about the question, and chit-chat must find nothing.
 * The textbook tests run only when BB_TEXTBOOK_KEY is set (the text is encrypted in the repo).
 * Run: npm test
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { retrievePast } from "../src/lib/pastRetrieval";
import { retrieveTextbook } from "../src/lib/textbookRetrieval";

const past = (q: string, grade = 10) => retrievePast(q, { grade, k: 3 });

test("past papers: Roman Urdu question finds the repeated board question with all its years", () => {
  const r = past("Newton ka second law kya hai aur board mein kaise likhein?");
  assert.match(r[0].text, /Newton's second law/);
  assert.deepEqual(r[0].years, [2018, 2019, 2024]);
});

test("past papers: English and Roman Urdu topic questions", () => {
  const cases: [string, RegExp][] = [
    ["Ohm ka qanoon samjhao", /Ohm's law/],
    ["transformer kya hai", /transformer/i],
    ["What is the speed of sound in air", /speed of sound/i],
    ["Mitosis aur meiosis mein farq", /mitosis/i],
    ["osmosis ko asaan lafzon mein samjhao", /osmosis/i],
    ["sir concave mirror mein focal length kab negative hoti hai", /concave mirror/i],
    ["acid aur base mein farq", /acids and bases/i],
    ["what is the function of kidney", /kidney/i],
  ];
  for (const [q, re] of cases) {
    const r = past(q);
    assert.ok(r.length > 0, `no past-paper source for: ${q}`);
    assert.match(r[0].text, re, `wrong top source for: ${q}`);
  }
});

test("model papers: shown as 'BSEK Model Paper', never merged into real exam years", async () => {
  const { sourceLabel, sourcesForPrompt } = await import("../src/lib/pastRetrieval");
  const { yearsForChapter, pastPaperIndex, PAST_QUESTIONS } = await import("../src/lib/pastPapers");
  // A question only the model paper has
  const r = past("How does a radio wave get produced and its use in telecommunication");
  const m = r.find((s) => s.model);
  assert.ok(m, "the model-paper question should be found");
  assert.match(sourceLabel(m!), /^BSEK Model Paper 2023/);
  assert.match(sourcesForPrompt([m!]), /MODEL paper 2023 \(a sample paper, not an exam\)/);
  assert.doesNotMatch(sourcesForPrompt([m!]), /asked in 2023/);
  // Real-exam sources never pick up the model year by merging
  for (const q of ["What is a transformer", "Describe Gas Chromatography", "law of mass action equilibrium constant", "nitrogen cycle"]) {
    for (const s of past(q)) if (!s.model) {
      const realYears = PAST_QUESTIONS.filter((x) => x.kind !== "model" && x.subject === s.subject).map((x) => x.year);
      for (const y of s.years) assert.ok(realYears.includes(y), `${q}: year ${y} is not a real exam year`);
    }
  }
  // The radar counts only real exams; the index lists the model separately
  const radioYears = yearsForChapter("Physics", "Electromagnetic Spectrum");
  const realRadio = new Set(PAST_QUESTIONS.filter((x) => x.kind !== "model" && x.chapter === "Electromagnetic Spectrum").map((x) => x.year));
  assert.deepEqual(radioYears, Array.from(realRadio).sort((a, b) => a - b));
  const phy10 = pastPaperIndex().find((p) => p.paperGrade === 10 && p.subject === "Physics")!;
  assert.deepEqual(phy10.models, [2023]);
  const chem10 = pastPaperIndex().find((p) => p.paperGrade === 10 && p.subject === "Chemistry")!;
  assert.ok(chem10.years.includes(2023) && chem10.models.includes(2023), "real 2023 exam and 2023 model paper are both listed, separately");
});

test("past papers: chit-chat and topics not in the papers find nothing", () => {
  for (const q of ["hello how are you", "Le Chatelier's principle", "mujhe batao ke ye wala sawal kaise hal karun"]) {
    assert.deepEqual(past(q), [], `should find nothing for: ${q}`);
  }
});

const hasKey = !!process.env.BB_TEXTBOOK_KEY;

test("textbook: pages for Roman Urdu questions", { skip: !hasKey && "BB_TEXTBOOK_KEY not set" }, () => {
  const osmosis = retrieveTextbook("osmosis ko asaan lafzon mein samjhao", { grade: 9, k: 2 });
  assert.equal(osmosis[0].subject, "Biology");
  assert.ok(["p. 65", "p. 66"].includes(osmosis[0].page), `osmosis page ${osmosis[0].page}`);

  const transformer = retrieveTextbook("transformer kya hai aur kis principle par kaam karta hai?", { grade: 10, subject: "Physics", k: 3 });
  assert.ok(transformer.length > 0);
  for (const t of transformer) assert.equal(t.unit, "Unit 16: Electromagnetism");

  const heart = retrieveTextbook("dil kaise kaam karta hai", { grade: 10, k: 2 });
  assert.match(heart[0].text, /heart/i);

  const gates = retrieveTextbook("logic gates kya hote hain", { grade: 10, k: 2 });
  assert.equal(gates[0].subject, "Computer Science");
});

test("textbook: chit-chat and missing topics find nothing", { skip: !hasKey && "BB_TEXTBOOK_KEY not set" }, () => {
  for (const q of ["hello sir kaise hain aap", "Le Chatelier principle"]) {
    assert.deepEqual(retrieveTextbook(q, { grade: 10 }), [], `should find nothing for: ${q}`);
  }
});
