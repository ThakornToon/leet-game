export const GENE_LENGTH = 8;
export const NUCLEOTIDES = ["A", "C", "G", "T"];
export const MIN_BANK_SIZE = 5;
export const MAX_BANK_SIZE = 10;
export const MIN_MUTATIONS = 2;
export const MAX_MUTATIONS = 5;

function randomInteger(min, max, random) {
  return min + Math.floor(random() * (max - min + 1));
}

function randomGene(random) {
  return Array.from(
    { length: GENE_LENGTH },
    () => NUCLEOTIDES[randomInteger(0, NUCLEOTIDES.length - 1, random)],
  ).join("");
}

function assertGene(gene) {
  if (typeof gene !== "string" || gene.length !== GENE_LENGTH || /[^ACGT]/.test(gene)) {
    throw new TypeError(`genes must contain exactly ${GENE_LENGTH} characters from A, C, G, and T`);
  }
}

export function generateMutationExample({ bankSize, distance, random = Math.random }) {
  if (!Number.isInteger(bankSize) || bankSize < MIN_BANK_SIZE || bankSize > MAX_BANK_SIZE) {
    throw new TypeError(`bankSize must be an integer from ${MIN_BANK_SIZE} to ${MAX_BANK_SIZE}`);
  }
  if (!Number.isInteger(distance) || distance < MIN_MUTATIONS || distance > MAX_MUTATIONS) {
    throw new TypeError(`distance must be an integer from ${MIN_MUTATIONS} to ${MAX_MUTATIONS}`);
  }
  if (distance > bankSize) throw new TypeError("distance cannot exceed bankSize");
  if (typeof random !== "function") throw new TypeError("random must be a function");

  const start = randomGene(random);
  const positions = Array.from({ length: GENE_LENGTH }, (_, index) => index);
  for (let index = positions.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [positions[index], positions[swapIndex]] = [positions[swapIndex], positions[index]];
  }

  const current = start.split("");
  const path = [];
  for (const position of positions.slice(0, distance)) {
    const choices = NUCLEOTIDES.filter((nucleotide) => nucleotide !== current[position]);
    current[position] = choices[randomInteger(0, choices.length - 1, random)];
    path.push(current.join(""));
  }

  const bank = new Set(path);
  let attempts = 0;
  while (bank.size < bankSize) {
    const candidate = randomGene(random);
    if (candidate !== start) bank.add(candidate);
    attempts += 1;
    if (attempts > bankSize * 100) {
      for (let value = 0; bank.size < bankSize && value < 4 ** GENE_LENGTH; value += 1) {
        let code = value;
        const chars = Array(GENE_LENGTH);
        for (let index = GENE_LENGTH - 1; index >= 0; index -= 1) {
          chars[index] = NUCLEOTIDES[code % NUCLEOTIDES.length];
          code = Math.floor(code / NUCLEOTIDES.length);
        }
        const fallback = chars.join("");
        if (fallback !== start) bank.add(fallback);
      }
    }
  }

  return { start, end: path.at(-1), bank: [...bank] };
}

function mutateNeighbors(gene, bank, visited) {
  const neighbors = [];
  let notInBankCount = 0;
  let alreadyVisitedCount = 0;
  for (let position = 0; position < GENE_LENGTH; position += 1) {
    for (const nucleotide of NUCLEOTIDES) {
      if (nucleotide === gene[position]) continue;
      const candidate = `${gene.slice(0, position)}${nucleotide}${gene.slice(position + 1)}`;
      if (!bank.has(candidate)) {
        notInBankCount += 1;
      } else if (visited.has(candidate)) {
        alreadyVisitedCount += 1;
        neighbors.push({
          gene: candidate,
          position,
          from: gene[position],
          to: nucleotide,
          status: "visited",
        });
      } else {
        neighbors.push({
          gene: candidate,
          position,
          from: gene[position],
          to: nucleotide,
          status: "discovered",
        });
      }
    }
  }
  return { neighbors, notInBankCount, alreadyVisitedCount };
}

export function buildMutationSteps(start, end, geneBank) {
  assertGene(start);
  assertGene(end);
  if (!Array.isArray(geneBank)) throw new TypeError("geneBank must be an array");
  for (const gene of geneBank) assertGene(gene);
  if (new Set(geneBank).size !== geneBank.length) throw new TypeError("geneBank must not contain duplicates");

  const bank = new Set(geneBank);
  const queue = [start];
  const visited = new Set([start]);
  const parent = new Map([[start, null]]);
  const distance = new Map([[start, 0]]);
  const steps = [{
    kind: "intro",
    current: null,
    queue: [...queue],
    visited: [...visited],
    distance: 0,
    path: [start],
    neighbors: [],
    notInBankCount: 0,
    alreadyVisitedCount: 0,
  }];

  function pathTo(gene) {
    const path = [];
    for (let current = gene; current !== null; current = parent.get(current)) path.push(current);
    return path.reverse();
  }

  while (queue.length > 0) {
    const current = queue.shift();
    if (current === end) {
      steps.push({
        kind: "found",
        current,
        queue: [...queue],
        visited: [...visited],
        distance: distance.get(current),
        path: pathTo(current),
        neighbors: [],
        notInBankCount: 0,
        alreadyVisitedCount: 0,
      });
      return steps;
    }

    const { neighbors, notInBankCount, alreadyVisitedCount } = mutateNeighbors(current, bank, visited);
    for (const neighbor of neighbors) {
      if (neighbor.status !== "discovered") continue;
      visited.add(neighbor.gene);
      parent.set(neighbor.gene, current);
      distance.set(neighbor.gene, distance.get(current) + 1);
      queue.push(neighbor.gene);
    }
    steps.push({
      kind: "expand",
      current,
      queue: [...queue],
      visited: [...visited],
      distance: distance.get(current),
      path: pathTo(current),
      neighbors,
      notInBankCount,
      alreadyVisitedCount,
    });
  }

  steps.push({
    kind: "unreachable",
    current: null,
    queue: [],
    visited: [...visited],
    distance: -1,
    path: [],
    neighbors: [],
    notInBankCount: 0,
    alreadyVisitedCount: 0,
  });
  return steps;
}
