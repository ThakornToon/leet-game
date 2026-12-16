export const MIN_DEPTH = 2;
export const MAX_DEPTH = 3;

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function generateRandomTree(depth = 3) {
  const safeDepth = Math.max(MIN_DEPTH, Math.min(MAX_DEPTH, depth));
  const size = 2 ** safeDepth - 1;
  const arr = Array(size).fill(null);
  arr[0] = randomInt(1, 9);

  for (let i = 1; i < size; i += 1) {
    const parent = Math.floor((i - 1) / 2);
    if (arr[parent] === null) continue;
    const prob = i < 3 ? 0.82 : 0.6;
    if (Math.random() < prob) {
      arr[i] = randomInt(1, 9);
    }
  }
  return arr;
}

export function toLevels(arr, depth) {
  const levels = [];
  for (let d = 0; d < depth; d += 1) {
    const start = 2 ** d - 1;
    const end = 2 ** (d + 1) - 1;
    levels.push(arr.slice(start, end));
  }
  return levels;
}

export function buildMergeSteps(treeA, treeB) {
  const size = Math.max(treeA.length, treeB.length);
  const merged = Array(size).fill(null);
  const order = [];

  function walk(i) {
    if (i >= size) return;
    const a = treeA[i] ?? null;
    const b = treeB[i] ?? null;
    if (a === null && b === null) return;

    const sum = (a ?? 0) + (b ?? 0);
    merged[i] = sum;
    order.push({
      index: i,
      a,
      b,
      result: sum,
      mode: a !== null && b !== null ? "both" : a !== null ? "leftOnly" : "rightOnly",
      mergedSnapshot: [...merged],
    });
    walk(2 * i + 1);
    walk(2 * i + 2);
  }

  walk(0);

  const steps = [
    {
      kind: "intro",
      index: -1,
      a: null,
      b: null,
      result: null,
      mode: null,
      mergedSnapshot: Array(size).fill(null),
    },
    ...order.map((ev, idx) => ({
      ...ev,
      kind: idx === order.length - 1 ? "done" : "merge",
    })),
  ];

  return steps;
}

export function randomizeTrees(depth = 3) {
  return {
    depth,
    treeA: generateRandomTree(depth),
    treeB: generateRandomTree(depth),
  };
}
