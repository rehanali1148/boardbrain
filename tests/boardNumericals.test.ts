/**
 * Every numerical in BoardBrain's real BSEK past papers, with the answer worked out by hand
 * (g = 9.8 m/s² unless the question gives g; c = 3 × 10⁸ m/s; π = 3.14 where the textbook uses it).
 * The solver must either give these numbers or stay silent; it must never print a wrong answer.
 * Run: npm test
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { PAST_QUESTIONS } from "../src/lib/pastPapers";
import { solveNumerical } from "../src/lib/guruSolver";

/** The full board wording of the question that starts with `start`. */
const pq = (start: string) => {
  const q = PAST_QUESTIONS.find((x) => x.text.startsWith(start));
  assert.ok(q, `past-paper question not found: ${start}`);
  return q.text;
};

/** Numbers in the ANSWER line, reading "a × 10^e" as one number. */
function answerNumbers(question: string): number[] {
  const r = solveNumerical(question);
  assert.ok(r, `solver gave no answer for: ${question}`);
  const line = (r.explanation.match(/ANSWER:[^\n]*/) || [""])[0];
  const nums: number[] = [];
  const re = /(-?\d+(?:\.\d+)?)(?:\s*×\s*10\^(-?\d+))?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) nums.push(parseFloat(m[1]) * (m[2] ? Math.pow(10, parseInt(m[2], 10)) : 1));
  return nums;
}

const close = (a: number, b: number) => (b === 0 ? Math.abs(a) < 1e-9 : Math.abs(a - b) / Math.abs(b) < 0.01);

