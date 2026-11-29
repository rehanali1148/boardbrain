/**
 * The instant numerical solver shows FINAL answers to students, so every answer here is checked by hand
 * against the Sindh textbook / BSEK conventions (g = 9.8 m/s² unless the question gives another value).
 * Run: npm test
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { solveNumerical } from "../src/lib/guruSolver";

const answerOf = (q: string) => {
  const r = solveNumerical(q);
  assert.ok(r, `solver gave no answer for: ${q}`);
  return (r.explanation.match(/ANSWER[^\n]*/i) || [r.headline])[0];
};

const CASES: [string, string][] = [
  ["A car starts from rest and reaches 20 m/s in 5 s. Find acceleration", "4 m/s²"],
  ["A force of 10 N acts on a mass of 2 kg. Find acceleration", "5 m/s²"],
  ["A 2 kg ball moves at 3 m/s. Find kinetic energy", "9 J"],
  ["current 2 A, resistance 5 ohm, find voltage", "10 V"],
  ["Three resistors 2 ohm, 3 ohm and 6 ohm in parallel", "1 Ω"],
  ["Three resistors 2 ohm, 3 ohm and 6 ohm in series", "11 Ω"],
  ["Object 12 cm from concave mirror, focal length 8 cm, image?", "24 cm"],
  ["A bulb uses 60 W for 2 hours. energy in kWh", "0.12 kWh"],
  ["Moles in 9 g of H2O", "0.5 mol"],
  ["Moles in 44 g of CO2", "1 mol"],
  // g: the board uses 9.8 m/s² when the question does not say (BSEK 2021: 5 kg -> 49 N; BSEK 2012: 10 kg -> 98 N)
  ["Find the weight of 5 kg mass", "49 N"],
  ["If the mass of a body is 10 kg, find its weight", "98 N"],
  ["Find the weight of 5 kg mass (g = 10 m/s²)", "50 N"],
  ["A 2 kg stone is raised to a height of 5 m. Find its potential energy", "98 J"],
  ["time period of a pendulum of length 1 m", "2.006 s"],
];

for (const [q, expected] of CASES) {
  test(`solver: ${q}`, () => {
    const ans = answerOf(q);
    assert.ok(ans.includes(expected), `expected "${expected}", got "${ans}"`);
  });
}

test("solver: plain theory questions are left to the answer bank / AI", () => {
  assert.equal(solveNumerical("What is Newton's second law?"), null);
});
