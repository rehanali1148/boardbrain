/**
 * Instant numerical solver for Matric (Class 9-10) Physics and Chemistry. No AI: it reads the numbers and units in the
 * student's question, picks the board formula, and writes the full board layout (Given, To find, Formula, Working, Answer).
 * If it is not sure which formula the student means, it returns null and the Guru tries something else.
 */

export interface GuruCard {
  headline: string;
  explanation: string;
  formula?: string;
  unit?: string;
  stepTip: string;
  challengeQuestion: string;
  source: "solver" | "bank";
}

/** g in m/s²: 9.8 as the Karachi Board uses (BSEK 2021: 5 kg -> 49 N), or 10 when the question says "g = 10". */
const gFrom = (t: string) => (/\bg\b(?:\s+on (?:the )?earth)?\s*(?:=|is|as)\s*10(?![.\d])/i.test(t) || /taking g\s*=\s*10\b/i.test(t) ? 10 : 9.8);

type Kind =
  | "velocity" | "accel" | "time" | "mass" | "force" | "energy" | "power" | "voltage" | "current"
  | "resistance" | "length" | "charge" | "frequency" | "moles" | "volume" | "area" | "pressure"
  | "capacitance" | "temperature" | "angle" | "field";

const SUPERSCRIPT: Record<string, string> = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁻": "-" };
/** Board papers write 10⁻¹¹, −60 V, µC, Ω: turn them into plain text the parser reads. */
export function normaliseNumbers(text: string): string {
  return text
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+/g, (s) => "^" + s.split("").map((c) => SUPERSCRIPT[c]).join(""))
    .replace(/−|–/g, "-")
    .replace(/[µμ]/g, "u")
    .replace(/[ΩΏ]/g, " ohm")
    // "4,000 kg" is four thousand (thousands separators)
    .replace(/(\d),(?=\d{3}(?!\d))/g, "$1");
}

interface Qty { kind: Kind; value: number; raw: string }

const fmt = (x: number) => {
  if (!isFinite(x)) return String(x);
  const a = Math.abs(x);
  if (a !== 0 && (a >= 1e6 || a < 1e-3)) {
    const e = Math.floor(Math.log10(a));
    const m = x / Math.pow(10, e);
    return `${+m.toFixed(3)} × 10^${e}`;
  }
  // Small numbers keep 3 significant figures (0.0011, not 0.001)
  return a !== 0 && a < 0.1 ? String(+x.toPrecision(3)) : String(+x.toFixed(3));
};

