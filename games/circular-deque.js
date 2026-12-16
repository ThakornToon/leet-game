import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  labelledInput,
  randomInteger,
  setStatus,
  settingsPanel,
  sidePanel,
  t,
} from "./shared.js";

const MIN_CAP = 3;
const MAX_CAP = 12;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Design Circular Deque", "Design Circular Deque"),
    description: t(
      "คิวสองทางแบบวงกลมที่เพิ่มหรือนำข้อมูลออกได้ทั้งด้านหน้า (Front) และด้านท้าย (Rear) โดยตำแหน่งจะวนกลับรอบอาร์เรย์",
      "A double-ended circular queue supporting insert and delete at both Front and Rear, wrapping around a fixed-size array.",
    ),
  });

  let capacity = 5;
  let slots = Array(capacity).fill(null);
  let front = 0;
  let count = 0;

  const valueField = labelledInput(t("ค่าที่จะเพิ่ม", "Value to insert"), {
    type: "number",
    value: 7,
    step: 1,
  });

  const statsRow = element("div", "obp-stats");
  const slotsView = element("div", "number-tiles");
  const hintLine = element("p", "module-side-description");

  shell.board.append(valueField.label, statsRow, slotsView, hintLine);

  const insertFrontBtn = actionButton(t("เพิ่มด้านหน้า", "Insert front"), insertFront, "button-primary");
  const insertLastBtn = actionButton(t("เพิ่มด้านท้าย", "Insert last"), insertLast, "button-secondary");
  const deleteFrontBtn = actionButton(t("ลบด้านหน้า", "Delete front"), deleteFront, "button-outline");
  const deleteLastBtn = actionButton(t("ลบด้านท้าย", "Delete last"), deleteLast, "button-outline");
  const restartBtn = actionButton(t("เริ่มใหม่", "Restart"), clearDeque, "button-outline");
  const randomBtn = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  shell.actions.append(insertFrontBtn, insertLastBtn, deleteFrontBtn, deleteLastBtn, restartBtn, randomBtn);

  sidePanel(
    shell.sidebar,
    t("หลักการทำงาน", "How it works"),
    t("เลื่อน Front และ Rear แบบวนรอบ (mod capacity)", "Wrap Front and Rear using modulo"),
    t(
      "insertFront จะถอย front ไป 1 ช่องแบบวนรอบ (front - 1 + cap) % cap ส่วน insertLast จะวางที่ (front + count) % cap",
      "insertFront moves front backward with (front - 1 + cap) % cap; insertLast places at (front + count) % cap.",
    ),
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าขนาด", "Size settings"),
    t("กำหนดความจุของ Deque", "Set deque capacity"),
  );
  const capField = labelledInput(t(`ความจุ (${MIN_CAP}–${MAX_CAP})`, `Capacity (${MIN_CAP}–${MAX_CAP})`), {
    type: "number",
    value: capacity,
    min: MIN_CAP,
    max: MAX_CAP,
    step: 1,
  });
  const applyCapBtn = actionButton(t("ใช้ความจุใหม่", "Apply capacity"), applyCapacity, "button-outline");
  capField.input.addEventListener("input", () => capField.input.setCustomValidity(""));
  settings.append(capField.label, applyCapBtn);

  function statBox(label, value, accent = false) {
    const item = element("div", `obp-stat${accent ? " is-accent" : ""}`);
    item.append(element("span", "obp-stat-label", label), element("strong", "obp-stat-value", value));
    return item;
  }

  function applyCapacity() {
    const next = capField.input.valueAsNumber;
    capField.input.setCustomValidity(
      Number.isInteger(next) && next >= MIN_CAP && next <= MAX_CAP
        ? ""
        : t(`ใส่จำนวนเต็ม ${MIN_CAP}–${MAX_CAP}`, `Enter ${MIN_CAP}–${MAX_CAP}`),
    );
    if (!capField.input.reportValidity()) return;
    capacity = next;
    randomize();
  }

  function readInputValue() {
    const v = Number(valueField.input.value);
    return Number.isFinite(v) ? v : 0;
  }

  function insertFront() {
    if (count === capacity) {
      setStatus(shell, t("Deque เต็มแล้ว ไม่สามารถเพิ่มได้", "Deque is full."), "error");
      return;
    }
    front = (front - 1 + capacity) % capacity;
    const val = readInputValue();
    slots[front] = val;
    count += 1;
    clearFeedback(shell);
    setStatus(shell, t(`เพิ่ม ${val} ที่ด้านหน้า (ช่อง ${front})`, `Inserted ${val} at front (slot ${front}).`), "success");
    render();
  }

  function insertLast() {
    if (count === capacity) {
      setStatus(shell, t("Deque เต็มแล้ว ไม่สามารถเพิ่มได้", "Deque is full."), "error");
      return;
    }
    const rear = (front + count) % capacity;
    const val = readInputValue();
    slots[rear] = val;
    count += 1;
    clearFeedback(shell);
    setStatus(shell, t(`เพิ่ม ${val} ที่ด้านท้าย (ช่อง ${rear})`, `Inserted ${val} at rear (slot ${rear}).`), "success");
    render();
  }

  function deleteFront() {
    if (count === 0) {
      setStatus(shell, t("Deque ว่าง ไม่มีข้อมูลด้านหน้าให้ลบ", "Deque is empty."), "error");
      return;
    }
    const removed = slots[front];
    slots[front] = null;
    front = (front + 1) % capacity;
    count -= 1;
    clearFeedback(shell);
    setStatus(shell, t(`ลบ ${removed} ออกจากด้านหน้าแล้ว`, `Deleted ${removed} from front.`));
    render();
  }

  function deleteLast() {
    if (count === 0) {
      setStatus(shell, t("Deque ว่าง ไม่มีข้อมูลด้านท้ายให้ลบ", "Deque is empty."), "error");
      return;
    }
    const rear = (front + count - 1) % capacity;
    const removed = slots[rear];
    slots[rear] = null;
    count -= 1;
    clearFeedback(shell);
    setStatus(shell, t(`ลบ ${removed} ออกจากด้านท้าย (ช่อง ${rear}) แล้ว`, `Deleted ${removed} from rear (slot ${rear}).`));
    render();
  }

  function clearDeque() {
    slots = Array(capacity).fill(null);
    front = 0;
    count = 0;
    clearFeedback(shell);
    setStatus(shell, t("ล้าง Deque เรียบร้อย", "Deque cleared."));
    render();
  }

  function randomize() {
    slots = Array(capacity).fill(null);
    front = randomInteger(0, capacity - 1);
    count = randomInteger(1, Math.max(1, capacity - 1));
    for (let i = 0; i < count; i += 1) {
      slots[(front + i) % capacity] = randomInteger(1, 20);
    }
    valueField.input.value = String(randomInteger(1, 20));
    clearFeedback(shell);
    setStatus(shell, t(`สุ่ม Deque ขนาด ${count}/${capacity} ช่อง`, `Randomized deque (${count}/${capacity} slots).`));
    render();
  }

  function render() {
    const rearIdx = count === 0 ? front : (front + count - 1) % capacity;
    statsRow.replaceChildren(
      statBox(t("ความจุ", "Capacity"), String(capacity)),
      statBox(t("จำนวนข้อมูล", "Size"), `${count} / ${capacity}`, true),
      statBox(t("Front index", "Front index"), String(front)),
      statBox(t("Rear index", "Rear index"), count === 0 ? "-" : String(rearIdx)),
    );

    slotsView.replaceChildren(
      ...slots.map((val, idx) => {
        const tags = [];
        if (idx === front && count > 0) tags.push("F");
        if (idx === rearIdx && count > 0) tags.push("R");
        const tagText = tags.length ? ` (${tags.join("/")})` : "";
        return element(
          "span",
          `stat-chip${val !== null ? " is-active" : ""}`,
          `[${idx}] ${val === null ? "·" : val}${tagText}`,
        );
      }),
    );

    hintLine.textContent =
      count === 0
        ? t("Deque ว่างอยู่ (F = Front, R = Rear)", "Deque is empty (F = Front, R = Rear).")
        : t(`Front = ช่อง ${front} (${slots[front]}), Rear = ช่อง ${rearIdx} (${slots[rearIdx]})`, `Front = slot ${front} (${slots[front]}), Rear = slot ${rearIdx} (${slots[rearIdx]}).`);

    deleteFrontBtn.disabled = count === 0;
    deleteLastBtn.disabled = count === 0;
    insertFrontBtn.disabled = count === capacity;
    insertLastBtn.disabled = count === capacity;
  }

  randomize();
}
