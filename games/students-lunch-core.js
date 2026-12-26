export const LIMITS = Object.freeze({ minN: 1, maxN: 12, minType: 0, maxType: 1 });
export const DEFAULT_N = 6;
export const DEFAULT_STUDENTS = Object.freeze([1, 1, 1, 0, 0, 1]);
export const DEFAULT_SANDWICHES = Object.freeze([1, 0, 0, 0, 1, 1]);

export function normalizeBoard(n, students, sandwiches) {
  if (!Number.isInteger(n) || n < LIMITS.minN || n > LIMITS.maxN) {
    throw new RangeError(`n must be an integer between ${LIMITS.minN} and ${LIMITS.maxN}`);
  }
  if (!Array.isArray(students) || students.length !== n) {
    throw new RangeError(`students must contain exactly ${n} values`);
  }
  if (!Array.isArray(sandwiches) || sandwiches.length !== n) {
    throw new RangeError(`sandwiches must contain exactly ${n} values`);
  }
  for (const values of [students, sandwiches]) {
    for (const value of values) {
      if (!Number.isInteger(value) || value < LIMITS.minType || value > LIMITS.maxType) {
        throw new RangeError(`every value must be 0 or 1`);
      }
    }
  }
  return { n, students: [...students], sandwiches: [...sandwiches] };
}

export function randomBoard(rng = Math.random, maxN = LIMITS.maxN) {
  const hiN = Math.max(LIMITS.minN, Math.min(maxN, LIMITS.maxN));
  const n = LIMITS.minN + Math.floor(rng() * (hiN - LIMITS.minN + 1));
  const pick = () => (rng() < 0.5 ? 0 : 1);
  return {
    n,
    students: Array.from({ length: n }, pick),
    sandwiches: Array.from({ length: n }, pick),
  };
}

export function buildSteps(board) {
  const { n, students, sandwiches } = normalizeBoard(board.n, board.students, board.sandwiches);
  const counts = [0, 0];
  for (const value of students) counts[value] += 1;

  const queue = students.map((value, index) => ({ index, value }));
  const servedIndices = [];
  const servedStudentIndices = [];
  let blockingIndex = null;
  let blockingType = null;
  const steps = [];

  steps.push({
    kind: "intro",
    n,
    students,
    sandwiches,
    counts: [...counts],
    served: 0,
    unable: 0,
    blockingIndex: null,
    blockingType: null,
    queue: queue.map((entry) => entry.index),
    front: queue[0]?.index ?? null,
    frontValue: queue[0]?.value ?? null,
    matched: null,
    matchedPosition: -1,
    nextQueue: queue.map((entry) => entry.index),
    servedStudentIndices: [],
    countsBefore: [...counts],
    countsAfter: [...counts],
    servedBefore: 0,
    servedAfter: 0,
    blocked: false,
    remaining: n,
    index: null,
    top: null,
  });

  let sandwichIndex = 0;
  while (sandwichIndex < n && queue.length > 0) {
    const top = sandwiches[sandwichIndex];
    const countsBefore = [...counts];
    const servedBefore = servedIndices.length;

    if (counts[top] === 0) {
      steps.push({
        kind: "blocked",
        n,
        index: sandwichIndex,
        top,
        queue: queue.map((entry) => entry.index),
        front: queue[0]?.index ?? null,
        frontValue: queue[0]?.value ?? null,
        matched: null,
        matchedPosition: -1,
        nextQueue: queue.map((entry) => entry.index),
        servedStudentIndices: [...servedStudentIndices],
        countsBefore,
        countsAfter: [...counts],
        servedBefore,
        servedAfter: servedIndices.length,
        blocked: true,
        remaining: counts[0] + counts[1],
      });
      blockingIndex = sandwichIndex;
      blockingType = top;
      break;
    }

    while (queue[0].value !== top) {
      const front = queue[0];
      const nextQueue = [...queue.slice(1), front];
      steps.push({
        kind: "rotate",
        n,
        index: sandwichIndex,
        top,
        queue: queue.map((entry) => entry.index),
        front: front.index,
        frontValue: front.value,
        matched: null,
        matchedPosition: -1,
        nextQueue: nextQueue.map((entry) => entry.index),
        servedStudentIndices: [...servedStudentIndices],
        countsBefore,
        countsAfter: [...counts],
        servedBefore,
        servedAfter: servedIndices.length,
        blocked: false,
        remaining: counts[0] + counts[1],
      });
      queue.length = 0;
      queue.push(...nextQueue.map((entry) => ({ index: entry.index, value: students[entry.index] })));
    }

    const front = queue[0];
    const nextQueue = queue.slice(1);
    counts[top] -= 1;
    servedIndices.push(sandwichIndex);
    servedStudentIndices.push(front.index);
    steps.push({
      kind: "sandwich",
      n,
      index: sandwichIndex,
      top,
      queue: queue.map((entry) => entry.index),
      front: front.index,
      frontValue: front.value,
      matched: front.index,
      matchedPosition: 0,
      nextQueue: nextQueue.map((entry) => entry.index),
      servedStudentIndices: [...servedStudentIndices],
      countsBefore,
      countsAfter: [...counts],
      servedBefore,
      servedAfter: servedIndices.length,
      blocked: false,
      remaining: counts[0] + counts[1],
    });
    queue.length = 0;
    queue.push(...nextQueue.map((entry) => ({ index: entry.index, value: students[entry.index] })));
    sandwichIndex += 1;
  }

  const served = servedIndices.length;
  const unable = n - served;
  steps.push({
    kind: "done",
    n,
    students,
    sandwiches,
    counts: [...counts],
    served,
    unable,
    blockingIndex,
    blockingType,
    servedIndices,
    servedStudentIndices,
    queue: queue.map((entry) => entry.index),
    front: queue[0]?.index ?? null,
    frontValue: queue[0]?.value ?? null,
    pathTypes: servedIndices.map((index) => sandwiches[index]),
    allServed: blockingIndex === null,
    cellCount: n,
    countsBefore: [...counts],
    countsAfter: [...counts],
    servedBefore: served,
    servedAfter: served,
    blocked: false,
    remaining: unable,
    index: null,
    top: null,
  });

  return {
    n,
    students,
    sandwiches,
    counts: [...counts],
    served,
    unable,
    blockingIndex,
    blockingType,
    servedIndices,
    servedStudentIndices,
    queue: queue.map((entry) => entry.index),
    front: queue[0]?.index ?? null,
    frontValue: queue[0]?.value ?? null,
    pathTypes: servedIndices.map((index) => sandwiches[index]),
    allServed: blockingIndex === null,
    steps,
    answer: unable,
    cellCount: n,
  };
}

export function parseInteger(raw) {
  const text = String(raw ?? "").trim().replace(/\u2212/g, "-");
  if (text === "") return { ok: false, code: "empty" };
  if (!/^[+-]?\d+$/.test(text)) return { ok: false, code: "integer" };
  const value = Number(text);
  if (!Number.isFinite(value) || value < 0 || value > 1000000) return { ok: false, code: "range" };
  return { ok: true, value };
}