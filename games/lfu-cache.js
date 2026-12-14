import {
  MAX_CACHE_CAPACITY,
  MAX_OPERATION_LIMIT,
  MIN_CACHE_CAPACITY,
  MIN_OPERATION_LIMIT,
  buildLfuSteps,
  generateLfuOperations,
} from "./lfu-cache-core.js";
import {
  actionButton,
  createGameShell,
  element,
  labelledInput,
  setStatus,
  settingsPanel,
  sidePanel,
  t,
} from "./shared.js";

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("จำลอง LFU Cache", "Simulate an LFU Cache"),
    description: t(
      "ติดตามความถี่ของแต่ละ key ทีละคำสั่ง และดูว่าแคชเลือกนำข้อมูลใดออกเมื่อเต็ม",
      "Track each key's frequency one operation at a time and see what the cache evicts when full.",
    ),
  });
  let capacityLimit = 3;
  let operationLimit = 14;
  let capacity;
  let operations = [];
  let steps = [];
  let stepIndex = 0;

  const queue = element("ol", "lfu-operation-list");
  queue.setAttribute("aria-label", t("ลำดับคำสั่ง","Operation sequence"));
  const progress = element("p", "lfu-progress");
  const stepPanel = element("section", "lfu-step-panel");
  stepPanel.setAttribute("aria-live", "polite");
  const buckets = element("div", "lfu-buckets");
  const metrics = element("div", "lfu-metrics");
  shell.board.append(
    element("h3", "", t("ลำดับคำสั่ง", "Operation sequence")),
    queue,
    progress,
    stepPanel,
    element("h3", "", t("รายการใน cache แยกตามความถี่", "Cache entries grouped by frequency")),
    buckets,
    metrics,
  );

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ทำขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const restartButton = actionButton(t("เริ่ม walkthrough ใหม่", "Restart walkthrough"), restart, "button-secondary");
  shell.actions.append(previousButton, nextButton, restartButton);

  sidePanel(
    shell.sidebar,
    t("กลยุทธ์ LFU", "LFU strategy"),
    t("ความถี่ต่ำสุดออกก่อน", "Evict the lowest frequency first"),
    t(
      "ถ้าหลาย key มีความถี่เท่ากัน จะนำ key ที่ถูกใช้นานที่สุดออกก่อน (LRU ภายใน bucket เดียวกัน)",
      "When keys tie in frequency, evict the least recently used one (LRU within that frequency bucket).",
    ),
  );
  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าตัวอย่างสุ่ม", "Random example settings"),
    t("ความจุและจำนวนคำสั่ง", "Capacity and operation count"),
  );
  const capacityField = labelledInput(
    t(`ความจุสูงสุด (${MIN_CACHE_CAPACITY}–${MAX_CACHE_CAPACITY})`, `Maximum capacity (${MIN_CACHE_CAPACITY}–${MAX_CACHE_CAPACITY})`),
    { type: "number", value: capacityLimit, min: MIN_CACHE_CAPACITY, max: MAX_CACHE_CAPACITY, step: 1 },
  );
  const operationField = labelledInput(
    t(`จำนวนคำสั่งสูงสุด (${MIN_OPERATION_LIMIT}–${MAX_OPERATION_LIMIT})`, `Maximum operations (${MIN_OPERATION_LIMIT}–${MAX_OPERATION_LIMIT})`),
    { type: "number", value: operationLimit, min: MIN_OPERATION_LIMIT, max: MAX_OPERATION_LIMIT, step: 1 },
  );
  const randomHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "สุ่มความจุตั้งแต่ 2 ถึงค่าสูงสุด และมีคำสั่งอย่างน้อยความจุ + 6 เพื่อให้เห็นทั้งการนำออกและการค้นหา",
      "Randomizes capacity up to the limit. The operation limit must allow at least capacity + 6 steps to show eviction and lookup.",
    ),
  );
  const randomizeButton = actionButton(t("ใช้ค่าและสุ่มตัวอย่าง", "Apply and randomize"), randomize, "button-outline");
  settings.append(capacityField.label, operationField.label, randomHint, randomizeButton);
  capacityField.input.addEventListener("input", () => capacityField.input.setCustomValidity(""));
  operationField.input.addEventListener("input", () => operationField.input.setCustomValidity(""));

  function randomInteger(minimum, maximum) {
    return Math.floor(Math.random() * (maximum - minimum + 1)) + minimum;
  }

  function randomize() {
    const nextCapacityLimit = capacityField.input.valueAsNumber;
    const nextOperationLimit = operationField.input.valueAsNumber;
    const validCapacity = Number.isInteger(nextCapacityLimit) &&
      nextCapacityLimit >= MIN_CACHE_CAPACITY &&
      nextCapacityLimit <= MAX_CACHE_CAPACITY;
    const validOperations = Number.isInteger(nextOperationLimit) &&
      nextOperationLimit >= MIN_OPERATION_LIMIT &&
      nextOperationLimit <= MAX_OPERATION_LIMIT &&
      nextOperationLimit >= nextCapacityLimit + 6;
    capacityField.input.setCustomValidity(validCapacity ? "" : t(
      `ใส่ความจุจำนวนเต็ม ${MIN_CACHE_CAPACITY}–${MAX_CACHE_CAPACITY}`,
      `Enter a whole-number capacity from ${MIN_CACHE_CAPACITY} to ${MAX_CACHE_CAPACITY}.`,
    ));
    operationField.input.setCustomValidity(validOperations ? "" : t(
      `ใส่จำนวนคำสั่ง ${Math.max(MIN_OPERATION_LIMIT, nextCapacityLimit + 6)}–${MAX_OPERATION_LIMIT}`,
      `Enter ${Math.max(MIN_OPERATION_LIMIT, nextCapacityLimit + 6)}–${MAX_OPERATION_LIMIT} operations.`,
    ));
    if (!capacityField.input.reportValidity() || !operationField.input.reportValidity()) return;

    capacityLimit = nextCapacityLimit;
    operationLimit = nextOperationLimit;
    capacity = randomInteger(MIN_CACHE_CAPACITY, capacityLimit);
    operations = generateLfuOperations({ capacity, operationLimit });
    steps = buildLfuSteps(capacity, operations);
    stepIndex = 0;
    render();
    setStatus(shell, t(
      `สุ่มตัวอย่างใหม่แล้ว ความจุ ${capacity} ช่อง มี ${operations.length} คำสั่ง`,
      `New example: capacity ${capacity}, ${operations.length} operations.`,
    ));
  }

  function restart() {
    stepIndex = 0;
    render();
    setStatus(shell, t("เริ่ม walkthrough จาก cache ว่าง", "Walkthrough restarted with an empty cache."));
  }

  function previousStep() {
    if (stepIndex === 0) return;
    stepIndex -= 1;
    render();
  }

  function nextStep() {
    if (stepIndex >= steps.length - 1) return;
    stepIndex += 1;
    render();
    const step = steps[stepIndex];
    if (step.kind === "done") {
      setStatus(shell, t(
        `ทำครบแล้ว นำออกทั้งหมด ${step.evictionCount} ครั้ง`,
        `Complete. The cache evicted ${step.evictionCount} entries.`,
      ));
    } else {
      setStatus(shell, describeResult(step));
    }
  }

  function describeOperation(operation) {
    return operation.type === "get"
      ? `GET(${operation.key})`
      : `PUT(${operation.key}, ${operation.value})`;
  }

  function describeResult(step) {
    const { result, evictedKey } = step;
    if (result.kind === "miss") {
      return t(`ไม่พบ ${result.key}; สถานะแคชไม่เปลี่ยน`, `${result.key} was not found; the cache is unchanged.`);
    }
    if (result.kind === "hit") {
      return t(
        `พบ ${result.key} และเพิ่มความถี่เป็น ${result.frequency}`,
        `Hit ${result.key}; its frequency is now ${result.frequency}.`,
      );
    }
    if (result.kind === "update") {
      return t(
        `อัปเดต ${result.key} และเพิ่มความถี่เป็น ${result.frequency}`,
        `Updated ${result.key}; its frequency is now ${result.frequency}.`,
      );
    }
    return evictedKey
      ? t(`นำ ${evictedKey} ออก แล้วเพิ่ม ${result.key} ที่ความถี่ 1`, `Evicted ${evictedKey}, then inserted ${result.key} at frequency 1.`)
      : t(`เพิ่ม ${result.key} ที่ความถี่ 1`, `Inserted ${result.key} at frequency 1.`);
  }

  function explanation(step) {
    if (step.kind === "intro") {
      const firstOperation = operations[0];
      return {
        title: t("เริ่มจาก cache ว่าง", "Start with an empty cache"),
        text: t(
          `ความจุ ${capacity} ช่อง · คำสั่งถัดไปคือ ${describeOperation(firstOperation)}. key ใหม่เริ่มที่ความถี่ 1; GET ที่พบหรือ PUT key เดิมจะเพิ่มความถี่`,
          `Capacity ${capacity} · next operation: ${describeOperation(firstOperation)}. New keys start at frequency 1; a successful GET or PUT of an existing key increases it.`,
        ),
      };
    }
    if (step.kind === "done") {
      return {
        title: t("ทำครบทุกคำสั่ง", "All operations complete"),
        text: t(
          `ใช้ความถี่ต่ำสุดเพื่อเลือก key ที่ออกก่อน และใช้ LRU ตัดสินเมื่อความถี่เสมอกัน · นำออก ${step.evictionCount} ครั้ง`,
          `The lowest frequency decides eviction; LRU breaks frequency ties · ${step.evictionCount} evictions.`,
        ),
      };
    }
    const operation = describeOperation(step.operation);
    if (step.result.kind === "miss") {
      return {
        title: t(`${operation} — ไม่พบ key`, `${operation} — miss`),
        text: t("ไม่มีข้อมูลให้คืนค่า ความถี่และลำดับการใช้งานจึงไม่เปลี่ยน", "There is no value to return, so frequencies and recency order stay unchanged."),
      };
    }
    if (step.result.kind === "hit") {
      return {
        title: t(`${operation} — พบข้อมูล`, `${operation} — hit`),
        text: t(
          `คืนค่า ${step.result.value}; ย้าย ${step.result.key} จากความถี่ ${step.result.previousFrequency} ไป ${step.result.frequency} และเป็นรายการล่าสุดใน bucket`,
          `Return ${step.result.value}; move ${step.result.key} from frequency ${step.result.previousFrequency} to ${step.result.frequency}, most recent in its bucket.`,
        ),
      };
    }
    if (step.result.kind === "update") {
      return {
        title: t(`${operation} — อัปเดตข้อมูลเดิม`, `${operation} — update existing key`),
        text: t(
          `แทนค่าด้วย ${step.result.value} และเพิ่มความถี่จาก ${step.result.previousFrequency} เป็น ${step.result.frequency}`,
          `Replace the value with ${step.result.value} and increase frequency from ${step.result.previousFrequency} to ${step.result.frequency}.`,
        ),
      };
    }
    return {
      title: t(`${operation} — เพิ่ม key ใหม่`, `${operation} — insert new key`),
      text: step.evictedKey
        ? t(
          `แคชเต็ม: เลือกความถี่ต่ำสุดก่อน และถ้าเสมอกันเลือก LRU · นำ ${step.evictedKey} ออก แล้วใส่ ${step.result.key} ที่ความถี่ 1`,
          `Cache is full: choose the lowest frequency, then the LRU on a tie · evict ${step.evictedKey} and insert ${step.result.key} at frequency 1.`,
        )
        : t(
          `ยังมีช่องว่าง จึงใส่ ${step.result.key} ที่ความถี่เริ่มต้น 1`,
          `There is room, so insert ${step.result.key} at its starting frequency of 1.`,
        ),
    };
  }

  function renderQueue() {
    const activeIndex = stepIndex === 0
      ? 0
      : steps[stepIndex].kind === "done"
        ? -1
        : steps[stepIndex].operationIndex - 1;
    queue.replaceChildren(...operations.map((operation, index) => {
      const item = element("li", "lfu-operation", "");
      item.append(
        element("span", "lfu-operation-number", String(index + 1)),
        element("code", "", describeOperation(operation)),
      );
      if (stepIndex > 0 && index < steps[stepIndex].operationIndex) item.classList.add("is-complete");
      if (index === activeIndex) {
        item.classList.add("is-current");
        item.setAttribute("aria-current", "step");
      }
      return item;
    }));
  }

  function renderBuckets(step) {
    if (step.buckets.length === 0) {
      buckets.replaceChildren(element("p", "lfu-empty", t("แคชว่าง", "Cache is empty")));
      return;
    }
    buckets.replaceChildren(...step.buckets.map(({ frequency, entries }) => {
      const bucket = element("section", "lfu-frequency");
      bucket.append(
        element("h4", "", t(`ความถี่ ${frequency}`, `Frequency ${frequency}`)),
        element("p", "lfu-recency-hint", t("เรียงจาก LRU ไป MRU", "Ordered LRU → MRU")),
      );
      const row = element("div", "lfu-entry-list");
      row.setAttribute("role", "list");
      for (const [index, entry] of entries.entries()) {
        const chip = element("div", "lfu-entry");
        chip.setAttribute("role", "listitem");
        chip.setAttribute("aria-label", t(
          `${entry.key} ค่า ${entry.value} ความถี่ ${entry.frequency}${index === 0 ? ", ใช้นานที่สุดใน bucket" : ""}`,
          `${entry.key}, value ${entry.value}, frequency ${entry.frequency}${index === 0 ? ", least recent" : ""}`,
        ));
        chip.append(
          element("strong", "", entry.key),
          element("span", "", String(entry.value)),
          element("small", "", index === 0
            ? t("LRU · ออกก่อนเมื่อเสมอ", "LRU · first on tie")
            : ""),
        );
        if (index === entries.length - 1) {
          chip.classList.add("is-most-recent");
          chip.querySelector("small").textContent = entries.length === 1
            ? t("LRU + MRU", "LRU + MRU")
            : t("MRU · ล่าสุด", "MRU · most recent");
        }
        row.append(chip);
      }
      bucket.append(row);
      return bucket;
    }));
  }

  function render() {
    const step = steps[stepIndex];
    const copy = explanation(step);
    progress.textContent = step.kind === "done"
      ? t(`เสร็จแล้ว · ${operations.length} คำสั่ง`, `Complete · ${operations.length} operations`)
      : step.kind === "intro"
        ? t(`เตรียมเริ่ม · ${operations.length} คำสั่ง`, `Ready · ${operations.length} operations`)
        : t(`คำสั่ง ${step.operationIndex} จาก ${operations.length}`, `Operation ${step.operationIndex} of ${operations.length}`);
    stepPanel.replaceChildren(
      element("h3", "", copy.title),
      element("p", "", copy.text),
    );
    renderQueue();
    renderBuckets(step);
    metrics.replaceChildren(
      metric(t("รายการ", "Entries"), `${step.size}/${step.capacity}`),
      metric(t("ความถี่ต่ำสุด", "Minimum frequency"), step.minimumFrequency ?? "—"),
      metric(t("คำสั่งที่ทำแล้ว", "Operations run"), step.operationIndex),
    );
    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = stepIndex === steps.length - 1;
    nextButton.textContent = stepIndex === steps.length - 1
      ? t("ทำครบแล้ว", "Complete")
      : t("ทำขั้นถัดไป", "Next step");
  }

  function metric(label, value) {
    const item = element("div", "lfu-metric");
    item.append(element("span", "", label), element("strong", "", String(value)));
    return item;
  }

  randomize();
}
