export const MIN_STONES = 2;
export const MAX_STONES = 12;
export const MAX_POSITION = 2000;
export const MIN_RANDOM_GAP = 1;
export const MAX_RANDOM_GAP = 8;

export function parseStonePositions(raw) {
  const tokens = String(raw).split(",").map((token) => token.trim());
  if (tokens.length < MIN_STONES || tokens.length > MAX_STONES || tokens.some((token) => !/^\d+$/.test(token))) {
    throw new Error("invalid-stones");
  }
  const stones = tokens.map(Number);
  if (stones[0] !== 0 || stones.some((position, index) => {
    const previous = index === 0 ? -1 : stones[index - 1];
    return position <= previous || position > MAX_POSITION;
  })) {
    throw new Error("invalid-stones");
  }
  return stones;
}

export function generateRandomStones(count, maxGap, rng = Math.random) {
  if (!Number.isInteger(count) || count < MIN_STONES || count > MAX_STONES
    || !Number.isInteger(maxGap) || maxGap < MIN_RANDOM_GAP || maxGap > MAX_RANDOM_GAP) {
    throw new Error("invalid-random-parameters");
  }
  const stones = [0, 1];
  while (stones.length < count) {
    const gap = Math.floor(rng() * maxGap) + 1;
    stones.push(stones.at(-1) + gap);
  }
  return stones.slice(0, count);
}

export function buildFrogJumpSteps(stones) {
  const positionToIndex = new Map(stones.map((position, index) => [position, index]));
  const queue = [{ index: 0, k: 0, path: [0] }];
  const seen = new Set(["0,0"]);
  let attempts = 0;

  const snapshot = (overrides) => ({
    fromIndex: 0,
    fromK: 0,
    frogIndex: 0,
    candidates: [1],
    candidateOffset: null,
    nextK: null,
    targetIndex: null,
    targetPosition: null,
    path: [0],
    reachedIndices: [0],
    knownStates: [{ index: 0, k: 0 }],
    queue: [{ index: 0, k: 0 }],
    attempts,
    answer: null,
    successPath: [],
    ...overrides,
  });

  const steps = [snapshot({ kind: "intro", outcome: "intro" })];
  let lastStep = steps[0];

  while (queue.length > 0) {
    const current = queue.shift();
    const candidates = current.k === 0 ? [1] : [current.k - 1, current.k, current.k + 1];

    for (const nextK of candidates) {
      attempts += 1;
      const targetPosition = stones[current.index] + nextK;
      let targetIndex = positionToIndex.get(targetPosition) ?? null;
      let outcome = "landed";
      let frogIndex = current.index;
      let path = [...current.path];

      if (nextK <= 0) {
        outcome = "nonpositive";
        targetIndex = null;
      } else if (targetIndex === null) {
        outcome = "water";
      } else {
        frogIndex = targetIndex;
        path.push(targetIndex);
        const key = `${targetIndex},${nextK}`;
        if (seen.has(key)) {
          outcome = "duplicate";
        } else {
          seen.add(key);
          if (targetIndex === stones.length - 1) {
            outcome = "finish";
          } else {
            queue.push({ index: targetIndex, k: nextK, path: [...path] });
          }
        }
      }

      const step = snapshot({
        kind: "jump",
        outcome,
        fromIndex: current.index,
        fromK: current.k,
        frogIndex,
        candidates: [...candidates],
        candidateOffset: current.k === 0 ? null : nextK - current.k,
        nextK,
        targetIndex,
        targetPosition,
        path,
        reachedIndices: [...new Set([...seen].map((key) => Number(key.split(",")[0])))].sort((a, b) => a - b),
        knownStates: [...seen].map((key) => {
          const [index, k] = key.split(",").map(Number);
          return { index, k };
        }),
        queue: queue.map(({ index, k }) => ({ index, k })),
      });
      steps.push(step);
      lastStep = step;

      if (outcome === "finish") {
        steps.push({
          ...step,
          kind: "done",
          outcome: "done-success",
          answer: true,
          successPath: [...path],
          queue: [],
        });
        return steps;
      }
    }
  }

  steps.push({
    ...lastStep,
    kind: "done",
    outcome: "done-failure",
    answer: false,
    successPath: [],
    queue: [],
  });
  return steps;
}
