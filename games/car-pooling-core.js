export const MIN_TRIPS = 3;
export const MAX_TRIPS = 6;
export const DEFAULT_TRIPS = 4;

export function randomizeCarPooling(tripCount = DEFAULT_TRIPS) {
  const n = Math.max(MIN_TRIPS, Math.min(MAX_TRIPS, Number(tripCount) || DEFAULT_TRIPS));
  const trips = [];
  for (let i = 0; i < n; i += 1) {
    const from = Math.floor(Math.random() * 8) + 1;
    const to = from + Math.floor(Math.random() * 5) + 1;
    const num = Math.floor(Math.random() * 4) + 1;
    trips.push([num, from, to]);
  }
  const maxPeak = computePeakLoad(trips);
  const capacity = Math.random() < 0.55
    ? maxPeak + Math.floor(Math.random() * 2)
    : Math.max(2, maxPeak - 1);
  return { trips, capacity };
}

function computePeakLoad(trips) {
  const diff = new Map();
  for (const [num, from, to] of trips) {
    diff.set(from, (diff.get(from) || 0) + num);
    diff.set(to, (diff.get(to) || 0) - num);
  }
  const stops = [...diff.keys()].sort((a, b) => a - b);
  let load = 0;
  let peak = 0;
  for (const stop of stops) {
    load += diff.get(stop);
    if (load > peak) peak = load;
  }
  return peak;
}

export function buildCarPoolingSteps(trips, capacity) {
  const diff = new Map();
  for (const [num, from, to] of trips) {
    diff.set(from, (diff.get(from) || 0) + num);
    diff.set(to, (diff.get(to) || 0) - num);
  }
  const stops = [...diff.keys()].sort((a, b) => a - b);

  const steps = [
    {
      kind: "intro",
      stop: null,
      delta: 0,
      load: 0,
      maxLoad: 0,
      overloaded: false,
      possible: null,
    },
  ];

  let load = 0;
  let maxLoad = 0;
  let anyOverload = false;

  for (const stop of stops) {
    const delta = diff.get(stop);
    load += delta;
    if (load > maxLoad) maxLoad = load;
    const overloaded = load > capacity;
    if (overloaded) anyOverload = true;
    steps.push({
      kind: "stop",
      stop,
      delta,
      load,
      maxLoad,
      overloaded,
      possible: null,
    });
  }

  steps.push({
    kind: "done",
    stop: null,
    delta: 0,
    load,
    maxLoad,
    overloaded: anyOverload,
    possible: !anyOverload,
  });

  return steps;
}
