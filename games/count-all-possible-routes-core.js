export const MIN_CITIES = 1;
export const MAX_CITIES = 6;
export const MIN_FUEL = 0;
export const MAX_FUEL = 6;
export const MIN_LOCATION = 1;
export const MAX_LOCATION = 20;

export const DEFAULT_PROBLEM = Object.freeze({
  locations: Object.freeze([1, 3, 4]),
  start: 2,
  finish: 1,
  fuel: 3,
});

const MOD = 1_000_000_007;

export function randomInt(min, max, rng = Math.random) {
  if (!Number.isInteger(min) || !Number.isInteger(max) || min > max) {
    throw new RangeError("min and max must be integers with min <= max");
  }
  const value = rng();
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value >= 1) {
    throw new RangeError("rng must return a number in [0, 1)");
  }
  return min + Math.floor(value * (max - min + 1));
}

export function randomLocations(count, rng = Math.random) {
  if (!Number.isInteger(count) || count < MIN_CITIES || count > MAX_CITIES) {
    throw new RangeError(`count must be an integer between ${MIN_CITIES} and ${MAX_CITIES}`);
  }
  const locations = [];
  let next = randomInt(MIN_LOCATION, 4, rng);
  for (let index = 0; index < count; index += 1) {
    locations.push(next);
    next += randomInt(1, 3, rng);
  }
  return locations;
}

export function randomProblem(rng = Math.random) {
  const cities = randomInt(MIN_CITIES, MAX_CITIES, rng);
  const locations = randomLocations(cities, rng);
  const start = randomInt(1, cities, rng);
  const finish = randomInt(1, cities, rng);
  const fuel = randomInt(MIN_FUEL, MAX_FUEL, rng);
  return { locations, start, finish, fuel };
}

export function parseLocations(text, count) {
  if (!Number.isInteger(count) || count < MIN_CITIES || count > MAX_CITIES) {
    throw new RangeError(`count must be an integer between ${MIN_CITIES} and ${MAX_CITIES}`);
  }
  const parts = String(text).split(/[\s,]+/).filter(Boolean);
  if (parts.length !== count) {
    throw new RangeError(`Expected ${count} locations, got ${parts.length}.`);
  }
  const locations = parts.map((part) => Number(part));
  if (locations.some((value) => !Number.isInteger(value) || value < MIN_LOCATION || value > MAX_LOCATION)) {
    throw new RangeError(`Every location must be an integer between ${MIN_LOCATION} and ${MAX_LOCATION}.`);
  }
  if (new Set(locations).size !== locations.length) {
    throw new RangeError("Locations must be distinct.");
  }
  return locations;
}

export function normalizeProblem(input) {
  if (!input || typeof input !== "object") {
    throw new TypeError("Problem must be an object with locations, start, finish, and fuel.");
  }
  const { locations, start, finish, fuel } = input;
  if (!Array.isArray(locations)) {
    throw new TypeError("locations must be an array.");
  }
  if (locations.length < MIN_CITIES || locations.length > MAX_CITIES) {
    throw new RangeError(`Expected ${MIN_CITIES}–${MAX_CITIES} cities, got ${locations.length}.`);
  }
  if (locations.some((value) => !Number.isInteger(value) || value < MIN_LOCATION || value > MAX_LOCATION)) {
    throw new RangeError(`Every location must be an integer between ${MIN_LOCATION} and ${MAX_LOCATION}.`);
  }
  if (new Set(locations).size !== locations.length) {
    throw new RangeError("Locations must be distinct.");
  }
  if (!Number.isInteger(start) || start < 1 || start > locations.length) {
    throw new RangeError(`start must be an integer between 1 and ${locations.length}.`);
  }
  if (!Number.isInteger(finish) || finish < 1 || finish > locations.length) {
    throw new RangeError(`finish must be an integer between 1 and ${locations.length}.`);
  }
  if (!Number.isInteger(fuel) || fuel < MIN_FUEL || fuel > MAX_FUEL) {
    throw new RangeError(`fuel must be an integer between ${MIN_FUEL} and ${MAX_FUEL}.`);
  }
  return { locations: [...locations], start, finish, fuel };
}

function emptyTable(fuel, cities) {
  return Array.from({ length: fuel + 1 }, () => Array(cities).fill(null));
}

function prefixTable(table, lastFuel) {
  return table.map((row, fuel) => (fuel <= lastFuel ? row.slice() : Array(row.length).fill(null)));
}

export function buildSteps(input) {
  const { locations, start, finish, fuel } = normalizeProblem(input);
  const cities = locations.length;
  const table = Array.from({ length: fuel + 1 }, () => Array(cities).fill(0));
  const rowSteps = [];

  for (let fuelLeft = 0; fuelLeft <= fuel; fuelLeft += 1) {
    const row = Array(cities).fill(0);
    const cells = [];
    for (let cityIndex = 0; cityIndex < cities; cityIndex += 1) {
      const stop = cityIndex === finish - 1;
      const incoming = [];
      for (let nextIndex = 0; nextIndex < cities; nextIndex += 1) {
        if (nextIndex === cityIndex) continue;
        const distance = Math.abs(locations[cityIndex] - locations[nextIndex]);
        if (distance > fuelLeft) continue;
        const value = table[fuelLeft - distance][nextIndex];
        incoming.push({
          from: nextIndex + 1,
          distance,
          sourceFuel: fuelLeft - distance,
          value,
        });
        row[cityIndex] += value;
      }
      if (stop) row[cityIndex] += 1;
      table[fuelLeft][cityIndex] = row[cityIndex] % MOD;
      cells.push({ city: cityIndex + 1, index: cityIndex, stop, value: table[fuelLeft][cityIndex], incoming });
    }
    rowSteps.push({
      kind: "row",
      rowFuel: fuelLeft,
      fuel,
      row: row.slice(),
      cells,
      previousRow: fuelLeft === 0 ? null : table[fuelLeft - 1].slice(),
      isLastRow: fuelLeft === fuel,
    });
  }

  const answer = table[fuel][start - 1] % MOD;
  const steps = [
    {
      kind: "intro",
      n: cities,
      locations: [...locations],
      start,
      finish,
      fuel,
      table: emptyTable(fuel, cities),
      answer: null,
    },
    ...rowSteps.map((step) => ({
      ...step,
      n: cities,
      locations: [...locations],
      start,
      finish,
      fuel,
      table: prefixTable(table, step.rowFuel),
    })),
    {
      kind: "done",
      n: cities,
      locations: [...locations],
      start,
      finish,
      fuel,
      table: table.map((row) => row.slice()),
      row: table[fuel].slice(),
      cells: rowSteps[fuel].cells,
      answer,
    },
  ];

  return { steps, answer, table: table.map((row) => row.slice()) };
}

export function bruteForceRoutes(input) {
  const { locations, start, finish, fuel } = normalizeProblem(input);
  const cities = locations.length;
  let count = 0;

  function walk(cityIndex, fuelLeft) {
    if (cityIndex === finish - 1) count += 1;
    for (let nextIndex = 0; nextIndex < cities; nextIndex += 1) {
      if (nextIndex === cityIndex) continue;
      const distance = Math.abs(locations[cityIndex] - locations[nextIndex]);
      if (distance <= fuelLeft) walk(nextIndex, fuelLeft - distance);
    }
  }

  walk(start - 1, fuel);
  return count % MOD;
}