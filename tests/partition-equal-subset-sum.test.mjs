import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const source = await readFile(new URL("../games/partition-equal-subset-sum-core.js", import.meta.url), "utf8");
const core = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);

function bruteForce(values, target) {
  const n = values.length;
  for (let mask = 0; mask < 1 << n; mask += 1) {
    let sum = 0;
    for (let index = 0; index < n; index += 1) {
      if (mask & (1 << index)) sum += values[index];
    }
    if (sum === target) return true;
  }
  return false;
}

function sumsUpTo(row, target) {
  const sums = [];
  for (let sum = 0; sum <= target; sum += 1) {
    if (row[sum]) sums.push(sum);
  }
  return sums;
}

function subsetSum(values, indices) {
  return indices.reduce((sum, index) => sum + values[index], 0);
}

test("parseValues accepts comma/space separated positive integers and rejects invalid input", () => {
  assert.deepEqual(core.parseValues("1, 5, 11, 5"), { ok: true, values: [1, 5, 11, 5] });
  assert.deepEqual(core.parseValues("1 5 11 5"), { ok: true, values: [1, 5, 11, 5] });
  assert.deepEqual(core.parseValues("2,2,4"), { ok: true, values: [2, 2, 4] });
  assert.deepEqual(core.parseValues(" 3 , 1 "), { ok: true, values: [3, 1] });

  assert.deepEqual(core.parseValues(""), { ok: false, error: "empty" });
  assert.deepEqual(core.parseValues("   "), { ok: false, error: "empty" });
  assert.deepEqual(core.parseValues("5"), { ok: false, error: "tooFew" });
  assert.deepEqual(core.parseValues("1,2,3,4,5,6,7,8,9"), { ok: false, error: "tooMany" });
  assert.deepEqual(core.parseValues("0,1,2"), { ok: false, error: "outOfRange" });
  assert.deepEqual(core.parseValues("1,-2,3"), { ok: false, error: "notInteger" });
  assert.deepEqual(core.parseValues("1,2.5,3"), { ok: false, error: "notInteger" });
  assert.deepEqual(core.parseValues("1,13,2"), { ok: false, error: "outOfRange" });
  assert.deepEqual(core.parseValues("1,,2"), { ok: true, values: [1, 2] });
});

test("computeTable builds a reachable-sum table and handles odd totals", () => {
  const even = core.computeTable([1, 5, 11, 5]);
  assert.equal(even.total, 22);
  assert.equal(even.target, 11);
  assert.equal(even.rows.length, 5);
  assert.equal(even.rows[0][0], true);
  assert.equal(even.rows[0][1], false);
  assert.equal(even.rows[1][11], false);
  assert.equal(even.rows[4][11], true);

  const odd = core.computeTable([1, 2, 3]);
  assert.equal(odd.total, 6);
  assert.equal(odd.target, 3);

  const oddTotal = core.computeTable([1, 2, 4]);
  assert.equal(oddTotal.total, 7);
  assert.equal(oddTotal.target, 3);
  // The floor target can still be reachable (1 + 2), even though the whole
  // total is odd and an equal partition is impossible.
  assert.equal(oddTotal.rows[3][3], true);
});

test("buildPartitions walks each number and reports the correct answer and subset", () => {
  const values = [1, 5, 11, 5];
  const steps = core.buildPartitionSteps(values);
  const table = core.computeTable(values);
  assert.equal(steps.length, values.length + 2);
  assert.deepEqual(steps.map((step) => step.kind), ["intro", "item", "item", "item", "item", "done"]);
  assert.equal(steps[0].before.join(","), "0");
  assert.equal(steps[0].after.join(","), "0");

  steps.slice(1, -1).forEach((step, index) => {
    assert.equal(step.index, index);
    assert.equal(step.value, values[index]);
    assert.deepEqual(step.before, sumsUpTo(table.rows[index], table.target));
    assert.deepEqual(step.after, sumsUpTo(table.rows[index + 1], table.target));
    assert.deepEqual(step.newSums, step.after.filter((sum) => !step.before.includes(sum)));
    assert.equal(step.targetReachable, table.rows[index + 1][table.target]);
  });

  const done = steps.at(-1);
  assert.equal(done.answer, true);
  assert.ok(done.subsetIndices.length > 0);
  assert.equal(subsetSum(values, done.subsetIndices), table.target);
  assert.equal(values.length - done.subsetIndices.length, done.complementIndices.length);
  assert.equal(subsetSum(values, done.complementIndices), table.total - table.target);
  assert.equal(new Set([...done.subsetIndices, ...done.complementIndices]).size, values.length);

  const impossible = core.buildPartitionSteps([2, 2, 2]);
  assert.equal(impossible.at(-1).answer, false);
  assert.equal(impossible.at(-1).reason, "neverReachable");
  assert.equal(impossible.at(-1).subsetIndices, null);

  const odd = core.buildPartitionSteps([1, 2, 4]);
  assert.equal(odd.length, 2);
  assert.equal(odd[0].kind, "intro");
  assert.equal(odd[1].kind, "done");
  assert.equal(odd[1].answer, false);
  assert.equal(odd[1].reason, "oddTotal");
});

