export const LIMITS = {
  minServers: 1,
  maxServers: 6,
  minRequests: 3,
  maxRequests: 9,
  minLoad: 1,
  maxLoad: 12,
  maxArrivalGap: 8,
  minStart: 1,
};

export function createRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) | 0;
    let value = Math.imul(a ^ (a >>> 15), 1 | a);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function randomInt(rng, min, max) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function boundedMaximum(value, minimum, maximum) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return maximum;
  return Math.min(maximum, Math.max(minimum, Math.floor(parsed)));
}

export function generateProblem(rng = Math.random, options = {}) {
  const maxServers = boundedMaximum(options.maxServers, LIMITS.minServers, LIMITS.maxServers);
  const maxRequests = boundedMaximum(options.maxRequests, LIMITS.minRequests, LIMITS.maxRequests);
  const maxLoad = boundedMaximum(options.maxLoad, LIMITS.minLoad, LIMITS.maxLoad);
  const servers = randomInt(rng, LIMITS.minServers, maxServers);
  const requests = randomInt(rng, LIMITS.minRequests, maxRequests);
  const arrival = [];
  const load = [];
  let time = randomInt(rng, LIMITS.minStart, LIMITS.minStart + 5);
  for (let index = 0; index < requests; index += 1) {
    if (index > 0) time += randomInt(rng, 1, LIMITS.maxArrivalGap);
    arrival.push(time);
    load.push(randomInt(rng, LIMITS.minLoad, maxLoad));
  }
  return { servers, arrival, load };
}

export function simulate(servers, arrival, load) {
  const total = arrival.length;
  const busyUntil = new Array(servers).fill(0);
  const counts = new Array(servers).fill(0);
  const intervals = Array.from({ length: servers }, () => []);
  const droppedTimes = [];

  const requests = arrival.map((time, index) => {
    const preferred = index % servers;
    const scan = [];
    let assigned = -1;

    for (let offset = 0; offset < servers; offset += 1) {
      const server = (preferred + offset) % servers;
      const free = busyUntil[server] <= time;
      scan.push({ server, busyUntil: busyUntil[server], free });
      if (free && assigned === -1) assigned = server;
    }

    const countsBefore = [...counts];
    const busyBefore = [...busyUntil];
    if (assigned !== -1) {
      const end = time + load[index];
      busyUntil[assigned] = end;
      counts[assigned] += 1;
      intervals[assigned].push({ start: time, end, request: index + 1 });
    } else {
      droppedTimes.push(time);
    }

    return {
      kind: "request",
      index: index + 1,
      total,
      arrival: time,
      load: load[index],
      preferred,
      assigned,
      dropped: assigned === -1,
      scan,
      countsBefore,
      countsAfter: [...counts],
      busyBefore,
      busyAfter: [...busyUntil],
      intervals: intervals.map((list) => list.map((item) => ({ ...item }))),
      droppedTimes: [...droppedTimes],
      handled: assigned === -1
        ? null
        : { server: assigned, start: time, end: time + load[index] },
    };
  });

  const max = counts.length > 0 ? Math.max(...counts) : 0;
  const busiest = counts
    .map((count, server) => (count === max ? server : -1))
    .filter((server) => server !== -1);

  return {
    servers,
    counts,
    busyUntil,
    intervals,
    requests,
    max,
    busiest,
    droppedCount: droppedTimes.length,
    handledCount: total - droppedTimes.length,
  };
}

export function buildSteps(problem) {
  const { servers, arrival, load } = problem;
  const result = simulate(servers, arrival, load);
  const emptyIntervals = Array.from({ length: servers }, () => []);
  const droppedTimes = result.requests.filter((request) => request.dropped).map((request) => request.arrival);

  const steps = [{
    kind: "intro",
    servers,
    arrival: [...arrival],
    load: [...load],
    counts: new Array(servers).fill(0),
    busyUntil: new Array(servers).fill(0),
    intervals: emptyIntervals.map((list) => [...list]),
    droppedTimes: [],
    total: arrival.length,
    droppedCount: 0,
    handledCount: 0,
    totalDropped: result.droppedCount,
    totalHandled: result.handledCount,
  }];

  let handledCount = 0;
  let droppedCount = 0;
  for (const request of result.requests) {
    if (request.dropped) droppedCount += 1;
    else handledCount += 1;
    request.servers = servers;
    request.counts = request.countsAfter;
    request.busyUntil = request.busyAfter;
    request.handledCount = handledCount;
    request.droppedCount = droppedCount;
    steps.push(request);
  }

  steps.push({
    kind: "done",
    servers,
    arrival: [...arrival],
    load: [...load],
    counts: result.counts,
    busyUntil: result.busyUntil,
    intervals: result.intervals.map((list) => list.map((item) => ({ ...item }))),
    droppedTimes: [...droppedTimes],
    total: arrival.length,
    droppedCount: result.droppedCount,
    handledCount: result.handledCount,
    max: result.max,
    busiest: result.busiest,
    answer: result.busiest,
  });

  return {
    steps,
    answer: result.busiest,
    counts: result.counts,
    max: result.max,
    busiest: result.busiest,
    simulation: result,
  };
}

export function parseAnswer(raw, expected, servers) {
  const text = String(raw ?? "").trim();
  if (text === "") return { ok: false, code: "empty" };

  const values = [];
  for (const token of text.split(/[\s,;]+/).filter(Boolean)) {
    if (!/^\d+$/.test(token)) return { ok: false, code: "integer", received: token };
    const value = Number(token);
    if (!Number.isInteger(value) || value < 0 || value >= servers) {
      return { ok: false, code: "range", received: token };
    }
    values.push(value);
  }

  if (new Set(values).size !== values.length) return { ok: false, code: "duplicate" };

  const target = [...expected].sort((a, b) => a - b);
  const sorted = [...values].sort((a, b) => a - b);
  if (sorted.length !== target.length || sorted.some((value, index) => value !== target[index])) {
    return { ok: false, code: "mismatch", expected: target };
  }
  return { ok: true, values: sorted };
}