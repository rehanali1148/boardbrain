import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanAsk, askSystem, askTurns, askReply } from "../src/lib/askUstad";

const circuit = {
  v: 1,
  question: "Why is the current 2 A?",
  lang: "en",
  context: {
    lab: "circuit",
    labName: "Circuit Lab",
    question: { text: "A 3 Ω resistor across 6 V. Find the current.", answered: false, answer: "2 A", steps: ["I = V/R", "= 2 A"] },
    details: { "Ammeter 1": "reads 2.00 A" },
    class: 10,
  },
  history: [],
};

test("an unanswered practice question never passes its answer or steps to the AI", () => {
  const r = cleanAsk(circuit);
  assert.equal(r.context.question.answered, false);
  assert.equal(r.context.question.answer, undefined);
  assert.equal(r.context.question.steps, undefined);
  const prompt = askTurns(r).map((t) => t.text).join("\n");
  assert.ok(!prompt.includes("Correct answer"));
  assert.ok(!prompt.includes("Worked solution"));
  assert.match(askSystem(r), /do NOT give the final answer/);
  assert.match(prompt, /REMINDER: the practice question is NOT answered yet/);
});

test("once answered, the answer and steps are passed on", () => {
  const r = cleanAsk({ ...circuit, context: { ...circuit.context, question: { ...circuit.context.question, answered: true } } });
  assert.equal(r.context.question.answer, "2 A");
  assert.deepEqual(r.context.question.steps, ["I = V/R", "= 2 A"]);
  assert.ok(!askTurns(r).at(-1)!.text.includes("REMINDER"));
});

test("Urdu requests ask for Urdu script; bad input is refused or trimmed", () => {
  const r = cleanAsk({ question: "دایاں بطین کیا کام کرتا ہے؟", lang: "ur", context: { lab: "evil", class: "10; drop" } });
  assert.match(askSystem(r), /Urdu script/);
  assert.equal(r.context.lab, undefined);
  assert.equal(r.context["class"], undefined);
  assert.throws(() => cleanAsk({ question: "   " }));
  assert.throws(() => cleanAsk(null));
  assert.equal(cleanAsk({ question: "x".repeat(5000) }).question.length, 600);
});

test("history starts with a student turn and keeps at most 6", () => {
  const history = Array.from({ length: 9 }, (_, i) => ({ role: i % 2 ? "student" : "ustad", text: `t${i}` }));
  const turns = askTurns(cleanAsk({ question: "q", history }));
  assert.equal(turns[0].role, "user");
  assert.ok(turns.length <= 7);
  assert.match(turns[turns.length - 1].text, /STUDENT'S QUESTION\nq/);
});

test("reply shape", () => {
  assert.equal(askReply({ answer: "  " }), null);
  assert.deepEqual(askReply({ answer: "Hi", followups: ["a", 3, "b", "c", "d"] }), { answer: "Hi", followups: ["a", "b", "c"] });
  assert.equal(askReply({ answer: "So \\[I = V/R\\] and \\(V = IR\\)." })!.answer, "So $$I = V/R$$ and $V = IR$.");
});