test("200 randomized inputs match brute force and keep steps consistent", () => {
  let seed = 123456789;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  const randomInteger = (min, max) => min + Math.floor(random() * (max - min + 1));

  for (let round = 0; round < 200; round += 1) {
    const count = randomInteger(core.MIN_VALUES, core.MAX_VALUES);
    const values = Array.from({ length: count }, () => randomInteger(core.MIN_VALUE, core.MAX_VALUE));
    const table = core.computeTable(values);
    const steps = core.buildPartitionSteps(values);
    const expected = table.total % 2 === 0 ? bruteForce(values, table.target) : false;

    assert.equal(steps.length, table.total % 2 === 0 ? values.length + 2 : 2);
    assert.equal(steps.at(-1).answer, expected);
    if (table.total % 2 === 0) {
      assert.equal(steps.at(-1).targetReachable, table.rows[table.rows.length - 1][table.target]);
    } else {
      assert.equal(steps.at(-1).reason, "oddTotal");
      assert.equal(steps.at(-1).targetReachable, table.rows[table.rows.length - 1][table.target]);
    }

    if (expected) {
      assert.ok(steps.at(-1).subsetIndices);
      assert.equal(subsetSum(values, steps.at(-1).subsetIndices), table.target);
      assert.equal(subsetSum(values, steps.at(-1).complementIndices), table.target);
    } else {
      assert.equal(steps.at(-1).subsetIndices, null);
    }

    if (table.total % 2 === 0) {
      for (let index = 0; index < values.length; index += 1) {
        const step = steps[index + 1];
        assert.deepEqual(step.before, sumsUpTo(table.rows[index], table.target));
        assert.deepEqual(step.after, sumsUpTo(table.rows[index + 1], table.target));
        assert.deepEqual(step.newSums, step.after.filter((sum) => !step.before.includes(sum)));
        assert.equal(step.targetReachable, table.rows[index + 1][table.target]);
      }
    }
  }
});

test("buildFocusView projects the before/after columns for an item step", () => {
  const values = [3, 5, 6, 7, 9];
  const table = core.computeTable(values);
  const steps = core.buildPartitionSteps(values);
  const step = steps[4]; // item index 3 (value 7)
  const focus = core.buildFocusView(table, step, values);
  assert.ok(focus);
  assert.equal(focus.target, 15);
  assert.equal(focus.columns.length, 2);

  const [before, after] = focus.columns;
  assert.equal(before.index, 2);
  assert.equal(before.value, 6);
  assert.equal(after.index, 3);
  assert.equal(after.value, 7);
  assert.equal(before.reachable.length, 16);
  assert.equal(after.reachable.length, 16);
  for (let sum = 0; sum <= 15; sum += 1) {
    assert.equal(before.reachable[sum], table.rows[3][sum]);
    assert.equal(after.reachable[sum], table.rows[4][sum]);
  }
  assert.equal(before.reachable[15], false);
  assert.equal(after.reachable[15], true);
  assert.ok(step.newSums.includes(15));
  for (const sum of step.newSums) {
    assert.equal(after.reachable[sum], true);
    assert.equal(before.reachable[sum], false);
  }
  assert.equal(focus.newSums, step.newSums);

  const first = core.buildFocusView(table, steps[1], values);
  assert.ok(first);
  assert.equal(first.columns.length, 1);
  assert.equal(first.columns[0].index, 0);
  assert.equal(first.columns[0].value, 3);
  assert.deepEqual(first.columns[0].reachable, table.rows[1]);

  assert.equal(core.buildFocusView(table, steps[0], values), null);
  assert.equal(core.buildFocusView(table, steps.at(-1), values), null);

  const sparse = [11, 2, 3, 4, 5, 6, 7, 8];
  const sparseTable = core.computeTable(sparse);
  const sparseSteps = core.buildPartitionSteps(sparse);
  const sparseFocus = core.buildFocusView(sparseTable, sparseSteps[5], sparse); // item index 4, value 5, 7 new sums
  assert.ok(sparseFocus);
  assert.equal(sparseFocus.columns.length, 2);
  assert.equal(sparseFocus.columns[0].index, 3);
  assert.equal(sparseFocus.columns[0].value, 4);
  assert.equal(sparseFocus.columns[1].index, 4);
  assert.equal(sparseFocus.columns[1].value, 5);
  assert.equal(sparseFocus.newSums.length, 7);
  for (const sum of sparseFocus.newSums) {
    assert.equal(sparseFocus.columns[1].reachable[sum], true);
    assert.equal(sparseFocus.columns[0].reachable[sum], false);
  }
});

test("generateRandomValues returns even totals inside the configured bounds", () => {
  let seed = 987654321;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  const randomInteger = (min, max) => min + Math.floor(random() * (max - min + 1));

  for (let round = 0; round < 300; round += 1) {
    const count = randomInteger(core.MIN_VALUES, core.MAX_VALUES);
    const maxValue = randomInteger(2, core.MAX_VALUE);
    const values = core.generateRandomValues(count, maxValue, random);
    assert.equal(values.length, count);
    assert.ok(values.every((value) => value >= core.MIN_VALUE && value <= maxValue));
    assert.equal(values.reduce((sum, value) => sum + value, 0) % 2, 0);
  }

  assert.throws(() => core.generateRandomValues(3, 1, random), RangeError);
});