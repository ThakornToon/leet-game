// Minimum Difficulty of a Job Schedule (#1335)
// dp[i][k] = minimum total difficulty for the first i jobs in exactly k days.

export const MIN_JOBS = 3;
export const MAX_JOBS = 8;
export const MIN_DAYS = 1;
export const MAX_DAYS = 8;

const INF = Infinity;

function cloneTable(table) {
  return table.map((row) => row.slice());
}

function baseTable(n, days) {
  const dp = Array.from({ length: n + 1 }, () => Array(days + 1).fill(INF));
  dp[0][0] = 0;
  return dp;
}

export function minimumDifficulty(jobDifficulty, days) {
  const n = jobDifficulty.length;
  if (n === 0 || days < MIN_DAYS || days > n) return -1;

  const dp = baseTable(n, days);
  for (let i = 1; i <= n; i += 1) {
    for (let k = 1; k <= Math.min(i, days); k += 1) {
      let best = INF;
      let maxSegment = 0;
      for (let j = i - 1; j >= k - 1; j -= 1) {
        maxSegment = Math.max(maxSegment, jobDifficulty[j]);
        best = Math.min(best, dp[j][k - 1] + maxSegment);
      }
      dp[i][k] = best;
    }
  }

  return dp[n][days];
}

function introStep(jobs, days, dp, choice) {
  return {
    kind: "intro",
    i: 0,
    k: 0,
    jobs,
    days,
    n: jobs.length,
    dp: cloneTable(dp),
    choice: cloneTable(choice),
    answer: null,
  };
}

function impossibleStep(jobs, days, n, dp) {
  const choice = Array.from({ length: n + 1 }, () => Array(days + 1).fill(-1));
  return {
    kind: "impossible",
    i: 0,
    k: 0,
    jobs,
    days,
    n,
    dp: cloneTable(dp),
    choice: cloneTable(choice),
    answer: -1,
  };
}

export function buildSteps(jobDifficulty, days) {
  const jobs = [...jobDifficulty];
  const n = jobs.length;
  const dp = baseTable(n, days);
  const choice = Array.from({ length: n + 1 }, () => Array(days + 1).fill(-1));
  const steps = [introStep(jobs, days, dp, choice)];

  if (n === 0 || days < MIN_DAYS || days > n) {
    steps.push(impossibleStep(jobs, days, n, dp));
    return steps;
  }

  for (let i = 1; i <= n; i += 1) {
    for (let k = 1; k <= Math.min(i, days); k += 1) {
      const candidates = [];
      let maxSegment = 0;

      // Scan the last-day split from right to left, keeping the segment max.
      for (let j = i - 1; j >= k - 1; j -= 1) {
        maxSegment = Math.max(maxSegment, jobs[j]);
        candidates.unshift({
          j,
          maxSegment,
          dpPrev: dp[j][k - 1],
          candidate: dp[j][k - 1] + maxSegment,
          start: j,
          end: i - 1,
        });
      }

      let bestIndex = 0;
      for (let index = 1; index < candidates.length; index += 1) {
        if (candidates[index].candidate < candidates[bestIndex].candidate) bestIndex = index;
      }

      const best = candidates[bestIndex];
      dp[i][k] = best.candidate;
      choice[i][k] = best.j;

      steps.push({
        kind: "cell",
        i,
        k,
        jobs,
        days,
        candidates,
        bestIndex,
        chosenJ: best.j,
        dp: cloneTable(dp),
      });
    }
  }

  const segments = [];
  let row = n;
  let col = days;
  while (col > 0) {
    const j = choice[row][col];
    const segment = jobs.slice(j, row);
    const maxSegment = Math.max(...segment);
    segments.push({
      day: col,
      start: j,
      end: row - 1,
      jobs: segment,
      max: maxSegment,
      cost: maxSegment,
    });
    row = j;
    col -= 1;
  }
  segments.reverse();

  steps.push({
    kind: "done",
    i: n,
    k: days,
    jobs,
    days,
    answer: dp[n][days],
    dp: cloneTable(dp),
    choice: cloneTable(choice),
    segments,
  });

  return steps;
}

export function randomJobs(count, rng = Math.random) {
  return Array.from({ length: count }, () => 1 + Math.floor(rng() * 99));
}

export function randomCase(maxJobs = MAX_JOBS, maxDays = MAX_DAYS, rng = Math.random) {
  if (maxJobs < MIN_JOBS || maxDays < MIN_DAYS) {
    throw new RangeError("Invalid job schedule limits");
  }

  const jobCount = MIN_JOBS + Math.floor(rng() * (maxJobs - MIN_JOBS + 1));
  const jobs = randomJobs(jobCount, rng);
  let days = MIN_DAYS + Math.floor(rng() * (maxDays - MIN_DAYS + 1));

  // Most random cases stay feasible; occasionally allow d > n to show -1.
  if (days > jobCount && rng() < 0.8) {
    days = MIN_DAYS + Math.floor(rng() * jobCount);
  }

  return { jobs, days };
}