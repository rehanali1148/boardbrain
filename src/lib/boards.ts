/**
 * The two Matric boards BoardBrain serves, and the AKU-EB syllabus facts the app needs.
 *
 * BSEK  = Board of Secondary Education Karachi (Sindh Textbook Board books, Section A/B/C papers).
 * AKU-EB = Aga Khan University Examination Board (SSC syllabus 2025; Paper I = 40 MCQs, Paper II = 25 marks of
 *          CRQs/ERQs, Paper III = practical, 10 marks).
 */
import MATRIC_EXTRA from "./matricExtra.json";

export type Board = "BSEK" | "AKU-EB";
export const BOARDS: Board[] = ["BSEK", "AKU-EB"];

/** Accepts "AKU-EB", "AKUEB", "aku" etc.; everything else is BSEK. */
export function parseBoard(v: unknown): Board {
  return /^aku/i.test(String(v || "")) ? "AKU-EB" : "BSEK";
}

/** The key the curriculum API has always used ("BSEK_KARACHI" / "AKUEB"). */
export const boardKey = (b: Board) => (b === "AKU-EB" ? "AKUEB" : "BSEK_KARACHI");

export const boardName = (b: Board) => (b === "AKU-EB" ? "AKU-EB" : "Karachi Board (BSEK)");

export interface AkuebTopic {
  no: number;
  name: string;
  /** MCQs in Paper I (out of 40), from the syllabus exam specification */
  mcqs: number;
  /** Constructed-response marks in Paper II for this topic (0 when none) */
  crq: number;
  /** Shares a 5-6 mark extended-response "choose one of two" question in Paper II */
  erq: boolean;
}

const T = (no: number, name: string, mcqs: number, crq: number, erq = false): AkuebTopic => ({ no, name, mcqs, crq, erq });

/**
 * AKU-EB SSC syllabus 2025 (exams: Class IX from 2026, Class X from 2027), "Table 1/2: Exam Specifications".
 * Source: examinationboard.aku.edu, Physics/Chemistry/Biology SSC Syllabus 2025.
 */
export const AKUEB_TOPICS: Record<string, AkuebTopic[]> = {
  Physics_9: [
    T(1, "Measurements", 3, 3), T(2, "Kinematics", 6, 0, true), T(3, "Dynamics", 8, 0, true), T(4, "Turning Effect of Forces", 2, 3),
    T(5, "Deformation of Solids", 1, 3), T(6, "Work, Energy and Power", 6, 0, true), T(7, "Pressure", 4, 3), T(8, "Thermal Physics", 6, 0, true),
    T(9, "Transfer of Thermal Energy", 2, 3), T(10, "Nature of Science", 2, 0),
  ],
  Physics_10: [
    T(11, "Wave Motion", 2, 2), T(12, "Sound", 2, 2), T(13, "Geometrical Optics", 6, 0, true), T(14, "Electrostatics", 3, 0, true),
    T(15, "Electric Current", 6, 0, true), T(16, "D.C. Circuits", 2, 2), T(17, "Magnetism and Electromagnetism", 6, 3),
    T(18, "Electromagnetic Induction", 3, 0, true), T(19, "Electromagnetic Waves and Electronics", 4, 3), T(20, "Atomic and Nuclear Physics", 6, 3),
  ],
  Chemistry_9: [
    T(1, "Fundamentals of Chemistry", 5, 3), T(2, "Stoichiometry", 5, 0, true), T(3, "Atomic Structure", 5, 3), T(4, "Periodic Table and Periodicity", 5, 4),
    T(5, "Structure of Molecules", 5, 0, true), T(6, "States of Matter", 5, 3), T(7, "Solutions", 5, 0, true), T(8, "Electrochemistry", 5, 0, true),
  ],
  Chemistry_10: [
    T(9, "Chemical Equilibrium", 5, 4), T(10, "Acids, Bases and Salts", 5, 0, true), T(11, "Organic Chemistry", 5, 3), T(12, "Hydrocarbons", 5, 0, true),
    T(13, "Natural and Synthetic Polymers", 5, 3), T(14, "Environmental Chemistry I: Atmosphere", 5, 0, true),
    T(15, "Environmental Chemistry II: Water", 5, 3), T(16, "Chemical Industries", 5, 0, true),
  ],
  Biology_9: [
    T(1, "Introduction to Biology", 2, 2), T(2, "Solving a Biological Problem", 2, 2), T(3, "Biodiversity", 5, 2), T(4, "Cells and Tissues", 8, 0, true),
    T(5, "Gaseous Exchange", 4, 0, true), T(6, "Enzymes", 2, 2), T(7, "Bioenergetics", 2, 3), T(8, "Nutrition and Digestion", 5, 0, true), T(9, "Transport", 10, 2, true),
  ],
  Biology_10: [
    T(10, "Biostatistics", 1, 0), T(11, "Cell Cycle", 4, 3, true), T(12, "Homeostasis", 3, 2), T(13, "Coordination and Control", 6, 3, true),
    T(14, "Support and Movement", 2, 3), T(15, "Reproduction", 7, 0, true), T(16, "Inheritance", 8, 0, true), T(17, "Man and His Environment", 3, 2),
    T(18, "Biotechnology", 3, 0), T(19, "Pharmacology", 3, 0),
  ],
  // Mathematics (Science Group): Paper I = 45 MCQs, Paper II = 30 marks of CRQs (no ERQs)
  Mathematics_9: [
    T(1, "Real Numbers", 0, 3), T(2, "Logarithms", 0, 3), T(3, "Sets Theory", 3, 3), T(4, "Functions and Graphs", 3, 3),
    T(5, "Factorisation", 7, 3), T(6, "Algebraic Manipulation", 4, 3), T(7, "Linear Equations and Inequalities", 7, 3), T(8, "Vectors", 3, 0),
    T(9, "Introduction to Coordinate Geometry", 5, 3), T(10, "Loci", 3, 0), T(11, "Logic", 0, 0), T(12, "Similar Figures", 3, 0),
    T(13, "Geometric Properties of Regular Polygon", 3, 0), T(14, "Introduction to Trigonometry", 4, 6),
  ],
  Mathematics_10: [
    T(15, "Quadratic Equations", 7, 3), T(16, "Plotting and Interpreting Graphs", 2, 4), T(17, "Complex Numbers", 7, 3), T(18, "Matrices and Determinants", 7, 4),
    T(19, "Application of Trigonometry", 7, 3), T(20, "Circles", 3, 3), T(21, "Practical Geometry", 1, 3), T(22, "Basic Statistics", 6, 4), T(23, "Probability", 5, 3),
  ],
  "Computer Science_9": [
    T(1, "The Computer System", 7, 0, true), T(2, "Computational Thinking and Algorithms", 6, 3), T(3, "Programming Fundamentals (JavaScript, HTML & CSS)", 9, 7),
    T(4, "Data and Analysis", 7, 0, true), T(5, "Applications of Computer Science", 5, 0, true), T(6, "Impact of Computing", 3, 0, true), T(7, "Entrepreneurship in the Digital Age", 3, 3),
  ],
  "Computer Science_10": [
    T(8, "Number Systems and Encoding Schemes", 4, 3), T(9, "Computational Thinking and Algorithms", 7, 3), T(10, "Programming in JavaScript", 8, 7, true),
    T(11, "Data and Analysis", 4, 0, true), T(12, "Security, Privacy and Data Integrity", 6, 0, true), T(13, "Digital Literacy", 7, 0), T(14, "Entrepreneurship in the Digital Age", 4, 0),
  ],
};

