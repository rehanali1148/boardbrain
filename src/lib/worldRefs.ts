/**
 * "Learn more from around the world": real references for a topic, found live and never invented by the AI.
 *
 *  1. Wikipedia (English, or Urdu when the question is in Urdu script): the search API itself returns the pages,
 *     so every link exists. No key needed.
 *  2. Google Search grounding through Gemini (only when GEMINI_API_KEY is set): Google returns the pages it searched;
 *     we follow each redirect to the real URL and keep only reputable, free education sites (ALLOW below).
 *
 * Server-only. Results are cached per server instance for a day.
 */

export interface WorldRef {
  title: string;
  url: string;
  site: string;
  /** One or two sentences from the page (Wikipedia only). */
  summary?: string;
  source: "wikipedia" | "web";
}

const UA = { "User-Agent": "BoardBrain-edu-app/1.0" };

/** Reputable, free, legal sites only (no PDF mirrors or note-sellers). */
const ALLOW = [
  "wikipedia.org", "britannica.com", "khanacademy.org", "phet.colorado.edu", "bbc.co.uk", "openstax.org", "libretexts.org",
  "physicsclassroom.com", "nasa.gov", "nih.gov", "ck12.org", "mathsisfun.com", "byjus.com", "geeksforgeeks.org", "w3schools.com",
  "nationalgeographic.com", "who.int", "investopedia.com", "corporatefinanceinstitute.com", "accountingcoach.com", "rekhta.org",
  "quran.com", "sunnah.com", "stbb.edu.pk", "hec.gov.pk", "sbp.org.pk", "pbs.gov.pk", "mathworld.wolfram.com", "chem.libretexts.org",
  "biologyonline.com", "sciencedaily.com", "scientificamerican.com", "royalsocietypublishing.org", "iupac.org", "rsc.org",
  "youtube.com", "edu.gcfglobal.org", "developer.mozilla.org", "python.org", "cplusplus.com", "learncpp.com",
];
const siteOf = (u: string) => {
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
};
const allowed = (u: string) => {
  const h = siteOf(u);
  return !!h && ALLOW.some((d) => h === d || h.endsWith("." + d)) && !/\.pdf($|\?)/i.test(u);
};

const URDU = /[؀-ۿ]/;

async function timed<T>(ms: number, fn: (s: AbortSignal) => Promise<T>): Promise<T> {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try {
    return await fn(c.signal);
  } finally {
    clearTimeout(t);
  }
}

async function wikipedia(q: string, lang: "en" | "ur" | "simple", n: number): Promise<WorldRef[]> {
  const p = new URLSearchParams({
    action: "query", format: "json", generator: "search", gsrsearch: q, gsrlimit: String(n), gsrnamespace: "0",
    prop: "extracts|info", exintro: "1", explaintext: "1", exsentences: "2", inprop: "url",
  });
  return timed(4000, async (signal) => {
    const r = await fetch(`https://${lang}.wikipedia.org/w/api.php?${p}`, { headers: UA, signal });
    if (!r.ok) return [];
    const pages = Object.values((await r.json())?.query?.pages || {}) as any[];
    return pages
      .sort((a, b) => (a.index || 0) - (b.index || 0))
      .filter((x) => x.fullurl && !/may refer to|disambiguation/i.test(x.extract || ""))
      .map((x) => ({ title: x.title, url: x.fullurl, site: `${lang}.wikipedia.org`, summary: String(x.extract || "").slice(0, 280), source: "wikipedia" as const }));
  }).catch(() => []);
}

async function realUrl(u: string): Promise<string> {
  if (!/grounding-api-redirect|vertexaisearch/.test(u)) return u;
  return timed(3000, async (signal) => {
    const r = await fetch(u, { method: "GET", redirect: "manual", headers: UA, signal });
    return r.headers.get("location") || "";
  }).catch(() => "");
}

async function pageTitle(u: string, fallback: string): Promise<string> {
  return timed(3000, async (signal) => {
    const r = await fetch(u, { headers: UA, signal });
    if (!r.ok) return "";
    const html = (await r.text()).slice(0, 60000);
    const m = html.match(/<title[^>]*>([^<]{3,160})<\/title>/i);
    return m ? m[1].replace(/\s+/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').trim() : "";
  }).catch(() => "") || fallback;
}

/** Last grounding outcome, for the ?diag check (no secrets). */
export let groundDiag = "";
let googleRestUntil = 0;
async function googleGrounded(q: string, level: string): Promise<WorldRef[]> {
  const key = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!key) { groundDiag = "no-key"; return []; }
  if (Date.now() < googleRestUntil) { groundDiag = "google:resting"; return []; }
  const notes: string[] = [];
  const models = [process.env.GEMINI_MODEL, "gemini-3.5-flash-lite", "gemini-flash-lite-latest", "gemini-3.5-flash", "gemini-flash-latest"].filter(Boolean) as string[];
  for (const model of models) {
    try {
      const chunks: any[] = await timed(9000, async (signal) => {
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          signal,
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: `Find the best free learning pages (clear explanations, simulations or videos) that explain "${q}" for a ${level} student. Prefer Khan Academy, Britannica, BBC Bitesize, PhET, OpenStax, LibreTexts. Reply in one short sentence.` }] }],
            tools: [{ google_search: {} }],
            generationConfig: { temperature: 0, maxOutputTokens: 200 },
          }),
        });
        if (!r.ok) throw new Error(String(r.status));
        return (await r.json())?.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      });
      const resolved = await Promise.all(chunks.slice(0, 8).map((c) => realUrl(c?.web?.uri || "")));
      const urls = resolved.filter(allowed);
      groundDiag = `${model}: chunks=${chunks.length} sites=${resolved.map(siteOf).join(",")} kept=${urls.length}`;
      const uniq = Array.from(new Set(urls)).slice(0, 4);
      return Promise.all(uniq.map(async (u) => ({ title: await pageTitle(u, siteOf(u)), url: u, site: siteOf(u), source: "web" as const })));
    } catch (e: any) {
      notes.push(`${model}:${String(e?.message || e).slice(0, 40)}`);
      groundDiag = notes.join(" ");
    }
  }
  // every model out of quota: rest Google grounding for 30 minutes on this instance
  if (notes.length && notes.every((n) => n.endsWith(":429"))) googleRestUntil = Date.now() + 30 * 60000;
  return [];
}

