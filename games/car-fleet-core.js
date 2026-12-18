export const MIN_CARS = 3;
export const MAX_CARS = 8;
export const DEFAULT_CARS = 5;

export function randomizeCarFleet(count = DEFAULT_CARS) {
  const n = Math.max(MIN_CARS, Math.min(MAX_CARS, Number(count) || DEFAULT_CARS));
  const target = 12 + Math.floor(Math.random() * 9); // 12..20
  const usedPos = new Set();
  const position = [];
  const speed = [];
  while (position.length < n) {
    const p = Math.floor(Math.random() * (target - 1));
    if (usedPos.has(p)) continue;
    usedPos.add(p);
    position.push(p);
    speed.push(Math.floor(Math.random() * 4) + 1);
  }
  return { target, position, speed };
}

export function buildCarFleetSteps(target, position, speed) {
  const cars = position
    .map((pos, id) => ({
      id: id + 1,
      pos,
      spd: speed[id],
      time: (target - pos) / speed[id],
    }))
    .sort((a, b) => b.pos - a.pos);

  let fleets = 0;
  let leadTime = 0;
  const decisions = [];

  const steps = [
    {
      kind: "intro",
      carIdx: -1,
      car: null,
      formedNew: false,
      fleets: 0,
      leadTime: 0,
      cars,
      decisions: [],
    },
  ];

  cars.forEach((car, carIdx) => {
    const formedNew = car.time > leadTime;
    if (formedNew) {
      fleets += 1;
      leadTime = car.time;
    }
    decisions.push({ ...car, formedNew, fleetNum: fleets });
    steps.push({
      kind: "car",
      carIdx,
      car,
      formedNew,
      fleets,
      leadTime,
      cars,
      decisions: decisions.map((d) => ({ ...d })),
    });
  });

  steps.push({
    kind: "done",
    carIdx: cars.length - 1,
    car: null,
    formedNew: false,
    fleets,
    leadTime,
    cars,
    decisions: decisions.map((d) => ({ ...d })),
  });

  return steps;
}