/** Subjects per board. AKU-EB also has Mathematics (Science Group) and Computer Science papers in BoardBrain. */
export const SCIENCE_SUBJECTS = ["Physics", "Chemistry", "Biology"] as const;
export const ALL_SUBJECTS = ["Physics", "Chemistry", "Biology", "Mathematics", "Computer Science"] as const;
/** BSEK non-science subjects, shown only once their past papers are in the bank (lib/matricExtra.json). */
const BSEK_EXTRA_ORDER = ["Mathematics", "English", "Urdu", "Islamiat", "Pakistan Studies"];
const BSEK_EXTRA_HAVE = new Set((MATRIC_EXTRA as { s: string }[]).map((r) => r.s));
const BSEK_SUBJECTS: readonly string[] = [...SCIENCE_SUBJECTS, ...BSEK_EXTRA_ORDER.filter((s) => BSEK_EXTRA_HAVE.has(s))];
export const subjectsFor = (b: Board): readonly string[] => (b === "AKU-EB" ? ALL_SUBJECTS : BSEK_SUBJECTS);

/** "computer science", "MATHEMATICS" … → the canonical subject name ("" when unknown). */
export function canonSubject(subject: string): string {
  const s = String(subject || "").trim().toLowerCase();
  return [...ALL_SUBJECTS, ...BSEK_EXTRA_ORDER].find((x) => x.toLowerCase() === s) || (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");
}

/** Maths Paper I has 45 MCQs; the other subjects 40. */
export const akuebPaper1Mcqs = (subject: string) => (canonSubject(subject) === "Mathematics" ? 45 : 40);

export function akuebTopics(subject: string, grade: number): AkuebTopic[] {
  return AKUEB_TOPICS[`${canonSubject(subject)}_${grade}`] || [];
}

/** Expected start of the BSEK / AKU-EB Matric annual exams. Update when the board publishes the date sheet. */
export const MATRIC_EXAM_START = new Date("2027-04-01T00:00:00+05:00");
export const daysUntil = (d: Date) => Math.max(0, Math.ceil((d.getTime() - Date.now()) / 86400000));
