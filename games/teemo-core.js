export const MIN_ATTACKS = 1;
export const MAX_ATTACKS = 10;
export const MIN_DURATION = 1;
export const MAX_DURATION = 20;
export const MIN_GAP = 0;
export const MAX_GAP = 30;

export function normalizeInstance(input = {}) {
  const timeSeries = Array.isArray(input) ? input : input?.timeSeries;
  const duration = Array.isArray(input) ? undefined : input?.duration;
  if (!Array.isArray(timeSeries) || timeSeries.length < MIN_ATTACKS || timeSeries.length > MAX_ATTACKS) {
    return { ok: false, error: "attacks" };
  }
  for (let index = 0; index < timeSeries.length; index += 1) {
    const time = timeSeries[index];
    if (!Number.isInteger(time) || time < 0) return { ok: false, error: "time", index };
    if (index > 0 && time < timeSeries[index - 1]) return { ok: false, error: "order", index };
  }
  if (!Number.isInteger(duration) || duration < MIN_DURATION || duration > MAX_DURATION) {
    return { ok: false, error: "duration" };
  }
  return {
    ok: true,
    timeSeries: timeSeries.slice(),
    n: timeSeries.length,
    duration,
    lastTime: timeSeries[timeSeries.length - 1],
    lastEnd: timeSeries[timeSeries.length - 1] + duration,
  };
}

export function solveTeemo(input = {}) {
  const normalized = normalizeInstance(input);
  if (!normalized.ok) throw new TypeError(`invalid instance: ${normalized.error}`);

  const { timeSeries, n, duration } = normalized;
  const merged = [];
  const records = [];
  let total = 0;

  timeSeries.forEach((time, index) => {
    const start = time;
    const end = time + duration;
    const mergedBefore = merged.map((interval) => ({ ...interval }));
    const previous = merged[merged.length - 1] ?? null;
    const lastStartBefore = previous?.start ?? null;
    const lastEndBefore = previous?.end ?? null;
    const gap = previous ? start - previous.end : null;
    const overlap = previous && start < previous.end ? Math.min(duration, previous.end - start) : 0;

    let relation;
    let added;
    if (!previous || start >= previous.end) {
      merged.push({ start, end });
      relation = "new";
      added = duration;
    } else {
      added = Math.max(0, end - previous.end);
      if (end > previous.end) previous.end = end;
      relation = "overlap";
    }

    total += added;
    const lastAfter = merged[merged.length - 1];
    records.push({
      index,
      time,
      duration,
      start,
      end,
      relation,
      added,
      totalBefore: total - added,
      totalAfter: total,
      mergedBefore,
      mergedAfter: merged.map((interval) => ({ ...interval })),
      lastStartBefore,
      lastEndBefore,
      lastStartAfter: lastAfter?.start ?? null,
      lastEndAfter: lastAfter?.end ?? null,
      gap,
      overlap,
      newInterval: { start, end },
    });
  });

  return {
    timeSeries,
    n,
    duration,
    total,
    merged,
    records,
    lastTime: timeSeries[n - 1],
    lastEnd: timeSeries[n - 1] + duration,
  };
}

export function buildSteps(input = {}) {
  const solution = solveTeemo(input);
  const { timeSeries, n, duration, total, merged, records } = solution;
  const steps = [{
    kind: "intro",
    index: 0,
    timeSeries,
    n,
    duration,
    total: 0,
    merged: [],
    records: [],
    lastTime: timeSeries[0],
    lastEnd: timeSeries[0] + duration,
  }];

  records.forEach((record, index) => {
    steps.push({
      kind: "attack",
      index: index + 1,
      attackIndex: record.index,
      timeSeries,
      n,
      duration,
      total: record.totalAfter,
      totalBefore: record.totalBefore,
      merged: record.mergedAfter,
      mergedBefore: record.mergedBefore,
      records: records.slice(0, index + 1),
      record,
    });
  });

  steps.push({
    kind: "done",
    index: n + 1,
    timeSeries,
    n,
    duration,
    total,
    merged,
    records,
    lastTime: timeSeries[n - 1],
    lastEnd: timeSeries[n - 1] + duration,
  });

  return steps;
}

function randomInteger(minimum, maximum, random) {
  const sample = random();
  if (!Number.isFinite(sample) || sample < 0 || sample >= 1) {
    throw new RangeError("random must return a number from 0 inclusive to 1 exclusive");
  }
  return Math.floor(sample * (maximum - minimum + 1)) + minimum;
}

function validateLimit(value, name, minimum, maximum) {
  if (!Number.isInteger(value) || value < minimum || value > maximum) {
    throw new RangeError(`${name} must be an integer from ${minimum} to ${maximum}`);
  }
}

function fallbackInstance({ maxAttacks, maxDuration, maxGap }) {
  if (maxAttacks >= 2) {
    return {
      timeSeries: maxGap >= 1 ? [0, 1] : [0, 0],
      duration: Math.min(2, maxDuration),
    };
  }
  return { timeSeries: [0], duration: 1 };
}

export function randomizeTeemo({
  maxAttacks = 6,
  maxDuration = 5,
  maxGap = 8,
  random = Math.random,
} = {}) {
  if (typeof random !== "function") throw new TypeError("random must be a function");
  validateLimit(maxAttacks, "maxAttacks", MIN_ATTACKS, MAX_ATTACKS);
  validateLimit(maxDuration, "maxDuration", MIN_DURATION, MAX_DURATION);
  validateLimit(maxGap, "maxGap", MIN_GAP, MAX_GAP);

  for (let attempt = 0; attempt < 60; attempt += 1) {
    const attacks = randomInteger(MIN_ATTACKS, maxAttacks, random);
    if (maxAttacks > 1 && attacks < 2) continue;
    const duration = randomInteger(MIN_DURATION, maxDuration, random);
    const timeSeries = [0];
    for (let index = 1; index < attacks; index += 1) {
      timeSeries.push(timeSeries[index - 1] + randomInteger(MIN_GAP, maxGap, random));
    }
    if (maxGap > 0) {
      const hasGap = timeSeries.some((time, index) => index > 0 && time - timeSeries[index - 1] > 0);
      const hasOverlap = timeSeries.some((time, index) => index > 0 && time < timeSeries[index - 1] + duration);
      if (!hasGap || !hasOverlap) continue;
    }
    return { timeSeries, duration };
  }

  return fallbackInstance({ maxAttacks, maxDuration, maxGap });
}