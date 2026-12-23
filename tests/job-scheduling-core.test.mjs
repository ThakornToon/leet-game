import test from "node:test";
import assert from "node:assert/strict";

import {
  MAX_END,
  MAX_JOBS,
  MAX_PROFIT,
  MIN_END,
  MIN_JOBS,
  buildSteps,
  bruteForceProfit,
  generateJobs,
  isValidSettings,
  predecessorIndex,
} from "../games/job-scheduling-core.js";

function mulberry32(seed) {
  let value = seed >>> 0;
  return function random() {
    value += 0x6d2b79f5;
    let result = value;
    result = Math.imul(result ^ (result >>> 15), result | 1);
    result ^= result + Math.imul(result ^ (result >>> 7), result | 61);
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
  };
}

function assertNonOverlapping(selected) {
  const sorted = [...selected].sort((a, b) => a.end - b.end || a.start - b.start);
  for (let index = 1; index < sorted.length; index += 1) {
    assert.ok(sorted[index].start >= sorted[index - 1].end, "selected jobs overlap");
  }
}

test("generateJobs stays inside ceilings and sorts by end time", () => {
  const random = mulberry32(7);
  for (let draw = 0; draw < 200; draw += 1) {
    const count = MIN_JOBS + Math.floor(random() * (MAX_JOBS - MIN_JOBS + 1));
    const maxEnd = MIN_END + Math.floor(random() * (MAX_END - MIN_END + 1));
    const maxProfit = 1 + Math.floor(random() * MAX_PROFIT);
    const jobs = generateJobs({ count, maxEnd, maxProfit, random });

    assert.equal(jobs.length, count);
    assert.deepEqual(jobs.map((job) => job.id), jobs.map((_, index) => index + 1));
    for (let index = 1; index < jobs.length; index += 1) {
      assert.ok(jobs[index].end >= jobs[index - 1].end, "jobs must be sorted by end");
    }
    for (const job of jobs) {
      assert.ok(job.start >= 0);
      assert.ok(job.start < job.end);
      assert.ok(job.end <= maxEnd);
      assert.ok(job.profit >= 1 && job.profit <= maxProfit);
    }
  }
});

test("generateJobs does not force the ceiling values", () => {
  const random = mulberry32(99);
  let smallerEnd = false;
  let smallerProfit = false;
  for (let draw = 0; draw < 200; draw += 1) {
    const jobs = generateJobs({ count: 6, maxEnd: 40, maxProfit: 50, random });
    if (jobs.some((job) => job.end < 40)) smallerEnd = true;
    if (jobs.some((job) => job.profit < 50)) smallerProfit = true;
  }
  assert.ok(smallerEnd, "expected draws below the max-end ceiling");
  assert.ok(smallerProfit, "expected draws below the max-profit ceiling");
});

test("generateJobs is deterministic for a seed", () => {
  const first = generateJobs({ count: 6, maxEnd: 30, maxProfit: 40, random: mulberry32(123) });
  const second = generateJobs({ count: 6, maxEnd: 30, maxProfit: 40, random: mulberry32(123) });
  assert.deepEqual(first, second);
});

test("generateJobs accepts the inclusive ceilings", () => {
  const jobs = generateJobs({ count: MAX_JOBS, maxEnd: MAX_END, maxProfit: MAX_PROFIT, random: mulberry32(4) });
  assert.equal(jobs.length, MAX_JOBS);
  assert.ok(jobs.every((job) => job.end <= MAX_END));
  assert.ok(jobs.every((job) => job.profit <= MAX_PROFIT));
});

test("generateJobs rejects invalid settings", () => {
  assert.throws(() => generateJobs({ count: MIN_JOBS - 1, maxEnd: 20, maxProfit: 10, random: Math.random }));
  assert.throws(() => generateJobs({ count: MAX_JOBS + 1, maxEnd: 20, maxProfit: 10, random: Math.random }));
  assert.throws(() => generateJobs({ count: 4, maxEnd: MIN_END - 1, maxProfit: 10, random: Math.random }));
  assert.throws(() => generateJobs({ count: 4, maxEnd: MAX_END + 1, maxProfit: 10, random: Math.random }));
  assert.throws(() => generateJobs({ count: 4, maxEnd: 20, maxProfit: 0, random: Math.random }));
  assert.throws(() => generateJobs({ count: 4, maxEnd: 20, maxProfit: MAX_PROFIT + 1, random: Math.random }));
  assert.throws(() => generateJobs({ count: 3.5, maxEnd: 20, maxProfit: 10, random: Math.random }));
  assert.ok(isValidSettings({ count: MIN_JOBS, maxEnd: MIN_END, maxProfit: 1 }));
  assert.ok(!isValidSettings({ count: MIN_JOBS, maxEnd: MAX_END, maxProfit: MAX_PROFIT + 1 }));
  assert.ok(!isValidSettings({ count: 3.5, maxEnd: 20, maxProfit: 10 }));
});

