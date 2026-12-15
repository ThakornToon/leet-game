export const MIN_STICKS = 4;
export const MAX_STICKS = 12;
export const MIN_SIDE = 8;
export const MAX_SIDE = 60;

export function sumOf(lengths) {
  return lengths.reduce((sum, length) => sum + length, 0);
}

export function analyze(lengths) {
  const total = sumOf(lengths);
  if (lengths.length === 0) return { total: 0, target: null, solvable: false, reason: "empty" };
  if (total % 4 !== 0) return { total, target: null, solvable: false, reason: "sum" };
  const target = total / 4;
  if (lengths.some((length) => length > target)) return { total, target, solvable: false, reason: "tooLong" };
  return { total, target, solvable: canFormSquare(lengths), reason: null };
}

export function canFormSquare(lengths) {
  return solveSquare(lengths) !== null;
}

export function solveSquare(lengths) {
  const total = sumOf(lengths);
  if (lengths.length === 0 || total % 4 !== 0) return null;
  const target = total / 4;
  const sticks = lengths.slice().sort((a, b) => b - a);
  if (sticks[0] > target) return null;
  const sides = [0, 0, 0, 0];
  const groups = [[], [], [], []];

  function place(index) {
    if (index === sticks.length) return true;
    const stick = sticks[index];
    for (let side = 0; side < 4; side += 1) {
      if (sides[side] + stick > target) continue;
      if (side > 0 && sides[side] === sides[side - 1]) continue;
      sides[side] += stick;
      groups[side].push(stick);
      if (place(index + 1)) return true;
      groups[side].pop();
      sides[side] -= stick;
      if (sides[side] === 0) break;
    }
    return false;
  }

  return place(0) ? groups.map((group) => group.slice()) : null;
}

function randomInteger(minimum, maximum, random) {
  const sample = random();
  if (!Number.isFinite(sample) || sample < 0 || sample >= 1) {
    throw new RangeError("random must return a number from 0 inclusive to 1 exclusive");
  }
  return Math.floor(sample * (maximum - minimum + 1)) + minimum;
}

function shuffle(items, random) {
  const copy = items.slice();
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = randomInteger(0, index, random);
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy;
}

function splitIntoParts(total, parts, random) {
  if (parts === 1) return [total];
  const cuts = new Set();
  while (cuts.size < parts - 1) cuts.add(randomInteger(1, total - 1, random));
  const points = [0, ...Array.from(cuts).sort((a, b) => a - b), total];
  return points.slice(1).map((value, index) => value - points[index]);
}

function finish(lengths) {
  const analysis = analyze(lengths);
  return {
    lengths,
    total: analysis.total,
    target: analysis.target,
    solvable: analysis.solvable,
    reason: analysis.reason,
  };
}

export function generateInstance({
  stickCount = 8,
  sideLength = 24,
  mode = "solvable",
  random = Math.random,
} = {}) {
  if (typeof random !== "function") throw new TypeError("random must be a function");
  if (!["solvable", "unsolvable"].includes(mode)) {
    throw new TypeError("mode must be 'solvable' or 'unsolvable'");
  }
  const count = Math.min(MAX_STICKS, Math.max(MIN_STICKS, Math.round(stickCount)));
  const side = Math.min(MAX_SIDE, Math.max(MIN_SIDE, Math.round(sideLength)));

  if (mode === "unsolvable") {
    let hardCase = null;
    for (let attempt = 0; attempt < 200; attempt += 1) {
      const lengths = Array.from({ length: count }, () => randomInteger(1, side, random));
      if (canFormSquare(lengths)) continue;
      const analysis = analyze(lengths);
      if (analysis.reason !== "search") return finish(lengths);
      hardCase ??= finish(lengths);
    }
    if (hardCase) return hardCase;
    // Guaranteed failure: one stick is longer than the side, while the total stays divisible by four.
    const longest = side + Math.max(1, Math.floor(side / 3));
    const restSum = 3 * side - (longest - side);
    const rest = splitIntoParts(restSum, count - 1, random);
    return finish(shuffle([longest, ...rest], random));
  }

  // Solvable by construction: split each of four equal sides into random pieces, then shuffle.
  const counts = [1, 1, 1, 1];
  let remaining = count - 4;
  while (remaining > 0) {
    counts[randomInteger(0, 3, random)] += 1;
    remaining -= 1;
  }
  const lengths = counts.flatMap((parts) => splitIntoParts(side, parts, random));
  return finish(shuffle(lengths, random));
}

