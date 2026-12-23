import test from "node:test";
import assert from "node:assert/strict";
import {
  MOD,
  buildDiceRollSimulationSteps,
} from "../games/dice-roll-simulation-core.js";

function bruteForce(n, limits) {
  let count = 0;
  const total = 6 ** n;
  for (let mask = 0; mask < total; mask += 1) {
    const sequence = [];
    let value = mask;
    for (let position = 0; position < n; position += 1) {
      sequence.push(value % 6);
      value = Math.floor(value / 6);
    }

    let valid = true;
    for (let face = 0; face < 6 && valid; face += 1) {
      let run = 0;
      for (const die of sequence) {
        if (die === face) {
          run += 1;
          if (run > limits[face]) {
            valid = false;
            break;
          }
        } else {
          run = 0;
        }
      }
    }
    if (valid) count += 1;
  }
  return count;
}

test("Dice Roll Simulation matches brute force for small inputs", () => {
  const cases = [
    [1, [1, 1, 1, 1, 1, 1]],
    [2, [1, 1, 1, 1, 1, 1]],
    [2, [2, 2, 2, 2, 2, 2]],
    [3, [2, 2, 2, 2, 2, 2]],
    [4, [2, 2, 2, 2, 2, 2]],
    [4, [3, 1, 4, 1, 5, 2]],
    [5, [2, 3, 1, 4, 2, 3]],
    [6, [1, 1, 1, 1, 1, 1]],
    [6, [4, 4, 4, 4, 4, 4]],
    [6, [6, 1, 1, 1, 1, 1]],
  ];

  for (const [n, limits] of cases) {
    const result = buildDiceRollSimulationSteps({ n, limits });
    assert.equal(result.answer, bruteForce(n, limits), `n=${n} limits=${limits}`);
    assert.equal(result.steps.at(-1).kind, "summary");
    assert.equal(result.steps.at(-1).value, result.answer);
  }
});

test("Dice Roll Simulation exposes one step per cell plus a summary", () => {
  const cases = [
    [2, [1, 1, 1, 1, 1, 1]],
    [4, [2, 2, 2, 2, 2, 2]],
    [5, [3, 1, 4, 1, 5, 2]],
    [6, [2, 3, 1, 4, 2, 3]],
  ];

  for (const [n, limits] of cases) {
    const result = buildDiceRollSimulationSteps({ n, limits });
    let expected = 6;
    for (let pos = 2; pos <= n; pos += 1) {
      for (let face = 0; face < 6; face += 1) expected += limits[face];
    }
    expected += 1;
    assert.equal(result.steps.length, expected, `n=${n} limits=${limits}`);
  }
});

test("Dice Roll Simulation snapshots are internally consistent", () => {
  const result = buildDiceRollSimulationSteps({
    n: 5,
    limits: [2, 3, 1, 4, 2, 3],
  });

  for (const step of result.steps) {
    if (step.kind === "base") {
      for (let f = 0; f <= step.face; f += 1) {
        assert.equal(step.layer[f][1], 1, `base step for face ${step.face + 1} must retain face ${f + 1}`);
      }
      for (let f = step.face + 1; f < 6; f += 1) {
        assert.equal(step.layer[f][1], null, `base step for face ${step.face + 1} must leave face ${f + 1} pending`);
      }
      assert.equal(step.previous.every((row) => row.every((value) => value === 0)), true);
      continue;
    }

    if (step.kind === "cell") {
      assert.equal(step.layer[step.face][step.run], step.value);
      for (let face = 0; face < 6; face += 1) {
        for (let run = 1; run <= Math.min(step.pos - 1, result.limits[face]); run += 1) {
          assert.notEqual(step.previous[face][run], null);
        }
      }
      assert.ok(step.value >= 0);
      continue;
    }

    assert.equal(step.kind, "summary");
    assert.equal(step.value, result.answer);
    const total = step.contributions.reduce((sum, item) => sum + item.value, 0);
    assert.equal(total % MOD, result.answer);
  }
});

test("Dice Roll Simulation validates its inputs", () => {
  assert.throws(() => buildDiceRollSimulationSteps({ n: 0, limits: [1, 1, 1, 1, 1, 1] }));
  assert.throws(() => buildDiceRollSimulationSteps({ n: 13, limits: [1, 1, 1, 1, 1, 1] }));
  assert.throws(() => buildDiceRollSimulationSteps({ n: 3, limits: [1, 1, 1, 1, 1] }));
  assert.throws(() => buildDiceRollSimulationSteps({ n: 3, limits: [0, 1, 1, 1, 1, 1] }));
  assert.throws(() => buildDiceRollSimulationSteps({ n: 3, limits: [16, 1, 1, 1, 1, 1] }));
});