import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const source = await readFile(new URL("../games/sum-left-leaves-core.js", import.meta.url), "utf8");
const core = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);

function fixedNodes() {
  return [
    { id: 0, value: 3, left: 1, right: 2, parent: null, depth: 0, side: null },
    { id: 1, value: 9, left: null, right: null, parent: 0, depth: 1, side: "left" },
    { id: 2, value: 20, left: 3, right: 4, parent: 0, depth: 1, side: "right" },
    { id: 3, value: 15, left: null, right: null, parent: 2, depth: 2, side: "left" },
    { id: 4, value: 7, left: null, right: null, parent: 2, depth: 2, side: "right" },
  ];
}

function independentSum(nodes) {
  let total = 0;
  const walk = (id) => {
    const node = nodes[id];
    if (!node) return;
    if (!node.left && !node.right && node.side === "left") total += node.value;
    walk(node.left);
    walk(node.right);
  };
  walk(0);
  return total;
}

function seededRng(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 2 ** 32;
  };
}

test("buildSteps walks preorder and accumulates only left leaves", () => {
  const tree = core.analyzeTree(fixedNodes(), 0);
  const steps = core.buildSteps(tree);

  assert.equal(steps.length, 7);
  assert.deepEqual(steps.map((step) => step.kind), ["intro", "visit", "visit", "visit", "visit", "visit", "done"]);
  assert.deepEqual(steps.slice(1, -1).map((step) => step.current), [0, 1, 2, 3, 4]);
  assert.deepEqual(steps.slice(1, -1).map((step) => step.sum), [0, 9, 9, 24, 24]);
  assert.deepEqual(steps.slice(1, -1).map((step) => step.counted), [[], [1], [1], [1, 3], [1, 3]]);
  assert.deepEqual(steps.at(-1), {
    kind: "done",
    current: null,
    visited: [0, 1, 2, 3, 4],
    path: [],
    sum: 24,
    counted: [1, 3],
    next: null,
    nextKind: "done",
    added: 0,
    beforeSum: 24,
    isLeftLeaf: false,
  });

  assert.equal(steps[1].next, 1);
  assert.equal(steps[1].nextKind, "left");
  assert.equal(steps[2].next, 2);
  assert.equal(steps[2].nextKind, "backtrack");
  assert.equal(steps[3].next, 3);
  assert.equal(steps[3].nextKind, "left");
  assert.equal(steps[4].next, 4);
  assert.equal(steps[4].nextKind, "backtrack");
  assert.equal(steps[5].next, null);
  assert.equal(steps[5].nextKind, "done");
});

test("createTree generates a valid unique-valued tree with at least one left leaf", () => {
  for (const [count, maxValue] of [[3, 12], [12, 99]]) {
    const tree = core.createTree(count, maxValue, seededRng(17 + count));
    assert.equal(tree.nodes.length, count);
    assert.equal(tree.rootId, 0);
    assert.equal(tree.preorder.length, count);
    assert.equal(new Set(tree.nodes.map((node) => node.value)).size, count);
    assert.ok(tree.nodes.every((node) => node.value >= 1 && node.value <= maxValue));
    assert.equal(tree.leftLeaves.length > 0, true);
    assert.deepEqual(tree.leftLeaves, tree.leftLeaves.filter((id) => {
      const node = tree.nodes[id];
      return node.side === "left" && node.left === null && node.right === null;
    }));
    assert.equal(tree.totalSum, independentSum(tree.nodes));
  }

  for (const [count, maxValue] of [[2, 12], [13, 99], [12, 11], [3, 11], [3.5, 20], [3, 20.5]]) {
    assert.throws(() => core.createTree(count, maxValue, seededRng(1)));
  }
});

test("every non-root node carries a left/right side and the root is unside", () => {
  const rng = seededRng(909);
  for (let round = 0; round < 100; round += 1) {
    const count = 3 + Math.floor(rng() * 10);
    const maxValue = 12 + Math.floor(rng() * 88);
    const tree = core.createTree(count, maxValue, rng);
    assert.equal(tree.nodes[tree.rootId].side, null);
    for (const node of tree.nodes) {
      if (node.id === tree.rootId) continue;
      assert.ok(node.side === "left" || node.side === "right", `node ${node.id} side`);
      assert.equal(tree.nodes[node.parent][node.side], node.id, `parent link for ${node.id}`);
    }
    const expectedSum = tree.leftLeaves.reduce((sum, id) => sum + tree.nodes[id].value, 0);
    assert.equal(tree.totalSum, expectedSum);
    for (const id of tree.rightLeaves) assert.notEqual(tree.nodes[id].side, "left");
  }
});

test("100 randomized trees have consistent steps and sums", () => {
  const rng = seededRng(404);
  for (let round = 0; round < 100; round += 1) {
    const count = 3 + Math.floor(rng() * 10);
    const maxValue = 12 + Math.floor(rng() * 88);
    const tree = core.createTree(count, maxValue, rng);
    const steps = core.buildSteps(tree);

    assert.equal(steps.length, count + 2);
    assert.equal(steps[0].kind, "intro");
    assert.equal(steps[0].current, 0);
    assert.deepEqual(steps[0].path, [0]);
    assert.equal(steps[0].sum, 0);
    assert.equal(steps.at(-1).kind, "done");
    assert.equal(steps.at(-1).sum, tree.totalSum);
    assert.equal(steps.at(-1).sum, independentSum(tree.nodes));
    assert.deepEqual(steps.at(-1).counted, tree.leftLeaves);
    assert.equal(steps.at(-1).visited.length, count);

    let running = 0;
    for (let index = 0; index < count; index += 1) {
      const step = steps[index + 1];
      const node = tree.nodes[step.current];
      assert.equal(step.current, tree.preorder[index]);
      assert.deepEqual(step.visited, tree.preorder.slice(0, index + 1));
      assert.deepEqual(step.path, (() => {
        const path = [];
        let cursor = step.current;
        while (cursor !== null) {
          path.unshift(cursor);
          cursor = tree.nodes[cursor].parent;
        }
        return path;
      })());
      const isLeftLeaf = node.side === "left" && node.left === null && node.right === null;
      if (isLeftLeaf) running += node.value;
      assert.equal(step.sum, running);
      assert.deepEqual(step.counted, tree.leftLeaves.filter((id) => tree.preorder.indexOf(id) <= index));
      assert.equal(step.added, isLeftLeaf ? node.value : 0);
      assert.equal(step.beforeSum, running - step.added);
      const next = tree.preorder[index + 1] ?? null;
      assert.equal(step.next, next);
      if (next === null) {
        assert.equal(step.nextKind, "done");
      } else {
        const parent = tree.nodes[next].parent;
        assert.equal(step.nextKind, parent === step.current && tree.nodes[next].side === "left" ? "left" : parent === step.current && tree.nodes[next].side === "right" ? "right" : "backtrack");
      }
    }
  }
});