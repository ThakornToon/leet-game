export const STREAM_LIMITS = Object.freeze({
  maxK: Object.freeze({ min: 1, max: 8 }),
  maxInitial: Object.freeze({ min: 1, max: 8 }),
  maxAdds: Object.freeze({ min: 1, max: 10 }),
  maxValue: Object.freeze({ min: 0, max: 999 }),
});

function requireInteger(value, name, minimum, maximum) {
  if (!Number.isInteger(value) || value < minimum || value > maximum) {
    throw new RangeError(`${name} must be an integer from ${minimum} to ${maximum}.`);
  }
}

export function normalizeSettings(settings) {
  const normalized = {
    maxK: settings.maxK,
    maxInitial: settings.maxInitial,
    maxAdds: settings.maxAdds,
    maxValue: settings.maxValue,
  };
  for (const [name, value] of Object.entries(normalized)) {
    requireInteger(value, name, STREAM_LIMITS[name].min, STREAM_LIMITS[name].max);
  }
  return normalized;
}

function randomInteger(random, minimum, maximum) {
  const sample = random();
  if (!Number.isFinite(sample) || sample < 0 || sample >= 1) {
    throw new RangeError("random() must return a value in [0, 1).");
  }
  return Math.floor(sample * (maximum - minimum + 1)) + minimum;
}

export function generateInstance(settings, random = Math.random) {
  const limits = normalizeSettings(settings);
  if (typeof random !== "function") throw new TypeError("random must be a function.");

  const initialLength = randomInteger(random, 1, limits.maxInitial);
  const addLength = randomInteger(random, 1, limits.maxAdds);
  // The first add() must already have at least k values, as LeetCode guarantees.
  const k = randomInteger(random, 1, Math.min(limits.maxK, initialLength + 1));
  const nextValue = () => randomInteger(random, -limits.maxValue, limits.maxValue);

  return {
    k,
    initialValues: Array.from({ length: initialLength }, nextValue),
    addValues: Array.from({ length: addLength }, nextValue),
  };
}

function validateInstance({ k, initialValues, addValues }) {
  requireInteger(k, "k", 1, Number.MAX_SAFE_INTEGER);
  if (!Array.isArray(initialValues) || !Array.isArray(addValues) || addValues.length === 0) {
    throw new TypeError("initialValues must be an array and addValues must be non-empty.");
  }
  for (const [name, values] of [["initialValues", initialValues], ["addValues", addValues]]) {
    if (!values.every(Number.isSafeInteger)) {
      throw new TypeError(`${name} must contain only safe integers.`);
    }
  }
  if (initialValues.length + 1 < k) {
    throw new RangeError("The first add() call must have at least k values.");
  }
}

function comesBefore(first, second) {
  return first.value < second.value ||
    (first.value === second.value && first.order < second.order);
}

function pushHeap(heap, item) {
  heap.push(item);
  let index = heap.length - 1;
  while (index > 0) {
    const parent = Math.floor((index - 1) / 2);
    if (comesBefore(heap[parent], heap[index])) break;
    [heap[parent], heap[index]] = [heap[index], heap[parent]];
    index = parent;
  }
}

function popHeap(heap) {
  const root = heap[0];
  const last = heap.pop();
  if (heap.length > 0) {
    heap[0] = last;
    let index = 0;
    while (true) {
      const left = index * 2 + 1;
      const right = left + 1;
      let smallest = index;
      if (left < heap.length && comesBefore(heap[left], heap[smallest])) smallest = left;
      if (right < heap.length && comesBefore(heap[right], heap[smallest])) smallest = right;
      if (smallest === index) break;
      [heap[index], heap[smallest]] = [heap[smallest], heap[index]];
      index = smallest;
    }
  }
  return root;
}

function snapshot(heap) {
  return heap.map((item) => ({ ...item }));
}

export function referenceStreamAnswers({ k, initialValues, addValues }) {
  validateInstance({ k, initialValues, addValues });
  const seen = [...initialValues];
  return addValues.map((value) => {
    seen.push(value);
    return [...seen].sort((first, second) => second - first)[k - 1];
  });
}

function buildSteps({ k, initialValues, addValues }) {
  const heap = [];
  const steps = [];
  const answers = [];
  let order = 0;
  let processedInitial = 0;
  let processedAdds = 0;

  const baseStep = (kind, heapBefore = snapshot(heap), operation = null) => ({
    kind,
    k,
    operation,
    heapBefore,
    heapAfter: snapshot(heap),
    heap: snapshot(heap),
    processedInitial,
    processedAdds,
    answers: [...answers],
    currentAnswer: heap.length === k ? heap[0].value : null,
  });

  steps.push(baseStep("intro", []));

  const operationLabel = (operation) =>
    operation.phase === "initial" ? "constructor" : `add #${operation.index + 1}`;

  function processValue(value, phase, index) {
    const operation = { id: `${phase}-${index}`, phase, index, value, order };
    order += 1;
    const operationHeapBefore = snapshot(heap);
    const rootBefore = heap.length === k ? heap[0].value : null;

    const completeOperation = () => {
      if (phase === "initial") {
        processedInitial += 1;
      } else {
        processedAdds += 1;
        answers.push(heap[0].value);
      }
    };

    if (heap.length < k) {
      const before = snapshot(heap);
      pushHeap(heap, { ...operation });
      completeOperation();
      steps.push({
        ...baseStep("push", before, operation),
        operationHeapBefore,
        rootBefore,
        removed: null,
      });
      return;
    }

    if (value <= heap[0].value) {
      completeOperation();
      steps.push({
        ...baseStep("skip", operationHeapBefore, operation),
        operationHeapBefore,
        rootBefore,
        removed: null,
      });
      return;
    }

    const removed = popHeap(heap);
    const afterPop = snapshot(heap);
    steps.push({
      ...baseStep("pop", operationHeapBefore, operation),
      operationHeapBefore,
      rootBefore,
      removed,
    });

    pushHeap(heap, { ...operation });
    completeOperation();
    steps.push({
      ...baseStep("replace", afterPop, operation),
      operationHeapBefore,
      rootBefore,
      removed,
    });
  }

  initialValues.forEach((value, index) => processValue(value, "initial", index));
  steps.push(baseStep("ready"));
  addValues.forEach((value, index) => processValue(value, "add", index));
  steps.push(baseStep("done"));

  return {
    k,
    total: steps.length,
    totalValues: initialValues.length + addValues.length,
    operations: initialValues.length + addValues.length,
    answerCount: addValues.length,
    steps,
  };
}

export function buildStreamSteps(instance) {
  validateInstance(instance);
  return buildSteps(instance);
}

export function replayStream(instance, upto = Infinity) {
  validateInstance(instance);
  const built = buildSteps(instance);
  const limit = Math.min(upto, built.steps.length);
  return built.steps.slice(0, limit).map((step) => step.kind === "done"
    ? { ...step, answers: [...step.answers] }
    : step);
}

export function streamAnswerAt(instance, addIndex) {
  if (!Number.isInteger(addIndex) || addIndex < 0 || addIndex >= instance.addValues.length) {
    throw new RangeError("addIndex must be an integer inside addValues.");
  }
  return referenceStreamAnswers(instance)[addIndex];
}
