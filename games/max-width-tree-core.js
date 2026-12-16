export const MIN_DEPTH = 2;
export const MAX_DEPTH = 4;

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function generateTreeForWidth(depth = 3) {
  const safeDepth = Math.max(MIN_DEPTH, Math.min(MAX_DEPTH, depth));
  const size = 2 ** safeDepth - 1;
  const arr = Array(size).fill(null);
  arr[0] = 1;

  for (let i = 1; i < size; i += 1) {
    const parent = Math.floor((i - 1) / 2);
    if (arr[parent] === null) continue;
    const prob = i < 3 ? 0.9 : 0.58;
    if (Math.random() < prob) {
      arr[i] = randomInt(1, 19);
    }
  }
  return arr;
}

export function buildMaxWidthSteps(arr, depth) {
  const levels = [];
  for (let d = 0; d < depth; d += 1) {
    const start = 2 ** d - 1;
    const end = 2 ** (d + 1) - 1;
    const slice = arr.slice(start, end);
    if (slice.some((v) => v !== null)) levels.push(slice);
  }

  let best = 0;
  const steps = [
    {
      kind: "intro",
      levelIndex: -1,
      firstPos: null,
      lastPos: null,
      width: 0,
      maxWidth: 0,
    },
  ];

  levels.forEach((row, idx) => {
    let firstPos = -1;
    let lastPos = -1;
    row.forEach((val, pos) => {
      if (val !== null) {
        if (firstPos === -1) firstPos = pos;
        lastPos = pos;
      }
    });
    const width = firstPos === -1 ? 0 : lastPos - firstPos + 1;
    best = Math.max(best, width);

    steps.push({
      kind: idx === levels.length - 1 ? "done" : "level",
      levelIndex: idx,
      firstPos,
      lastPos,
      width,
      maxWidth: best,
    });
  });

  return { levels, steps };
}
