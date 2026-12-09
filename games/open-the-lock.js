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

const startCode = "0000";

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("เปิดรหัสล็อก", "Open the lock"),
    description: t(
      "หมุนวงล้อตัวเลขทีละหลักเพื่อไปให้ถึงรหัสเป้าหมาย โดยห้ามผ่านชุดรหัสต้องห้าม",
      "Turn one digit at a time to reach the target code without entering a forbidden code.",
    ),
  });
  let target = "1357";
  let deadends = new Set();
  let distance = new Map();
  let code = startCode;
  let turns = 0;
  let finished = false;
  let maxDeadends = 100;
  const targetLabel = element("p", "target-label", "");
  const wheels = element("div", "number-tiles");
  wheels.style.display = "grid";
  wheels.style.gridTemplateColumns = "repeat(4, minmax(0, 1fr))";
  const currentLabel = element("span", "stat-chip");
  const submitButton = actionButton(t("ส่งรหัส", "Submit code"), checkCode, "button-primary");
  const deadendLabel = element("p", "module-side-description", "");
  shell.board.append(targetLabel, wheels, currentLabel);
  shell.actions.append(submitButton, actionButton(t("สุ่มล็อกใหม่", "Randomize lock"), newRound, "button-secondary"));
  const instructions = sidePanel(
    shell.sidebar,
    t("ภารกิจ", "Mission"),
    t("ไปให้ถึงรหัสเป้าหมาย", "Reach the target code"),
    t(
      "ใช้ปุ่มขึ้นและลงเพื่อหมุนทีละหลัก เลข 9 หมุนขึ้นเป็น 0 และเลข 0 หมุนลงเป็น 9 หากชุดรหัสถัดไปเป็นรหัสต้องห้าม จะหมุนเข้าไปไม่ได้",
      "Use the up and down buttons to turn one digit. Digits wrap around between 0 and 9. A turn into a forbidden code is blocked.",
    ),
  );
  instructions.append(deadendLabel);
  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนรหัสต้องห้ามสูงสุด", "Maximum number of deadends"),
    min: 6,
    max: 100,
    onApply: (value) => {
      maxDeadends = value;
      newRound();
    },
  });

  function neighbors(value) {
    const result = [];
    for (let position = 0; position < value.length; position += 1) {
      for (const step of [-1, 1]) {
        const digit = (Number(value[position]) + step + 10) % 10;
        result.push(`${value.slice(0, position)}${digit}${value.slice(position + 1)}`);
      }
    }
    return result;
  }

  function distancesFromTarget() {
    const result = new Map([[target, 0]]);
    const queue = [target];
    for (let cursor = 0; cursor < queue.length; cursor += 1) {
      const current = queue[cursor];
      for (const next of neighbors(current)) {
        if (deadends.has(next) || result.has(next)) continue;
        result.set(next, result.get(current) + 1);
        queue.push(next);
      }
    }
    return result;
  }

  function rotate(position, step) {
    if (finished) return;
    const digit = (Number(code[position]) + step + 10) % 10;
    const next = `${code.slice(0, position)}${digit}${code.slice(position + 1)}`;
    if (deadends.has(next)) {
      setStatus(shell, t(`${next} เป็นรหัสต้องห้าม จึงหมุนเข้าไปไม่ได้`, `${next} is forbidden, so that turn is blocked.`), "error");
      showFeedback(shell, "error", t("ลองหมุนวงล้ออีกทางหนึ่ง", "Try turning the wheel the other way."));
      return;
    }
    code = next;
    turns += 1;
    clearFeedback(shell);
    setStatus(shell, code === target
      ? t("ถึงรหัสเป้าหมายแล้ว กดส่งรหัสเพื่อจบ", "Target reached. Submit the code to finish.")
      : t(`หมุนแล้ว ${turns} ครั้ง · เหลืออย่างน้อย ${distance.get(code) ?? "—"} ครั้ง`, `${turns} turn(s) · at least ${distance.get(code) ?? "—"} more to go.`));
    render();
  }

  function render() {
    targetLabel.replaceChildren(
      element("span", "", t("รหัสเป้าหมาย", "Target")),
      element("strong", "", target),
    );
    currentLabel.textContent = t(`รหัสปัจจุบัน ${code} · หมุน ${turns} ครั้ง`, `Current code ${code} · ${turns} turn(s)`);
    wheels.replaceChildren(...code.split("").map((digit, position) => {
      const wheel = element("div", "lock-wheel");
      wheel.style.display = "grid";
      wheel.style.justifyItems = "center";
      const up = actionButton("＋", () => rotate(position, 1), "button-outline");
      const face = element("div", "choice-tile", digit);
      face.setAttribute("aria-label", t(`หลักที่ ${position + 1}: ${digit}`, `Digit ${position + 1}: ${digit}`));
      const down = actionButton("−", () => rotate(position, -1), "button-outline");
      up.setAttribute("aria-label", t(`เพิ่มหลักที่ ${position + 1}`, `Increase digit ${position + 1}`));
      down.setAttribute("aria-label", t(`ลดหลักที่ ${position + 1}`, `Decrease digit ${position + 1}`));
      up.disabled = finished;
      down.disabled = finished;
      wheel.append(up, face, down);
      return wheel;
    }));
    deadendLabel.textContent = t(`รหัสต้องห้าม: ${[...deadends].join(", ")}`, `Forbidden codes: ${[...deadends].join(", ")}`);
    submitButton.disabled = finished;
  }

  function checkCode() {
    if (finished) return;
    if (code === target) {
      finished = true;
      setStatus(shell, t(`เปิดล็อกสำเร็จใน ${turns} ครั้ง`, `Lock opened in ${turns} turn(s).`), "success");
      showFeedback(shell, "success", t("รหัสตรงกับเป้าหมาย", "The code matches the target."));
    } else {
      setStatus(shell, t(`รหัส ${code} ยังไม่ใช่เป้าหมาย ${target}`, `${code} is not the target code ${target}.`), "error");
      showFeedback(shell, "error", t("หมุนวงล้อต่อเพื่อไปให้ถึงรหัสเป้าหมาย", "Keep turning the wheels to reach the target."));
    }
    render();
  }

  function newRound() {
    target = String(randomInteger(1, 9999)).padStart(4, "0");
    do {
      deadends = new Set();
      const count = randomSize(6, maxDeadends);
      while (deadends.size < count) {
        const candidate = String(randomInteger(0, 9999)).padStart(4, "0");
        if (candidate !== startCode && candidate !== target) deadends.add(candidate);
      }
      distance = distancesFromTarget();
    } while (!distance.has(startCode));
    code = startCode;
    turns = 0;
    finished = false;
    clearFeedback(shell);
    setStatus(shell, t(`เริ่มที่ ${startCode} แล้วหมุนไปยัง ${target}`, `Starting at ${startCode}. Turn the wheels to reach ${target}.`));
    render();
  }

  newRound();
}
