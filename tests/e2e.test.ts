/**
 * End-to-end checks against a running BoardBrain (a local `next start`, or the live site).
 *   BB_BASE_URL=http://localhost:3456 npm test          (skipped when BB_BASE_URL is not set)
 * Optional: BB_STAFF_PIN (default 1234, the pilot PIN), BB_TEST_AI=1 to also call the AI Guru once (uses free quota).
 */
import { test } from "node:test";
import assert from "node:assert/strict";

const BASE = (process.env.BB_BASE_URL || "").replace(/\/+$/, "");
const skip = !BASE && "BB_BASE_URL not set";
const PIN = process.env.BB_STAFF_PIN || "1234";
const device = { "x-bb-device": `e2e-${Date.now()}` };

async function api(path: string, init: RequestInit & { token?: string } = {}) {
  const headers: Record<string, string> = { "Content-Type": "application/json", ...device };
  if (init.token) headers.Authorization = `Bearer ${init.token}`;
  const res = await fetch(`${BASE}/api/v1/${path}`, { ...init, headers });
  const body = await res.json().catch(() => null);
  return { status: res.status, body };
}
const post = (path: string, data: unknown, token?: string) => api(path, { method: "POST", body: JSON.stringify(data), token });

const PAGES = [
  "/", "/about", "/login", "/student", "/student/awards", "/student/dual-cards", "/student/labs", "/student/numericals",
  "/student/past-papers", "/student/practice", "/student/radar", "/student/ustad",
  "/teacher", "/teacher/badges", "/teacher/doubts", "/teacher/generator", "/teacher/gold-notes", "/teacher/heatmap",
];

test("every page loads", { skip }, async () => {
  for (const p of PAGES) {
    const res = await fetch(BASE + p);
    const html = await res.text();
    assert.equal(res.status, 200, `${p} returned ${res.status}`);
    assert.ok(!/Application error|Internal Server Error/i.test(html), `${p} shows an error page`);
  }
});

test("curriculum: chapters, questions, radar and practicals for every class and subject", { skip }, async () => {
  for (const grade of [9, 10]) {
    for (const subject of ["Physics", "Chemistry", "Biology"]) {
      const ch = await api(`curriculum/chapters?grade=${grade}&subject=${subject}`);
      assert.equal(ch.status, 200);
      assert.ok(Array.isArray(ch.body) && ch.body.length > 0, `no chapters for Class ${grade} ${subject}`);
      const qs = await api(`curriculum/questions?grade=${grade}&subject=${subject}`);
      assert.equal(qs.status, 200);
      assert.ok(Array.isArray(qs.body) && qs.body.length > 0, `no practice questions for Class ${grade} ${subject}`);
      for (const q of qs.body) {
        const opts = JSON.parse(q.options_json || "{}");
        assert.ok(["A", "B", "C", "D"].includes(q.correct_option) && opts[q.correct_option], `bad MCQ ${q.question_id}`);
      }
      const radar = await api(`curriculum/radar?grade=${grade}&subject=${subject}`);
      assert.equal(radar.status, 200);
    }
  }
  const labs = await api("curriculum/practicals?subject=Physics");
  assert.equal(labs.status, 200);
  assert.ok(Array.isArray(labs.body) && labs.body.length > 0);
});

test("students get a token without a PIN; staff need the PIN", { skip }, async () => {
  for (const role of ["student_10", "student_09"]) {
    const r = await post("auth/demo-token", { role_key: role });
    assert.equal(r.status, 200);
    assert.ok(r.body.access_token);
  }
  assert.equal((await post("auth/demo-token", { role_key: "teacher", staff_pin: "0000" })).status, 403, "wrong PIN must be refused");
  const ok = await post("auth/demo-token", { role_key: "teacher", staff_pin: PIN });
  assert.equal(ok.status, 200, "the staff PIN was refused (set BB_STAFF_PIN if it is not 1234)");
});

test("teacher pages refuse students and accept staff", { skip }, async () => {
  const student = (await post("auth/demo-token", { role_key: "student_10" })).body.access_token;
  const teacher = (await post("auth/demo-token", { role_key: "teacher", staff_pin: PIN })).body?.access_token;
  for (const p of ["teacher/gold-notes", "teacher/doubts", "teacher/heatmap", "teacher/class-badges?class_grade=10&section=A", "teacher/class-traps"]) {
    assert.equal((await api(p)).status, 403, `${p} open without a token`);
    assert.equal((await api(p, { token: student })).status, 403, `${p} open to a student`);
    if (teacher) assert.equal((await api(p, { token: teacher })).status, 200, `${p} refused a teacher`);
  }
  // A forged staff token (student token with the role changed) must fail
  const forged = String(student).replace("student_10", "teacher") + "_" + "0".repeat(32);
  assert.equal((await api("teacher/doubts", { token: forged })).status, 403, "forged staff token accepted");
});

test("exam generator makes a full paper for a teacher", { skip }, async () => {
  const teacher = (await post("auth/demo-token", { role_key: "teacher", staff_pin: PIN })).body?.access_token;
  assert.ok(teacher);
  const r = await post("teacher/generate-exam", { grade: 10, subject: "Physics", board: "BSEK" }, teacher);
  assert.equal(r.status, 200);
  assert.ok(JSON.stringify(r.body).length > 500, "generated paper is empty");
});