test("buildSteps has intro, one step per job, and done", () => {
  const jobs = generateJobs({ count: 6, maxEnd: 30, maxProfit: 40, random: mulberry32(5) });
  const steps = buildSteps(jobs);
  assert.equal(steps.length, jobs.length + 2);
  assert.equal(steps[0].kind, "intro");
  assert.deepEqual(steps[0].dp, [0]);
  assert.equal(steps.at(-1).kind, "done");

  const ends = jobs.map((job) => job.end);
  steps.slice(1, -1).forEach((step, index) => {
    const i = index + 1;
    assert.equal(step.kind, "job");
    assert.equal(step.index, i);
    assert.equal(step.n, jobs.length);
    assert.equal(step.job.index, i);
    assert.equal(step.dp.length, i + 1);
    assert.equal(step.dpBefore, step.dp[i - 1]);
    assert.equal(step.dpP, step.dp[step.predecessor]);
    assert.equal(step.candidate, step.job.profit + step.dpP);
    assert.equal(step.dpAfter, Math.max(step.dpBefore, step.candidate));
    assert.equal(step.dp[i], step.dpAfter);
    assert.ok(Array.isArray(step.jobs), "every step should carry the job list");
    assert.equal(step.jobs.length, jobs.length);
    assert.equal(step.predecessor, predecessorIndex(ends, step.job.start, i - 1));
    assert.equal(step.search.p, step.predecessor);
  });
});

test("buildSteps done matches brute force and reconstructs an optimal set", () => {
  const random = mulberry32(2024);
  for (let draw = 0; draw < 100; draw += 1) {
    const count = 3 + Math.floor(random() * 6);
    const maxEnd = 8 + Math.floor(random() * 30);
    const maxProfit = 1 + Math.floor(random() * 40);
    const jobs = generateJobs({ count, maxEnd, maxProfit, random });
    const done = buildSteps(jobs).at(-1);
    assert.equal(done.answer, bruteForceProfit(jobs));
    assert.equal(done.chosenProfit, done.answer);
    assert.equal(done.dp[jobs.length], done.answer);
    assert.ok(done.chosenJobs.length > 0);
    for (const job of done.chosenJobs) {
      assert.equal(typeof job.index, "number");
      assert.ok(job.index >= 1 && job.index <= jobs.length);
    }
    assert.equal(new Set(done.chosenJobs.map((job) => job.index)).size, done.chosenJobs.length);
    assertNonOverlapping(done.chosenJobs);
    for (const job of done.chosenJobs) {
      assert.ok(jobs.some((candidate) => candidate.id === job.id));
    }
  }
});

test("buildSteps handles touching intervals and equal end times", () => {
  const jobs = [
    { id: 1, start: 0, end: 5, profit: 1 },
    { id: 2, start: 5, end: 6, profit: 2 },
    { id: 3, start: 0, end: 6, profit: 3 },
  ];
  const steps = buildSteps(jobs);
  const second = steps.find((step) => step.kind === "job" && step.job.start === 5 && step.job.end === 6);
  assert.equal(second.predecessor, 1, "a job ending exactly at the start still counts");
  assert.equal(second.dpAfter, 3);
  assert.equal(steps.at(-1).answer, 3);
});

test("buildSteps accepts unsorted input and orders it by end time", () => {
  const example = [
    { id: 1, start: 3, end: 6, profit: 70 },
    { id: 2, start: 1, end: 3, profit: 50 },
    { id: 3, start: 2, end: 4, profit: 10 },
    { id: 4, start: 3, end: 5, profit: 40 },
  ];
  const steps = buildSteps(example);
  assert.deepEqual(steps.at(-1).jobs.map((job) => job.id), [2, 3, 4, 1]);
  assert.equal(steps.at(-1).answer, 120);
  assertNonOverlapping(steps.at(-1).chosenJobs);
});

test("known example gives 120", () => {
  const jobs = [
    { id: 1, start: 1, end: 3, profit: 50 },
    { id: 2, start: 2, end: 4, profit: 10 },
    { id: 3, start: 3, end: 5, profit: 40 },
    { id: 4, start: 3, end: 6, profit: 70 },
  ];
  const done = buildSteps(jobs).at(-1);
  assert.equal(done.answer, 120);
  assertNonOverlapping(done.chosenJobs);
  assert.equal(done.chosenProfit, 120);
});

test("brute force handles empty input and one job", () => {
  assert.equal(bruteForceProfit([]), 0);
  assert.equal(bruteForceProfit([{ id: 1, start: 0, end: 2, profit: 9 }]), 9);
});