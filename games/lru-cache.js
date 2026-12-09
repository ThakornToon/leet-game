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
      "จัดลำดับข้อมูลจากใช้นานที่สุดไปใช้ล่าสุด เมื่อแคชเต็มให้เลือกข้อมูลที่ควรถูกนำออก",
      "Track entries from least to most recently used. When full, choose the entry to evict.",
    ),
  });
  let capacity = 3;
  let cache = [];
  let operations = [];
  let operationIndex = 0;
  let selectedKey = null;
  let maxCapacity = 30;
  let maxOperations = 100;
  const cacheView = element("div", "number-tiles lru-cache-grid");
  const operationLabel = element("p", "target-label", "");
  const operationHistory = element("ol", "guess-history lru-history");
  const choices = element("div", "number-tiles");
  const confirmButton = actionButton(t("ยืนยันการนำออก", "Confirm eviction"), confirmEviction, "button-primary");
  const nextButton = actionButton(t("ทำรายการถัดไป", "Run next operation"), runGet, "button-primary");
  const panel = sidePanel(
    shell.sidebar,
    t("ลำดับการใช้งาน", "Operation"),
    t("ติดตามข้อมูลในแคช", "Track the cache"),
    t(
      "รายการ GET จะย้ายข้อมูลไปเป็นรายการล่าสุด ส่วน PUT เมื่อเต็มต้องเลือกตัวที่ใช้นานที่สุด",
      "GET makes an entry most recent. A PUT into a full cache requires evicting the least-recently-used entry.",
    ),
  );
  panel.append(operationLabel, choices, nextButton, confirmButton);
  shell.board.append(
    element("p", "lane-label", t("แคช: จากใช้นานที่สุด → ล่าสุด", "Cache: least recent → most recent")),
    cacheView,
    operationHistory,
  );
  shell.actions.append(actionButton(t("สุ่มลำดับใหม่", "Randomize operations"), newRound, "button-secondary"));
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
        const token = element("span", `choice-tile${selectedKey === entry.key ? " is-selected" : ""}`, `${entry.key}: ${entry.value}`);
        token.setAttribute("aria-label", t(
          `${entry.key} ค่า ${entry.value} ลำดับความใหม่ ${index + 1}`,
          `${entry.key}, value ${entry.value}, recency position ${index + 1}`,
        ));
        return token;
      })
      : [element("span", "lane-empty", t("แคชว่าง", "Cache is empty"))]));
    const operation = currentOperation();
    const finished = operationIndex >= operations.length;
    operationLabel.textContent = finished
      ? t("ทำรายการครบแล้ว", "All operations complete.")
      : operation.type === "GET"
        ? `GET(${operation.key})`
        : `PUT(${operation.key}, ${operation.value})`;
    choices.replaceChildren();
    const needsChoice = !finished && operation.type === "PUT" && cache.length >= capacity;
    if (needsChoice) {
      cache.forEach((entry) => {
        const button = actionButton(entry.key, () => {
          selectedKey = entry.key;
          clearFeedback(shell);
          render();
        }, "choice-tile");
        button.classList.toggle("is-selected", selectedKey === entry.key);
        button.setAttribute("aria-pressed", String(selectedKey === entry.key));
        choices.append(button);
      });
    }
    nextButton.hidden = finished || (operation.type !== "GET");
    nextButton.disabled = finished;
    confirmButton.hidden = finished || !needsChoice;
    confirmButton.disabled = selectedKey === null;
  }

  function log(message) {
    operationHistory.append(element("li", "guess-entry", message));
  }

  function runGet() {
    const operation = currentOperation();
    if (!operation || operation.type !== "GET") return;
    const index = cache.findIndex((entry) => entry.key === operation.key);
    if (index !== -1) {
      const [entry] = cache.splice(index, 1);
      cache.push(entry);
      log(t(`GET ${operation.key}: พบข้อมูล ย้ายเป็นรายการล่าสุด`, `GET ${operation.key}: hit; moved to most recent.`));
    } else {
      log(t(`GET ${operation.key}: ไม่พบข้อมูล`, `GET ${operation.key}: miss.`));
    }
    operationIndex += 1;
    selectedKey = null;
    clearFeedback(shell);
    if (operationIndex === operations.length) {
      finishRound();
    } else {
      setStatus(shell, t("รายการสำเร็จ ติดตามลำดับความใหม่บนแคช", "Operation complete. Track the updated recency order."));
    }
    render();
  }

  function confirmEviction() {
    const operation = currentOperation();
    if (!operation || operation.type !== "PUT" || cache.length < capacity || selectedKey === null) return;
    const leastRecent = cache[0];
    if (selectedKey !== leastRecent.key) {
      setStatus(shell, t(`${selectedKey} ไม่ใช่ข้อมูลที่ใช้นานที่สุด`, `${selectedKey} is not the least recently used entry.`), "error");
      showFeedback(shell, "error", t("เลือกข้อมูลที่อยู่ซ้ายสุดในลำดับ LRU", "Choose the leftmost entry in the LRU order."));
      return;
    }
    cache.shift();
    cache.push({ key: operation.key, value: operation.value });
    log(t(`นำ ${leastRecent.key} ออก แล้วเพิ่ม ${operation.key}`, `Evicted ${leastRecent.key}, then added ${operation.key}.`));
    operationIndex += 1;
    selectedKey = null;
    clearFeedback(shell);
    if (operationIndex === operations.length) {
      finishRound();
    } else {
      setStatus(shell, t("เลือกข้อมูลที่ใช้นานที่สุดของรายการ PUT ถัดไป", "Choose the least-recently-used entry for the next PUT."));
    }
    render();
  }

  function finishRound() {
    setStatus(shell, t("จำลองรายการทั้งหมดสำเร็จ", "All cache operations completed."), "success");
    showFeedback(shell, "success", t("ติดตามลำดับการใช้งานและนำข้อมูลออกได้ถูกต้อง", "You tracked recency and evicted the correct entries."));
  }

  function newRound() {
    capacity = randomSize(6, maxCapacity);
    const operationCount = randomSize(6, maxOperations);
    cache = Array.from({ length: capacity }, (_, index) => ({
      key: `K${index + 1}`,
      value: randomInteger(1, 99),
    }));
    const newKeys = Array.from(
      { length: Math.ceil(operationCount / 2) },
      (_, index) => `K${capacity + index + 1}`,
    );
    operations = Array.from({ length: operationCount }, (_, index) => {
      if (index % 2 === 0) {
        return { type: "GET", key: cache[randomInteger(0, cache.length - 1)].key };
      }
      const newKey = newKeys[Math.floor(index / 2)];
      return { type: "PUT", key: newKey, value: randomInteger(1, 99) };
    });
    operationIndex = 0;
    selectedKey = null;
    operationHistory.replaceChildren();
    clearFeedback(shell);
    setStatus(shell, t(`ความจุ ${capacity} ช่อง ทำรายการตามลำดับ`, `Capacity ${capacity}. Process the operations in order.`));
    render();
  }

  newRound();
}
