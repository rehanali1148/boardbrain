import { NextRequest, NextResponse } from "next/server";
import { worldRefs, groundDiag } from "@/lib/worldRefs";
import { createHmac, timingSafeEqual } from "crypto";
import {
  FALLBACK_PRACTICALS,
  QuestionItem,
  chaptersFor,
  questionsFor,
  findQuestion,
} from "@/lib/curriculumData";
import { parseBoard, ALL_SUBJECTS } from "@/lib/boards";
import { generateExamPaper } from "@/lib/examGenerator";
import { radarFor } from "@/lib/radarTopics";
import { track as trackServer } from "@vercel/analytics/server";
import { retrievePast, sourcesForPrompt } from "@/lib/pastRetrieval";
import { retrieveTextbook, textbookForPrompt } from "@/lib/textbookRetrieval";
import { aiEnabled, aiJSON, GURU_SYSTEM, GURU_SCHEMA, PRACTICE_SCHEMA } from "@/lib/gemini";
import { listItems, putItem, countHits, storeHealth } from "@/lib/store";
import { interMeta, interQuestions, retrieveInter, interSourcesForPrompt } from "@/lib/inter/interBank";

// AI calls can take several seconds
export const maxDuration = 30;

/** Extra instructions for AKU-EB students (the base Guru prompt is written around BSEK). */
const AKUEB_GUIDE =
  "This student sits the AKU-EB SSC exam, NOT BSEK. AKU-EB's 2025 syllabus is built on student learning outcomes (SLOs) that start with a command word " +
  "(define, describe, explain, compare, calculate, analyse, evaluate); answer in the style that command word asks for. " +
  "AKU-EB papers: Paper I = 40 MCQs, many of them application or data based; Paper II = constructed-response questions (CRQs, short answers, calculations, diagrams) " +
  "and extended-response questions (ERQs, either/or, 5-6 marks). Marks reward reasoning and correct use of data, not memorised paragraphs. " +
  "Never mention BSEK 'Section A/B/C', BSEK past-paper years or the Karachi Board marking for this student.";

/** Extra instructions for Inter (BIEK Class XI-XII) students: the base Guru prompt is written for Matric. */
const INTER_GUIDE =
  "IMPORTANT: this student is NOT in Matric. They are an Intermediate (HSC) student, Class XI or XII, aged about 16 to 18, sitting the " +
  "Board of Intermediate Education Karachi (BIEK) exam, Sindh Textbook Board Class XI-XII syllabus. Teach at Inter level and ignore every Matric/Class 9-10 reference in the instructions above. BIEK papers: Section A = MCQs, " +
  "Section B = short-answer questions (often with numericals), Section C = descriptive/long questions with choice. Never mention BSEK or AKU-EB. " +
  "Match the class: Class XI covers e.g. vectors, motion, gases, matrices and functions; calculus (differentiation, integration) and organic " +
  "reaction mechanisms are Class XII, so for a Class XI student only use them if the student asks.";

/** Scanned text with broken symbols ("b” 4ac … a40") is not shown to students. */
function readable(text: string): boolean {
  const t = (text || "").trim();
  if (t.length < 15) return false;
  const words = t.split(/\s+/);
  const junk = words.filter((w) => w.length <= 2 && !/^(a|an|is|of|to|in|on|at|by|if|or|as|be|it|we|do|no|so|up|i|ii|iv|vi|x|y|=|\+|-|\(|\))$/i.test(w)).length;
  return junk / words.length < 0.35 && !t.includes("\uFFFD");
}

/** About 200 characters of a textbook passage, starting at the sentence that mentions the question's words. */
function excerpt(text: string, question: string) {
  const words = question.toLowerCase().match(/[a-z]{4,}/g) || [];
  const sentences = text.split(/(?<=[.!?])\s+/);
  let start = sentences.findIndex((s) => words.some((w) => s.toLowerCase().includes(w)));
  if (start < 0) start = 0;
  let out = "";
  for (let i = start; i < sentences.length && out.length < 200; i++) out += (out ? " " : "") + sentences[i];
  return out.length > 240 ? out.slice(0, 237).replace(/\s+\S*$/, "") + "…" : out;
}

/** "groq:llama-3.3-70b" -> "groq"; Gemini engines are bare model names. */
function providerOf(engine: string) {
  if (engine.includes(":")) return engine.split(":")[0];
  if (engine.startsWith("gemini")) return "gemini";
  return engine;
}

/** Counts which AI platform answered (anonymous: no question text, no device id). */
async function logAiUse(kind: "guru" | "practice" | "photo" | "mark", engine: string, error = "") {
  const provider = engine === "failed" ? "failed" : providerOf(engine);
  console.log(`[ai-usage] ${JSON.stringify({ kind, provider, model: engine, error: error.slice(0, 40) })}`);
  try {
    await trackServer("ai_answer", { kind, provider, model: engine.slice(0, 60) });
  } catch {}
}

