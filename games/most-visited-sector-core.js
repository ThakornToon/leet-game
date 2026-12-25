export const MIN_N = 2;
export const MAX_N = 12;
export const MIN_ROUNDS = 2;
export const MAX_ROUNDS = 8;
export const DEFAULT_N = 5;
export const DEFAULT_ROUNDS = Object.freeze([2, 4, 1, 3]);

function randomInt(minimum, maximum, rng) {
  return Math.floor(rng() * (maximum - minimum + 1)) + minimum;
}

function clamp(value, fallback, minimum, maximum) {
  const parsed = Math.trunc(Number(value));
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(maximum, Math.max(minimum, parsed));
}

export function normalizeBoard(n, rounds) {
  const size = Number(n);
  if (!Number.isInteger(size) || size < MIN_N || size > MAX_N) {
    throw new RangeError(`n must be an integer between ${MIN_N} and ${MAX_N}`);
  }
  if (!Array.isArray(rounds) || rounds.length < MIN_ROUNDS || rounds.length > MAX_ROUNDS) {
    throw new RangeError(`rounds must contain between ${MIN_ROUNDS} and ${MAX_ROUNDS} entries`);
  }
  const clean = rounds.map((raw) => Number(raw));
  for (const value of clean) {
    if (!Number.isInteger(value) || value < 1 || value > size) {
      throw new RangeError(`every round must be an integer between 1 and ${size}`);
    }
  }
  return { n: size, rounds: clean };
}

/** Clockwise path from `from` to `to`, inclusive of both endpoints. */
export function clockwisePath(n, from, to) {
  const path = [from];
  let current = from;
  while (current !== to) {
    current = current % n + 1;
    path.push(current);
  }
  return path;
}

/** Sectors on the clockwise path from start to end, inclusive (already sorted). */
export function rangeSectors(n, start, end) {
  if (start <= end) {
    return Array.from({ length: end - start + 1 }, (_, index) => start + index);
  }
  return [
    ...Array.from({ length: end }, (_, index) => index + 1),
    ...Array.from({ length: n - start + 1 }, (_, index) => start + index),
  ];
}

function leaders(counts, size) {
  const max = Math.max(...counts.slice(1));
  const result = [];
  for (let sector = 1; sector <= size; sector += 1) {
    if (counts[sector] === max) result.push(sector);
  }
  return { max, result };
}

function pathLength(size, seq) {
  let total = 1;
  for (let index = 1; index < seq.length; index += 1) {
    total += clockwisePath(size, seq[index - 1], seq[index]).length - 1;
  }
  return total;
}

/**
 * Build the continuous-marathon walkthrough.
 *
 * The marathon is one continuous path: the end of a round is the start of the
 * next, so the starting sector of a later round is not counted again. The
 * first segment includes its start. Every other segment adds only the sectors
 * after its start, through the end.
 */
export function buildSteps(n, rounds) {
  const { n: size, rounds: seq } = normalizeBoard(n, rounds);
  const counts = Array(size + 1).fill(0);
  const steps = [
    {
      kind: "intro",
      n: size,
      rounds: seq.slice(),
      segmentCount: seq.length - 1,
      totalVisits: pathLength(size, seq),
      counts: counts.slice(),
      max: 0,
      result: [],
    },
  ];

  for (let index = 0; index < seq.length - 1; index += 1) {
    const from = seq[index];
    const to = seq[index + 1];
    const full = clockwisePath(size, from, to);
    const added = index === 0 ? full : full.slice(1);
    const countsBefore = counts.slice();
    for (const sector of added) counts[sector] += 1;
    const countsAfter = counts.slice();
    const { max, result } = leaders(counts, size);
    steps.push({
      kind: "segment",
      index,
      n: size,
      segmentCount: seq.length - 1,
      from,
      to,
      added,
      countsBefore,
      countsAfter,
      maxAfter: max,
      leadersAfter: result,
      totalVisitsAfter: countsAfter.slice(1).reduce((sum, value) => sum + value, 0),
    });
  }

  const { max, result } = leaders(counts, size);
  steps.push({
    kind: "done",
    n: size,
    rounds: seq.slice(),
    segmentCount: seq.length - 1,
    totalVisits: counts.slice(1).reduce((sum, value) => sum + value, 0),
    counts: counts.slice(),
    max,
    result,
    rangeStart: seq[0],
    rangeEnd: seq[seq.length - 1],
    rangeSectors: rangeSectors(size, seq[0], seq[seq.length - 1]),
  });

  return steps;
}

/** Random valid board inside the inclusive ceilings. */
export function randomizeBoard(rng = Math.random, maxN = MAX_N, maxRounds = MAX_ROUNDS) {
  const size = randomInt(MIN_N, clamp(maxN, MAX_N, MIN_N, MAX_N), rng);
  const count = randomInt(MIN_ROUNDS, clamp(maxRounds, MAX_ROUNDS, MIN_ROUNDS, MAX_ROUNDS), rng);
  const rounds = Array.from({ length: count }, () => randomInt(1, size, rng));
  return { n: size, rounds };
}

/**
 * Parse a comma/space separated answer. Returns sorted unique values or an
 * error code: empty | integer | range | duplicate.
 */
export function parseSectorList(raw, n) {
  const text = String(raw ?? "").trim();
  if (text === "") return { ok: false, error: "empty" };
  const parts = text.split(/[\s,]+/).filter(Boolean);
  const values = [];
  for (const part of parts) {
    const value = Number(part);
    if (!Number.isInteger(value)) return { ok: false, error: "integer" };
    if (value < 1 || value > n) return { ok: false, error: "range" };
    values.push(value);
  }
  if (new Set(values).size !== values.length) return { ok: false, error: "duplicate" };
  return { ok: true, values: values.sort((a, b) => a - b) };
}