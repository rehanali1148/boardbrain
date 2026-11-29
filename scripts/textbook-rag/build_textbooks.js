// Build BoardBrain's encrypted textbook RAG blob from textbook_chunks.json.
// Usage: node build_textbooks.js <chunks.json> <out.ts> <keyfile>
// The key file holds a base64 32-byte key (created if missing); the same value goes into Vercel as BB_TEXTBOOK_KEY.
const fs = require("fs");
const zlib = require("zlib");
const crypto = require("crypto");
const [, , inFile, outFile, keyFile] = process.argv;

const raw = JSON.parse(fs.readFileSync(inFile, "utf8"));

// 1. vocabulary for the noise filter
const words = (t) => (t.toLowerCase().match(/[a-z]{3,}/g) || []);
const vocab = new Map();
for (const c of raw) for (const w of words(c.t)) vocab.set(w, (vocab.get(w) || 0) + 1);

// 2. per-book dominant page offset (pdf - printed)
const offsets = {};
for (const c of raw) {
  if (!c.p) continue;
  const k = c.s + c.g;
  offsets[k] = offsets[k] || {};
  offsets[k][c.pdf - c.p] = (offsets[k][c.pdf - c.p] || 0) + 1;
}
const steady = {};
for (const k in offsets) {
  const e = Object.entries(offsets[k]).sort((a, b) => b[1] - a[1]);
  const total = e.reduce((s, x) => s + x[1], 0);
  if (total >= 20 && e[0][1] / total >= 0.55) steady[k] = Number(e[0][0]);
}

// 2b. unit titles: running headers repeat "Unit 15: Current Electricity ..." on many pages; take the longest
// word-prefix that at least half of a unit's occurrences share
const unitSeen = {};
for (const c of raw) {
  const re = /\bUnit\s+(\d{1,2})\s*[:\-–]\s*((?:[A-Za-z&,'()-]+\s*){1,6})/g;
  let m;
  while ((m = re.exec(c.t))) {
    const k = c.s + c.g + "|" + m[1];
    (unitSeen[k] = unitSeen[k] || []).push(m[2].trim().split(/\s+/));
  }
}
const unitTitle = {};
for (const k in unitSeen) {
  const occ = unitSeen[k];
  let words = [];
  for (let n = 1; n <= 5; n++) {
    const counts = {};
    for (const o of occ) if (o.length >= n) counts[o.slice(0, n).join(" ")] = (counts[o.slice(0, n).join(" ")] || 0) + 1;
    const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    if (!best || best[1] < occ.length * 0.5) break;
    words = best[0].split(" ");
  }
  if (words.length) unitTitle[k] = `Unit ${k.split("|")[1]}: ${words.join(" ").replace(/[,(-]+$/, "")}`;
}

const looksLikeExercise = (t) =>
  /Choose the correct|Multiple Choice|Write short answers|you will learn|Major Concept|SELF ASSESSMENT|Review Exercise|EXERCISE|Encourage students/i.test(t) ||
  (t.match(/\((?:a|b|c|d|i|ii|iii|iv)\)/g) || []).length >= 4 ||
  (t.match(/(?:^|\s)[a-d]\)\s/g) || []).length >= 3 ||
  (t.match(/(?:^|\s)(?:Describe|Explain|Define|State|Identify|List|Recall|Differentiate)\s/g) || []).length >= 3;

// 3. clean, filter, label
const out = [];
let dropped = 0;
const unitOf = {};
for (const c of raw) {
  const k = c.s + c.g;
  let t = c.t.replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim();
  const m = t.match(/\bUnit\s+(\d{1,2})\s*[:\-–]/);
  if (m && unitTitle[k + "|" + m[1]]) unitOf[k] = unitTitle[k + "|" + m[1]];
  const w = words(t);
  const known = w.filter((x) => (vocab.get(x) || 0) >= 3).length;
  if (t.length < 160 || !w.length || known / w.length < 0.85) {
    dropped++;
    continue;
  }
  let page;
  if (c.p) page = `p. ${c.p}`;
  else if (steady[k] !== undefined && c.pdf - steady[k] > 0) page = `p. ~${c.pdf - steady[k]}`;
  else page = `PDF p. ${c.pdf}`;
  const row = { s: c.s, g: c.g, pg: page, u: unitOf[k] || "", t };
  if (looksLikeExercise(t)) row.x = 1;
  out.push(row);
}

// 4. gzip + AES-256-GCM
let key;
if (fs.existsSync(keyFile)) key = Buffer.from(fs.readFileSync(keyFile, "utf8").trim(), "base64");
else {
  key = crypto.randomBytes(32);
  fs.writeFileSync(keyFile, key.toString("base64"));
}
const gz = zlib.gzipSync(Buffer.from(JSON.stringify(out), "utf8"), { level: 9 });
const iv = crypto.randomBytes(12);
const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
const enc = Buffer.concat([cipher.update(gz), cipher.final()]);
const blob = Buffer.concat([iv, cipher.getAuthTag(), enc]).toString("base64");

fs.writeFileSync(
  outFile,
  `/**\n * Encrypted Sindh Textbook Board text (English-medium Class 9-10 books) for the AI Guru's textbook RAG.\n` +
    ` * Built from the BoardBrain server's OCR index by build_textbooks.js. AES-256-GCM, key = BB_TEXTBOOK_KEY (Vercel env only).\n` +
    ` * Encrypted because this repository is public: the books' full text must not be republished here.\n` +
    ` * ${out.length} passages. Server-only: import it from API routes, never from a page.\n */\n` +
    `export const TEXTBOOK_BLOB = "${blob}";\n`
);
console.log(Object.values(unitTitle).slice(0, 40).join(" | "));
console.log({ exercises: out.filter((r) => r.x).length, chunks: out.length, dropped, steady, gzKB: Math.round(gz.length / 1024), blobKB: Math.round(blob.length / 1024) });
console.log(out.filter((c) => c.s === "Physics" && /transformer/i.test(c.t)).slice(2, 4));
