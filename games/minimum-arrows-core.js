export const MIN_BALLOON_COUNT = 5;
export const MAX_BALLOON_COUNT = 14;
export const MIN_TIME_RANGE = 15;
export const MAX_TIME_RANGE = 40;

function randomInteger(minimum, maximum, random) {
  return Math.floor(random() * (maximum - minimum + 1)) + minimum;
}

export function generateBalloons({ count, timeRange, random = Math.random }) {
  if (!Number.isInteger(count) || count < MIN_BALLOON_COUNT || count > MAX_BALLOON_COUNT) {
    throw new TypeError(`count must be an integer from ${MIN_BALLOON_COUNT} to ${MAX_BALLOON_COUNT}`);
  }
  if (!Number.isInteger(timeRange) || timeRange < MIN_TIME_RANGE || timeRange > MAX_TIME_RANGE) {
    throw new TypeError(`timeRange must be an integer from ${MIN_TIME_RANGE} to ${MAX_TIME_RANGE}`);
  }
  if (typeof random !== "function") throw new TypeError("random must be a function");

  const firstStart = randomInteger(0, timeRange - 8, random);
  const firstEnd = randomInteger(firstStart + 2, Math.min(timeRange - 2, firstStart + 6), random);
  let overlapStart = randomInteger(firstStart, firstEnd - 1, random);
  let overlapEnd = randomInteger(Math.max(firstStart + 1, overlapStart + 1), timeRange, random);
  if (overlapStart === firstStart && overlapEnd === firstEnd) {
    overlapStart = firstStart + 1;
    overlapEnd = firstEnd;
  }
  const separatedStart = randomInteger(firstEnd + 1, timeRange - 1, random);
  const separatedEnd = randomInteger(separatedStart + 1, timeRange, random);
  const balloons = [
    { id: 0, start: firstStart, end: firstEnd },
    { id: 1, start: overlapStart, end: overlapEnd },
    { id: 2, start: separatedStart, end: separatedEnd },
  ];
  const seen = new Set(balloons.map(({ start, end }) => `${start}:${end}`));
  let duplicateAttempts = 0;

  while (balloons.length < count) {
    const start = randomInteger(0, timeRange - 1, random);
    const end = randomInteger(start + 1, timeRange, random);
    const key = `${start}:${end}`;
    if (seen.has(key)) {
      duplicateAttempts += 1;
      if (duplicateAttempts < count * 20) continue;
      for (let fallbackStart = 0; fallbackStart < timeRange && balloons.length < count; fallbackStart += 1) {
        for (let fallbackEnd = fallbackStart + 1; fallbackEnd <= timeRange && balloons.length < count; fallbackEnd += 1) {
          const fallbackKey = `${fallbackStart}:${fallbackEnd}`;
          if (seen.has(fallbackKey)) continue;
          seen.add(fallbackKey);
          balloons.push({ id: balloons.length, start: fallbackStart, end: fallbackEnd });
        }
      }
      break;
    }
    seen.add(key);
    balloons.push({ id: balloons.length, start, end });
  }
  return balloons;
}

function sortedBalloons(balloons) {
  return [...balloons].sort((a, b) => a.end - b.end || a.start - b.start || a.id - b.id);
}

export function buildArrowSteps(balloons) {
  if (!Array.isArray(balloons)) throw new TypeError("balloons must be an array");
  const ids = new Set();
  for (const balloon of balloons) {
    if (
      !Number.isInteger(balloon.id) ||
      !Number.isInteger(balloon.start) ||
      !Number.isInteger(balloon.end) ||
      balloon.start >= balloon.end
    ) {
      throw new TypeError("each balloon needs an integer id and start < end");
    }
    if (ids.has(balloon.id)) throw new TypeError("balloon ids must be unique");
    ids.add(balloon.id);
  }

  const ordered = sortedBalloons(balloons);
  const arrows = [];
  const processedIds = new Set();
  const steps = [{
    kind: "intro",
    ordered,
    candidate: null,
    arrowPosition: null,
    arrows: [],
    coveredIds: [],
    processedIds: [],
    processedCount: 0,
  }];

  for (const candidate of ordered) {
    const shouldShoot = arrows.length === 0 || candidate.start > arrows.at(-1);
    if (shouldShoot) arrows.push(candidate.end);
    processedIds.add(candidate.id);
    const coveredIds = balloons
      .filter((balloon) => arrows.some((position) => balloon.start <= position && position <= balloon.end))
      .map(({ id }) => id);
    steps.push({
      kind: shouldShoot ? "shoot" : "burst",
      ordered,
      candidate,
      arrowPosition: shouldShoot ? candidate.end : arrows.at(-1),
      arrows: [...arrows],
      coveredIds,
      processedIds: [...processedIds],
      processedCount: processedIds.size,
    });
  }

  steps.push({
    kind: "done",
    ordered,
    candidate: null,
    arrowPosition: arrows.at(-1) ?? null,
    arrows: [...arrows],
    coveredIds: [...new Set(steps.at(-1).coveredIds)],
    processedIds: [...processedIds],
    processedCount: balloons.length,
    arrowCount: arrows.length,
  });
  return steps;
}