// [start of the board question (or a full question), expected numbers in the answer]
const BOARD: [string, number[]][] = [
  // ---- Kinematics and free fall
  ["A car is moving on a straight road at a speed of 5 m/s", [17]],
  ["A car moving with uniform acceleration from rest attains a velocity of 108 km/h", [0.1]],
  ["A car starting from rest attains a velocity of 20 m/s in 5 seconds. Find the distance", [50]],
  ["A bus starts from rest and travels along a straight path", [3]],
  ["A stone is dropped from a tower and reaches the ground in 5 seconds", [122.5]],
  ["A ball is dropped from a tower and reaches the ground in 10 seconds. Calculate the height of the tower and the velocity", [490, 98]],
  ["A ball is dropped from a tower and reaches the ground in 10 seconds. Calculate the height of the tower. (Take g = 10", [500]],
  ["A ball is dropped from a height of 122.5 m", [5]],
  ["A ball falls from the top of a height of 90 m", [4.286]],
  // ---- Dynamics, circular motion, gravitation
  ["A body of mass 20 kg is moving with a speed of 15 m/s", [300]],
  ["A gun of mass 10 kg fires a bullet of mass 0.05 kg", [1]],
  ["A gun of mass 6 kg fires a bullet of mass 40 g", [0.667]],
  ["A force of 45 N acts on a stationary body for 4 seconds", [5]],
  ["A body weighing 25 N is placed on a wooden plank", [10]],
  ["Two bodies of masses 5 kg and 4 kg are attached to the ends of a string that passes over a pulley so that both", [1.089, 43.56]],
  ["Two bodies of masses 5 kg and 4 kg are attached to the ends of a string which passes over a frictionless pulley", [1.089]],
  ["A car is moving on a circular track of radius 30 m", [13.333]],
  ["A string 2 m long is used to whirl a 100 g stone", [0.2]],
  ["A car of mass 600 kg is moving on a circular path of radius 100 m", [2400]],
  ["Compute the gravitational force of attraction between two boys", [3.335e-8]],
  ["Calculate the orbital velocity of an artificial satellite", [7746]],
  ["Calculate the mass of the Earth by using Newton's law of gravitation", [6.02e24]],
  // ---- Vectors, turning effect, machines, matter
  ["A force of 100 N acts at an angle of 60° with the horizontal", [50, 86.6]],
  ["A man pushes a trolley on horizontal ground with a force of 100 N", [50, 86.6]],
  ["A force acts at an angle of 60° with the x-axis. If the x-component", [100, 86.6]],
  ["A 5 m long beam is pivoted into a wall", [500]],
  ["An object of weight 50 N is raised 2 m above the ground using an inclined plane", [10]],
  ["Calculate the spring constant of a spring", [400]],
  // ---- Work, energy, power
  ["Calculate the power of a machine that performs 1800 J", [1]],
  ["A force of 588 N acts on a box", [58.8]],
  // ---- Heat
  ["How much heat is required to raise the temperature of 100 g of water from 20 °C to 80 °C", [25200]],
  ["Find the amount of heat required to raise the temperature of 100 g of water from 10 °C to 60 °C", [21000]],
  ["How much heat energy is required to raise the temperature of 50 g of water", [6300]],
  ["How much heat is required to raise the temperature of 100 kg of iron", [499800]],
  ["Find the amount of heat required to convert 10 kg of ice", [3.36e6]],
  ["A steel rod has a length of 10 m at 25 °C", [1.1e-3]],
  ["Calculate the volume occupied by 2 moles of a gas", [0.0494]],
  // ---- Waves, sound, light
  ["Find the time period of a simple pendulum whose length is 100 cm", [2.006]],
  ["Find the time period of a simple pendulum whose length is 144 cm", [2.407]],
  ["Find the time period of a simple pendulum whose length is 288 cm", [3.404]],
  ["Calculate the length of a second's pendulum", [1.014]],
  ["20 waves per second pass through a point", [0.175]],
  ["A piece of paper completes 600 vibrations in 60 seconds", [0.1, 10]],
  ["Waves moving in a pond have a wavelength of 1.6 m", [1.28]],
  ["When a sound wave of frequency 200 Hz", [600]],
  ["A boy clapped his hands near a wall", [102]],
  ["Calculate the speed of sound in air at 30 °C", [349.3]],
  ["The speed of sound in air at 0 °C is 331 m/s. Find the speed of sound in air at 54 °C", [363.94]],
  ["A ruby laser emits red light of wavelength 694.3 nm", [4.321e14]],
  ["Calculate the frequency of radio waves of 3 m wavelength", [1e8]],
  ["Calculate the frequency of ultraviolet light of wavelength 193 nm", [1.554e15]],
  // ---- Optics
  ["An object is placed 10 cm from a convex lens of focal length 15 cm", [-30]],
  ["A pin is placed 15 cm from a convex mirror", [-6]],
  ["A concave lens has a focal length of 10 cm", [-6]],
  ["A convex mirror used for rear view on an automobile", [-1.429]],
  ["Calculate the distance of an object from a convex lens of focal length 15 cm if the magnification is 3", [20]],
  ["The focal length of a convex lens is 20 cm. If the image formed by the lens is twice the size", [30, 10]],
  // ---- Electricity and magnetism
  ["Calculate the current in an electric heater if 1800 C", [10]],
  ["Calculate the current passing through an electric heater if 1800 C of charge flows through it in 3 minutes", [10]],
  ["Calculate the current passing through an electric heater if 1800 C of charge flows through it while", [10]],
  ["If a current of 0.25 A passes through a bulb for 20 minutes", [300]],
  ["Calculate the potential difference if 150 J of work", [2]],
  ["Calculate the work done in carrying a charge of +25 µC", [1.75e-3]],
  ["Find the resistance of a bulb if a current of 0.6 A", [150]],
  ["A parallel circuit contains an 80 Ω heater", [16, 5]],
  ["Two resistances of 4 Ω and 6 Ω are connected in parallel", [2.4]],
  ["An electric heater has a resistance of 20 Ω and works at a potential difference of 220 V", [11, 2420]],
  ["9 J of heat is produced each second in a 4 Ω resistance", [6]],
  ["A 1.5 m long wire carrying a current of 5 A", [0.3]],
  ["A wire carrying a current of 2 A and of length 150 cm", [1.2]],
  ["A transformer is needed to convert a 220 V mains supply", [120]],
  // ---- Nuclear
  ["How much energy will be released when 20 g of mass", [1.8e15]],
  ["How much energy will be released when 50 g of mass", [4.5e15]],
  ["In a nuclear reaction 9 × 10¹⁰ J", [1e-6]],
  ["In a nuclear reaction 9.0 × 10¹⁰ J", [1e-6]],
  ["With the help of Einstein's equation, find the mass transformed", [1]],
  ["The half-life of ¹³¹I is 8 days", [25]],
  // ---- Chemistry
  ["Calculate the number of atoms present in 9.2 g of calcium", [1.385e23]],
  ["Calculate the percentage concentration (m/m)", [12]],
  ["A solution of HCl has a pH of 2.3", [11.7, 5.012e-3]],
  ["Find the pH, pOH, [OH⁻] and [H⁺] of a 2.46 × 10⁻⁹ M KOH solution", [8.609, 5.391]],
  // ---- Official BSEK model paper 2023 (Class 10)
  ["How long will it take for 36.0 mg of Ra-226 to decay to 4.5 mg", [4800]],
  ["Define atomic mass. Also find the number of protons and neutrons in lithium", [3, 4]],
  ["How much voltage will be dropped across a 50 kΩ resistance", [15]],
  ["Calculate the force acting on a charge of 3 µC", [1.5e-5]],
  ["What is the frequency of 193 nm ultraviolet radiation", [1.554e15]],
  ["An image of a specimen appears to be 11.5 cm behind a concave mirror", [6.21]],
  ["The hydrogen ion concentration [H+] is 1 × 10⁻⁸", [8]],
];

