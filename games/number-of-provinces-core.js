export const MIN_CITIES = 3;
export const MAX_CITIES = 9;
export const MAX_PROVINCES = 4;

export const CONNECTION_LEVELS = [
  { id: "low", th: "ต่ำ", en: "Low", probability: 0.28 },
  { id: "medium", th: "กลาง", en: "Medium", probability: 0.55 },
  { id: "high", th: "สูง", en: "High", probability: 0.82 },
];

function randomInteger(minimum, maximum, random) {
  return Math.floor(random() * (maximum - minimum + 1)) + minimum;
}

function shuffle(items, random) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = randomInteger(0, index, random);
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

function validateCityCount(cityCount) {
  if (!Number.isInteger(cityCount) || cityCount < 1 || cityCount > 30) {
    throw new RangeError("cityCount must be an integer from 1 to 30");
  }
}

function addEdge(matrix, first, second) {
  matrix[first][second] = 1;
  matrix[second][first] = 1;
}

export function countProvinces(matrix) {
  if (!Array.isArray(matrix) || matrix.length === 0) return 0;
  const cityCount = matrix.length;
  const seen = new Array(cityCount).fill(false);
  let provinces = 0;

  for (let start = 0; start < cityCount; start += 1) {
    if (seen[start]) continue;
    provinces += 1;
    seen[start] = true;
    const queue = [start];
    while (queue.length > 0) {
      const city = queue.shift();
      for (let other = 0; other < cityCount; other += 1) {
        if (matrix[city][other] !== 1 || seen[other]) continue;
        seen[other] = true;
        queue.push(other);
      }
    }
  }
  return provinces;
}

export function createAdjacencyMatrix(cityCount, levelIndex = 1, random = Math.random) {
  validateCityCount(cityCount);
  if (typeof random !== "function") throw new TypeError("random must be a function");

  const level = CONNECTION_LEVELS[levelIndex] ?? CONNECTION_LEVELS[1];
  const provinceTarget =
    cityCount === 1 ? 1 : randomInteger(2, Math.min(MAX_PROVINCES, cityCount), random);
  const cities = shuffle(Array.from({ length: cityCount }, (_, index) => index), random);
  const groups = Array.from({ length: provinceTarget }, () => []);
  cities.forEach((city, index) => groups[index % provinceTarget].push(city));

  const matrix = Array.from({ length: cityCount }, () => Array(cityCount).fill(0));
  for (let city = 0; city < cityCount; city += 1) matrix[city][city] = 1;

  for (const group of groups) {
    if (group.length === 0) continue;
    const order = shuffle(group, random);
    for (let index = 1; index < order.length; index += 1) {
      addEdge(matrix, order[index], order[randomInteger(0, index - 1, random)]);
    }
    for (let row = 0; row < group.length; row += 1) {
      for (let column = row + 1; column < group.length; column += 1) {
        if (random() < level.probability) addEdge(matrix, group[row], group[column]);
      }
    }
  }
  return matrix;
}