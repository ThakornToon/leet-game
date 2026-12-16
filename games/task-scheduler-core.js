export const MIN_TASKS = 4;
export const MAX_TASKS = 14;
export const MIN_COOLDOWN = 0;
export const MAX_COOLDOWN = 4;

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function buildTaskSchedulerSteps(tasks, cooldown) {
  const counts = {};
  for (const task of tasks) {
    counts[task] = (counts[task] || 0) + 1;
  }

  const totalTasks = tasks.length;
  const remaining = { ...counts };
  const readyAt = {};
  for (const task of Object.keys(remaining)) readyAt[task] = 0;

  const timeline = [];
  const steps = [
    {
      kind: "intro",
      tick: 0,
      chosen: null,
      timeline: [],
      remaining: { ...remaining },
      readyAt: { ...readyAt },
      idleCount: 0,
    },
  ];

  let left = totalTasks;
  let tick = 0;
  let idleCount = 0;

  while (left > 0) {
    const ready = Object.keys(remaining)
      .filter((k) => remaining[k] > 0 && readyAt[k] <= tick)
      .sort((a, b) => remaining[b] - remaining[a] || a.localeCompare(b));

    let chosen = "idle";
    if (ready.length > 0) {
      chosen = ready[0];
      remaining[chosen] -= 1;
      left -= 1;
      if (remaining[chosen] > 0) {
        readyAt[chosen] = tick + cooldown + 1;
      }
    } else {
      idleCount += 1;
    }

    timeline.push(chosen);
    tick += 1;
    steps.push({
      kind: left === 0 ? "done" : "tick",
      tick,
      chosen,
      timeline: [...timeline],
      remaining: { ...remaining },
      readyAt: { ...readyAt },
      idleCount,
    });
  }

  return steps;
}

export function randomizeTaskParams({
  taskCount = randomInt(6, 10),
  cooldown = randomInt(1, 3),
} = {}) {
  const safeCount = Math.max(MIN_TASKS, Math.min(MAX_TASKS, taskCount));
  const safeCooldown = Math.max(MIN_COOLDOWN, Math.min(MAX_COOLDOWN, cooldown));
  const alphabetCount = Math.min(5, Math.max(2, Math.ceil(safeCount / 2)));
  const pool = ["A", "B", "C", "D", "E"].slice(0, alphabetCount);
  const tasks = Array.from({ length: safeCount }, () => pool[randomInt(0, pool.length - 1)]).sort();
  return { tasks, cooldown: safeCooldown };
}