export function randomizeMatchsticks({
  stickCountLimit = MAX_STICKS,
  sideLengthLimit = MAX_SIDE,
  mode = "mixed",
  random = Math.random,
} = {}) {
  if (typeof random !== "function") throw new TypeError("random must be a function");
  if (!Number.isInteger(stickCountLimit) || stickCountLimit < MIN_STICKS || stickCountLimit > MAX_STICKS) {
    throw new TypeError(`stickCountLimit must be an integer from ${MIN_STICKS} to ${MAX_STICKS}`);
  }
  if (!Number.isInteger(sideLengthLimit) || sideLengthLimit < MIN_SIDE || sideLengthLimit > MAX_SIDE) {
    throw new TypeError(`sideLengthLimit must be an integer from ${MIN_SIDE} to ${MAX_SIDE}`);
  }
  if (!["solvable", "unsolvable", "mixed"].includes(mode)) {
    throw new TypeError("mode must be 'solvable', 'unsolvable', or 'mixed'");
  }
  const stickCount = randomInteger(MIN_STICKS, Math.min(stickCountLimit, MAX_STICKS), random);
  const sideLength = randomInteger(MIN_SIDE, Math.min(sideLengthLimit, MAX_SIDE), random);
  const nextMode =
    mode === "unsolvable"
      ? "unsolvable"
      : mode === "solvable"
        ? "solvable"
        : random() < 0.75
          ? "solvable"
          : "unsolvable";
  const instance = generateInstance({ stickCount, sideLength, mode: nextMode, random });
  return { ...instance, stickCount, sideLength, mode: nextMode };
}

export function buildTrace(lengths, budget = 600) {
  const analysis = analyze(lengths);
  const ordered = lengths.slice().sort((a, b) => b - a);
  const steps = [{ kind: "intro", total: analysis.total, target: analysis.target, count: lengths.length }];

  if (analysis.reason === "empty" || analysis.reason === "sum") {
    steps.push({ kind: "impossible", reason: analysis.reason, total: analysis.total, stack: [] });
    return { steps, ...analysis, ordered, solvable: false, truncated: false };
  }

  steps.push({ kind: "sorted", ordered, target: analysis.target });

  if (analysis.reason === "tooLong") {
    steps.push({ kind: "impossible", reason: "tooLong", longest: ordered[0], target: analysis.target, stack: [] });
    return { steps, ...analysis, ordered, solvable: false, truncated: false };
  }

  const target = analysis.target;
  const sides = [0, 0, 0, 0];
  const groups = [[], [], [], []];
  const assignments = new Array(ordered.length).fill(-1);
  const stack = [];
  const snapshotStack = () => stack.map((frame) => ({ ...frame }));
  let truncated = false;

  const place = (index) => {
    if (truncated) return false;
    if (index === ordered.length) {
      steps.push({
        kind: "done",
        groups: groups.map((group) => group.slice()),
        sides: sides.slice(),
        assignments: assignments.slice(),
        stack: snapshotStack(),
        target,
      });
      return true;
    }
    const stick = ordered[index];
    for (let side = 0; side < 4; side += 1) {
      if (truncated) return false;
      if (sides[side] + stick > target) continue;
      if (side > 0 && sides[side] === sides[side - 1]) continue;
      const before = sides[side];
      sides[side] += stick;
      groups[side].push(stick);
      assignments[index] = side;
      stack.push({ stickIndex: index, stick, sideIndex: side });
      steps.push({
        kind: "place",
        stickIndex: index,
        stick,
        sideIndex: side,
        before,
        remaining: target - sides[side],
        sides: sides.slice(),
        groups: groups.map((group) => group.slice()),
        assignments: assignments.slice(),
        stack: snapshotStack(),
      });
      if (place(index + 1)) return true;
      groups[side].pop();
      sides[side] -= stick;
      assignments[index] = -1;
      stack.pop();
      steps.push({
        kind: "backtrack",
        stickIndex: index,
        stick,
        sideIndex: side,
        sides: sides.slice(),
        groups: groups.map((group) => group.slice()),
        assignments: assignments.slice(),
        stack: snapshotStack(),
      });
      if (sides[side] === 0) break;
      if (steps.length >= budget) {
        truncated = true;
        return false;
      }
    }
    if (!truncated) {
      steps.push({
        kind: "deadEnd",
        stickIndex: index,
        stick,
        sides: sides.slice(),
        groups: groups.map((group) => group.slice()),
        assignments: assignments.slice(),
        stack: snapshotStack(),
      });
    }
    return false;
  };

  const solved = place(0);
  if (truncated) steps.push({ kind: "truncated", stack: snapshotStack() });
  else if (!solved) steps.push({ kind: "impossible", reason: "search", target, stack: [] });
  return { steps, ...analysis, ordered, solvable: solved, truncated };
}