test("step evaluator marks a numerical layout", { skip }, async () => {
  const full = await post("student/step-evaluator", { given_data_text: "m = 2 kg, a = 3 m/s²", formula_text: "F = ma", calculation_steps_text: "F = 2 × 3 = 6", unit_text: "N" });
  const empty = await post("student/step-evaluator", { given_data_text: "", formula_text: "", calculation_steps_text: "", unit_text: "" });
  assert.equal(full.status, 200);
  assert.equal(empty.status, 200);
  assert.ok(JSON.stringify(full.body) !== JSON.stringify(empty.body), "a full answer and an empty one get the same marks");
});

test("textbook pages for a question (needs BB_TEXTBOOK_KEY on the server)", { skip }, async () => {
  const r = await post("student/textbook-sources", { message: "osmosis ko asaan lafzon mein samjhao", class_grade: 9 });
  assert.equal(r.status, 200);
  assert.ok(r.body.textbook_sources.length > 0, "no textbook pages: is BB_TEXTBOOK_KEY set on this server?");
  assert.equal(r.body.textbook_sources[0].subject, "Biology");
  assert.ok(r.body.textbook_sources[0].excerpt.length <= 240, "excerpts must stay short (the book itself is not shown)");
});

test("AI Guru answers with past-paper and textbook sources", { skip: skip || (!process.env.BB_TEST_AI && "set BB_TEST_AI=1 to spend one AI call") }, async () => {
  const r = await post("student/guru", { message: "transformer kya hai aur kis principle par kaam karta hai?", history: [], class_grade: 10, board: "BSEK", learner_profile: "" });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.ok(r.body.headline && r.body.explanation);
  assert.ok(["groq", "gemini", "openrouter", "ollama"].includes(r.body.engine));
  assert.ok(r.body.past_sources.some((p: any) => p.years.includes(2024)));
  assert.ok(r.body.textbook_sources.length > 0);
});

// Writes test data: run only against a local server (BB_TEST_WRITES=1), never the live site
const writesSkip = skip || (!process.env.BB_TEST_WRITES && "set BB_TEST_WRITES=1 (local server only: it saves test data)");

test("teacher data is saved and read back: gold note, doubt + reply, badge", { skip: writesSkip }, async () => {
  const teacher = (await post("auth/demo-token", { role_key: "teacher", staff_pin: PIN })).body.access_token;
  const student = (await post("auth/demo-token", { role_key: "student_10" })).body.access_token;
  const stamp = `E2E ${Date.now()}`;

  const note = await post("teacher/gold-notes", { topic: stamp, gold_tip_text: "Write the unit with every answer.", class_grade: 10 }, teacher);
  assert.equal(note.status, 200);
  assert.ok((await api("teacher/gold-notes", { token: teacher })).body.some((n: any) => n.topic === stamp), "teacher does not see the note");
  assert.ok((await api("curriculum/gold-notes?class_grade=10")).body.some((n: any) => n.topic === stamp), "students do not see the note");
  assert.equal((await post("teacher/gold-notes", { topic: stamp, gold_tip_text: "x" }, student)).status, 403, "a student pinned a note");

  assert.equal((await post("student/doubt/escalate", { topic: stamp, student_attempt_summary: "Why is f negative?" }, student)).status, 200);
  const mine = (await api("teacher/doubts", { token: teacher })).body.find((d: any) => d.topic === stamp);
  assert.ok(mine, "teacher does not see the doubt");
  const reply = await post(`teacher/doubts/${mine.id}/reply`, { teacher_reply: "Convex mirror: f is negative." }, teacher);
  assert.equal(reply.status, 200);
  const after = (await api("teacher/doubts", { token: teacher })).body.find((d: any) => d.id === mine.id);
  assert.equal(after.status, "answered");

  const studentId = 10 * 1000 + "A".charCodeAt(0) * 10; // Areeba Tariq on the sample roster
  assert.equal((await post("teacher/award-badge", { student_id: studentId, badge_slug: "e2e_star", endorsement_note: stamp }, teacher)).status, 200);
  const wall = (await api("teacher/class-badges?class_grade=10&section=A", { token: teacher })).body;
  assert.ok(wall.students[0].earned_badges.some((b: any) => b.endorsement_note === stamp), "badge not on the wall");
  const awards = (await api("student/badges", { token: student })).body;
  assert.ok(JSON.stringify(awards).includes(stamp), "student does not see the badge");
});

test("one device cannot flood the teacher with doubts", { skip: writesSkip }, async () => {
  const student = (await post("auth/demo-token", { role_key: "student_09" })).body.access_token;
  const flood = { "x-bb-device": `flood-${Date.now()}` };
  const codes: number[] = [];
  for (let i = 0; i < 7; i++) {
    const r = await fetch(`${BASE}/api/v1/student/doubt/escalate`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${student}`, ...flood },
      body: JSON.stringify({ topic: "flood test", student_attempt_summary: "x" }),
    });
    codes.push(r.status);
  }
  assert.deepEqual(codes.slice(0, 5), [200, 200, 200, 200, 200]);
  assert.ok(codes.slice(5).every((c) => c === 429), `6th and 7th should be refused, got ${codes}`);
});

test("bad input is refused politely", { skip }, async () => {
  assert.equal((await post("student/guru", { message: "" })).status >= 400, true);
  assert.equal((await api("no/such/endpoint")).status, 404);
});
