import { applyLruOperation } from "./lru-cache-core.js";
import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  randomInteger,
  randomSize,
  randomSizeLimitControl,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("จำลองแคช LRU", "Simulate an LRU cache"),
    description: t(
      "ดู GET/PUT ทีละขั้น โดย PUT เมื่อแคชเต็มจะนำรายการ LRU ออกให้อัตโนมัติ",
      "Step through GET/PUT operations; a full cache automatically evicts the LRU entry.",
    ),
  });
  let capacity = 3;
  let cache = [];
  let initialCache = [];
  let operations = [];
  let operationIndex = 0;
  let maxCapacity = 30;
  let maxOperations = 100;
  const cacheView = element("div", "number-tiles lru-cache-grid");
  cacheView.setAttribute("role", "list");
  cacheView.setAttribute("aria-label", t("รายการใน cache จากเก่าสุดไปใหม่สุด", "Cache entries from least to most recently used"));
  const operationList = element("ol", "lru-operation-list");
  operationList.setAttribute("aria-label", t("ลำดับคำสั่ง", "Operation sequence"));
  const operationSequence = element("details", "lru-sequence");
  const sequenceSummary = element("summary", "", "");
  operationSequence.append(sequenceSummary, operationList);
  const progress = element("p", "lru-progress");
  const stepPanel = element("section", "lru-step-panel");
  stepPanel.setAttribute("aria-live", "polite");
  const operationHistory = element("ol", "guess-history lru-history");
  operationHistory.setAttribute("aria-label", t("รายการที่ทำไปแล้ว", "Completed operations"));
  const historyPanel = element("section", "lru-history-panel");
  historyPanel.append(
    element("h3", "", t("รายการที่ทำแล้ว", "Completed operations")),
    operationHistory,
  );
  const stepControls = element("div", "lru-step-controls");
  const nextButton = actionButton(t("ทำขั้นถัดไป", "Next step"), runNextOperation, "button-primary");
  stepControls.append(nextButton);
  sidePanel(
    shell.sidebar,
    t("กฎ LRU", "LRU rule"),
    t("ติดตามข้อมูลในแคช", "Track the cache"),
    t(
      "GET ที่พบจะย้ายข้อมูลไปขวาสุด ส่วน PUT เมื่อแคชเต็มจะนำ LRU ทางซ้ายสุดออกให้อัตโนมัติ",
      "A successful GET moves an entry to the right. When full, PUT automatically evicts the leftmost LRU entry.",
    ),
  );
  shell.board.append(
    progress,
    stepPanel,
    element("p", "lane-label", t("แคช: จากใช้นานที่สุด → ล่าสุด", "Cache: least recent → most recent")),
    cacheView,
    stepControls,
    historyPanel,
    operationSequence,
  );
  shell.actions.append(
    actionButton(t("เริ่มลำดับเดิมใหม่", "Restart sequence"), restartRound, "button-outline"),
    actionButton(t("สุ่มลำดับใหม่", "Randomize operations"), newRound, "button-secondary"),
  );
  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนรายการสูงสุด", "Maximum number of operations"),
    min: 6,
    max: 100,
    onApply: (value) => {
      maxOperations = value;
      newRound();
    },
  });
  randomSizeLimitControl(shell.sidebar, {
    label: t("ความจุสูงสุด", "Maximum cache capacity"),
    min: 6,
    max: 30,
    onApply: (value) => {
      maxCapacity = value;
      newRound();
    },
  });

  function currentOperation() {
    return operations[operationIndex];
  }

  function render() {
    cacheView.replaceChildren(...(cache.length
      ? cache.map((entry, index) => {
        const token = element("div", "lru-cache-entry");
        token.setAttribute("role", "listitem");
        token.setAttribute("aria-label", t(
          `${entry.key} ค่า ${entry.value}${index === 0 ? ", ใช้นานที่สุด" : ""}${index === cache.length - 1 ? ", ใช้ล่าสุด" : ""}`,
          `${entry.key}, value ${entry.value}${index === 0 ? ", least recently used" : ""}${index === cache.length - 1 ? ", most recently used" : ""}`,
        ));
        token.append(
          element("strong", "", entry.key),
          element("span", "", String(entry.value)),
          element("small", "", recencyLabel(index, cache.length)),
        );
        return token;
      })
      : [element("span", "lane-empty", t("แคชว่าง", "Cache is empty"))]));
    const operation = currentOperation();
    const finished = operationIndex >= operations.length;
    nextButton.hidden = finished;
    nextButton.disabled = finished;
    sequenceSummary.textContent = t(
      `ดูลำดับคำสั่งทั้งหมด (${operations.length})`,
      `View all operations (${operations.length})`,
    );
    historyPanel.hidden = operationIndex === 0;
    renderOperationList();
    renderStep(operation, finished);
  }

  function recencyLabel(index, length) {
    if (length === 1) return t("LRU + MRU", "LRU + MRU");
    if (index === 0) return t("LRU · ออกก่อน", "LRU · evict first");
    if (index === length - 1) return t("MRU · ล่าสุด", "MRU · newest");
    return t(`ลำดับ ${index + 1}`, `Position ${index + 1}`);
  }

  function renderOperationList() {
    operationList.replaceChildren(...operations.map((operation, index) => {
      const item = element("li", "lru-operation", "");
      item.append(
        element("span", "lru-operation-number", String(index + 1)),
        element("code", "", `${operation.type}(${operation.key}${operation.type === "PUT" ? `, ${operation.value}` : ""})`),
      );
      if (index < operationIndex) item.classList.add("is-complete");
      if (index === operationIndex && operationIndex < operations.length) {
        item.classList.add("is-current");
        item.setAttribute("aria-current", "step");
      }
      return item;
    }));
  }

  function renderStep(operation, finished) {
    if (finished) {
      progress.textContent = t(
        `เสร็จแล้ว · ${operations.length} คำสั่ง`,
        `Complete · ${operations.length} operations`,
      );
      stepPanel.replaceChildren(
        element("h3", "", t("ทำครบทุกคำสั่งแล้ว", "All operations complete")),
        element("p", "", t(
          "ลำดับใน cache เรียงจาก LRU ทางซ้ายไป MRU ทางขวา",
          "The cache is ordered from LRU on the left to MRU on the right.",
        )),
      );
      return;
    }

    progress.textContent = t(
      `ขั้นที่ ${operationIndex + 1} จาก ${operations.length}`,
      `Step ${operationIndex + 1} of ${operations.length}`,
    );
    if (operation.type === "GET") {
      const entry = cache.find((item) => item.key === operation.key);
      stepPanel.replaceChildren(
        element("h3", "", `GET(${operation.key})`),
        element("p", "", entry
          ? t(
            `พบค่า ${entry.value}; เมื่อทำรายการนี้ ${operation.key} จะย้ายไปเป็น MRU ทางขวาสุด`,
            `Hit: return ${entry.value}. This GET moves ${operation.key} to the MRU position on the right.`,
          )
          : t(
            `ไม่พบ ${operation.key}; cache จะไม่เปลี่ยน`,
            `Miss: ${operation.key} is not in the cache, so the order stays unchanged.`,
          )),
      );
      return;
    }

    const existing = cache.find((entry) => entry.key === operation.key);
    if (existing) {
      stepPanel.replaceChildren(
        element("h3", "", `PUT(${operation.key}, ${operation.value})`),
        element("p", "", t(
          `มี ${operation.key} อยู่แล้ว ขั้นถัดไปจะอัปเดตค่าและย้ายไปเป็น MRU`,
          `${operation.key} is already cached. The next step updates its value and moves it to MRU.`,
        )),
      );
    } else if (cache.length >= capacity) {
      const leastRecent = cache[0];
      stepPanel.replaceChildren(
        element("h3", "", `PUT(${operation.key}, ${operation.value})`),
        element("p", "", t(
          `แคชเต็ม ขั้นถัดไปจะนำ ${leastRecent.key} ซึ่งเป็น LRU ทางซ้ายสุดออกให้อัตโนมัติ แล้วเพิ่ม ${operation.key} เป็น MRU`,
          `The cache is full. The next step automatically evicts ${leastRecent.key}, the leftmost LRU entry, then adds ${operation.key} as MRU.`,
        )),
      );
    } else {
      stepPanel.replaceChildren(
        element("h3", "", `PUT(${operation.key}, ${operation.value})`),
        element("p", "", t(
          `ยังมีช่องว่าง เพิ่ม ${operation.key} เป็น MRU ทางขวาสุด`,
          `There is room. Add ${operation.key} as the MRU entry on the right.`,
        )),
      );
    }
  }

  function log(message) {
    operationHistory.append(element("li", "guess-entry", `${operationIndex + 1}. ${message}`));
  }

  function runNextOperation() {
    const operation = currentOperation();
    if (!operation) return;
    const { cache: nextCache, result } = applyLruOperation(cache, capacity, operation);
    cache = nextCache;
    if (result.kind === "hit") {
      log(t(
        `GET ${result.key}: พบค่า ${result.value} แล้วย้ายไป MRU`,
        `GET ${result.key}: hit (${result.value}); moved to MRU.`,
      ));
    } else if (result.kind === "miss") {
      log(t(`GET ${result.key}: ไม่พบข้อมูล`, `GET ${result.key}: miss.`));
    } else if (result.kind === "update") {
      log(t(
        `PUT ${result.key}: อัปเดตค่าและย้ายไป MRU`,
        `PUT ${result.key}: updated the value and moved it to MRU.`,
      ));
    } else {
      log(result.evictedKey
        ? t(
          `นำ ${result.evictedKey} (LRU) ออก แล้วเพิ่ม ${result.key} เป็น MRU`,
          `Evicted ${result.evictedKey} (LRU), then added ${result.key} as MRU.`,
        )
        : t(
          `เพิ่ม ${result.key} เป็น MRU`,
          `Added ${result.key} as MRU.`,
        ));
    }
    operationIndex += 1;
    clearFeedback(shell);
    if (operationIndex === operations.length) {
      finishRound();
    } else {
      setStatus(shell, t(
        "สถานะแคชอัปเดตแล้ว ดูขั้นถัดไปที่ถูกเน้นไว้",
        "Cache updated; continue with the highlighted next step.",
      ));
    }
    render();
  }

  function finishRound() {
    setStatus(shell, t("จำลองรายการทั้งหมดสำเร็จ", "All cache operations completed."), "success");
    showFeedback(shell, "success", t(
      "ดูการย้ายตำแหน่งล่าสุดและการนำ LRU ออกครบแล้ว",
      "You have seen how accesses update recency and full-cache puts evict the LRU.",
    ));
  }

  function restartRound() {
    cache = initialCache.map((entry) => ({ ...entry }));
    operationIndex = 0;
    operationHistory.replaceChildren();
    clearFeedback(shell);
    setStatus(shell, t("เริ่มลำดับเดิมจาก cache ตั้งต้น", "Restarted the same sequence from the initial cache."));
    render();
  }

  function newRound() {
    capacity = randomSize(6, maxCapacity);
    const operationCount = randomSize(6, maxOperations);
    initialCache = Array.from({ length: capacity }, (_, index) => ({
      key: `K${index + 1}`,
      value: randomInteger(1, 99),
    }));
    cache = initialCache.map((entry) => ({ ...entry }));
    const newKeys = Array.from(
      { length: Math.ceil(operationCount / 2) },
      (_, index) => `K${capacity + index + 1}`,
    );
    operations = Array.from({ length: operationCount }, (_, index) => {
      if (index % 2 === 0) {
        return { type: "GET", key: initialCache[randomInteger(0, initialCache.length - 1)].key };
      }
      const newKey = newKeys[Math.floor(index / 2)];
      return { type: "PUT", key: newKey, value: randomInteger(1, 99) };
    });
    operationIndex = 0;
    operationHistory.replaceChildren();
    clearFeedback(shell);
    setStatus(shell, t(`ความจุ ${capacity} ช่อง ทำรายการตามลำดับ`, `Capacity ${capacity}. Process the operations in order.`));
    render();
  }

  newRound();
}