function clientIp(req: NextRequest) {
  return (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "local";
}

/**
 * Per-device id (a random id each browser keeps), so a whole school lab behind one internet address
 * is not treated as one student. Falls back to the address when the header is missing.
 */
function clientId(req: NextRequest) {
  const dev = (req.headers.get("x-bb-device") || "").replace(/[^a-zA-Z0-9-]/g, "").slice(0, 64);
  return dev ? `${clientIp(req)}:${dev}` : clientIp(req);
}

/**
 * Per-device limit per minute, plus a generous ceiling per internet address (a whole lab or campus).
 * Counted in the shared store, so every server instance sees the same counts once Redis is connected.
 */
async function limited(kind: string, req: NextRequest, perDevice: number, perAddress: number) {
  const [dev, ip] = await countHits([`${kind}:${clientId(req)}`, `${kind}-ip:${clientIp(req)}`]);
  return dev > perDevice || ip > perAddress;
}

/** Same as limited(), counted per day (teacher actions that publish to students, now that teacher tools are open). */
async function dailyLimited(kind: string, req: NextRequest, perDevice: number, perAddress: number) {
  const [dev, ip] = await countHits([`${kind}:${clientId(req)}`, `${kind}-ip:${clientIp(req)}`], 86400);
  return dev > perDevice || ip > perAddress;
}
const DAILY_LIMIT = (what: string) =>
  NextResponse.json({ detail: `Daily limit reached for ${what}. It resets tomorrow; for more, message the BoardBrain page.` }, { status: 429 });

/**
 * STATE: teacher gold notes, student doubts and teacher-awarded badges live in lib/store.ts (Upstash Redis when
 * connected, so they survive deploys; this instance's memory otherwise). The Mistake Vault list below is still
 * memory-only, but the app keeps each student's vault on their own device and no longer calls those endpoints.
 */
type Badge = { student_id: number; badge_slug: string; endorsement_note: string; awarded_at: string };
const newest = <T extends { created_at?: string; awarded_at?: string }>(a: T, b: T) =>
  String(b.created_at || b.awarded_at || "").localeCompare(String(a.created_at || a.awarded_at || ""));
/** Teachers' tips; the two samples show until a teacher pins a real one. */
async function goldNotes() {
  const saved = (await listItems<any>("gold-notes")).sort(newest);
  return saved.length ? saved : SAMPLE_GOLD_NOTES;
}
/** Students' doubts; the sample shows until a real doubt arrives. */
async function doubts() {
  const saved = (await listItems<any>("doubts")).sort(newest);
  return saved.length ? saved : SAMPLE_DOUBTS;
}
const awardedBadges = () => listItems<Badge>("badges");

/**
 * Tokens: "demo_jwt_token_<role>_<ts>" for students, plus "_<signature>" for staff.
 * The staff signature is an HMAC keyed by the STAFF_PIN environment variable, so a student cannot forge a teacher token.
 * Without STAFF_PIN set, the PIN defaults to 1234 (pilot). Real per-person accounts are still to come.
 */
const STAFF_ROLES = ["teacher", "campus_head"];

/** Staff PIN: the STAFF_PIN env var, or 1234 until one is set (owner decision, 27 Nov 2026, pilot only). */
const staffPin = () => process.env.STAFF_PIN || "1234";

function staffSignature(role: string, ts: string, open = false) {
  const secret = staffPin();
  // "open" = a teacher who came in without the staff PIN (owner decision 8 Dec 2026: teacher tools open to all,
  // with daily limits). Signed with a different key so it can never pass as a PIN-verified (or campus head) token.
  return createHmac("sha256", `boardbrain-${open ? "open-teacher" : "staff"}:${secret}`).update(`${role}.${ts}`).digest("hex").slice(0, 32);
}

function issueToken(role: string, open = false) {
  const ts = String(Date.now());
  return STAFF_ROLES.includes(role) ? `demo_jwt_token_${role}_${ts}_${staffSignature(role, ts, open)}` : `demo_jwt_token_${role}_${ts}`;
}

function roleFromRequest(req: NextRequest): string | null {
  const auth = req.headers.get("authorization") || "";
  const m = auth.match(/demo_jwt_token_(student_10|student_09|teacher|campus_head)_(\d+)(?:_([a-f0-9]{32}))?/);
  if (!m) return null;
  const [, role, ts, sig] = m;
  if (!STAFF_ROLES.includes(role)) return role;
  if (!sig) return null;
  const same = (e: string) => sig.length === e.length && timingSafeEqual(Buffer.from(sig), Buffer.from(e));
  const ok = same(staffSignature(role, ts)) || (role === "teacher" && same(staffSignature(role, ts, true)));
  const fresh = Date.now() - Number(ts) < 14 * 24 * 3600 * 1000; // staff sessions last 14 days
  return ok && fresh ? role : null;
}

/** True only for a teacher token issued after the correct staff PIN (not an open, no-PIN teacher). */
function pinVerified(req: NextRequest) {
  const m = (req.headers.get("authorization") || "").match(/demo_jwt_token_(teacher|campus_head)_(\d+)_([a-f0-9]{32})/);
  if (!m) return false;
  const e = staffSignature(m[1], m[2]);
  return m[3].length === e.length && timingSafeEqual(Buffer.from(m[3]), Buffer.from(e));
}

/** Teacher-only endpoints refuse students (and requests with no token). */
function requireStaff(req: NextRequest) {
  const role = roleFromRequest(req);
  if (role === "teacher" || role === "campus_head") return null;
  return NextResponse.json({ detail: "TEACHER_ONLY: this page is for teachers and campus heads." }, { status: 403 });
}

/** Sample class data shown until real student activity is stored. Always flagged is_sample so the UI can say so. */
const SAMPLE_HEATMAP = {
  is_sample: true,
  class_label: "10-A Physics",
  total_students: 42,
  active_students: 38,
  passing_students: 36,
  pass_mark_pct: 33,
  average_readiness_pct: 74.5,
  chapter_trap_distribution: [
    { chapter_name: "Geometrical Optics", failure_rate_pct: 48, top_trap: "Wrong sign for the focal length or image distance in 1/f = 1/p + 1/q", sample_doubt: "Sir concave mirror mein focal length kab negative hoti hai?" },
    { chapter_name: "Simple Harmonic Motion & Waves", failure_rate_pct: 41, top_trap: "Assuming a heavier bob changes the time period of a pendulum", sample_doubt: "Agar bob ka mass double karein to time period double kyun nahi hota?" },
    { chapter_name: "Current Electricity", failure_rate_pct: 29, top_trap: "Leaving out 'temperature constant' when stating Ohm's law", sample_doubt: "Parallel mein voltage same kyun rehta hai?" },
  ],
};

const SAMPLE_ROSTER: Record<string, string[]> = {
  "10-A": ["Areeba Tariq", "Ahmed Raza", "Fatima Noor", "Bilal Khan", "Sana Iqbal", "Usman Ali"],
  "10-B": ["Hira Shah", "Zain Ahmed", "Maryam Siddiqui", "Hassan Javed", "Ayesha Malik"],
};

// User fallback mapping for demo token
const USER_PROFILES: Record<string, any> = {
  student_10: {
    erp_user_id: "NASRA-SAD-STD-10",
    full_name: "Areeba Tariq",
    role: "student",
    campus: "Saddar",
    class_grade: 10,
    section: "A",
    board: "BSEK",
    group_name: "Biology",
  },
  student_09: {
    erp_user_id: "NASRA-SAD-STD-09",
    full_name: "Hamza Siddiqui",
    role: "student",
    campus: "Saddar",
    class_grade: 9,
    section: "B",
    board: "AKU-EB",
    group_name: "Computer Science",
  },
  teacher: {
    erp_user_id: "NASRA-SAD-TCH-01",
    full_name: "Sir Farhan Ahmed",
    role: "teacher",
    campus: "Saddar",
    class_grade: 10,
    section: "A",
    board: "BSEK",
    group_name: "Science",
    subject: "Physics",
    sections: ["10-A", "10-B"],
  },
  campus_head: {
    erp_user_id: "NASRA-SAD-ADM-01",
    full_name: "Mrs. Nasreen Shah",
    role: "campus_head",
    campus: "Saddar",
    board: "BSEK",
  },
};

// Samples shown until real teacher content is saved
const SAMPLE_GOLD_NOTES: any[] = [
  {
    id: 1,
    teacher_name: "Sir Farhan Ahmed",
    campus: "Saddar",
    class_grade: 10,
    subject: "Physics",
    topic: "Geometrical Optics - Mirror Sign Rules",
    gold_tip_text: "Examiner Trap: If concave mirror forms virtual image behind mirror, q must be negative in 1/f = 1/p + 1/q. Many students forget the negative sign.",
    created_at: new Date().toISOString(),
  },
  {
    id: 2,
    teacher_name: "Sir Farhan Ahmed",
    campus: "Saddar",
    class_grade: 10,
    subject: "Physics",
    topic: "Current Electricity - Resistors in Parallel",
    gold_tip_text: "In parallel circuits, voltage is identical across branches: V_total = V1 = V2. Do NOT add voltages!",
    created_at: new Date().toISOString(),
  }
];

const SAMPLE_DOUBTS: any[] = [
  {
    id: "DBT-2026-101",
    student_name: "Areeba Tariq",
    class_grade: 10,
    section: "A",
    subject: "Physics",
    topic: "Mirrors & Lenses Sign Rule",
    campus: "Saddar",
    student_query: "Sir concave mirror mein focal length kab negative hoti hai?",
    student_attempt_summary: "Sir concave mirror mein focal length kab negative hoti hai?",
    misconception: "Mixes up the sign rules for concave and convex mirrors.",
    status: "pending",
    teacher_reply: null,
    created_at: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
    is_sample: true
  }
];

export async function GET(req: NextRequest, { params }: { params: { slug: string[] } }) {
  const path = params.slug.join("/");
  const url = new URL(req.url);

  // 0. BIEK Inter (Class XI-XII): its own bank, never mixed with the Matric boards
  if (path === "inter/meta") {
    return NextResponse.json(interMeta());
  }
  if (path === "inter/questions") {
    const n = (k: string) => Number(url.searchParams.get(k)) || undefined;
    const str = (k: string) => url.searchParams.get(k) || undefined;
    const sample = Math.min(n("sample") || 0, 30);
    if (sample) {
      // A random handful of answered MCQs (the Daily 10), so the phone does not download a whole subject
      const all = interQuestions({ cls: n("class"), subject: str("subject"), type: "mcq" }).filter((q) => q.a && q.o);
      for (let i = all.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [all[i], all[j]] = [all[j], all[i]];
      }
      return NextResponse.json(all.slice(0, sample));
    }
    return NextResponse.json(
      interQuestions({ cls: n("class"), subject: str("subject"), topic: str("topic"), year: n("year"), type: str("type"), limit: Math.min(n("limit") || 400, 1000) })
    );
  }

  // 1. Chapters
  if (path === "curriculum/chapters") {
    const grade = Number(url.searchParams.get("grade")) || 10;
    const rawSub = (url.searchParams.get("subject") || "Physics").trim();
    // Per-chapter counts are the MCQs the board's bank really holds (the static list carried invented counts).
    return NextResponse.json(chaptersFor(parseBoard(url.searchParams.get("board")), rawSub, grade));
  }

  // 1b. Gold notes as students see them (read-only)
  if (path === "curriculum/gold-notes") {
    const grade = Number(url.searchParams.get("class_grade")) || 0;
    const notes = await goldNotes();
    return NextResponse.json(grade ? notes.filter((n) => n.class_grade === grade) : notes);
  }

  // 2. Questions
  if (path === "curriculum/questions") {
    const grade = Number(url.searchParams.get("grade")) || 10;
    const subject = url.searchParams.get("subject") || "Physics";
    const chapter = url.searchParams.get("chapter_name");
    return NextResponse.json(questionsFor(parseBoard(url.searchParams.get("board")), subject, grade, chapter));
  }

  // 3. Radar
  if (path === "curriculum/radar") {
    const grade = Number(url.searchParams.get("grade")) || 10;
    const subject = url.searchParams.get("subject") || "Physics";
    return NextResponse.json(radarFor(grade, subject, parseBoard(url.searchParams.get("board"))));
  }

  // 4. Practicals
  if (path === "curriculum/practicals") {
    const subject = (url.searchParams.get("subject") || "Physics").toLowerCase();
    const filtered = FALLBACK_PRACTICALS.filter((p) => p.subject.toLowerCase() === subject);
    return NextResponse.json(filtered.length > 0 ? filtered : [FALLBACK_PRACTICALS[0]]);
  }

  // Whether AI features are switched on (no secrets returned)
  if (path === "student/ai-status") {
    return NextResponse.json({ enabled: aiEnabled(), storage: await storeHealth() });
  }

  // Everything under teacher/ is staff-only
  if (path.startsWith("teacher/")) {
    const denied = requireStaff(req);
    if (denied) return denied;
  }

  // 5. Teacher Gold Notes
  if (path === "teacher/gold-notes") {
    return NextResponse.json(await goldNotes());
  }

  // 6. Teacher Doubts
  if (path === "teacher/doubts") {
    return NextResponse.json(await doubts());
  }

  // 6b. Class heatmap (sample until real blitz results are stored)
  if (path === "teacher/heatmap") {
    return NextResponse.json(SAMPLE_HEATMAP);
  }

  // 6c. Class badge wall (sample roster until real enrolment data is connected)
  if (path === "teacher/class-badges") {
    const grade = Number(url.searchParams.get("class_grade")) || 10;
    const section = (url.searchParams.get("section") || "A").toUpperCase();
    const label = `${grade}-${section}`;
    const names = SAMPLE_ROSTER[label] || [];
    const badges = await awardedBadges();
    const students = names.map((full_name, i) => {
      const id = grade * 1000 + section.charCodeAt(0) * 10 + i;
      const earned = badges
        .filter((a) => a.student_id === id)
        .map((a) => ({
          slug: a.badge_slug,
          title: a.badge_slug.replace(/[_-]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
          title_urdu: "",
          category: "endorsement",
          tier: "gold",
          icon: "Award",
          description: a.endorsement_note,
          criteria_text: "Awarded by teacher",
          xp_points: 100,
          earned_at: a.awarded_at,
          endorsement_by: "Sir Farhan Ahmed",
          endorsement_note: a.endorsement_note,
          is_unlocked: 1,
        }));
      return {
        id,
        erp_user_id: `NASRA-SAD-${label}-${String(i + 1).padStart(2, "0")}`,
        full_name,
        campus: "Saddar",
        class_grade: grade,
        section,
        board: "BSEK",
        group_name: "Science",
        earned_badges: earned,
        badge_count: earned.length,
      };
    });
    return NextResponse.json({ is_sample: true, campus: "Saddar", class_grade: grade, section, total_students: students.length, students });
  }

  // 7. Teacher Class Traps Heatmap
  if (path === "teacher/class-traps") {
    return NextResponse.json({
      campus: "Saddar",
      class_grade: 10,
      subject: "Physics",
      traps: [
        { topic: "Concave Mirror Sign Convention", fail_rate: "48%", error: "Taking focal length as negative instead of positive" },
        { topic: "Ohm's Law Temperature Condition", fail_rate: "42%", error: "Omitting 'temperature must remain constant' condition" },
        { topic: "Simple Pendulum Mass Independence", fail_rate: "51%", error: "Assuming increasing bob mass changes the time period" }
      ]
    });
  }

  // 8. Student Badges & Awards Suite
  if (path === "student/badges") {
    const base: any = {
      student_name: "Areeba Tariq",
      erp_user_id: "NASRA-SAD-STD-10",
      total_badges: 5,
      unlocked_count: 3,
      total_xp: 450,
      tier_counts: { platinum: 1, gold: 1, silver: 1, bronze: 0 },
      badges: [
        {
          slug: "blitz-master",
          title: "MCQ Blitz Ace",
          title_urdu: "ایم سی کیو چیمپئن",
          category: "blitz",
          tier: "gold",
          icon: "Zap",
          description: "Scored 100% on 3 consecutive 5-minute Section A board blitzes.",
          criteria_text: "3 perfect blitz sessions",
          xp_points: 150,
          earned_at: "Yesterday",
          endorsement_by: "Sir Farhan Ahmed",
          endorsement_note: "Flawless conceptual speed on Sindh past papers.",
          is_unlocked: 1
        },
        {
          slug: "rubric-perfectionist",
          title: "Topper Step Scholar",
          title_urdu: "مارکنگ روبرک ماسٹر",
          category: "numericals",
          tier: "platinum",
          icon: "Award",
          description: "Achieved full 4/4 rubric marks on Section C numerical step builder.",
          criteria_text: "Full Given Data + Formula + Working + Units",
          xp_points: 200,
          earned_at: "2 days ago",
          endorsement_by: "Sir Farhan Ahmed",
          endorsement_note: "Model presentation matching official board standards.",
          is_unlocked: 1
        },
        {
          slug: "viva-champion",
          title: "Oral Viva Pro",
          title_urdu: "ویوا وائس چیمپئن",
          category: "labs",
          tier: "silver",
          icon: "Medal",
          description: "Successfully cleared external examiner bench oral with full marks.",
          criteria_text: "Score 4.0/4.0 on Lab Viva Simulator",
          xp_points: 100,
          earned_at: "3 days ago",
          endorsement_by: null,
          endorsement_note: null,
          is_unlocked: 1
        },
        {
          slug: "lab-virtuoso",
          title: "Concordant Titration Auditor",
          title_urdu: "پریکٹیکل لیب ماہر",
          category: "labs",
          tier: "bronze",
          icon: "Star",
          description: "Validated burette readings with concordancy under 0.1 cm³.",
          criteria_text: "Audit 3 concordant table readings",
          xp_points: 50,
          earned_at: null,
          endorsement_by: null,
          endorsement_note: null,
          is_unlocked: 0
        },
        {
          slug: "streak-legend",
          title: "7-Day Consistent Scholar",
          title_urdu: "مستقل مزاج طالب علم",
          category: "consistency",
          tier: "gold",
          icon: "Flame",
          description: "Maintained active study streak for 7 consecutive days.",
          criteria_text: "Complete 1 practice drill daily for 7 days",
          xp_points: 150,
          earned_at: null,
          endorsement_by: null,
          endorsement_note: null,
          is_unlocked: 0
        }
      ]
    };
    // Badges a teacher awarded on the Badge Wall (sample roster: Areeba Tariq is 10-A #1, id 10650)
    const role = roleFromRequest(req);
    const myId = role === "student_09" ? -1 : 10 * 1000 + "A".charCodeAt(0) * 10 + 0;
    const fromTeacher = (await awardedBadges())
      .filter((a) => a.student_id === myId)
      .map((a, i) => ({
        slug: `${a.badge_slug}-${i}`,
        title: a.badge_slug.replace(/[_-]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
        title_urdu: "استاد کی طرف سے اعزاز",
        category: "endorsement",
        tier: "gold",
        icon: "Award",
        description: a.endorsement_note || "Awarded by your teacher.",
        criteria_text: "Awarded by your teacher",
        xp_points: 100,
        earned_at: a.awarded_at,
        endorsement_by: "Sir Farhan Ahmed",
        endorsement_note: a.endorsement_note,
        is_unlocked: 1,
      }));
    // The built-in badges are goals to work towards; nobody has earned them until it is really recorded.
    const goals = base.badges.map((b: any) => ({ ...b, is_unlocked: 0, earned_at: null, endorsement_by: null, endorsement_note: null }));
    const badges = [...fromTeacher, ...goals];
    const unlocked = badges.filter((x: any) => x.is_unlocked);
    const tier_counts = { platinum: 0, gold: 0, silver: 0, bronze: 0 } as Record<string, number>;
    unlocked.forEach((x: any) => { tier_counts[x.tier] = (tier_counts[x.tier] || 0) + 1; });
    return NextResponse.json({
      ...base,
      badges,
      total_badges: badges.length,
      unlocked_count: unlocked.length,
      total_xp: unlocked.reduce((sum: number, x: any) => sum + (x.xp_points || 0), 0),
      tier_counts,
    });
  }

  // 9-10. The Mistake Vault and progress live on each student's own device; the server keeps no shared list.
  if (path === "student/vault") {
    return NextResponse.json([]);
  }
  if (path === "student/progress") {
    return NextResponse.json({ detail: "Progress is kept on your own device." }, { status: 404 });
  }

  return NextResponse.json({ detail: `Unknown endpoint: ${path}` }, { status: 404 });
}

export async function POST(req: NextRequest, { params }: { params: { slug: string[] } }) {
  const path = params.slug.join("/");
  let body: any = {};
  try {
    body = await req.json();
  } catch (e) {
    // Empty body
  }

  // 1. Auth Demo Token
  if (path === "auth/demo-token") {
    const requested = body.role_key || body.roleKey || "student_10";
    const roleKey = USER_PROFILES[requested] ? requested : "student_10";
    // Teachers may come in without a PIN (open teacher tools, daily limits); a PIN, if typed, must be right.
    const openTeacher = roleKey === "teacher" && !String(body.staff_pin || "");
    if (STAFF_ROLES.includes(roleKey) && !openTeacher) {
      const pin = staffPin();
      if (!pin) {
        return NextResponse.json({ detail: "STAFF_LOCKED: teacher login is not set up yet. Ask the school admin." }, { status: 403 });
      }
      const given = String(body.staff_pin || "");
      const okPin = given.length === pin.length && timingSafeEqual(Buffer.from(given), Buffer.from(pin));
      if (!okPin) {
        return NextResponse.json({ detail: "STAFF_PIN_WRONG: that staff PIN is not correct." }, { status: 403 });
      }
    }
    const profile = USER_PROFILES[roleKey];
    return NextResponse.json({
      access_token: issueToken(roleKey, openTeacher),
      token_type: "bearer",
      user: profile,
    });
  }

  // 1b. Photo of a question -> the question as text (the Guru then answers it as usual, with its past-paper sources)
  if (path === "student/read-photo") {
    if (!aiEnabled()) return NextResponse.json({ detail: "AI_OFF" }, { status: 503 });
    if (await limited("photo", req, 4, 60)) return NextResponse.json({ detail: "Too many photos. Please wait a minute." }, { status: 429 });
    if (await dailyLimited("photo-day", req, 25, 400)) return DAILY_LIMIT("photo questions");
    const m = String(body.image || "").match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (!m || m[2].length > 2_000_000) return NextResponse.json({ detail: "Please send a clear photo (JPG or PNG, under 1.5 MB)." }, { status: 400 });
    try {
      const { data } = await aiJSON<{ question: string; readable: boolean }>({
        system:
          "You read photos of exam questions from Pakistani Class 9-12 textbooks, notebooks and board papers. Copy the question EXACTLY as written " +
          "(include MCQ options as A) B) C) D) on new lines, numbers and units; write maths in plain text like x^2, sqrt(3)). If several questions are visible, " +
          "copy only the one that is circled or most central. Do not answer it. If nothing readable, set readable to false.",
        turns: [{ role: "user", text: "Copy the question in this photo." }],
        image: { mime: m[1], data: m[2] },
        schema: { type: "OBJECT", properties: { question: { type: "STRING" }, readable: { type: "BOOLEAN" } }, required: ["question", "readable"] },
        temperature: 0,
        maxTokens: 800,
      });
      await logAiUse("photo", "gemini");
      if (!data.readable || !data.question.trim()) return NextResponse.json({ detail: "I could not read a question in that photo. Try a closer, brighter photo." }, { status: 422 });
      return NextResponse.json({ question: data.question.trim().slice(0, 1500) });
    } catch (e: any) {
      const msg = String(e?.message || "");
      return NextResponse.json({ detail: msg.startsWith("AI_") ? msg : "AI_ERROR" }, { status: 502 });
    }
  }

  // 1c. Examiner mode: mark a student's written answer to a board short/long question
  if (path === "student/mark-answer") {
    if (!aiEnabled()) return NextResponse.json({ detail: "AI_OFF" }, { status: 503 });
    if (await limited("mark", req, 4, 60)) return NextResponse.json({ detail: "Too many requests. Please wait a minute." }, { status: 429 });
    if (await dailyLimited("mark-day", req, 30, 500)) return DAILY_LIMIT("answer marking");
    const question = String(body.question || "").slice(0, 1500).trim();
    const answer = String(body.answer || "").slice(0, 4000).trim();
    const marks = Math.min(Math.max(Number(body.marks) || 5, 1), 20);
    const level = body.level === "inter" ? "BIEK Inter (Class XI-XII)" : parseBoard(body.board) === "AKU-EB" ? "AKU-EB Matric" : "BSEK Matric (Class 9-10)";
    if (!question || answer.length < 10) return NextResponse.json({ detail: "Write your answer first (at least a sentence)." }, { status: 400 });
    try {
      const { data, engine } = await aiJSON<any>({
        system:
          `You are a strict but kind ${level} board examiner in Karachi, marking against the Sindh Textbook Board syllabus. ` +
          `Mark the student's answer out of ${marks} the way a board examiner would: credit correct definitions, key points, laws, labelled diagrams described, ` +
          "and for numericals given data, formula, substitution and answer with SI unit. Do not give marks for length alone. Be honest: a wrong answer gets low marks. " +
          "Reply in simple English (add Roman Urdu only in 'tip' if the student wrote Roman Urdu). Keep model_answer to what earns full marks, no more.",
        turns: [{ role: "user", text: `QUESTION (${marks} marks):
${question}

STUDENT'S ANSWER:
${answer}` }],
        schema: {
          type: "OBJECT",
          properties: {
            score: { type: "NUMBER", description: `Marks awarded, 0 to ${marks}, halves allowed` },
            got_right: { type: "ARRAY", items: { type: "STRING" }, description: "Points the examiner would credit" },
            missing: { type: "ARRAY", items: { type: "STRING" }, description: "Points or steps that lost marks" },
            model_answer: { type: "STRING", description: "A full-marks board answer" },
            tip: { type: "STRING", description: "One examiner tip for next time" },
          },
          required: ["score", "got_right", "missing", "model_answer", "tip"],
        },
        temperature: 0.2,
        maxTokens: 1500,
      });
      await logAiUse("mark", engine);
      const score = Math.min(Math.max(Math.round(Number(data.score) * 2) / 2 || 0, 0), marks);
      return NextResponse.json({ ...data, score, out_of: marks });
    } catch (e: any) {
      const msg = String(e?.message || "");
      return NextResponse.json({ detail: msg.startsWith("AI_") ? msg : "AI_ERROR" }, { status: 502 });
    }
  }

  // 2. Exam Generator (shared with the offline fallback in lib/api.ts)
  if (path === "teacher/generate-exam") {
    const denied = requireStaff(req);
    if (denied) return denied;
    if (await dailyLimited("exam-gen", req, 40, 600)) return DAILY_LIMIT("paper generation");
    return NextResponse.json(generateExamPaper(body));
  }

  // 2b. AI Guru (Gemini). Returns 503 AI_OFF when no key is configured; the page then uses its built-in answers.
  if (path === "student/guru") {
    if (!aiEnabled()) return NextResponse.json({ detail: "AI_OFF" }, { status: 503 });
    if (await limited("guru", req, 12, 400)) {
      return NextResponse.json({ detail: "Too many questions in one minute. Take a breath and try again shortly." }, { status: 429 });
    }
    const message = String(body.message || "").slice(0, 1500).trim();
    if (!message) return NextResponse.json({ detail: "Empty question" }, { status: 400 });
    const history: { role: "user" | "model"; text: string }[] = (Array.isArray(body.history) ? body.history : [])
      .slice(-8)
      .map((m: any) => ({ role: m.role === "user" ? "user" : "model", text: String(m.text || "").slice(0, 1500) }))
      .filter((m: any) => m.text);
    // Gemini requires the conversation to start with a user turn
    while (history.length && history[0].role !== "user") history.shift();
    const profile = String(body.learner_profile || "").slice(0, 1200);
    if (body.level === "inter") {
      // Inter (BIEK Class XI-XII): own context and own past-paper index; Matric sources never appear here
      const cls = Number(body.class_grade) === 11 ? 11 : 12;
      const subject = typeof body.subject === "string" ? body.subject : undefined;
      const sources = retrieveInter(message, { cls, subject, k: 4 });
      try {
        const { data: answer, engine } = await aiJSON<any>({
          system: [GURU_SYSTEM, INTER_GUIDE, `Student: Class ${cls === 11 ? "XI (Inter Part I)" : "XII (Inter Part II)"}, BIEK Karachi${body.group ? `, ${String(body.group).slice(0, 40)} group` : ""}.
Learner profile: ${profile || "none yet"}`, interSourcesForPrompt(sources)].join("\n\n"),
          turns: [...history, { role: "user", text: message }],
          schema: GURU_SCHEMA,
          temperature: 0.35,
        });
        await logAiUse("guru", engine);
        return NextResponse.json({ ...answer, source: "ai", engine: providerOf(engine), inter_sources: sources.slice(0, 3) });
      } catch (e: any) {
        const msg = String(e?.message || "");
        await logAiUse("guru", "failed", msg);
        return NextResponse.json({ detail: msg.startsWith("AI_") ? msg : "AI_ERROR" }, { status: 502 });
      }
    }
    const grade = Number(body.class_grade) || 10;
    const board = parseBoard(body.board);
    const context =
      `Student: Class ${grade}, ${board === "AKU-EB" ? "AKU-EB (Aga Khan University Examination Board)" : "BSEK (Karachi Board)"}.\n` +
      (board === "AKU-EB" ? AKUEB_GUIDE + "\n" : "") +
      `Learner profile: ${profile || "none yet"}`;
    // RAG: ground the answer in the board's own papers (keyword search, runs inside this function)
    const sources = retrievePast(message, { grade, k: 4, board });
    // ...and in the Sindh textbook (encrypted text, unlocked by BB_TEXTBOOK_KEY; [] when off)
    const textbook = retrieveTextbook(message, { grade, subject: sources[0]?.subject, k: 3 });
    try {
      const { data: answer, engine } = await aiJSON<any>({
        system: [GURU_SYSTEM, context, textbookForPrompt(textbook, board), sourcesForPrompt(sources, board)].filter(Boolean).join("\n\n"),
        turns: [...history, { role: "user", text: message }],
        schema: GURU_SCHEMA,
        temperature: 0.35,
      });
      await logAiUse("guru", engine);
      return NextResponse.json({
        ...answer,
        source: "ai",
        engine: providerOf(engine),
        past_sources: sources.filter((x) => readable(x.text)).slice(0, 3).map(({ score, ...s }) => s),
        // Short excerpts only: the page shows where to read, not the book itself. AKU-EB students study from other
        // books, so they are not shown Sindh Textbook Board page numbers (the passages still guide the answer).
        textbook_sources:
          board === "AKU-EB"
            ? []
            : textbook.map((t) => ({ subject: t.subject, grade: t.grade, page: t.page, unit: t.unit, excerpt: excerpt(t.text, message) })).filter((t) => readable(t.excerpt)),
      });
    } catch (e: any) {
      const msg = String(e?.message || "");
      await logAiUse("guru", "failed", msg);
      return NextResponse.json({ detail: msg.startsWith("AI_") ? msg : "AI_ERROR" }, { status: 502 });
    }
  }

  // 2b-i. "Learn more from around the world": real Wikipedia / Google-found pages for a topic (no AI-invented links)
  if (path === "student/world-refs") {
    if (await limited("refs", req, 30, 900)) return NextResponse.json({ refs: [] });
    const q = String(body.q || "").slice(0, 200).trim();
    const refs = q ? await worldRefs(q, body.level === "inter" ? "inter" : "matric") : [];
    return NextResponse.json(body.diag ? { refs, diag: groundDiag } : { refs });
  }

  // 2b-ii. Textbook pages for an answer that came from the instant (no-AI) answers
  if (path === "student/textbook-sources") {
    if (await limited("textbook", req, 30, 900)) return NextResponse.json({ textbook_sources: [] });
    const message = String(body.message || "").slice(0, 500).trim();
    const grade = Number(body.class_grade) || 10;
    const subject = ["Physics", "Chemistry", "Biology"].includes(body.subject) ? body.subject : undefined;
    const found = message ? retrieveTextbook(message, { grade, subject, k: 2 }) : [];
    return NextResponse.json({
      textbook_sources: found.map((t) => ({ subject: t.subject, grade: t.grade, page: t.page, unit: t.unit, excerpt: excerpt(t.text, message) })),
    });
  }

  // 2c. AI practice MCQs for a chapter (clearly labelled as AI practice, never as past-paper questions)
  if (path === "student/ai-practice") {
    if (!aiEnabled()) return NextResponse.json({ detail: "AI_OFF" }, { status: 503 });
    if (await limited("practice", req, 4, 120)) {
      return NextResponse.json({ detail: "Please wait a minute before asking for more questions." }, { status: 429 });
    }
    const grade = Number(body.grade) === 9 ? 9 : 10;
    const subject = (ALL_SUBJECTS as readonly string[]).includes(body.subject) ? body.subject : "Physics";
    const chapter = String(body.chapter || "").slice(0, 100);
    const aku = parseBoard(body.board) === "AKU-EB";
    const count = Math.min(Math.max(Number(body.count) || 5, 1), 8);
    try {
      const { data: out, engine } = await aiJSON<{ questions: any[] }>({
        system:
          (aku
            ? "You write accurate multiple-choice questions in the style of the AKU-EB (Aga Khan University Examination Board) SSC Paper I, 2025 syllabus: clear stems, many application or data-based, four options A-D. "
            : "You write accurate multiple-choice questions for Pakistani Matric students (Sindh Textbook Board syllabus, BSEK). ") +
          "Every question must have exactly one correct option, plausible distractors based on real student mistakes, and correct facts, values and SI units. " +
          "Do not claim questions come from past papers. Output JSON only.",
        turns: [
          {
            role: "user",
            text: `Write ${count} different MCQs for Class ${grade} ${subject}, chapter "${chapter}". Mix knowledge, understanding and application (include at least one small numerical if the chapter has formulas). Give an Urdu translation of each question.`,
          },
        ],
        schema: PRACTICE_SCHEMA,
        temperature: 0.7,
        maxTokens: 3000,
      });
      const stamp = Date.now();
      const questions = (out.questions || [])
        .filter((q) => q && q.text_en && q.A && q.B && q.C && q.D && ["A", "B", "C", "D"].includes(q.correct_option))
        .slice(0, count)
        .map((q, i) => ({
          question_id: `AI-${subject.slice(0, 3).toUpperCase()}${grade}-${stamp}-${i}`,
          board: aku ? "AKUEB" : "BSEK_KARACHI",
          grade,
          subject,
          chapter_name: chapter,
          section: aku ? "PAPER_I_MCQ" : "SECTION_A",
          text_en: q.text_en,
          text_ur: q.text_ur || "",
          options_json: JSON.stringify({ A: q.A, B: q.B, C: q.C, D: q.D }),
          correct_option: q.correct_option,
          marks: 1,
          is_numerical: false,
          solution_rubric: q.explanation,
          cognitive_level: q.cognitive_level || "Understanding",
          trap_note: q.trap,
          is_ai: true,
        }));
      await logAiUse("practice", engine);
      return NextResponse.json(questions);
    } catch (e: any) {
      const msg = String(e?.message || "");
      await logAiUse("practice", "failed", msg);
      return NextResponse.json({ detail: msg.startsWith("AI_") ? msg : "AI_ERROR" }, { status: 502 });
    }
  }

  // 3. Step Evaluator
  if (path === "student/step-evaluator") {
    const hasData = (body.given_data_text || "").trim().length > 3;
    const hasFormula = (body.formula_text || "").trim().length > 2;
    const hasCalc = (body.calculation_steps_text || "").trim().length > 3;
    const hasUnit = (body.unit_text || "").trim().length > 0;

    let score = 0;
    if (hasData) score += 1.0;
    if (hasFormula) score += 1.0;
    if (hasCalc) score += 1.5;
    if (hasUnit) score += 0.5;

    return NextResponse.json({
      awarded_marks: score,
      maximum_marks: 4.0,
      breakdown: {
        given_data: hasData ? 1.0 : 0.0,
        formula: hasFormula ? 1.0 : 0.0,
        calculation: hasCalc ? 1.5 : 0.5,
        unit: hasUnit ? 0.5 : 0.0
      },
      feedback: score === 4.0
        ? "✓ 100% Board Standard! Excellent presentation matching Topper Sheet rubric."
        : "⚠️ Check your missing steps. Ensure Given Data, Formula, and SI Units are fully stated."
    });
  }

  // 4. MCQ Blitz Submission
  if (path === "student/blitz/submit") {
    const answers = body.answers || [];
    let score = 0;
    const results = answers.map((ans: any) => {
      const q = findQuestion(String(ans.question_id || ""));
      const isCorrect = q ? ans.selected_option.toUpperCase() === q.correct_option.toUpperCase() : true;
      if (isCorrect) {
        score += 1;
      }

      return {
        question_id: ans.question_id,
        text_en: q?.text_en || "Board Question",
        selected_option: ans.selected_option,
        correct_option: q?.correct_option || ans.selected_option,
        is_correct: isCorrect,
        solution_rubric: q?.solution_rubric || "Standard Board Solution",
        examiner_feedback: isCorrect
          ? "✓ Correct!"
          : `⚠️ Examiner Trap: ${q?.trap_note || "Remember to verify sign rules and fundamental SI units."}`,
        examiner_trap: isCorrect ? null : (q?.trap_note || "Examiner Trap: Remember to verify sign rules and fundamental SI units.")
      };
    });

    const total = answers.length || 5;
    const pct = Math.round((score / total) * 100);

    return NextResponse.json({
      score,
      total,
      percentage: pct,
      total_questions: total,
      correct_answers: score,
      score_percentage: pct,
      results,
      vault_saved_count: 0
    });
  }

  // 4b/4c. Mistake Vault writes: kept on the device now, so these are no-ops (one student can no longer touch another's list)
  if (path === "student/vault/clear" || path === "student/vault") {
    return NextResponse.json({ status: "success", remaining_count: 0, vault_count: 0 });
  }

  // 5. Escalate Doubt
  if (path === "student/doubt/escalate") {
    // Doubts are now kept, so one device cannot flood the teacher's inbox
    if (await limited("doubt", req, 5, 60)) {
      return NextResponse.json({ detail: "You have sent several doubts just now. Please wait a minute." }, { status: 429 });
    }
    const newDoubt = {
      id: `DBT-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      student_name: "Areeba Tariq",
      class_grade: 10,
      section: "A",
      subject: String(body.subject || "Physics").slice(0, 40),
      topic: String(body.topic || "Exam Inquiry").slice(0, 200),
      student_query: String(body.student_attempt_summary || "Student requested clarification").slice(0, 2000),
      campus: "Saddar",
      student_attempt_summary: String(body.student_attempt_summary || "Student requested clarification").slice(0, 2000),
      misconception: String(body.misconception || "").slice(0, 500),
      status: "pending",
      teacher_reply: null,
      created_at: new Date().toISOString()
    };
    const role = roleFromRequest(req);
    const student = role === "student_09" ? USER_PROFILES.student_09 : USER_PROFILES.student_10;
    Object.assign(newDoubt, { student_name: student.full_name, class_grade: student.class_grade, section: student.section });
    await putItem("doubts", newDoubt.id, newDoubt);
    return NextResponse.json({
      status: "success",
      message: "Your doubt has been sent to your teacher."
    });
  }

  // 6. Teacher replies to a doubt
  const replyMatch = path.match(/^teacher\/doubts\/([^/]+)\/reply$/);
  if (replyMatch) {
    const denied = requireStaff(req);
    if (denied) return denied;
    if (await dailyLimited("doubt-reply", req, 30, 300)) return DAILY_LIMIT("doubt replies");
    const found = (await doubts()).find((d) => String(d.id) === replyMatch[1]);
    if (!found) return NextResponse.json({ detail: "Doubt not found" }, { status: 404 });
    const reply = String(body.teacher_reply || "").trim();
    if (!reply) return NextResponse.json({ detail: "Reply text is required" }, { status: 400 });
    const doubt = { ...found, teacher_reply: reply.slice(0, 3000), status: "answered" };
    await putItem("doubts", String(doubt.id), doubt);
    return NextResponse.json({ status: "success", doubt });
  }

  // 7. Teacher pins a gold note
  if (path === "teacher/gold-notes") {
    const denied = requireStaff(req);
    if (denied) return denied;
    if (await dailyLimited("gold-note", req, 5, 40)) return DAILY_LIMIT("Gold Notes");
    const topic = String(body.topic || "").trim();
    const tip = String(body.gold_tip_text || "").trim();
    if (!topic || !tip) return NextResponse.json({ detail: "Topic and tip are both required" }, { status: 400 });
    const note = {
      id: Date.now(),
      teacher_name: String(body.teacher_name || "Teacher").slice(0, 80),
      campus: String(body.campus || "").slice(0, 40),
      verified: pinVerified(req), // false = an open (no-PIN) teacher; lets the owner hide these later if misused
      class_grade: Number(body.class_grade) || 10,
      subject: String(body.subject || "Physics").slice(0, 40),
      topic: topic.slice(0, 200),
      gold_tip_text: tip.slice(0, 2000),
      created_at: new Date().toISOString(),
    };
    await putItem("gold-notes", String(note.id), note);
    return NextResponse.json(note);
  }

  // 8. Teacher awards a badge
  if (path === "teacher/award-badge") {
    const denied = requireStaff(req);
    if (denied) return denied;
    if (await dailyLimited("badge", req, 30, 300)) return DAILY_LIMIT("badges");
    const url = new URL(req.url);
    const studentId = Number(url.searchParams.get("student_id") || body.student_id);
    if (!studentId) return NextResponse.json({ detail: "student_id is required" }, { status: 400 });
    const badge: Badge = {
      student_id: studentId,
      badge_slug: String(url.searchParams.get("badge_slug") || body.badge_slug || "teachers_pride").slice(0, 60),
      endorsement_note: String(url.searchParams.get("endorsement_note") || body.endorsement_note || "").slice(0, 500),
      awarded_at: new Date().toISOString(),
    };
    await putItem("badges", `${studentId}-${Date.now()}`, badge);
    return NextResponse.json({ status: "success" });
  }

  return NextResponse.json({ detail: `Unknown endpoint: ${path}` }, { status: 404 });
}