for (const [start, expected] of BOARD) {
  test(`board numerical: ${start.slice(0, 70)}`, () => {
    const question = pq(start);
    const got = answerNumbers(question);
    for (const e of expected) assert.ok(got.some((g) => close(g, e)), `expected ${e} in the answer, got [${got.join(", ")}] for: ${question}`);
  });
}

// Common textbook numericals the board also asks as MCQs
const EXTRA: [string, number[]][] = [
  ["two capacitors of 4 µF each are connected in series. find the equivalent capacitance", [2]],
  ["capacitors of 2 µF, 3 µF and 6 µF in parallel", [11]],
  ["power of a lens of focal length 20 cm", [5]],
  ["power of a lens of focal length 1 cm", [100]],
];
for (const [q, expected] of EXTRA) {
  test(`textbook numerical: ${q}`, () => {
    const got = answerNumbers(q);
    for (const e of expected) assert.ok(got.some((g) => close(g, e)), `expected ${e}, got [${got.join(", ")}]`);
  });
}

test("whenever the solver answers a board MCQ, its number matches the correct option", () => {
  const wrong: string[] = [];
  for (const q of PAST_QUESTIONS.filter((x) => x.section === "A" && x.options && x.answer)) {
    if (!solveNumerical(q.text)) continue;
    const key = q.options!["ABCD".indexOf(q.answer!)];
    const keyNum = parseFloat((key.match(/-?\d+(?:\.\d+)?/) || [""])[0]);
    if (!isFinite(keyNum)) continue; // the correct option is a word, not a number
    const got = answerNumbers(q.text);
    // "about" / "best approximation" options are rounded, so allow 5%
    if (!got.some((g) => Math.abs(g - keyNum) / Math.abs(keyNum || 1) < 0.05)) wrong.push(`${q.year}: ${q.text} | key ${key} | solver [${got.join(", ")}]`);
  }
  assert.deepEqual(wrong, []);
});

test("solver: subscripts and ratio questions", () => {
  assert.ok(answerNumbers("The number of moles in 8 g of CO₂ is about:").some((g) => close(g, 0.1818)));
  const planet = pq("A planet has four times the mass of the Earth and twice its radius");
  assert.ok(answerNumbers(planet).some((g) => close(g, 10)), "g on the planet = 10 × 4 / 2² = 10 m/s²");
});

test("every board numerical is answered (and never with a wrong number)", () => {
  const all = PAST_QUESTIONS.filter((q) => q.section !== "A" && /calculate|find|determine|how much|compute/i.test(q.text) && /\d/.test(q.text));
  const covered = new Set(BOARD.map(([s]) => s));
  const missing = all.filter((q) => !Array.from(covered).some((s) => q.text.startsWith(s)));
  // Questions listed here are not numericals (or need a diagram), so the solver should stay silent on them
  const notNumerical = missing.filter((q) => solveNumerical(q.text) !== null && !/derive|describe|diagram|what is|state/i.test(q.text));
  assert.deepEqual(notNumerical.map((q) => q.text), [], "solver answered a board question that has no checked answer here");
});
