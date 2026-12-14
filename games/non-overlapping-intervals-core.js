export const MIN_INTERVAL_COUNT = 5;
export const MAX_INTERVAL_COUNT = 14;
export const MIN_TIME_RANGE = 10;
export const MAX_TIME_RANGE = 30;

function randomInteger(min, max, random) {
  return min + Math.floor(random() * (max - min + 1));
}

export function generateIntervals({ count, timeRange, random = Math.random }) {
  if (!Number.isInteger(count) || count < MIN_INTERVAL_COUNT || count > MAX_INTERVAL_COUNT) {
    throw new TypeError(`count must be an integer from ${MIN_INTERVAL_COUNT} to ${MAX_INTERVAL_COUNT}`);
  }
  if (!Number.isInteger(timeRange) || timeRange < MIN_TIME_RANGE || timeRange > MAX_TIME_RANGE) {
    throw new TypeError(`timeRange must be an integer from ${MIN_TIME_RANGE} to ${MAX_TIME_RANGE}`);
  }
  if (typeof random !== "function") throw new TypeError("random must be a function");

  const firstStart = randomInteger(0, timeRange - 3, random);
  const firstEnd = randomInteger(firstStart + 2, Math.min(timeRange, firstStart + 6), random);
  let overlappingStart = randomInteger(firstStart, firstEnd - 1, random);
  let overlappingEnd = randomInteger(Math.max(firstStart + 1, overlappingStart + 1), timeRange, random);
  if (overlappingStart === firstStart && overlappingEnd === firstEnd) {
    overlappingStart = firstStart + 1;
    overlappingEnd = firstEnd;
  }
  const intervals = [
    { id: 0, start: firstStart, end: firstEnd },
    { id: 1, start: overlappingStart, end: overlappingEnd },
  ];
  const seen = new Set(intervals.map(({ start, end }) => `${start}:${end}`));

  while (intervals.length < count) {
    const start = randomInteger(0, timeRange - 1, random);
    const end = randomInteger(start + 1, timeRange, random);
    const key = `${start}:${end}`;
    if (seen.has(key)) continue;
    seen.add(key);
    intervals.push({ id: intervals.length, start, end });
  }
  return intervals;
}

function sortedIntervals(intervals) {
  return [...intervals].sort((a, b) => a.end - b.end || a.start - b.start || a.id - b.id);
}

export function buildNonOverlappingSteps(intervals) {
  if (!Array.isArray(intervals)) throw new TypeError("intervals must be an array");
  const ids = new Set();
  for (const interval of intervals) {
    if (
      !Number.isInteger(interval.id) ||
      !Number.isInteger(interval.start) ||
      !Number.isInteger(interval.end) ||
      interval.start >= interval.end
    ) {
      throw new TypeError("each interval needs an integer id and start < end");
    }
    if (ids.has(interval.id)) throw new TypeError("interval ids must be unique");
    ids.add(interval.id);
  }

  const ordered = sortedIntervals(intervals);
  const accepted = [];
  const removed = [];
  const steps = [{
    kind: "intro",
    ordered,
    candidate: null,
    decision: null,
    reason: null,
    lastEndBefore: null,
    lastEnd: null,
    accepted: [],
    removed: [],
    processedCount: 0,
  }];
  let lastEnd = null;

  for (const candidate of ordered) {
    const lastEndBefore = lastEnd;
    const keep = lastEnd === null || candidate.start >= lastEnd;
    const reason = lastEnd === null ? "first" : keep ? "fits" : "overlaps";
    if (keep) {
      accepted.push(candidate);
      lastEnd = candidate.end;
    } else {
      removed.push(candidate);
    }
    steps.push({
      kind: "consider",
      ordered,
      candidate,
      decision: keep ? "keep" : "remove",
      reason,
      lastEndBefore,
      lastEnd,
      accepted: [...accepted],
      removed: [...removed],
      processedCount: accepted.length + removed.length,
    });
  }

  steps.push({
    kind: "done",
    ordered,
    candidate: null,
    decision: null,
    reason: null,
    lastEndBefore: lastEnd,
    lastEnd,
    accepted: [...accepted],
    removed: [...removed],
    processedCount: ordered.length,
    keptCount: accepted.length,
    minimumRemovals: removed.length,
  });
  return steps;
}
