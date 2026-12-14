import assert from "node:assert/strict";
import test from "node:test";
import {
  MAX_LENGTH,
  MIN_LENGTH,
  buildAddStringsSteps,
  normalizeNumberString,
  randomizeAddStringsParams,
  validateNumberString,
} from "../games/add-strings-core.js";

function seededRng(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 2 ** 32;
  };
}

test("normalizeNumberString and validateNumberString handle leading zeros and invalid strings", () => {
  assert.equal(normalizeNumberString("0"), "0");
  assert.equal(normalizeNumberString("000"), "0");
  assert.equal(normalizeNumberString("0042"), "42");
  assert.equal(normalizeNumberString("999999999999"), "999999999999");

  for (const bad of ["", " ", "-5", "12a", "3.14", "1e5"]) {
    assert.throws(() => normalizeNumberString(bad));
    assert.equal(validateNumberString(bad).ok, false);
  }

  assert.equal(validateNumberString("1".repeat(MAX_LENGTH)).ok, true);
  assert.equal(validateNumberString("1".repeat(MAX_LENGTH + 1)).ok, false);
  assert.equal(validateNumberString("007").value, "7");
  assert.equal(MIN_LENGTH, 1);
});

test("buildAddStringsSteps steps right-to-left with carries and padding", () => {
  const steps = buildAddStringsSteps("987", "65");
  assert.equal(steps.length, 6);
  assert.deepEqual(
    steps.map((step) => step.kind),
    ["intro", "step", "step", "step", "step", "done"],
  );

  assert.equal(steps[0].totalColumns, 4);
  assert.equal(steps[0].activePlace, null);
  assert.equal(steps[0].partialResult, "");

  // Place 0 (ones): 7 + 5 + 0 = 12 -> write 2, carry 1
  assert.equal(steps[1].place, 0);
  assert.equal(steps[1].d1, 7);
  assert.equal(steps[1].d2, 5);
  assert.equal(steps[1].carryIn, 0);
  assert.equal(steps[1].sum, 12);
  assert.equal(steps[1].digitOut, 2);
  assert.equal(steps[1].carryOut, 1);
  assert.equal(steps[1].partialResult, "2");

  // Place 1 (tens): 8 + 6 + 1 = 15 -> write 5, carry 1
  assert.equal(steps[2].place, 1);
  assert.equal(steps[2].d1, 8);
  assert.equal(steps[2].d2, 6);
  assert.equal(steps[2].carryIn, 1);
  assert.equal(steps[2].sum, 15);
  assert.equal(steps[2].digitOut, 5);
  assert.equal(steps[2].carryOut, 1);
  assert.equal(steps[2].partialResult, "52");

  // Place 2 (hundreds): 9 + 0 (padded) + 1 = 10 -> write 0, carry 1
  assert.equal(steps[3].place, 2);
  assert.equal(steps[3].hasDigit1, true);
  assert.equal(steps[3].hasDigit2, false);
  assert.equal(steps[3].d1, 9);
  assert.equal(steps[3].d2, 0);
  assert.equal(steps[3].carryIn, 1);
  assert.equal(steps[3].sum, 10);
  assert.equal(steps[3].digitOut, 0);
  assert.equal(steps[3].carryOut, 1);
  assert.equal(steps[3].partialResult, "052");

  // Place 3 (thousands carry): 0 + 0 + 1 = 1 -> write 1, carry 0
  assert.equal(steps[4].place, 3);
  assert.equal(steps[4].hasDigit1, false);
  assert.equal(steps[4].hasDigit2, false);
  assert.equal(steps[4].d1, 0);
  assert.equal(steps[4].d2, 0);
  assert.equal(steps[4].carryIn, 1);
  assert.equal(steps[4].sum, 1);
  assert.equal(steps[4].digitOut, 1);
  assert.equal(steps[4].carryOut, 0);
  assert.equal(steps[4].partialResult, "1052");

  assert.equal(steps[5].answer, "1052");
  assert.equal(steps[5].carryCount, 3);
});

test("buildAddStringsSteps handles 0 + 0 and numbers beyond Number.MAX_SAFE_INTEGER", () => {
  const zeroSteps = buildAddStringsSteps("0", "0");
  assert.equal(zeroSteps.length, 3);
  assert.equal(zeroSteps[1].digitOut, 0);
  assert.equal(zeroSteps[1].carryOut, 0);
  assert.equal(zeroSteps[2].answer, "0");

  const bigSteps = buildAddStringsSteps("9999999999999999", "1");
  assert.equal(bigSteps.at(-1).answer, "10000000000000000");
  assert.equal(bigSteps[0].totalColumns, 17);
});

test("randomizeAddStringsParams produces valid pairs within bounds", () => {
  const rng = seededRng(415);
  for (let round = 0; round < 100; round += 1) {
    const { num1, num2 } = randomizeAddStringsParams(rng);
    assert.equal(validateNumberString(num1).ok, true);
    assert.equal(validateNumberString(num2).ok, true);
    assert.equal(num1, normalizeNumberString(num1));
    assert.equal(num2, normalizeNumberString(num2));
    assert.ok(num1.length >= 2 && num1.length <= 8);
    assert.ok(num2.length >= 2 && num2.length <= 8);
  }
});

test("100 randomized pairs match BigInt addition and preserve column invariants", () => {
  const rng = seededRng(999);
  for (let round = 0; round < 100; round += 1) {
    const { num1, num2 } = randomizeAddStringsParams(rng);
    const steps = buildAddStringsSteps(num1, num2);
    const expected = (BigInt(num1) + BigInt(num2)).toString();

    assert.equal(steps[0].kind, "intro");
    assert.equal(steps.at(-1).kind, "done");
    assert.equal(steps.at(-1).answer, expected);
    assert.equal(steps.length, steps[0].totalColumns + 2);

    let carryCount = 0;
    for (let place = 0; place < steps[0].totalColumns; place += 1) {
      const step = steps[place + 1];
      assert.equal(step.kind, "step");
      assert.equal(step.place, place);
      assert.equal(step.sum, step.d1 + step.d2 + step.carryIn);
      assert.equal(step.digitOut, step.sum % 10);
      assert.equal(step.carryOut, Math.floor(step.sum / 10));
      if (step.carryOut > 0) carryCount += 1;
      assert.equal(step.carryCount, carryCount);
      assert.equal(
        step.partialResult,
        expected.slice(expected.length - (place + 1)),
      );
    }
    assert.equal(steps.at(-1).carryCount, carryCount);
  }
});