/** Groq's web-search model (groq/compound-mini) with our existing Groq keys: its search results carry real URLs. */
function groqKeys(): string[] {
  const out: string[] = [];
  const add = (v?: string) => (v || "").split(",").map((x) => x.trim()).filter(Boolean).forEach((k) => !out.includes(k) && out.push(k));
  add(process.env.GROQ_API_KEYS);
  add(process.env.GROQ_API_KEY);
  for (let i = 2; i <= 9; i++) add(process.env[`GROQ_API_KEY_${i}`]);
  return out;
}

async function groqSearch(q: string, level: string): Promise<WorldRef[]> {
  const keys = groqKeys();
  if (!keys.length) { groundDiag += " groq:no-key"; return []; }
  const base = process.env.GROQ_BASE_URL || "https://api.groq.com/openai/v1";
  const models = ["groq/compound-mini", "groq/compound", "compound-beta-mini", "compound-beta"];
  for (const key of keys.slice(0, 2)) for (const model of models) {
    try {
      const results: any[] = await timed(12000, async (signal) => {
        const r = await fetch(`${base}/chat/completions`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
          signal,
          body: JSON.stringify({
            model,
            temperature: 0,
            max_tokens: 300,
            messages: [{ role: "user", content: `Search the web for the best free pages that explain "${q}" for a ${level} student (Khan Academy, Britannica, BBC Bitesize, PhET, OpenStax, LibreTexts and similar). List the links.` }],
          }),
        });
        if (!r.ok) throw new Error(String(r.status));
        const d = await r.json();
        const tools: any[] = d?.choices?.[0]?.message?.executed_tools || [];
        return tools.flatMap((t) => t?.search_results?.results || []);
      });
      const kept = results.filter((x) => x?.url && allowed(x.url));
      groundDiag += ` groq: results=${results.length} kept=${kept.length}`;
      const seen = new Set<string>();
      return kept
        .filter((x) => !seen.has(x.url) && seen.add(x.url))
        .slice(0, 4)
        .map((x) => ({ title: String(x.title || siteOf(x.url)).slice(0, 140), url: x.url, site: siteOf(x.url), source: "web" as const }));
    } catch (e: any) {
      groundDiag += ` ${model}:${String(e?.message || e).slice(0, 30)}`;
    }
  }
  return [];
}

const cache = new Map<string, { at: number; refs: WorldRef[] }>();

export async function worldRefs(query: string, level: "matric" | "inter" = "matric"): Promise<WorldRef[]> {
  const q = query.replace(/\s+/g, " ").trim().slice(0, 140);
  if (q.length < 3) return [];
  const key = `${level}|${q.toLowerCase()}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 86400000) return hit.refs;

  const ur = URDU.test(q);
  const who = level === "inter" ? "Pakistani Class 11-12 (Inter)" : "Pakistani Class 9-10 (Matric)";
  groundDiag = "";
  const [wikiEn, wikiUr, wikiSimple, google] = await Promise.all([
    ur ? Promise.resolve([]) : wikipedia(q, "en", 2),
    ur ? wikipedia(q, "ur", 2) : Promise.resolve([]),
    ur || level === "inter" ? Promise.resolve([]) : wikipedia(q, "simple", 1),
    googleGrounded(q, who),
  ]);
  // Google grounding has a small free quota; Groq's search model is the second web engine
  const web = google.length ? google : await groqSearch(q, who);
  const seen = new Set<string>();
  const refs = [...wikiUr, ...wikiSimple, ...wikiEn.slice(0, 1), ...web, ...wikiEn.slice(1)].filter((r) => {
    const k = r.url.replace(/[#?].*$/, "").replace(/\/$/, "");
    const t = r.title.toLowerCase();
    if (seen.has(k) || seen.has(t)) return false;
    seen.add(t);
    seen.add(k);
    return true;
  }).slice(0, 5);
  if (cache.size > 2000) cache.clear();
  cache.set(key, { at: Date.now(), refs });
  return refs;
}
