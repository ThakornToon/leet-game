export const MIN_JOBS = 3;
export const MAX_JOBS = 8;
export const MIN_END = 6;
export const MAX_END = 40;
export const MAX_PROFIT = 50;

export function inclusiveRandom(random, min, max) {
  return Math.floor(random() * (max - min + 1)) + min;
}

export function isValidSettings({ count, maxEnd, maxProfit }) {
  return Number.isInteger(count)
    && count >= MIN_JOBS && count <= MAX_JOBS
    && Number.isInteger(maxEnd)
    && maxEnd >= MIN_END && maxEnd <= MAX_END
    && Number.isInteger(maxProfit)
    && maxProfit >= 1 && maxProfit <= MAX_PROFIT;
}

function makeJobs(count, maxEnd, maxProfit, random) {
  const jobs = Array.from({ length: count }, (_, index) => {
    const start = inclusiveRandom(random, 0, maxEnd - 1);
    const end = inclusiveRandom(random, start + 1, maxEnd);
    const profit = inclusiveRandom(random, 1, maxProfit);
    return { id: index + 1, start, end, profit };
  });
  jobs.sort((a, b) => a.end - b.end || a.start - b.start || a.id - b.id);
  return jobs.map((job, index) => ({ ...job, id: index + 1 }));
}

export function generateJobs({
  count = 5,
  maxEnd = 24,
  maxProfit = 20,
  random = Math.random,
} = {}) {
  if (!isValidSettings({ count, maxEnd, maxProfit })) {
    throw new RangeError("Invalid job scheduling settings");
  }
  let jobs = [];
  // Prefer an example where at least one job can follow an earlier job, while
  // staying inside the same ceilings. The first job always has no predecessor.
  for (let attempt = 0; attempt < 100; attempt += 1) {
    // Build exactly `count` jobs: shrinking the array would silently change
    // the problem size the user asked for.
    jobs = makeJobs(count, maxEnd, maxProfit, random);
    const hasLink = jobs.slice(1).some((job, index) => (
      jobs.slice(0, index + 1).some((previous) => previous.end <= job.start)
    ));
    if (hasLink) break;
  }
  return jobs;
}

export function binarySearchTrace(ends, start, count) {
  let lo = 0;
  let hi = count;
  const comparisons = [];
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    const end = ends[mid];
    const goRight = end <= start;
    comparisons.push({ lo, hi, mid, end, goRight });
    if (goRight) lo = mid + 1;
    else hi = mid;
  }
  return { lo, hi, p: lo, comparisons };
}

export function predecessorIndex(ends, start, count) {
  return binarySearchTrace(ends, start, count).p;
}

export function reconstructJobs(jobs, dp, predecessors) {
  const chosen = [];
  let index = jobs.length;
  while (index > 0) {
    if (dp[index] > dp[index - 1]) {
      chosen.push(jobs[index - 1]);
      index = predecessors[index - 1];
    } else {
      index -= 1;
    }
  }
  return chosen.reverse();
}

export function buildSteps(jobs) {
  const ordered = [...jobs].sort((a, b) => a.end - b.end || a.start - b.start || a.id - b.id);
  const n = ordered.length;
  const ends = ordered.map((job) => job.end);
  const dp = [0];
  const predecessors = [0];
  const steps = [{
    kind: "intro",
    n,
    jobs: ordered.map((job, index) => ({ ...job, index: index + 1 })),
    dp: [0],
    answer: null,
  }];

  ordered.forEach((job, index) => {
    const i = index + 1;
    const search = binarySearchTrace(ends, job.start, index);
    const p = search.p;
    predecessors[index] = p;
    const dpBefore = dp[i - 1];
    const dpP = dp[p];
    const candidate = job.profit + dpP;
    const dpAfter = Math.max(dpBefore, candidate);
    dp.push(dpAfter);
    steps.push({
      kind: "job",
      index: i,
      n,
      job: { ...job, index: i },
      jobs: ordered.map((item, index) => ({ ...item, index: index + 1 })),
      predecessor: p,
      search,
      dpBefore,
      dpP,
      candidate,
      dpAfter,
      chosen: dpAfter > dpBefore,
      dp: dp.slice(),
    });
  });

  const chosenJobs = reconstructJobs(ordered, dp, predecessors).map((job) => ({
    ...job,
    index: ordered.indexOf(job) + 1,
  }));
  steps.push({
    kind: "done",
    n,
    jobs: ordered.map((job, index) => ({ ...job, index: index + 1 })),
    dp,
    answer: dp[n],
    chosenJobs,
    chosenProfit: chosenJobs.reduce((sum, job) => sum + job.profit, 0),
    allProfit: jobs.reduce((sum, job) => sum + job.profit, 0),
  });
  return steps;
}

export function bruteForceProfit(jobs) {
  const sorted = [...jobs].sort((a, b) => a.end - b.end || a.start - b.start);
  let best = 0;
  for (let mask = 0; mask < (1 << sorted.length); mask += 1) {
    const selected = [];
    for (let index = 0; index < sorted.length; index += 1) {
      if (mask & (1 << index)) selected.push(sorted[index]);
    }
    let lastEnd = -1;
    let sum = 0;
    let valid = true;
    for (const job of selected) {
      if (job.start < lastEnd) {
        valid = false;
        break;
      }
      lastEnd = job.end;
      sum += job.profit;
    }
    if (valid) best = Math.max(best, sum);
  }
  return best;
}
