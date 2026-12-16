export const MIN_DEPTH = 2;
export const MAX_DEPTH = 4;

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function generateBinaryTree(depth = 3) {
  const safeDepth = Math.max(MIN_DEPTH, Math.min(MAX_DEPTH, depth));
  const size = 2 ** safeDepth - 1;
  const arr = Array(size).fill(null);
  arr[0] = randomInt(1, 20);

  for (let i = 1; i < size; i += 1) {
    const parent = Math.floor((i - 1) / 2);
    if (arr[parent] === null) continue;
    const prob = i < 3 ? 0.88 : 0.62;
    if (Math.random() < prob) {
      arr[i] = randomInt(1, 20);
    }
  }
  return arr;
}

export function toLevels(arr, depth) {
  const levels = [];
  for (let d = 0; d < depth; d += 1) {
    const start = 2 ** d - 1;
    const end = 2 ** (d + 1) - 1;
    const slice = arr.slice(start, end);
    if (slice.some((v) => v !== null)) levels.push(slice);
  }
  return levels;
}

export function buildLevelAverageSteps(arr, depth) {
  const levels = toLevels(arr, depth);
  const averages = [];

  const steps = [
    {
      kind: "intro",
      levelIndex: -1,
      values: [],
      sum: 0,
      count: 0,
      average: null,
      averages: [],
    },
  ];

  levels.forEach((row, idx) => {
    const values = row.filter((v) => v !== null);
    const sum = values.reduce((a, b) => a + b, 0);
    const count = values.length;
    const average = Number((sum / count).toFixed(2));
    averages.push(average);

    steps.push({
      kind: idx === levels.length - 1 ? "done" : "level",
      levelIndex: idx,
      values,
      sum,
      count,
      average,
      averages: [...averages],
    });
  });

  return { levels, steps };
}
