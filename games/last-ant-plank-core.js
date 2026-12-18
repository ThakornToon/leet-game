export const MIN_PLANK = 4;
export const MAX_PLANK = 10;
export const DEFAULT_PLANK = 4;

export function randomizeAntsOnPlank(maxN = DEFAULT_PLANK) {
  const n = Math.max(MIN_PLANK, Math.min(MAX_PLANK, Number(maxN) || DEFAULT_PLANK));
  const left = [];
  const right = [];
  for (let p = 0; p <= n; p += 1) {
    if (p > 0 && Math.random() < 0.25) left.push(p);
    else if (p < n && Math.random() < 0.25) right.push(p);
  }
  if (left.length === 0 && right.length === 0) {
    left.push(Math.max(1, Math.floor(n / 2)));
    right.push(0);
  }
  return { n, left, right };
}

export function buildLastAntSteps(n, left, right) {
  const maxTime = Math.max(
    0,
    ...left.map((p) => p),
    ...right.map((p) => n - p),
  );

  const steps = [];
  for (let time = 0; time <= maxTime; time += 1) {
    const activeLeft = left.map((p) => p - time).filter((p) => p >= 0 && p <= n);
    const activeRight = right.map((p) => p + time).filter((p) => p >= 0 && p <= n);
    steps.push({
      kind: time === 0 ? "intro" : time === maxTime ? "done" : "tick",
      time,
      maxTime,
      activeLeft,
      activeRight,
      remaining: activeLeft.length + activeRight.length,
    });
  }

  return steps;
}