/** Pull "number + unit" pairs out of free text, converting to SI. Case matters for A, V, W, N, J, C. */
export function extractQuantities(text: string): Qty[] {
  const t = normaliseNumbers(text).replace(/×/g, "x");
  const num = String.raw`(-?\d+(?:\.\d+)?(?:\s*[xX*]\s*10\s*\^\s*\(?-?\d+\)?)?)`;
  const units: [RegExp, Kind, number][] = [
    [/^(m\/s\^2|m\/s2|ms\^-2|ms-2|m s\^-2)/, "accel", 1],
    [/^(km\/h|kmh|km\/hr)/, "velocity", 1000 / 3600],
    [/^(m\/s|ms\^-1|ms-1)/, "velocity", 1],
    [/^(kg)\b/, "mass", 1],
    [/^(g|gram|grams)\b/, "mass", 0.001],
    [/^(kN)\b/, "force", 1000],
    [/^(N|newton|newtons)\b/, "force", 1],
    [/^(kJ)\b/, "energy", 1000],
    [/^(J|joule|joules)\b/, "energy", 1],
    [/^(kW)\b/, "power", 1000],
    [/^(W|watt|watts)\b/, "power", 1],
    [/^(V|volt|volts)\b/, "voltage", 1],
    [/^(mA)\b/, "current", 0.001],
    [/^(A|amp|amps|ampere|amperes)\b/, "current", 1],
    [/^([kK]\s?ohm|kohm)\b/, "resistance", 1000],
    [/^(ohm|ohms)\b/, "resistance", 1],
    [/^(uC|microcoulomb)/, "charge", 1e-6],
    [/^(uF|microfarad)/, "capacitance", 1e-6],
    [/^(uA|microampere)/, "current", 1e-6],
    [/^(mg|milligram|milligrams)\b/, "mass", 1e-6],
    [/^(year|years)\b/, "time", 365.25 * 86400],
    [/^(pF)\b/, "capacitance", 1e-12],
    [/^(nm|nanometre|nanometer)\b/, "length", 1e-9],
    [/^(°\s*C|degree celsius|degrees celsius)/, "temperature", 1],
    [/^(°|degrees?)(?!\s*[CF])/, "angle", 1],
    [/^(T|tesla)\b/, "field", 1],
    [/^(day|days)\b/, "time", 86400],
    [/^(C|coulomb|coulombs)\b/, "charge", 1],
    [/^(Hz|hz|hertz)\b/, "frequency", 1],
    [/^(mol|mole|moles)\b/, "moles", 1],
    [/^(dm\^3|dm3|L|litre|litres|liter|liters)\b/, "volume", 1], // volume kept in dm³ for molarity
    [/^(cm\^3|cm3|ml|mL)\b/, "volume", 0.001],
    [/^(m\^2|m2)\b/, "area", 1],
    [/^(cm\^2|cm2)\b/, "area", 1e-4],
    [/^(Pa|N\/m\^2|N\/m2)\b/, "pressure", 1],
    [/^(km)\b/, "length", 1000],
    [/^(cm)\b/, "length", 0.01],
    [/^(mm)\b/, "length", 0.001],
    [/^(m|meter|meters|metre|metres)\b/, "length", 1],
    [/^(ms)\b/, "time", 0.001],
    [/^(min|minute|minutes)\b/, "time", 60],
    [/^(h|hr|hour|hours|ghante|ghanta)\b/, "time", 3600],
    [/^(s|sec|second|seconds|secs|second\w*)\b/, "time", 1],
  ];
  const out: Qty[] = [];
  const re = new RegExp(num + String.raw`\s*`, "g");
  let m: RegExpExecArray | null;
  while ((m = re.exec(t))) {
    // "J kg^-1 °C^-1": a number right after ^ is a power in a unit, not a quantity
    if (t[m.index - 1] === "^" || (m[1].startsWith("-") && t[m.index - 1] === "^")) continue;
    const rest = t.slice(m.index + m[0].length);
    let value = parseFloat(m[1]);
    const exp = m[1].match(/10\s*\^\s*\(?(-?\d+)/);
    if (exp) value = parseFloat(m[1]) * Math.pow(10, parseInt(exp[1], 10));
    for (const [u, kind, factor] of units) {
      const um = rest.match(u);
      if (um) {
        out.push({ kind, value: value * factor, raw: `${m[1].trim()} ${um[0]}` });
        break;
      }
    }
  }
  return out;
}

const has = (t: string, ...words: string[]) => words.some((w) => t.includes(w));
const isRomanUrdu = (t: string) => /\b(kya|kitna|kitni|kitne|ka|ki|ke|hai|hain|batao|nikalo|maloom|karo|se|mein|agar)\b/.test(t);

function card(
  title: string,
  given: string[],
  find: string,
  formula: string,
  working: string[],
  answer: string,
  unit: string,
  tip: string,
  check: string,
  urduNote: string,
  roman: boolean
): GuruCard {
  const lines = [
    roman ? `Samjho: ${urduNote}` : "",
    "GIVEN DATA:",
    ...given.map((g) => `  ${g}`),
    `TO FIND: ${find}`,
    `FORMULA: ${formula}`,
    "SOLUTION:",
    ...working.map((w) => `  ${w}`),
    `ANSWER: ${answer}`,
  ].filter(Boolean);
  return { headline: `🧮 ${title} — solved step by step`, explanation: lines.join("\n"), formula, unit, stepTip: tip, challengeQuestion: check, source: "solver" };
}

// ---------------- Chemistry helpers ----------------
const ATOMIC: Record<string, number> = {
  H: 1, He: 4, C: 12, N: 14, O: 16, Na: 23, Mg: 24, Al: 27, Si: 28, P: 31, S: 32, Cl: 35.5, K: 39, Ca: 40, Fe: 56, Cu: 63.5, Zn: 65, Ag: 108, I: 127, Ba: 137,
};
export function molarMass(formula: string): number | null {
  const f = formula.replace(/₂/g, "2").replace(/₃/g, "3").replace(/₄/g, "4");
  const parse = (s: string): number | null => {
    let total = 0;
    const re = /\(([^()]+)\)(\d*)|([A-Z][a-z]?)(\d*)/g;
    let m: RegExpExecArray | null;
    let consumed = 0;
    while ((m = re.exec(s))) {
      consumed += m[0].length;
      if (m[1]) {
        const inner = parse(m[1]);
        if (inner === null) return null;
        total += inner * (m[2] ? parseInt(m[2], 10) : 1);
      } else {
        const a = ATOMIC[m[3]];
        if (a === undefined) return null;
        total += a * (m[4] ? parseInt(m[4], 10) : 1);
      }
    }
    return consumed === s.length ? total : null;
  };
  return parse(f);
}
function findFormula(text: string): string | null {
  const cands = text.match(/\b(?:[A-Z][a-z]?\d*|\([A-Za-z0-9]+\)\d*){1,8}\b/g) || [];
  for (const c of cands.sort((a, b) => b.length - a.length)) {
    if (c.length < 2 && !/^[A-Z]$/.test(c)) continue;
    if (/^(I|A|V|W|N|J|C|K)$/.test(c)) continue; // single letters are usually units, not compounds
    if (/\d/.test(c) || c.length >= 3 || ["CO", "NO", "HCl", "NaCl", "KCl", "HI"].includes(c)) {
      const mm = molarMass(c);
      if (mm) return c;
    }
  }
  return null;
}

const PI = 3.14; // as the Sindh textbook works it
const LIGHT = 3e8;
const G_CONST = 6.67e-11;
const num = (s: string) => {
  const m = s.match(/(-?\d+(?:\.\d+)?)(?:\s*[xX*]\s*10\s*\^\s*(-?\d+))?/);
  return m ? parseFloat(m[1]) * (m[2] ? Math.pow(10, parseInt(m[2], 10)) : 1) : NaN;
};
const N_RE = String.raw`(-?\d+(?:\.\d+)?(?:\s*[xX*]\s*10\s*\^\s*-?\d+)?)`;
/** First number after a phrase, e.g. after("coefficient of friction") in "... friction ... is 0.4" */
const after = (s: string, phrase: string) => {
  const m = s.match(new RegExp(phrase + String.raw`[^\d-]{0,40}` + N_RE));
  return m ? num(m[1]) : NaN;
};

/**
 * The numerical types the Karachi Board actually sets (every numerical in BoardBrain's past papers is in
 * tests/boardNumericals.test.ts). Each type is recognised by its own board keywords, so it does not catch other questions.
 */
function solveBoard(raw: string, roman: boolean): GuruCard | null {
  const u = normaliseNumbers(raw).replace(/×/g, "x");
  const s = u.toLowerCase();
  const q = extractQuantities(u);
  const all = (k: Kind) => q.filter((x) => x.kind === k);
  const one = (k: Kind) => all(k)[0];
  const g = gFrom(s);
  const gGiven = /\bg\s*(?:is|=)\s*\d/.test(s);
  const mass = one("mass"), masses = all("mass"), force = one("force"), tm = one("time"), times = all("time");
  const lens = all("length"), vel = one("velocity"), temps = all("temperature"), angle = one("angle");
  const fromRest = has(s, "from rest", "starts from rest", "starting from rest", "stationary", "sakoon");
  const rad = (d: number) => (d * Math.PI) / 180;

  // ---------- Heat ----------
  const cSpec = s.match(new RegExp(N_RE + String.raw`\s*j\s*(?:\/\s*\(?\s*kg|kg\s*\^?\s*-\s*1)`));
  if (has(s, "heat") && mass && (cSpec || has(s, "of water")) && !has(s, "latent")) {
    const c = cSpec ? num(cSpec[1]) : 4200;
    const tempVals = temps.map((x) => x.value);
    const dT = tempVals.length >= 2 ? Math.abs(tempVals[1] - tempVals[0]) : tempVals.length === 1 ? tempVals[0] : NaN;
    if (isFinite(dT)) {
      const Q = mass.value * c * dT;
      return card("Heat energy (Q = mcΔT)", [`m = ${fmt(mass.value)} kg`, `c = ${fmt(c)} J kg⁻¹ K⁻¹`, `ΔT = ${fmt(dT)} °C (= ${fmt(dT)} K)`], "heat energy (Q)", "Q = m c ΔT",
        [`Q = ${fmt(mass.value)} × ${fmt(c)} × ${fmt(dT)}`, `Q = ${fmt(Q)} J`], `Q = ${fmt(Q)} J`, "J (joule)", "Convert grams to kg. A change of 1 °C is the same as a change of 1 K.",
        "How much heat would the same mass need to warm by twice as much?", "Mass × specific heat × temperature ka farq.", roman);
    }
  }
  if (has(s, "latent heat") && mass) {
    const L = after(s, "latent heat[^=]*=");
    if (isFinite(L)) {
      const Q = mass.value * L;
      return card("Heat for a change of state (Q = mL)", [`m = ${fmt(mass.value)} kg`, `L = ${fmt(L)} J/kg`], "heat energy (Q)", "Q = m L", [`Q = ${fmt(mass.value)} × ${fmt(L)} = ${fmt(Q)} J`], `Q = ${fmt(Q)} J`, "J (joule)",
        "During melting or boiling the temperature stays the same: all the heat goes into changing the state.", "How much heat is needed to melt 1 kg of ice?", "Mass × latent heat.", roman);
    }
  }
  if (has(s, "α", "alpha", "linear expansion", "increase in length") && lens.length && temps.length >= 2) {
    const a = after(s, "(?:α|alpha)[^=]*=");
    if (isFinite(a)) {
      const L0 = lens[0].value, dT = Math.abs(temps[1].value - temps[0].value);
      const dL = a * L0 * dT;
      return card("Linear thermal expansion", [`L₀ = ${fmt(L0)} m`, `α = ${fmt(a)} K⁻¹`, `ΔT = ${fmt(dT)} K`], "increase in length (ΔL)", "ΔL = α L₀ ΔT", [`ΔL = ${fmt(a)} × ${fmt(L0)} × ${fmt(dT)} = ${fmt(dL)} m`], `ΔL = ${fmt(dL)} m`, "m",
        "Gaps are left in railway lines because of this expansion.", "What is the new length of the rod?", "α × length × temperature ka farq.", roman);
    }
  }
  if (has(s, "mole") && has(s, "gas") && has(s, "pressure", "volume") && temps.length) {
    const n = one("moles")?.value ?? after(s, "(\\d+)\\s*moles?");
    const P = (() => { const m = u.match(new RegExp(N_RE + String.raw`\s*N\s*\/\s*m`)); return m ? num(m[1]) : NaN; })();
    const R = isFinite(after(s, "\\br\\s*=")) ? after(s, "\\br\\s*=") : 8.314;
    if (isFinite(n) && isFinite(P)) {
      const T = temps[0].value + 273;
      const V = (n * R * T) / P;
      return card("Volume of a gas (PV = nRT)", [`n = ${fmt(n)} mol`, `T = ${fmt(temps[0].value)} °C = ${fmt(T)} K`, `P = ${fmt(P)} N/m²`, `R = ${fmt(R)} J mol⁻¹ K⁻¹`], "volume (V)", "PV = nRT  →  V = nRT / P",
        [`V = ${fmt(n)} × ${fmt(R)} × ${fmt(T)} / ${fmt(P)}`, `V = ${fmt(V)} m³`], `V = ${fmt(V)} m³`, "m³", "Always change °C to kelvin (add 273) in the gas equation.", "What happens to V if the temperature in kelvin doubles?", "n × R × T ÷ P (T kelvin mein).", roman);
    }
  }

  // ---------- Nuclear ----------
  if (has(s, "einstein", "mass into energy", "transformed into energy", "conversion of mass", "mass transformed", "e = mc", "e=mc")) {
    const E = one("energy");
    if (E && has(s, "how much mass", "mass has been converted", "mass transformed", "find the mass", "mass converted")) {
      const m = E.value / (LIGHT * LIGHT);
      return card("Mass converted into energy (E = mc²)", [`E = ${fmt(E.value)} J`, "c = 3 × 10⁸ m/s"], "mass (m)", "E = m c²  →  m = E / c²", [`m = ${fmt(E.value)} / (3 × 10⁸)²`, `m = ${fmt(m)} kg`], `m = ${fmt(m)} kg`, "kg",
        "Square c first: (3 × 10⁸)² = 9 × 10¹⁶.", "How much energy would 1 g of mass give?", "Energy ÷ c ka square.", roman);
    }
    if (mass) {
      const Ev = mass.value * LIGHT * LIGHT;
      return card("Energy from mass (E = mc²)", [`m = ${fmt(mass.value)} kg`, "c = 3 × 10⁸ m/s"], "energy (E)", "E = m c²", [`E = ${fmt(mass.value)} × (3 × 10⁸)²`, `E = ${fmt(Ev)} J`], `E = ${fmt(Ev)} J`, "J (joule)",
        "Convert grams to kg before squaring c.", "How much mass gives 9 × 10¹⁶ J?", "Mass × c ka square.", roman);
    }
  }
  // Time for a sample to decay from one amount to another: t = (number of half-lives) × T½
  if (has(s, "half-life", "half life") && masses.length >= 2 && times.length === 1 && has(s, "how long", "time", "kitna waqt")) {
    const unitName = times[0].raw.split(" ").pop() || "s";
    const T = parseFloat(times[0].raw);
    const m0 = Math.max(masses[0].value, masses[1].value), m = Math.min(masses[0].value, masses[1].value);
    const n = Math.log2(m0 / m), t = n * T;
    const show = (x: number) => fmt(x * (masses[0].raw.includes("mg") ? 1e6 : 1000));
    const mu = masses[0].raw.includes("mg") ? "mg" : "g";
    return card("Time for radioactive decay", [`Starting amount = ${show(m0)} ${mu}`, `Amount left = ${show(m)} ${mu}`, `Half-life = ${fmt(T)} ${unitName}`], "time taken (t)",
      "Amount left = starting amount × (½)ⁿ  →  n = number of half-lives ;  t = n × half-life",
      [`${show(m0)} → ${Array.from({ length: Math.round(n) }, (_, i) => show(m0 / Math.pow(2, i + 1))).join(" → ")} ${mu}`, `n = ${fmt(n)} half-lives`, `t = ${fmt(n)} × ${fmt(T)} = ${fmt(t)} ${unitName}`],
      `t = ${fmt(t)} ${unitName}`, unitName, "Halve the amount step by step and count the steps: each step is one half-life.", "How much would be left after one more half-life?", "Aadha karte jao aur ginte jao kitni baar.", roman);
  }
  if (has(s, "half-life", "half life") && times.length >= 2) {
    const T = times[0].value, t = times[1].value;
    const N0 = mass ? masses[0].value * 1000 : after(s, "from (?:a )?");
    if (isFinite(N0)) {
      const n = t / T, left = N0 * Math.pow(0.5, n);
      const unitName = mass ? "g" : "";
      return card("Radioactive decay (half-life)", [`Half-life = ${fmt(T / 86400)} days`, `Time passed = ${fmt(t / 86400)} days`, `Starting amount = ${fmt(N0)} ${unitName}`], "amount left",
        "Amount left = starting amount × (½)ⁿ, where n = time passed / half-life", [`n = ${fmt(t / 86400)} / ${fmt(T / 86400)} = ${fmt(n)} half-lives`, `Amount left = ${fmt(N0)} × (½)^${fmt(n)} = ${fmt(left)} ${unitName}`],
        `${fmt(left)} ${unitName} left`, unitName, "Each half-life halves what is left: 100 → 50 → 25.", "How much is left after 24 days?", "Har half-life mein aadha reh jaata hai.", roman);
    }
  }

  // ---------- Light and electromagnetic waves (c = fλ) ----------
  if (lens.length && !vel && !one("frequency") && has(s, "light", "laser", "radio", "ultraviolet", "infrared", "x-ray", "microwave", "electromagnetic", "gamma")) {
    const lam = lens[0].value, f = LIGHT / lam;
    return card("Frequency of an electromagnetic wave", [`λ = ${fmt(lam)} m`, "c = 3 × 10⁸ m/s"], "frequency (f)", "c = f λ  →  f = c / λ", [`f = 3 × 10⁸ / ${fmt(lam)}`, `f = ${fmt(f)} Hz`], `f = ${fmt(f)} Hz`, "Hz",
      "All electromagnetic waves travel at 3 × 10⁸ m/s in vacuum. 1 nm = 10⁻⁹ m.", "Which has the higher frequency: red light or ultraviolet?", "Roshni ki raftar ÷ wavelength.", roman);
  }

  // ---------- Waves and sound ----------
  const perSec = s.match(/(\d+(?:\.\d+)?)\s*(?:waves|vibrations|oscillations)\s*(?:per second|each second|in one second)/);
  if (perSec && vel) {
    const f = parseFloat(perSec[1]), lam = vel.value / f;
    return card("Wavelength", [`f = ${fmt(f)} Hz (${fmt(f)} waves per second)`, `v = ${fmt(vel.value)} m/s`], "wavelength (λ)", "v = f λ  →  λ = v / f", [`λ = ${fmt(vel.value)} / ${fmt(f)} = ${fmt(lam)} m`], `λ = ${fmt(lam)} m`, "m",
      "The number of waves passing each second is the frequency.", "What is the time period of these waves?", "Raftar ÷ frequency.", roman);
  }
  const nIn = s.match(/(\d+(?:\.\d+)?)\s*(?:vibrations|oscillations|waves)\s*in\s*(\d+(?:\.\d+)?)\s*(s|sec|second|seconds|min|minute|minutes)\b/);
  if (nIn && has(s, "time period", "frequency")) {
    const secs = parseFloat(nIn[2]) * (/^m/.test(nIn[3]) ? 60 : 1);
    const f = parseFloat(nIn[1]) / secs;
    return card("Frequency and time period", [`Vibrations = ${nIn[1]}`, `Time = ${fmt(secs)} s`], "time period (T) and frequency (f)", "f = number of vibrations / time ;  T = 1 / f",
      [`f = ${nIn[1]} / ${fmt(secs)} = ${fmt(f)} Hz`, `T = 1 / ${fmt(f)} = ${fmt(1 / f)} s`], `T = ${fmt(1 / f)} s, f = ${fmt(f)} Hz`, "s and Hz", "Frequency and time period are reciprocals.", "What is the frequency if T = 0.5 s?", "Vibrations ÷ waqt = frequency.", roman);
  }
  if (has(s, "speed of sound", "velocity of sound") && temps.length && /331/.test(s) && !has(s, "echo")) {
    const T = temps.map((x) => x.value).find((x) => x !== 0);
    if (T !== undefined) {
      const v = 331 + 0.61 * T;
      return card("Speed of sound at a temperature", ["v₀ = 331 m/s at 0 °C", `T = ${fmt(T)} °C`], "speed of sound (v)", "v = v₀ + 0.61 T", [`v = 331 + 0.61 × ${fmt(T)}`, `v = ${fmt(v)} m/s`], `v = ${fmt(v)} m/s`, "m/s",
        "Sound travels about 0.61 m/s faster for every 1 °C rise in temperature.", "Why does sound travel faster on a hot day?", "331 mein 0.61 × temperature jama karo.", roman);
    }
  }
  if (has(s, "echo") && vel && tm) {
    const d = (vel.value * tm.value) / 2;
    return card("Distance from an echo", [`v = ${fmt(vel.value)} m/s`, `t = ${fmt(tm.value)} s (there and back)`], "distance of the wall (S)", "S = v t / 2", [`S = ${fmt(vel.value)} × ${fmt(tm.value)} / 2 = ${fmt(d)} m`], `S = ${fmt(d)} m`, "m",
      "The sound goes to the wall AND comes back, so divide by 2.", "How long would the echo take from a wall 170 m away?", "Raftar × waqt ÷ 2 (awaaz jaati bhi hai aur wapas bhi aati hai).", roman);
  }
  if (has(s, "pendulum") && has(s, "length") && (has(s, "second's pendulum", "seconds pendulum", "second pendulum") || (tm && has(s, "time period")))) {
    const T = tm ? tm.value : 2;
    const L = (g * T * T) / (4 * PI * PI);
    return card("Length of a pendulum", [`T = ${fmt(T)} s`, `g = ${g} m/s²`], "length (L)", "T = 2π √(L/g)  →  L = g T² / (4π²)", [`L = ${g} × (${fmt(T)})² / (4 × 3.14²)`, `L = ${fmt(L)} m`], `L = ${fmt(L)} m`, "m",
      "A second's pendulum has a time period of 2 s (1 s each way).", "What is T if the length is made 4 times longer?", "g × T² ÷ 4π².", roman);
  }

  // ---------- Free fall ----------
  if (has(s, "dropped", "falls", "free fall", "freely falling", "falling", "girta", "girti", "gira ", "girne", "giraya")) {
    const h = lens[0];
    if (tm && !h) {
      const height = 0.5 * g * tm.value * tm.value, vf = g * tm.value;
      return card("Free fall: height and final velocity", ["vi = 0 m/s (dropped)", `t = ${fmt(tm.value)} s`, `g = ${g} m/s²`], "height (h) and final velocity (vf)", "h = ½ g t² ;  vf = g t",
        [`h = ½ × ${g} × (${fmt(tm.value)})² = ${fmt(height)} m`, `vf = ${g} × ${fmt(tm.value)} = ${fmt(vf)} m/s`], `h = ${fmt(height)} m, vf = ${fmt(vf)} m/s`, "m, m/s",
        "'Dropped' means vi = 0. Use g = 9.8 m/s² unless the question gives 10.", "How long would it take to fall from 4 times the height?", "½ × g × waqt ka square.", roman);
    }
    if (h && !tm && has(s, "time", "how long")) {
      const t = Math.sqrt((2 * h.value) / g);
      return card("Free fall: time to reach the ground", ["vi = 0 m/s", `h = ${fmt(h.value)} m`, `g = ${g} m/s²`], "time (t)", "h = ½ g t²  →  t = √(2h / g)", [`t = √(2 × ${fmt(h.value)} / ${g})`, `t = ${fmt(t)} s`], `t = ${fmt(t)} s`, "s",
        "Rearrange h = ½gt² for t before substituting.", "With what velocity does it hit the ground?", "2 × unchai ÷ g ka square root.", roman);
    }
  }
  // Distance from rest when only the final velocity and time are given (a is found first)
  if (has(s, "distance", "how far") && fromRest && all("velocity").length === 1 && tm && !one("accel")) {
    const vf = vel!.value, a = vf / tm.value, S = 0.5 * a * tm.value * tm.value;
    return card("Distance covered from rest", ["vi = 0 m/s (from rest)", `vf = ${fmt(vf)} m/s`, `t = ${fmt(tm.value)} s`], "distance (S)", "a = (vf − vi) / t ;  S = vi t + ½ a t²",
      [`a = (${fmt(vf)} − 0) / ${fmt(tm.value)} = ${fmt(a)} m/s²`, `S = 0 + ½ × ${fmt(a)} × (${fmt(tm.value)})² = ${fmt(S)} m`], `S = ${fmt(S)} m`, "m",
      "The speed is not constant here, so S = v × t would be wrong. Find a first.", "What is the average speed?", "Pehle acceleration nikalo, phir S = ½ a t².", roman);
  }

  // ---------- Dynamics ----------
  if (has(s, "recoil") && masses.length >= 2 && vel) {
    const big = Math.max(masses[0].value, masses[1].value), small = Math.min(masses[0].value, masses[1].value);
    const v = (small * vel.value) / big;
    return card("Recoil velocity (conservation of momentum)", [`Gun M = ${fmt(big)} kg`, `Bullet m = ${fmt(small)} kg`, `Bullet v = ${fmt(vel.value)} m/s`], "recoil velocity of the gun (V)", "M V + m v = 0  →  V = − m v / M",
      [`V = − ${fmt(small)} × ${fmt(vel.value)} / ${fmt(big)}`, `V = − ${fmt(v)} m/s`], `V = ${fmt(v)} m/s backwards (−${fmt(v)} m/s)`, "m/s", "Total momentum before firing is zero, so the gun moves backwards: the minus sign shows the direction.",
      "Why does a heavier gun recoil less?", "Momentum pehle bhi zero, baad mein bhi zero.", roman);
  }
  if (force && tm && vel && fromRest && has(s, "mass")) {
    const m = (force.value * tm.value) / vel.value;
    return card("Mass from force, time and velocity", [`F = ${fmt(force.value)} N`, `t = ${fmt(tm.value)} s`, "vi = 0 m/s", `vf = ${fmt(vel.value)} m/s`], "mass (m)", "F t = m (vf − vi)  →  m = F t / (vf − vi)",
      [`m = ${fmt(force.value)} × ${fmt(tm.value)} / ${fmt(vel.value)} = ${fmt(m)} kg`], `m = ${fmt(m)} kg`, "kg", "Impulse (F t) equals the change in momentum.", "What is the acceleration of the body?", "Force × waqt ÷ velocity.", roman);
  }
  if (has(s, "coefficient of friction") && force) {
    const mu = after(s, "coefficient of friction");
    if (isFinite(mu)) {
      const F = mu * force.value;
      return card("Force of friction", [`Weight (normal reaction) R = ${fmt(force.value)} N`, `μ = ${fmt(mu)}`], "force needed to start motion (F)", "F = μ R", [`F = ${fmt(mu)} × ${fmt(force.value)} = ${fmt(F)} N`], `F = ${fmt(F)} N`, "N",
        "On a horizontal surface the normal reaction equals the weight.", "How could the friction be reduced?", "μ × wazan.", roman);
    }
  }
  if (has(s, "pulley") && masses.length >= 2 && has(s, "hang")) {
    const m1 = Math.max(masses[0].value, masses[1].value), m2 = Math.min(masses[0].value, masses[1].value);
    const a = ((m1 - m2) * g) / (m1 + m2), T = (2 * m1 * m2 * g) / (m1 + m2);
    return card("Two masses on a pulley", [`m₁ = ${fmt(m1)} kg`, `m₂ = ${fmt(m2)} kg`, `g = ${g} m/s²`], "acceleration (a) and tension (T)", "a = (m₁ − m₂) g / (m₁ + m₂) ;  T = 2 m₁ m₂ g / (m₁ + m₂)",
      [`a = (${fmt(m1)} − ${fmt(m2)}) × ${g} / (${fmt(m1)} + ${fmt(m2)}) = ${fmt(a)} m/s²`, `T = 2 × ${fmt(m1)} × ${fmt(m2)} × ${g} / ${fmt(m1 + m2)} = ${fmt(T)} N`], `a = ${fmt(a)} m/s², T = ${fmt(T)} N`, "m/s², N",
      "The heavier mass moves down; the tension is the same on both sides of a frictionless pulley.", "What happens to a if the two masses are equal?", "Farq × g ÷ jama.", roman);
  }
  if (has(s, "circular", "whirl", "centripetal", "circle") && vel && lens.length) {
    const r = lens[0].value, a = (vel.value * vel.value) / r;
    if (mass && has(s, "force", "tension")) {
      const F = mass.value * a;
      return card(has(s, "tension") ? "Tension (centripetal force)" : "Centripetal force", [`m = ${fmt(mass.value)} kg`, `v = ${fmt(vel.value)} m/s`, `r = ${fmt(r)} m`], has(s, "tension") ? "tension (T)" : "centripetal force (F)", "F = m v² / r",
        [`F = ${fmt(mass.value)} × (${fmt(vel.value)})² / ${fmt(r)} = ${fmt(F)} N`], `${has(s, "tension") ? "T" : "F"} = ${fmt(F)} N`, "N", "Convert km/h to m/s (÷ 3.6) and grams to kg first.", "What happens to F if the speed is doubled?", "Mass × velocity ka square ÷ radius.", roman);
    }
    return card("Centripetal acceleration", [`v = ${fmt(vel.value)} m/s`, `r = ${fmt(r)} m`], "centripetal acceleration (a)", "a = v² / r", [`a = (${fmt(vel.value)})² / ${fmt(r)} = ${fmt(a)} m/s²`], `a = ${fmt(a)} m/s²`, "m/s²",
      "The acceleration points towards the centre of the circle.", "What force is needed if the car's mass is 1000 kg?", "Velocity ka square ÷ radius.", roman);
  }
  if (has(s, "gravitational force", "force of attraction", "law of gravitation") && masses.length >= 2 && lens.length) {
    const Gv = isFinite(after(s, "\\bg\\s*=")) && after(s, "\\bg\\s*=") < 1e-5 ? after(s, "\\bg\\s*=") : G_CONST;
    const r = lens[0].value, F = (Gv * masses[0].value * masses[1].value) / (r * r);
    return card("Gravitational force", [`m₁ = ${fmt(masses[0].value)} kg`, `m₂ = ${fmt(masses[1].value)} kg`, `r = ${fmt(r)} m`, "G = 6.67 × 10⁻¹¹ N m² kg⁻²"], "force (F)", "F = G m₁ m₂ / r²",
      [`F = 6.67 × 10⁻¹¹ × ${fmt(masses[0].value)} × ${fmt(masses[1].value)} / (${fmt(r)})²`, `F = ${fmt(F)} N`], `F = ${fmt(F)} N`, "N", "The force is tiny for everyday masses; that is why we do not feel it.", "What happens to F if the distance is doubled?", "G × dono masses ÷ fasle ka square.", roman);
  }
  if (has(s, "orbital velocity") && lens.length) {
    const R = lens[0].value, v = Math.sqrt(g * R);
    return card("Orbital velocity", [`R = ${fmt(R)} m`, `g = ${g} m/s²`], "orbital velocity (v)", "v = √(g R)", [`v = √(${g} × ${fmt(R)})`, `v = ${fmt(v)} m/s`], `v = ${fmt(v)} m/s`, "m/s",
      "This is the speed for an orbit close to the Earth's surface.", "Why do satellites at greater heights move more slowly?", "g × radius ka square root.", roman);
  }
  // g on another planet: k times the mass and n times the radius of the Earth -> g' = g k / n²
  const WORDN: Record<string, number> = { twice: 2, double: 2, half: 0.5, two: 2, three: 3, thrice: 3, four: 4, five: 5, six: 6, eight: 8, nine: 9, ten: 10 };
  const ratio = (re: RegExp) => { const m = s.match(re); return m ? WORDN[m[1]] ?? parseFloat(m[1]) : NaN; };
  if (has(s, "planet") && has(s, "radius") && has(s, "mass of the earth", "mass of earth")) {
    const k = ratio(/(\w+|\d+(?:\.\d+)?)\s+times the mass/) || ratio(/(twice|double|half) the mass/);
    const n = ratio(/(twice|double|half|\w+ times|\d+ times) (?:its|the) radius/.test(s) ? /(twice|double|half|\w+|\d+)(?: times)? (?:its|the) radius/ : /$^/);
    if (isFinite(k) && isFinite(n) && n > 0) {
      const gp = (g * k) / (n * n);
      return card("Gravity on another planet", [`Mass = ${fmt(k)} × mass of the Earth`, `Radius = ${fmt(n)} × radius of the Earth`, `g on Earth = ${g} m/s²`], "acceleration due to gravity on the planet (g′)",
        "g = G M / R²  →  g′ = g × (mass ratio) / (radius ratio)²", [`g′ = ${g} × ${fmt(k)} / (${fmt(n)})²`, `g′ = ${fmt(gp)} m/s²`], `g′ = ${fmt(gp)} m/s²`, "m/s²",
        "Doubling the radius divides g by 4, so the effects can cancel.", "What would g be on a planet with the same mass but half the radius?", "Mass ka ratio ÷ radius ke ratio ka square.", roman);
    }
  }
  // A derivation question ("derive the formula for the mass of the Earth") is left to the answer bank / AI unless it asks for the value
  if (has(s, "mass of the earth") && (!has(s, "derive", "state") || has(s, "calculate", "value", "find"))) {
    const R = lens[0]?.value ?? 6.4e6, gg = gGiven ? g : 9.8, M = (gg * R * R) / G_CONST;
    return card("Mass of the Earth", [`g = ${gg} m/s²`, `R = ${fmt(R)} m (radius of the Earth)`, "G = 6.67 × 10⁻¹¹ N m² kg⁻²"], "mass of the Earth (M)", "m g = G m M / R²  →  M = g R² / G",
      [`M = ${gg} × (${fmt(R)})² / 6.67 × 10⁻¹¹`, `M = ${fmt(M)} kg`], `M = ${fmt(M)} kg`, "kg", "Start from weight = gravitational force (mg = GmM/R²); the m cancels.", "Why is g smaller on the Moon?", "g × R² ÷ G.", roman);
  }

  // ---------- Vectors, turning effect, machines, elasticity ----------
  if (has(s, "component") && angle) {
    const th = rad(angle.value);
    const given = s.match(new RegExp(String.raw`(?:x-component|horizontal component)[^\d]{0,30}?(?:is|=)\s*` + N_RE));
    if (given) {
      const Fx = num(given[1]), F = Fx / Math.cos(th), Fy = F * Math.sin(th);
      return card("Resultant from a component", [`Fx = ${fmt(Fx)} N`, `θ = ${fmt(angle.value)}°`], "resultant force (F) and y-component (Fy)", "Fx = F cos θ → F = Fx / cos θ ;  Fy = F sin θ",
        [`F = ${fmt(Fx)} / cos ${fmt(angle.value)}° = ${fmt(F)} N`, `Fy = ${fmt(F)} × sin ${fmt(angle.value)}° = ${fmt(Fy)} N`], `F = ${fmt(F)} N, Fy = ${fmt(Fy)} N`, "N", "cos 60° = 0.5, sin 60° = 0.866.", "Check: is √(Fx² + Fy²) equal to F?", "Fx ÷ cos θ = F.", roman);
    }
    if (force) {
      const Fx = force.value * Math.cos(th), Fy = force.value * Math.sin(th);
      return card("Horizontal and vertical components", [`F = ${fmt(force.value)} N`, `θ = ${fmt(angle.value)}°`], "components Fx and Fy", "Fx = F cos θ ;  Fy = F sin θ",
        [`Fx = ${fmt(force.value)} × cos ${fmt(angle.value)}° = ${fmt(Fx)} N`, `Fy = ${fmt(force.value)} × sin ${fmt(angle.value)}° = ${fmt(Fy)} N`], `Fx = ${fmt(Fx)} N, Fy = ${fmt(Fy)} N`, "N",
        "The horizontal component uses cos, the vertical one uses sin (angle measured from the horizontal).", "At what angle are the two components equal?", "Horizontal = F cos θ, vertical = F sin θ.", roman);
    }
  }
  if (has(s, "torque", "moment of force", "turning effect") && force && lens.length) {
    const d = lens[0].value, tq = force.value * d * (angle ? Math.sin(rad(angle.value)) : 1);
    return card("Torque", [`F = ${fmt(force.value)} N`, `d = ${fmt(d)} m`], "torque (τ)", "τ = F × d", [`τ = ${fmt(force.value)} × ${fmt(d)} = ${fmt(tq)} N m`], `τ = ${fmt(tq)} N m`, "N m",
      "d is the perpendicular distance from the pivot to the line of the force.", "Why is a door handle placed far from the hinges?", "Force × fasla.", roman);
  }
  if (has(s, "inclined plane") && force && lens.length >= 2 && has(s, "effort")) {
    const h = Math.min(lens[0].value, lens[1].value), L = Math.max(lens[0].value, lens[1].value), E = (force.value * h) / L;
    return card("Effort on an inclined plane", [`Load W = ${fmt(force.value)} N`, `Height h = ${fmt(h)} m`, `Length L = ${fmt(L)} m`], "effort (E)", "E × L = W × h  →  E = W h / L",
      [`E = ${fmt(force.value)} × ${fmt(h)} / ${fmt(L)} = ${fmt(E)} N`, `M.A. = L / h = ${fmt(L / h)}`], `E = ${fmt(E)} N`, "N", "The mechanical advantage of an inclined plane is length ÷ height.", "What is the mechanical advantage?", "Wazan × unchai ÷ lambai.", roman);
  }
  if (has(s, "spring constant") && force && lens.length) {
    const x = lens[0].value, k = force.value / x;
    return card("Spring constant (Hooke's law)", [`F = ${fmt(force.value)} N`, `x = ${fmt(x)} m`], "spring constant (k)", "F = k x  →  k = F / x", [`k = ${fmt(force.value)} / ${fmt(x)} = ${fmt(k)} N/m`], `k = ${fmt(k)} N/m`, "N/m",
      "Convert the extension from cm to m.", "What load would stretch it by 5 cm?", "Force ÷ extension.", roman);
  }
  if (has(s, "power") && force && lens.length && tm && !has(s, "lens")) {
    const W = force.value * lens[0].value, P = W / tm.value;
    return card("Power", [`F = ${fmt(force.value)} N`, `S = ${fmt(lens[0].value)} m`, `t = ${fmt(tm.value)} s`], "power (P)", "P = W / t = F S / t", [`W = ${fmt(force.value)} × ${fmt(lens[0].value)} = ${fmt(W)} J`, `P = ${fmt(W)} / ${fmt(tm.value)} = ${fmt(P)} W`], `P = ${fmt(P)} W`, "W (watt)",
      "First find the work done, then divide by the time.", "How much work does it do in 1 minute?", "Kaam ÷ waqt.", roman);
  }

  // ---------- Optics ----------
  if (has(s, "power of a lens", "power of the lens", "power of lens") && lens.length) {
    const f = lens[0].value, P = 1 / f;
    return card("Power of a lens", [`f = ${fmt(f)} m`], "power (P)", "P = 1 / f (f in metres)", [`P = 1 / ${fmt(f)} = ${fmt(P)} D`], `P = ${fmt(P)} D`, "D (dioptre)",
      "f must be in metres. A concave lens has negative power.", "What is the focal length of a +2 D lens?", "1 ÷ focal length (metre mein).", roman);
  }
  if (has(s, "mirror") && has(s, "radius of curvature") && lens.length >= 2) {
    const convex = has(s, "convex");
    const f = (lens[0].value / 2) * (convex ? -1 : 1), p = lens[1].value;
    const qd = 1 / (1 / f - 1 / p), mag = Math.abs(qd / p), unitL = /\d\s*cm/.test(s) ? "cm" : "m";
    const k = unitL === "cm" ? 100 : 1;
    return card("Mirror formula (from the radius of curvature)", [`R = ${fmt(lens[0].value * k)} ${unitL} → f = R/2 = ${fmt(f * k)} ${unitL}${convex ? " (negative for a convex mirror)" : ""}`, `p = ${fmt(p * k)} ${unitL}`], "image distance (q) and nature",
      "f = R/2 ;  1/f = 1/p + 1/q", [`1/q = 1/f − 1/p = 1/${fmt(f * k)} − 1/${fmt(p * k)}`, `q = ${fmt(qd * k)} ${unitL}`, `m = |q/p| = ${fmt(mag)}`],
      `q = ${fmt(qd * k)} ${unitL}; image is ${qd > 0 ? "real and inverted" : "virtual and erect"}, ${mag < 1 ? "diminished" : "magnified"}`, unitL, "A convex mirror always gives a virtual, erect, smaller image: that is why it is used as a rear-view mirror.",
      "Where is the image if the bus comes to 2 m?", "Pehle f = R/2, phir mirror formula.", roman);
  }
  const magn = s.match(/magnification\s*(?:is|=|of)\s*(\d+(?:\.\d+)?)/) || (/\btwice\b/.test(s) ? [null, "2"] : /\bthree times\b|\bthrice\b/.test(s) ? [null, "3"] : null);
  if (has(s, "lens") && has(s, "focal") && magn && has(s, "object") && !has(s, "placed")) {
    const m = parseFloat(magn[1]!);
    const f = lens[0].value * 100; // cm
    const real = (f * (m + 1)) / m, virtual = (f * (m - 1)) / m;
    const wantReal = has(s, "real"), wantVirtual = has(s, "virtual");
    const work = [
      ...(wantVirtual ? [] : [`Real image: q = ${fmt(m)}p → 1/${fmt(f)} = 1/p + 1/${fmt(m)}p → p = ${fmt(real)} cm`]),
      ...(wantReal ? [] : [`Virtual image: q = −${fmt(m)}p → 1/${fmt(f)} = 1/p − 1/${fmt(m)}p → p = ${fmt(virtual)} cm`]),
    ];
    const ans = wantReal ? `p = ${fmt(real)} cm` : wantVirtual ? `p = ${fmt(virtual)} cm` : `p = ${fmt(real)} cm (real image) or p = ${fmt(virtual)} cm (virtual image)`;
    return card("Object distance from the magnification", [`f = ${fmt(f)} cm (convex lens)`, `m = ${fmt(m)}`], "object distance (p)", "1/f = 1/p + 1/q ;  m = q/p", work, ans, "cm",
      "A convex lens gives a magnified real image beyond f and a magnified virtual image inside f: if the question does not say which, give both.", "Where should the object be for an image of the same size?", "q = m × p rakh kar lens formula lagao.", roman);
  }

  // ---------- Capacitors ----------
  const caps = all("capacitance");
  if (caps.length && has(s, "series", "parallel") && has(s, "capacit")) {
    let vals = caps.map((c) => c.value);
    if (vals.length === 1) {
      // "two capacitors, each of 4 µF" / "4 uF ke do capacitors": one value, repeated
      const countWord = s.match(/\b(two|three|four|do|teen|char|chaar|2|3|4)\s+(?:\w+\s+)?capacitors?\b/);
      const n = countWord ? ({ two: 2, three: 3, four: 4, do: 2, teen: 3, char: 4, chaar: 4 } as Record<string, number>)[countWord[1]] ?? parseInt(countWord[1], 10) : NaN;
      if (!isFinite(n)) return null; // not sure how many capacitors: let the Guru explain instead of guessing
      vals = Array(n).fill(vals[0]);
    }
    const series = has(s, "series");
    const C = series ? 1 / vals.reduce((a, b) => a + 1 / b, 0) : vals.reduce((a, b) => a + b, 0);
    const uF = (x: number) => fmt(x * 1e6);
    return card(`Capacitors in ${series ? "series" : "parallel"}`, vals.map((v, i) => `C${i + 1} = ${uF(v)} µF`), "equivalent capacitance (C)", series ? "1/C = 1/C₁ + 1/C₂ + …" : "C = C₁ + C₂ + …",
      [series ? `1/C = ${vals.map((v) => `1/${uF(v)}`).join(" + ")} → C = ${uF(C)} µF` : `C = ${vals.map(uF).join(" + ")} = ${uF(C)} µF`], `C = ${uF(C)} µF`, "µF",
      "Capacitors combine the opposite way to resistors: parallel adds, series uses reciprocals.", `What is the total if they are connected in ${series ? "parallel" : "series"}?`, series ? "Series mein 1/C jama karo." : "Parallel mein seedha jama karo.", roman);
  }

  // ---------- Electricity and magnetism ----------
  const Q = one("charge"), I = one("current"), Vs = all("voltage"), R = one("resistance"), E = one("energy");
  if (has(s, "current") && Q && tm && !I) {
    const cur = Q.value / tm.value;
    return card("Current from charge and time", [`Q = ${fmt(Q.value)} C`, `t = ${fmt(tm.value)} s`], "current (I)", "Q = I t  →  I = Q / t", [`I = ${fmt(Q.value)} / ${fmt(tm.value)} = ${fmt(cur)} A`], `I = ${fmt(cur)} A`, "A (ampere)",
      "Convert minutes to seconds (3 min = 180 s) first.", "How much charge flows in 10 minutes?", "Charge ÷ waqt.", roman);
  }
  if (has(s, "work") && Q && Vs.length >= 2) {
    const dV = Vs[1].value - Vs[0].value, W = Q.value * dV;
    return card("Work done in moving a charge", [`q = ${fmt(Q.value)} C`, `V_A = ${fmt(Vs[0].value)} V`, `V_B = ${fmt(Vs[1].value)} V`], "work done (W)", "W = q (V_B − V_A)",
      [`W = ${fmt(Q.value)} × (${fmt(Vs[1].value)} − (${fmt(Vs[0].value)}))`, `W = ${fmt(W)} J`], `W = ${fmt(W)} J`, "J (joule)", "Use the potential DIFFERENCE, and watch the minus signs. 1 µC = 10⁻⁶ C.", "What is the work if the charge is doubled?", "Charge × potential ka farq.", roman);
  }
  if (has(s, "potential difference", "voltage") && E && Q && !Vs.length) {
    const V = E.value / Q.value;
    return card("Potential difference from work and charge", [`W = ${fmt(E.value)} J`, `Q = ${fmt(Q.value)} C`], "potential difference (V)", "V = W / Q", [`V = ${fmt(E.value)} / ${fmt(Q.value)} = ${fmt(V)} V`], `V = ${fmt(V)} V`, "V (volt)",
      "1 volt = 1 joule per coulomb.", "How much work moves 10 C through this p.d.?", "Kaam ÷ charge.", roman);
  }
  if (has(s, "power") && R && Vs.length === 1 && !I) {
    const V = Vs[0].value, cur = V / R.value, P = (V * V) / R.value;
    return card("Current and power", [`R = ${fmt(R.value)} Ω`, `V = ${fmt(V)} V`], "current (I) and power (P)", "I = V / R ;  P = V I = V² / R",
      [`I = ${fmt(V)} / ${fmt(R.value)} = ${fmt(cur)} A`, `P = ${fmt(V)} × ${fmt(cur)} = ${fmt(P)} W`], `I = ${fmt(cur)} A, P = ${fmt(P)} W`, "A, W", "Find the current first, then P = VI.", "How much energy does it use in 2 hours (kWh)?", "Current = V ÷ R, power = V × I.", roman);
  }
  if (E && R && has(s, "each second", "per second", "every second") && has(s, "potential difference", "voltage")) {
    const P = E.value, V = Math.sqrt(P * R.value);
    return card("Potential difference from heat produced", [`Heat per second P = ${fmt(P)} J/s = ${fmt(P)} W`, `R = ${fmt(R.value)} Ω`], "potential difference (V)", "P = V² / R  →  V = √(P R)",
      [`V = √(${fmt(P)} × ${fmt(R.value)}) = ${fmt(V)} V`], `V = ${fmt(V)} V`, "V (volt)", "Heat produced each second is the power.", "What current flows through it?", "Power × resistance ka square root.", roman);
  }
  const B = one("field");
  if (B && I && lens.length && has(s, "force", "wire", "conductor")) {
    const L = lens[0].value, th = angle ? angle.value : 90, F = B.value * I.value * L * Math.sin(rad(th));
    return card("Force on a current-carrying wire", [`B = ${fmt(B.value)} T`, `I = ${fmt(I.value)} A`, `L = ${fmt(L)} m`, `θ = ${fmt(th)}°`], "force (F)", "F = B I L sin θ",
      [`F = ${fmt(B.value)} × ${fmt(I.value)} × ${fmt(L)} × sin ${fmt(th)}°`, `F = ${fmt(F)} N`], `F = ${fmt(F)} N`, "N", "At right angles sin 90° = 1; sin 30° = 0.5.", "What is the force if the wire is parallel to the field?", "B × I × L × sin θ.", roman);
  }
  if (has(s, "transformer") && Vs.length >= 2 && has(s, "turns")) {
    const turns = s.match(/(\d+)\s*turns/);
    if (turns) {
      const Vp = Vs[0].value, Vsec = Vs[1].value, N = parseInt(turns[1], 10);
      const primaryGiven = /turns on the primary|primary coil has|primary has/.test(s) || /turns[^.]*primary/.test(s);
      const other = primaryGiven ? (N * Vsec) / Vp : (N * Vp) / Vsec;
      return card("Turns on a transformer", [`Vp = ${fmt(Vp)} V`, `Vs = ${fmt(Vsec)} V`, `${primaryGiven ? "Np" : "Ns"} = ${N}`], primaryGiven ? "turns on the secondary (Ns)" : "turns on the primary (Np)", "Vs / Vp = Ns / Np",
        [primaryGiven ? `Ns = Np × Vs / Vp = ${N} × ${fmt(Vsec)} / ${fmt(Vp)} = ${fmt(other)}` : `Np = Ns × Vp / Vs = ${N} × ${fmt(Vp)} / ${fmt(Vsec)} = ${fmt(other)}`], `${primaryGiven ? "Ns" : "Np"} = ${fmt(other)} turns`, "turns (no unit)",
        "Fewer turns on the secondary means a step-down transformer.", "Is this a step-up or step-down transformer?", "Voltage ka ratio = turns ka ratio.", roman);
    }
  }

  // Force on a charge in an electric field: F = qE ("5 N/C" is a field, not a force)
  const fieldE = u.match(new RegExp(N_RE + String.raw`\s*N\s*\/\s*C\b`));
  if (fieldE && Q && has(s, "field", "force")) {
    const E = num(fieldE[1]), F = Q.value * E;
    return card("Force on a charge in an electric field", [`q = ${fmt(Q.value)} C`, `E = ${fmt(E)} N/C`], "force (F)", "E = F / q  →  F = q E", [`F = ${fmt(Q.value)} × ${fmt(E)} = ${fmt(F)} N`], `F = ${fmt(F)} N`, "N",
      "Electric field intensity is the force on each coulomb of charge. 1 µC = 10⁻⁶ C.", "What field would put a force of 1 N on this charge?", "Charge × field.", roman);
  }

  // Mirror/lens where the IMAGE distance is given and the object distance is asked
  const imgBehind = s.match(/image[^.]*?(\d+(?:\.\d+)?)\s*cm\s*(?:behind|virtual)/);
  const fCm = s.match(/focal length (?:of )?(\d+(?:\.\d+)?)\s*cm/);
  if (imgBehind && fCm && has(s, "mirror", "lens") && has(s, "distance", "where")) {
    const concaveMirror = has(s, "concave mirror"), convexLens = has(s, "convex lens");
    const f = parseFloat(fCm[1]) * (concaveMirror || convexLens ? 1 : -1), q = -parseFloat(imgBehind[1]); // virtual image: q negative
    const p = 1 / (1 / f - 1 / q);
    return card("Object distance from a virtual image", [`f = ${fmt(f)} cm`, `q = ${fmt(q)} cm (virtual image, so negative)`], "object distance (p)", "1/f = 1/p + 1/q  →  1/p = 1/f − 1/q",
      [`1/p = 1/${fmt(f)} − 1/(${fmt(q)}) = 1/${fmt(f)} + 1/${fmt(-q)}`, `p = ${fmt(p)} cm`], `p = ${fmt(p)} cm`, "cm",
      "An image 'behind' a mirror is virtual: give q a minus sign. A concave mirror forms one only when the object is inside f.", "Is the image magnified? Find m = |q/p|.", "Virtual image ka q minus mein lo.", roman);
  }

  // ---------- Chemistry ----------
  // Protons and neutrons from a nuclide symbol such as ₃Li⁷ (Z below, A above)
  const nuclide = u.match(/([₀-₉]+|\b\d{1,3})\s*([A-Z][a-z]?)\s*\^(\d{1,3})\b/);
  if (nuclide && has(s, "proton") && has(s, "neutron")) {
    const Z = parseInt(nuclide[1].replace(/[₀-₉]/g, (c) => String(c.charCodeAt(0) - 0x2080)), 10), A = parseInt(nuclide[3], 10);
    return card(`Protons and neutrons in ${nuclide[2]}-${A}`, [`Atomic number Z = ${Z}`, `Mass number A = ${A}`], "number of protons and neutrons", "protons = Z ;  neutrons = A − Z",
      [`protons = ${Z}`, `neutrons = ${A} − ${Z} = ${A - Z}`], `${Z} protons, ${A - Z} neutrons`, "no unit", "The lower number is Z (protons); the upper number is A (protons + neutrons).", "How many electrons does a neutral atom of it have?", "Neeche wala Z, upar wala A; neutrons = A − Z.", roman);
  }
  const hIon = u.match(new RegExp(String.raw`\[H\+?\]\s*(?:=|is)?\s*` + N_RE));
  if (hIon && has(s, "ph") && !/\bph of\s*\d/.test(s)) {
    const h = num(hIon[1]), ph = -Math.log10(h);
    return card("pH from [H⁺]", [`[H⁺] = ${fmt(h)} mol dm⁻³`], "pH", "pH = −log[H⁺]", [`pH = −log(${fmt(h)}) = ${fmt(ph)}`], `pH = ${fmt(ph)}`, "no unit",
      "For [H⁺] = 1 × 10⁻ⁿ the pH is simply n.", "What is the pOH?", "[H⁺] ka −log lo.", roman);
  }
  const atomic = u.match(/[Aa]tomic mass of ([A-Z][a-z]?)\s*=\s*(\d+(?:\.\d+)?)/);
  if (atomic && mass && has(s, "atoms")) {
    const Ar = parseFloat(atomic[2]), grams = mass.value * 1000, n = grams / Ar, N = n * 6.022e23;
    return card(`Atoms in ${fmt(grams)} g of ${atomic[1]}`, [`Mass = ${fmt(grams)} g`, `Atomic mass of ${atomic[1]} = ${fmt(Ar)} g/mol`], "number of atoms (N)", "n = mass / atomic mass ;  N = n × Nₐ",
      [`n = ${fmt(grams)} / ${fmt(Ar)} = ${fmt(n)} mol`, `N = ${fmt(n)} × 6.022 × 10²³ = ${fmt(N)} atoms`], `${fmt(N)} atoms`, "no unit", "Nₐ = 6.022 × 10²³ particles in one mole.", `How many atoms are in ${fmt(Ar)} g of ${atomic[1]}?`, "Pehle moles, phir × Avogadro number.", roman);
  }
  if (has(s, "percentage", "% m/m", "percent") && masses.length >= 2 && has(s, "dissolv", "solution")) {
    const solute = masses[0].value * 1000, solvent = masses[1].value * 1000, pct = (solute / (solute + solvent)) * 100;
    return card("Percentage concentration (m/m)", [`Mass of solute = ${fmt(solute)} g`, `Mass of solvent = ${fmt(solvent)} g`], "% m/m", "% m/m = mass of solute / mass of solution × 100",
      [`Mass of solution = ${fmt(solute)} + ${fmt(solvent)} = ${fmt(solute + solvent)} g`, `% m/m = ${fmt(solute)} / ${fmt(solute + solvent)} × 100 = ${fmt(pct)} %`], `${fmt(pct)} %`, "%",
      "Divide by the mass of the SOLUTION (solute + solvent), not the water alone.", "What is the % if 25 g is dissolved in 100 g of water?", "Solute ÷ (solute + paani) × 100.", roman);
  }
  const phGiven = s.match(/\bph of\s*(\d+(?:\.\d+)?)/);
  if (phGiven) {
    const ph = parseFloat(phGiven[1]), poh = 14 - ph, h = Math.pow(10, -ph);
    return card("pOH and [H⁺] from pH", [`pH = ${fmt(ph)}`], "pOH and [H⁺]", "pH + pOH = 14 ;  [H⁺] = 10^(−pH)", [`pOH = 14 − ${fmt(ph)} = ${fmt(poh)}`, `[H⁺] = 10^(−${fmt(ph)}) = ${fmt(h)} mol dm⁻³`],
      `pOH = ${fmt(poh)}, [H⁺] = ${fmt(h)} mol dm⁻³`, "mol dm⁻³", "pH below 7 is acidic.", "What is [OH⁻]?", "14 mein se pH minus karo.", roman);
  }
  const base = u.match(new RegExp(N_RE + String.raw`\s*M\s*(KOH|NaOH|LiOH)`));
  if (base && has(s, "ph")) {
    const c = num(base[1]), poh = -Math.log10(c), ph = 14 - poh, h = 1e-14 / c;
    return card(`pH of a ${base[2]} solution`, [`[OH⁻] = ${fmt(c)} mol dm⁻³ (${base[2]} is a strong base)`], "pOH, pH, [OH⁻] and [H⁺]", "pOH = −log[OH⁻] ;  pH = 14 − pOH ;  [H⁺] = 10⁻¹⁴ / [OH⁻]",
      [`pOH = −log(${fmt(c)}) = ${fmt(poh)}`, `pH = 14 − ${fmt(poh)} = ${fmt(ph)}`, `[H⁺] = 10⁻¹⁴ / ${fmt(c)} = ${fmt(h)} mol dm⁻³`], `pOH = ${fmt(poh)}, pH = ${fmt(ph)}, [OH⁻] = ${fmt(c)}, [H⁺] = ${fmt(h)} mol dm⁻³`, "mol dm⁻³",
      c < 1e-6 ? "This is the board's formula answer. In real water, a base this dilute is almost neutral (pH ≈ 7) because water's own ions (10⁻⁷) are far more." : "A strong base gives all its OH⁻ ions.",
      "What is the pH of 0.01 M NaOH?", "pOH = −log[OH⁻], phir pH = 14 − pOH.", roman);
  }
  return null;
}

/** Try to solve. Returns null when the question is not a recognisable numerical. */
export function solveNumerical(question: string): GuruCard | null {
  const board = solveBoard(question, isRomanUrdu(question.toLowerCase()));
  if (board) return board;
  // CO₂ -> CO2, so the formula reader sees the whole compound (it read "CO" before)
  const raw = question.replace(/[₀-₉]/g, (c) => String(c.charCodeAt(0) - 0x2080));
  const t = question.toLowerCase();
  const roman = isRomanUrdu(t);
  const q = extractQuantities(raw);
  const all = (k: Kind) => q.filter((x) => x.kind === k);
  const one = (k: Kind) => all(k)[0];
  const fromRest = has(t, "rest", "sakoon", "sukoon", "start from 0", "0 se", "from 0", "starts from rest");

  // --- Chemistry: moles / molecules / mass from a formula ---
  const formula = findFormula(raw);
  if (formula && (has(t, "mole", "mol", "molecule", "particles", "gram", "mass") || one("mass") || one("moles"))) {
    const M = molarMass(formula)!;
    const mass = one("mass");
    const moles = one("moles");
    const vol = one("volume");
    if (mass && !moles && vol && has(t, "molarity", "molar concentration")) {
      const g = mass.value * 1000;
      const n = g / M;
      const molarity = n / vol.value;
      return card(`Molarity of ${formula} solution`, [`Mass of ${formula} = ${fmt(g)} g`, `Molar mass of ${formula} = ${fmt(M)} g/mol`, `Volume of solution = ${fmt(vol.value)} dm³`], "molarity (M)",
        "n = mass / molar mass ;  M = n / volume (dm³)", [`n = ${fmt(g)} / ${fmt(M)} = ${fmt(n)} mol`, `M = ${fmt(n)} / ${fmt(vol.value)} = ${fmt(molarity)} mol dm⁻³`],
        `${fmt(molarity)} mol dm⁻³ (${fmt(molarity)} M)`, "mol dm⁻³", "Change cm³ to dm³ (÷ 1000) before dividing.", "What mass is needed for 1 dm³ of the same solution?",
        "Pehle moles nikalo, phir volume (dm³) se divide karo.", roman);
    }
    if (mass && !moles) {
      const g = mass.value * 1000;
      const n = g / M;
      const N = n * 6.022e23;
      const wantMolecules = has(t, "molecule", "particles", "atoms");
      return card(
        `Moles${wantMolecules ? " and molecules" : ""} in ${fmt(g)} g of ${formula}`,
        [`Mass of ${formula} = ${fmt(g)} g`, `Molar mass of ${formula} = ${fmt(M)} g/mol`],
        wantMolecules ? "number of moles (n) and number of molecules (N)" : "number of moles (n)",
        wantMolecules ? "n = mass / molar mass ;  N = n × Nₐ (Nₐ = 6.022 × 10²³)" : "n = mass / molar mass",
        [`n = ${fmt(g)} / ${fmt(M)} = ${fmt(n)} mol`, ...(wantMolecules ? [`N = ${fmt(n)} × 6.022 × 10²³ = ${fmt(N)}`] : [])],
        wantMolecules ? `${fmt(n)} mol and ${fmt(N)} molecules` : `${fmt(n)} mol`,
        "mol (and number of particles has no unit)",
        "Always work out the molar mass first and show it in Given Data.",
        `How many moles are in ${fmt(2 * g)} g of ${formula}?`,
        "Pehle molar mass nikalo (atomic masses jama karo), phir mass ko molar mass se divide karo.",
        roman
      );
    }
    if (moles && !mass && has(t, "mass", "gram", "kitne gram", "how many grams")) {
      const g = moles.value * M;
      return card(
        `Mass of ${fmt(moles.value)} mol of ${formula}`,
        [`Moles of ${formula} = ${fmt(moles.value)} mol`, `Molar mass = ${fmt(M)} g/mol`],
        "mass (m)",
        "mass = n × molar mass",
        [`m = ${fmt(moles.value)} × ${fmt(M)} = ${fmt(g)} g`],
        `${fmt(g)} g`,
        "g",
        "Write the unit g/mol with the molar mass; examiners check it.",
        `What is the mass of 0.5 mol of ${formula}?`,
        "Moles ko molar mass se multiply karo.",
        roman
      );
    }
  }

  // --- Molarity ---
  if (has(t, "molarity", "molar solution", " m solution") || (one("moles") && one("volume"))) {
    const n = one("moles");
    const v = one("volume");
    if (n && v) {
      const M = n.value / v.value;
      return card("Molarity of a solution", [`Moles of solute = ${fmt(n.value)} mol`, `Volume of solution = ${fmt(v.value)} dm³`], "molarity (M)", "M = moles of solute / volume of solution (dm³)",
        [`M = ${fmt(n.value)} / ${fmt(v.value)} = ${fmt(M)} mol dm⁻³`], `${fmt(M)} mol dm⁻³ (${fmt(M)} M)`, "mol dm⁻³", "Convert cm³ to dm³ by dividing by 1000 before using the formula.",
        "What is the molarity if the same moles are dissolved in double the volume?", "Moles ko volume (dm³ mein) se divide karo.", roman);
    }
  }

  // --- pH ---
  const ph = t.match(/\[h\+?\]\s*=?\s*([\d.]+\s*[x×*]\s*10\s*\^?\s*-?\d+|[\d.e-]+)/) || t.match(/h\+\s*(?:concentration|=)\s*([\d.]+\s*[x×*]\s*10\s*\^?\s*-?\d+|[\d.e-]+)/);
  if (has(t, "ph") && ph) {
    const s = ph[1];
    const e = s.match(/10\s*\^?\s*(-?\d+)/);
    const h = e ? parseFloat(s) * Math.pow(10, parseInt(e[1], 10)) : parseFloat(s);
    if (h > 0) {
      const val = -Math.log10(h);
      return card("pH of a solution", [`[H⁺] = ${fmt(h)} mol dm⁻³`], "pH", "pH = −log[H⁺]", [`pH = −log(${fmt(h)}) = ${fmt(val)}`], `pH = ${fmt(val)} (${val < 7 ? "acidic" : val > 7 ? "basic" : "neutral"})`, "no unit",
        "pH has no unit. Below 7 is acidic, 7 neutral, above 7 basic.", "What is the pH if [H⁺] = 1 × 10⁻⁵ mol dm⁻³?", "[H⁺] ka −log lo.", roman);
    }
  }

  // --- Resistors in series / parallel ---
  const Rs = all("resistance");
  if (Rs.length >= 2 && has(t, "series", "parallel", "silsila", "mutawazi")) {
    const vals = Rs.map((r) => r.value);
    const series = vals.reduce((a, b) => a + b, 0);
    const par = 1 / vals.reduce((a, b) => a + 1 / b, 0);
    const V = one("voltage");
    const both = has(t, "series") && has(t, "parallel");
    const work: string[] = [];
    if (has(t, "series") || both) work.push(`Series: R = ${vals.map(fmt).join(" + ")} = ${fmt(series)} Ω${V ? ` ; I = V/R = ${fmt(V.value)}/${fmt(series)} = ${fmt(V.value / series)} A` : ""}`);
    if (has(t, "parallel") || both) work.push(`Parallel: 1/R = ${vals.map((v) => `1/${fmt(v)}`).join(" + ")} → R = ${fmt(par)} Ω${V ? ` ; I = V/R = ${fmt(V.value)}/${fmt(par)} = ${fmt(V.value / par)} A` : ""}`);
    return card("Equivalent resistance", [...vals.map((v, i) => `R${i + 1} = ${fmt(v)} Ω`), ...(V ? [`V = ${fmt(V.value)} V`] : [])], `equivalent resistance${V ? " and current" : ""}`,
      "Series: R = R1 + R2 + …   |   Parallel: 1/R = 1/R1 + 1/R2 + …", work,
      [
        has(t, "series") || both ? `series ${fmt(series)} Ω${V ? ` (I = ${fmt(V.value / series)} A)` : ""}` : "",
        has(t, "parallel") || both ? `parallel ${fmt(par)} Ω${V ? ` (I = ${fmt(V.value / par)} A)` : ""}` : "",
      ].filter(Boolean).join(", "), "Ω (ohm)",
      "In parallel the total resistance is always smaller than the smallest resistor. Use that to check your answer.", "What happens to the total resistance if one more resistor is added in parallel?",
      "Series mein resistance jama hoti hai; parallel mein ulta (1/R) jama karte hain.", roman);
  }

  // --- Ohm's law V = IR ---
  const V = one("voltage"), I = one("current"), R = Rs[0];
  if ((has(t, "current", "resistance", "voltage", "potential", "ohm", "volt") || (V && I) || (V && R) || (I && R)) && [V, I, R].filter(Boolean).length === 2 && !has(t, "power", "energy", "watt")) {
    if (V && R && !I) return card("Current using Ohm's law", [`V = ${fmt(V.value)} V`, `R = ${fmt(R.value)} Ω`], "current (I)", "V = IR  →  I = V / R", [`I = ${fmt(V.value)} / ${fmt(R.value)} = ${fmt(V.value / R.value)} A`], `I = ${fmt(V.value / R.value)} A`, "A (ampere)", "State that temperature is constant when you quote Ohm's law.", "If the voltage is doubled, what happens to the current?", "Current = voltage ÷ resistance.", roman);
    if (V && I && !R) return card("Resistance using Ohm's law", [`V = ${fmt(V.value)} V`, `I = ${fmt(I.value)} A`], "resistance (R)", "V = IR  →  R = V / I", [`R = ${fmt(V.value)} / ${fmt(I.value)} = ${fmt(V.value / I.value)} Ω`], `R = ${fmt(V.value / I.value)} Ω`, "Ω (ohm)", "Convert mA to A before dividing.", "If the current doubles at the same voltage, what is the new resistance?", "Resistance = voltage ÷ current.", roman);
    if (I && R && !V) return card("Voltage using Ohm's law", [`I = ${fmt(I.value)} A`, `R = ${fmt(R.value)} Ω`], "potential difference (V)", "V = IR", [`V = ${fmt(I.value)} × ${fmt(R.value)} = ${fmt(I.value * R.value)} V`], `V = ${fmt(I.value * R.value)} V`, "V (volt)", "Write V = IR first, then substitute.", "What voltage is needed to pass 2 A through the same resistor?", "Voltage = current × resistance.", roman);
  }

  // --- Electrical power P = VI, energy ---
  if (has(t, "power", "watt", "taqat") && V && I) {
    const P = V.value * I.value;
    return card("Electrical power", [`V = ${fmt(V.value)} V`, `I = ${fmt(I.value)} A`], "power (P)", "P = V × I", [`P = ${fmt(V.value)} × ${fmt(I.value)} = ${fmt(P)} W`], `P = ${fmt(P)} W`, "W (watt)", "1 kW = 1000 W; electricity bills use kWh.", "How much energy in kWh does it use in 5 hours?", "Power = voltage × current.", roman);
  }

  const Pw = one("power");
  if (Pw && V && !I && has(t, "current", "ampere")) {
    const cur = Pw.value / V.value;
    return card("Current from power and voltage", [`P = ${fmt(Pw.value)} W`, `V = ${fmt(V.value)} V`], "current (I)", "P = V I  →  I = P / V", [`I = ${fmt(Pw.value)} / ${fmt(V.value)} = ${fmt(cur)} A`], `I = ${fmt(cur)} A`, "A (ampere)", "Rearrange P = VI before substituting.", "What is the resistance of this bulb? (R = V/I)", "Current = power ÷ voltage.", roman);
  }
  if (Pw && V && has(t, "resistance")) {
    const res = (V.value * V.value) / Pw.value;
    return card("Resistance from power and voltage", [`P = ${fmt(Pw.value)} W`, `V = ${fmt(V.value)} V`], "resistance (R)", "P = V² / R  →  R = V² / P", [`R = (${fmt(V.value)})² / ${fmt(Pw.value)} = ${fmt(res)} Ω`], `R = ${fmt(res)} Ω`, "Ω (ohm)", "Square the voltage first.", "What current does it draw?", "Voltage ka square ÷ power.", roman);
  }
  // One appliance only: several appliances or a monthly bill need more steps than this card shows
  if (Pw && one("time") && has(t, "energy", "kwh", "units", "bill") && all("power").length === 1 && !has(t, "bulbs", "fans", "month", "cost of 1 unit") && !/\brs\.?\s*\d/.test(t)) {
    const hrs = one("time")!.value / 3600;
    const kwh = (Pw.value / 1000) * hrs;
    return card("Electrical energy (kWh)", [`P = ${fmt(Pw.value)} W = ${fmt(Pw.value / 1000)} kW`, `t = ${fmt(hrs)} h`], "energy in kWh (units)", "E = P × t", [`E = ${fmt(Pw.value / 1000)} kW × ${fmt(hrs)} h = ${fmt(kwh)} kWh`], `${fmt(kwh)} kWh (units)`, "kWh", "Convert W to kW and time to hours for kWh.", "What is the cost at Rs 50 per unit?", "kW × ghante = units.", roman);
  }

  // --- Charge Q = It ---
  if (has(t, "charge") && I && one("time") && !all("charge").length) {
    const tt = one("time")!.value;
    return card("Charge", [`I = ${fmt(I.value)} A`, `t = ${fmt(tt)} s`], "charge (Q)", "Q = I × t", [`Q = ${fmt(I.value)} × ${fmt(tt)} = ${fmt(I.value * tt)} C`], `Q = ${fmt(I.value * tt)} C`, "C (coulomb)", "Convert minutes to seconds first.", "What current carries 60 C in 30 s?", "Charge = current × time.", roman);
  }

  // --- Coulomb's law ---
  const Qs = all("charge"), r = one("length");
  if (Qs.length >= 2 && r && has(t, "force", "coulomb", "quwwat")) {
    const F = (9e9 * Qs[0].value * Qs[1].value) / (r.value * r.value);
    return card("Electrostatic force (Coulomb's law)", [`q1 = ${fmt(Qs[0].value)} C`, `q2 = ${fmt(Qs[1].value)} C`, `r = ${fmt(r.value)} m`, "k = 9 × 10⁹ N m² C⁻²"], "force (F)", "F = k q1 q2 / r²",
      [`F = 9 × 10⁹ × ${fmt(Qs[0].value)} × ${fmt(Qs[1].value)} / (${fmt(r.value)})²`, `F = ${fmt(Math.abs(F))} N`], `F = ${fmt(Math.abs(F))} N`, "N (newton)",
      "Convert μC to C (× 10⁻⁶) and cm to m before substituting.", "What happens to F if the distance is doubled?", "Charges ko multiply karo, k se multiply karo, distance ke square se divide karo.", roman);
  }

  // --- Mirror / lens formula ---
  if (has(t, "mirror", "lens", "focal", "aina", "aaina", "image")) {
    const lens = has(t, "lens");
    // Read every "<number> cm", then label them: focal length, object height, and the object distance is what is left
    const cms: { v: number; at: number; len: number }[] = [];
    const cmRe = /(-?\d+(?:\.\d+)?)\s*cm\b/g;
    let cm: RegExpExecArray | null;
    while ((cm = cmRe.exec(t))) cms.push({ v: parseFloat(cm[1]), at: cm.index, len: cm[0].length });
    const after = (c: { at: number; len: number }) => t.slice(c.at + c.len, c.at + c.len + 12);
    const before = (c: { at: number }) => t.slice(Math.max(0, c.at - 22), c.at);
    const fC = cms.find((c) => /focal length|f\s*=\s*$|focus/.test(before(c)));
    const hC = cms.find((c) => c !== fC && (/^\s*(high|tall|long|height)/.test(after(c)) || /height[^\d]*$/.test(before(c))));
    const pC = cms.find((c) => c !== fC && c !== hC);
    const f = fC ? [null, String(fC.v)] : t.match(/f\s*=\s*(-?[\d.]+)/);
    const p = pC ? [null, String(pC.v)] : t.match(/p\s*=\s*(-?[\d.]+)/);
    const h = hC ? [null, String(hC.v)] : null;
    if (f && p) {
      const fv = parseFloat(f[1]!) * (has(t, "convex mirror", "concave lens", "diverging") && parseFloat(f[1]!) > 0 ? -1 : 1);
      const pv = parseFloat(p[1]!);
      const inv = 1 / fv - 1 / pv;
      const qv = 1 / inv;
      const mag = Math.abs(qv / pv);
      const hv = h ? parseFloat(h[1]!) : null;
      const nature = qv > 0 ? "real and inverted" : "virtual and erect";
      return card(`${lens ? "Lens" : "Mirror"} formula`, [`f = ${fmt(fv)} cm`, `p = ${fmt(pv)} cm`, ...(hv ? [`object height = ${fmt(hv)} cm`] : [])], `image distance (q)${hv ? ", image height" : ""} and nature`,
        "1/f = 1/p + 1/q  ;  m = q/p (real-is-positive convention)",
        [`1/q = 1/f − 1/p = 1/${fmt(fv)} − 1/${fmt(pv)}`, `q = ${fmt(qv)} cm`, `m = |q/p| = ${fmt(mag)}`, ...(hv ? [`image height = m × object height = ${fmt(mag * hv)} cm`] : [])],
        `q = ${fmt(qv)} cm; image is ${nature}, ${mag > 1 ? "magnified" : mag < 1 ? "diminished" : "same size"}${hv ? `, ${fmt(mag * hv)} cm tall` : ""}`, "cm",
        "Use the sign convention from your textbook: real is positive; a convex mirror and a concave lens have negative f.", "Where must the object be placed to get an image of the same size?",
        "1/q = 1/f − 1/p se q nikalo; q positive ho to image real hai.", roman);
    }
  }

  // --- Simple pendulum ---
  if (has(t, "pendulum", "pendolum", "time period") && one("length") && !one("time")) {
    const L = one("length")!.value;
    const g = gFrom(t);
    const T = 2 * 3.14 * Math.sqrt(L / g); // 3.14, as in the working shown to the student
    return card("Time period of a simple pendulum", [`L = ${fmt(L)} m`, `g = ${g} m/s²`], "time period (T)", "T = 2π √(L / g)", [`T = 2 × 3.14 × √(${fmt(L)} / ${g})`, `T = ${fmt(T)} s`], `T = ${fmt(T)} s`, "s (second)",
      "The mass of the bob does not appear in the formula: changing it does not change T.", "What happens to T if the length is made 4 times longer?", "Length ko g se divide karo, square root lo, 2π se multiply karo.", roman);
  }

  // --- Waves v = fλ, T = 1/f ---
  if (has(t, "wave", "wavelength", "frequency", "lehar") ) {
    const fq = one("frequency"), lam = one("length"), vel = one("velocity");
    if (fq && lam && !vel) return card("Wave speed", [`f = ${fmt(fq.value)} Hz`, `λ = ${fmt(lam.value)} m`], "wave speed (v)", "v = f λ", [`v = ${fmt(fq.value)} × ${fmt(lam.value)} = ${fmt(fq.value * lam.value)} m/s`], `v = ${fmt(fq.value * lam.value)} m/s`, "m/s", "Convert cm to m before multiplying.", "If frequency doubles in the same medium, what happens to λ?", "Speed = frequency × wavelength.", roman);
    if (fq && vel && !lam) return card("Wavelength", [`f = ${fmt(fq.value)} Hz`, `v = ${fmt(vel.value)} m/s`], "wavelength (λ)", "v = f λ → λ = v / f", [`λ = ${fmt(vel.value)} / ${fmt(fq.value)} = ${fmt(vel.value / fq.value)} m`], `λ = ${fmt(vel.value / fq.value)} m`, "m", "Write v = fλ first, then rearrange.", "What is the time period of this wave?", "Wavelength = speed ÷ frequency.", roman);
    if (lam && vel && !fq) return card("Frequency", [`λ = ${fmt(lam.value)} m`, `v = ${fmt(vel.value)} m/s`], "frequency (f)", "v = f λ → f = v / λ", [`f = ${fmt(vel.value)} / ${fmt(lam.value)} = ${fmt(vel.value / lam.value)} Hz`], `f = ${fmt(vel.value / lam.value)} Hz`, "Hz", "Frequency is measured in hertz (Hz) = 1/s.", "What is the time period T = 1/f?", "Frequency = speed ÷ wavelength.", roman);
  }
  if (has(t, "time period", "period") && one("frequency")) {
    const fq = one("frequency")!.value;
    return card("Time period from frequency", [`f = ${fmt(fq)} Hz`], "time period (T)", "T = 1 / f", [`T = 1 / ${fmt(fq)} = ${fmt(1 / fq)} s`], `T = ${fmt(1 / fq)} s`, "s", "T and f are reciprocals of each other.", "What is f if T = 0.5 s?", "Time period = 1 ÷ frequency.", roman);
  }

  // --- Kinematics ---
  // A journey in stages (a break, "the rest of the distance", several times) needs more than one formula: stay silent
  if (has(t, "break", "rest of the distance", "rest of the journey", "rest of the way") && all("time").length > 1) return null;
  const vels = all("velocity"), tm = one("time"), acc = one("accel"), dist = one("length");
  let vi: number | null = null, vf: number | null = null;
  if (vels.length >= 2) { vi = vels[0].value; vf = vels[1].value; }
  else if (vels.length === 1 && fromRest) { vi = 0; vf = vels[0].value; }
  if (has(t, "accel", "asra", "acceleration") && vi !== null && vf !== null && tm && !acc) {
    const a = (vf - vi) / tm.value;
    return card("Acceleration", [`vi = ${fmt(vi)} m/s`, `vf = ${fmt(vf)} m/s`, `t = ${fmt(tm.value)} s`], "acceleration (a)", "a = (vf − vi) / t", [`a = (${fmt(vf)} − ${fmt(vi)}) / ${fmt(tm.value)}`, `a = ${fmt(a)} m/s²`], `a = ${fmt(a)} m/s²${a < 0 ? " (deceleration)" : ""}`, "m/s²",
      "Starting 'from rest' means vi = 0. Write it in Given Data.", "How far does it travel in that time? Use S = vi·t + ½at².", "Velocity mein tabdeeli ko time se divide karo.", roman);
  }
  if (acc && tm && (has(t, "final velocity", "velocity", "speed", "raftar", "raftaar")) && !has(t, "distance", "fasla")) {
    const v0 = vi ?? (fromRest ? 0 : vels[0]?.value ?? 0);
    const v = v0 + acc.value * tm.value;
    return card("Final velocity", [`vi = ${fmt(v0)} m/s`, `a = ${fmt(acc.value)} m/s²`, `t = ${fmt(tm.value)} s`], "final velocity (vf)", "vf = vi + a t", [`vf = ${fmt(v0)} + ${fmt(acc.value)} × ${fmt(tm.value)}`, `vf = ${fmt(v)} m/s`], `vf = ${fmt(v)} m/s`, "m/s",
      "This is the first equation of motion; it works only for uniform acceleration.", "What distance is covered in this time?", "Shuru ki velocity mein acceleration × time jama karo.", roman);
  }
  if (acc && tm && has(t, "distance", "fasla", "displacement", "how far")) {
    const v0 = vi ?? (fromRest ? 0 : vels[0]?.value ?? 0);
    const S = v0 * tm.value + 0.5 * acc.value * tm.value * tm.value;
    return card("Distance with uniform acceleration", [`vi = ${fmt(v0)} m/s`, `a = ${fmt(acc.value)} m/s²`, `t = ${fmt(tm.value)} s`], "distance (S)", "S = vi t + ½ a t²", [`S = ${fmt(v0)} × ${fmt(tm.value)} + ½ × ${fmt(acc.value)} × (${fmt(tm.value)})²`, `S = ${fmt(S)} m`], `S = ${fmt(S)} m`, "m",
      "This is the second equation of motion. Square the time before multiplying.", "What is the final velocity at the end of this time?", "vi·t aur ½·a·t² jama karo.", roman);
  }
  if (dist && tm && !acc && vels.length === 0 && has(t, "speed", "velocity", "raftar", "raftaar")) {
    const v = dist.value / tm.value;
    return card("Speed", [`S = ${fmt(dist.value)} m`, `t = ${fmt(tm.value)} s`], "speed (v)", "v = S / t", [`v = ${fmt(dist.value)} / ${fmt(tm.value)} = ${fmt(v)} m/s`], `v = ${fmt(v)} m/s`, "m/s", "Convert km to m and hours/minutes to seconds first.", "What is this speed in km/h?", "Fasla ÷ waqt.", roman);
  }
  if (vels.length === 1 && tm && has(t, "distance", "fasla", "how far") && !acc) {
    const S = vels[0].value * tm.value;
    return card("Distance at constant speed", [`v = ${fmt(vels[0].value)} m/s`, `t = ${fmt(tm.value)} s`], "distance (S)", "S = v t", [`S = ${fmt(vels[0].value)} × ${fmt(tm.value)} = ${fmt(S)} m`], `S = ${fmt(S)} m`, "m", "Only valid when the speed stays constant.", "How long would it take to cover double the distance?", "Raftaar × waqt.", roman);
  }

  // --- Dynamics ---
  const mass = one("mass"), force = one("force");
  if (mass && acc && !force && has(t, "force", "quwwat", "newton")) {
    const F = mass.value * acc.value;
    return card("Force (Newton's second law)", [`m = ${fmt(mass.value)} kg`, `a = ${fmt(acc.value)} m/s²`], "force (F)", "F = m a", [`F = ${fmt(mass.value)} × ${fmt(acc.value)} = ${fmt(F)} N`], `F = ${fmt(F)} N`, "N (newton)", "1 N = 1 kg m/s². Convert grams to kg first.", "What acceleration would the same force give a mass twice as big?", "Mass × acceleration.", roman);
  }
  if (force && mass && !acc && has(t, "accel", "asra") && all("mass").length > 1 && has(t, "system", "joined", "together", "connected")) {
    // Several masses pulled together: the force accelerates the whole system
    const ms = all("mass"), total = ms.reduce((s, m) => s + m.value, 0), a = force.value / total;
    return card("Acceleration of a system of masses", [`F = ${fmt(force.value)} N`, `masses = ${ms.map((m) => fmt(m.value)).join(" + ")} = ${fmt(total)} kg`], "acceleration (a)", "a = F / (total mass)",
      [`a = ${fmt(force.value)} / ${fmt(total)} = ${fmt(a)} m/s²`], `a = ${fmt(a)} m/s²`, "m/s²", "Joined bodies move together, so add all the masses first.", "What is the tension in the string pulling the last block?", "Saari masses jama karo, phir force ko us se divide karo.", roman);
  }
  if (force && mass && !acc && has(t, "accel", "asra") && all("mass").length > 1) return null; // several masses, not joined: unclear
  if (force && mass && !acc && has(t, "accel", "asra")) {
    const a = force.value / mass.value;
    return card("Acceleration (Newton's second law)", [`F = ${fmt(force.value)} N`, `m = ${fmt(mass.value)} kg`], "acceleration (a)", "F = m a → a = F / m", [`a = ${fmt(force.value)} / ${fmt(mass.value)} = ${fmt(a)} m/s²`], `a = ${fmt(a)} m/s²`, "m/s²", "Write F = ma first, then rearrange.", "What force gives the same mass an acceleration of 5 m/s²?", "Force ÷ mass.", roman);
  }
  if (mass && has(t, "weight", "wazan") && !force) {
    const g = gFrom(t);
    return card("Weight", [`m = ${fmt(mass.value)} kg`, `g = ${g} m/s²`], "weight (W)", "W = m g", [`W = ${fmt(mass.value)} × ${g} = ${fmt(mass.value * g)} N`], `W = ${fmt(mass.value * g)} N`, "N", "Mass is in kg, weight is a force in N. Do not mix them up.", "What would the weight be on the Moon (g = 1.6 m/s²)?", "Mass × g.", roman);
  }
  if (mass && vels.length && has(t, "momentum") && has(t, "bounce", "rebound", "comes back", "back with")) {
    // Bouncing back reverses the velocity: Δp = m v − m(−u) = m (v + u)
    const u = Math.abs(vels[0].value), v = Math.abs((vels[1] || vels[0]).value);
    const dp = mass.value * (u + v);
    return card("Change in momentum (bouncing back)", [`m = ${fmt(mass.value)} kg`, `u = +${fmt(u)} m/s (towards the wall)`, `v = −${fmt(v)} m/s (back from the wall)`], "change in momentum (Δp)", "Δp = m v − m u",
      [`Δp = ${fmt(mass.value)} × (−${fmt(v)}) − ${fmt(mass.value)} × ${fmt(u)} = −${fmt(dp)} N s`], `|Δp| = ${fmt(dp)} N s`, "N s (or kg m/s)",
      "The velocity changes direction, so the change is m(v + u), not m(v − u). The minus sign only shows the direction.", "What average force acts if the contact lasts 0.1 s?", "Wapas aaye to dono velocities jama karo, phir mass se multiply.", roman);
  }
  if (mass && vels.length && has(t, "momentum")) {
    const p = mass.value * vels[0].value;
    return card("Momentum", [`m = ${fmt(mass.value)} kg`, `v = ${fmt(vels[0].value)} m/s`], "momentum (p)", "p = m v", [`p = ${fmt(mass.value)} × ${fmt(vels[0].value)} = ${fmt(p)} kg m/s`], `p = ${fmt(p)} kg m/s`, "kg m/s (or N s)", "Momentum is a vector: it has the direction of the velocity.", "What force stops it in 2 s?", "Mass × velocity.", roman);
  }

  // --- Work, energy, power ---
  if (mass && vels.length && has(t, "kinetic", "k.e", "ke ")) {
    const KE = 0.5 * mass.value * vels[0].value ** 2;
    return card("Kinetic energy", [`m = ${fmt(mass.value)} kg`, `v = ${fmt(vels[0].value)} m/s`], "kinetic energy (K.E.)", "K.E. = ½ m v²", [`K.E. = ½ × ${fmt(mass.value)} × (${fmt(vels[0].value)})²`, `K.E. = ${fmt(KE)} J`], `K.E. = ${fmt(KE)} J`, "J (joule)", "Square the velocity before multiplying by the mass.", "What happens to K.E. if the speed is doubled?", "Aadhi mass × velocity ka square.", roman);
  }
  if (mass && dist && has(t, "potential", "p.e", "height", "unchai")) {
    const g = gFrom(t);
    const PE = mass.value * g * dist.value;
    return card("Potential energy", [`m = ${fmt(mass.value)} kg`, `h = ${fmt(dist.value)} m`, `g = ${g} m/s²`], "potential energy (P.E.)", "P.E. = m g h", [`P.E. = ${fmt(mass.value)} × ${g} × ${fmt(dist.value)} = ${fmt(PE)} J`], `P.E. = ${fmt(PE)} J`, "J (joule)", "Height must be in metres.", "What speed would it have just before hitting the ground?", "Mass × g × unchai.", roman);
  }
  if (force && dist && has(t, "work", "kaam")) {
    const W = force.value * dist.value;
    return card("Work done", [`F = ${fmt(force.value)} N`, `S = ${fmt(dist.value)} m`], "work (W)", "W = F S", [`W = ${fmt(force.value)} × ${fmt(dist.value)} = ${fmt(W)} J`], `W = ${fmt(W)} J`, "J (joule)", "Work is done only when the force moves the body in its own direction.", "What power is used if this work is done in 5 s?", "Force × fasla.", roman);
  }
  const energy = one("energy");
  if (energy && tm && has(t, "power", "taqat", "watt")) {
    const P = energy.value / tm.value;
    return card("Power", [`W = ${fmt(energy.value)} J`, `t = ${fmt(tm.value)} s`], "power (P)", "P = W / t", [`P = ${fmt(energy.value)} / ${fmt(tm.value)} = ${fmt(P)} W`], `P = ${fmt(P)} W`, "W (watt)", "1 horsepower = 746 W in your textbook.", "How much work is done in 1 minute at this power?", "Kaam ÷ waqt.", roman);
  }

  // --- Density, pressure ---
  const vol = one("volume");
  if (mass && vol && has(t, "density", "kasafat")) {
    const m3 = vol.value / 1000; // dm³ -> m³
    const d = mass.value / m3;
    return card("Density", [`m = ${fmt(mass.value)} kg`, `V = ${fmt(m3)} m³`], "density (ρ)", "ρ = m / V", [`ρ = ${fmt(mass.value)} / ${fmt(m3)} = ${fmt(d)} kg/m³`], `ρ = ${fmt(d)} kg/m³`, "kg/m³", "1 dm³ = 0.001 m³ and 1 cm³ = 10⁻⁶ m³.", "Will it float on water (density 1000 kg/m³)?", "Mass ÷ volume.", roman);
  }
  const area = one("area");
  if (force && area && has(t, "pressure", "dabao")) {
    const P = force.value / area.value;
    return card("Pressure", [`F = ${fmt(force.value)} N`, `A = ${fmt(area.value)} m²`], "pressure (P)", "P = F / A", [`P = ${fmt(force.value)} / ${fmt(area.value)} = ${fmt(P)} Pa`], `P = ${fmt(P)} Pa`, "Pa (N/m²)", "Convert cm² to m² (× 10⁻⁴).", "Why are knife edges made sharp?", "Force ÷ area.", roman);
  }

  return null;
}
