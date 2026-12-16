import {
  MAX_MOVES,
  MIN_MOVES,
  buildRobotSteps,
  randomizeRobotMoves,
} from "./robot-return-core.js";
import {
  actionButton,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  labelledInput,
  setStatus,
  settingsPanel,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const AUTO_DELAY_MS = 800;

function statBox(label, value, accent = false) {
  const item = element("div", `obp-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "obp-stat-label", label), element("strong", "obp-stat-value", value));
  return item;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Robot Return to Origin", "Robot Return to Origin"),
    description: t(
      "เดินหุ่นยนต์จากจุดเริ่มต้น (0, 0) ตามลำดับคำสั่ง U/D/L/R แล้วตรวจว่าสุดท้ายกลับมาที่จุด (0, 0) หรือไม่",
      "Move the robot from (0, 0) following U/D/L/R commands and check whether it returns to the origin (0, 0).",
    ),
  });

  let moveCount = 6;
  let moves = ["U", "D", "L", "R", "U", "D"];
  let steps = buildRobotSteps(moves);
  let stepIndex = 0;
  let autoTimer = null;

  const statsRow = element("div", "obp-stats");

  const stepCard = element("section", "obp-step-card");
  const stepKicker = element("p", "obp-step-kicker", "");
  const stepTitle = element("h3", "obp-step-title", "");
  const stepBody = element("p", "obp-step-body", "");
  stepCard.append(stepKicker, stepTitle, stepBody);

  const gridWrap = element("div", "obp-stage");
  const grid = element("div", "obp-grid");
  gridWrap.append(grid);

  const movesStrip = element("div", "number-tiles");
  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("ลำดับคำสั่ง (คลิกเพื่อข้ามไปขั้นนั้น)", "Move history (click to jump)"));
  const logList = element("div", "obp-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, stepCard, gridWrap, movesStrip, logSection);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("แนวคิด", "Approach"),
    t("นับการเคลื่อนที่แกน X และแกน Y", "Track net X and Y displacement"),
    t(
      "U (+1 แกน Y) กับ D (-1 แกน Y) ต้องหักล้างกันหมด และ L (-1 แกน X) กับ R (+1 แกน X) ต้องหักล้างกันหมด จึงจะกลับมาที่ (0, 0)",
      "U (+1 Y) and D (-1 Y) must cancel out, and L (-1 X) and R (+1 X) must cancel out to return to (0, 0).",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("สแกนคำสั่ง 1 รอบ", "Single-pass simulation"),
    t("เก็บเพียงพิกัด (x, y) ปัจจุบัน", "Tracks only the current (x, y) coordinates."),
    [
      [t("เวลา", "Time"), "O(N)", t("เดินตามความยาวคำสั่ง N", "N moves")],
      [t("หน่วยความจำ", "Space"), "O(1)", t("ตัวแปร x และ y", "Only x and y counters")],
    ],
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าขนาด", "Size settings"),
    t("กำหนดจำนวนคำสั่งเดิน", "Set number of moves"),
  );
  const countField = labelledInput(t(`จำนวนคำสั่ง (${MIN_MOVES}–${MAX_MOVES})`, `Moves (${MIN_MOVES}–${MAX_MOVES})`), {
    type: "number",
    value: moveCount,
    min: MIN_MOVES,
    max: MAX_MOVES,
    step: 1,
  });
  const applyButton = actionButton(t("ใช้ค่าและสุ่มคำสั่งใหม่", "Apply size & randomize"), applySettings, "button-outline");
  countField.input.addEventListener("input", () => countField.input.setCustomValidity(""));
  settings.append(countField.label, applyButton);

  function applySettings() {
    const n = countField.input.valueAsNumber;
    countField.input.setCustomValidity(Number.isInteger(n) && n >= MIN_MOVES && n <= MAX_MOVES ? "" : t(`ใส่ ${MIN_MOVES}–${MAX_MOVES}`, `Enter ${MIN_MOVES}–${MAX_MOVES}`));
    if (!countField.input.reportValidity()) return;
    stopAuto();
    moveCount = n;
    moves = randomizeRobotMoves(moveCount);
    rebuild();
  }

  function rebuild() {
    steps = buildRobotSteps(moves);
    stepIndex = 0;
    countField.input.value = String(moves.length);
    clearFeedback(shell);
    render();
  }

  function stopAuto() {
    if (autoTimer !== null) {
      window.clearInterval(autoTimer);
      autoTimer = null;
    }
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
    autoButton.classList.remove("is-active");
  }

  function toggleAuto() {
    if (autoTimer !== null) {
      stopAuto();
      return;
    }
    if (stepIndex >= steps.length - 1) stepIndex = 0;
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    autoButton.classList.add("is-active");
    autoTimer = window.setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      render();
      if (stepIndex >= steps.length - 1) stopAuto();
    }, AUTO_DELAY_MS);
    render();
  }

  function previousStep() {
    stopAuto();
    if (stepIndex <= 0) return;
    stepIndex -= 1;
    clearFeedback(shell);
    render();
  }

  function nextStep() {
    stopAuto();
    if (stepIndex >= steps.length - 1) return;
    stepIndex += 1;
    render();
  }

  function showResult() {
    stopAuto();
    stepIndex = steps.length - 1;
    render();
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    clearFeedback(shell);
    render();
  }

  function randomize() {
    stopAuto();
    moves = randomizeRobotMoves(moveCount);
    rebuild();
  }

  function render() {
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;
    const dist = Math.abs(step.x) + Math.abs(step.y);

    statsRow.replaceChildren(
      statBox(t("คำสั่ง", "Moves"), `${Math.max(0, stepIndex)} / ${moves.length}`),
      statBox(t("ตำแหน่ง (x, y)", "Position (x, y)"), `(${step.x}, ${step.y})`),
      statBox(t("ระยะห่างจาก (0,0)", "Distance"), String(dist), step.atOrigin),
    );

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Initial state");
      stepTitle.textContent = t("หุ่นยนต์อยู่ที่จุดเริ่มต้น (0, 0)", "Robot starts at origin (0, 0)");
      stepBody.textContent = t(`มี ${moves.length} คำสั่ง กด "ขั้นถัดไป" เพื่อเดินทีละก้าว`, `${moves.length} moves queued. Press "Next step" to walk.`);
    } else if (step.kind === "move") {
      stepKicker.textContent = t(`ก้าวที่ ${stepIndex} / ${moves.length}`, `Move ${stepIndex} / ${moves.length}`);
      stepTitle.textContent = t(`เดิน "${step.move}" → (${step.x}, ${step.y})`, `Move "${step.move}" → (${step.x}, ${step.y})`);
      stepBody.textContent = step.atOrigin
        ? t("หุ่นยนต์เดินกลับมาถึงจุด (0, 0) แล้ว", "The robot is currently back at (0, 0).")
        : t(`ห่างจากจุดเริ่มต้น ${dist} ช่อง`, `${dist} step(s) away from the origin.`);
    } else {
      stepKicker.textContent = t("สรุปผลลัพธ์", "Final result");
      stepTitle.textContent = step.atOrigin
        ? t("กลับมาที่ (0, 0) สำเร็จ (true)", "Returned to (0, 0) (true)")
        : t(`จบที่ (${step.x}, ${step.y}) ไม่ใช่จุดเริ่มต้น (false)`, `Ended at (${step.x}, ${step.y}), not origin (false)`);
      stepBody.textContent = step.atOrigin
        ? t("การเดินขึ้น-ลง และซ้าย-ขวา หักล้างกันครบพอดี", "All vertical and horizontal moves canceled out.")
        : t(`ยังเหลือระยะห่างจาก (0, 0) อีก ${dist} ช่อง`, `Still ${dist} unit(s) away from (0, 0).`);
      showFeedback(
        shell,
        step.atOrigin ? "success" : "error",
        step.atOrigin ? "true — (0, 0)" : `false — (${step.x}, ${step.y})`,
      );
    }

    // Compute dynamic grid bounds around all trail points
    const fullTrail = steps[steps.length - 1].trail;
    const xs = fullTrail.map((p) => p[0]);
    const ys = fullTrail.map((p) => p[1]);
    const minX = Math.min(-1, ...xs);
    const maxX = Math.max(1, ...xs);
    const minY = Math.min(-1, ...ys);
    const maxY = Math.max(1, ...ys);
    const cols = maxX - minX + 1;
    const visitedSet = new Set(step.trail.map(([x, y]) => `${x},${y}`));

    grid.style.setProperty("--obp-cols", String(cols));
    grid.replaceChildren();
    for (let y = maxY; y >= minY; y -= 1) {
      for (let x = minX; x <= maxX; x += 1) {
        const isCurrent = x === step.x && y === step.y;
        const isOrigin = x === 0 && y === 0;
        const isVisited = visitedSet.has(`${x},${y}`);
        const cell = element(
          "div",
          `obp-cell${isOrigin ? " is-start" : ""}${isVisited ? " is-active" : ""}`,
        );
        cell.append(
          element("span", "obp-cell-coord", `${x},${y}`),
          element("strong", "obp-cell-val", isCurrent ? "🤖" : isOrigin ? "O" : isVisited ? "·" : ""),
        );
        grid.append(cell);
      }
    }

    movesStrip.replaceChildren(
      ...moves.map((m, idx) =>
        element(
          "span",
          `choice-tile${idx === step.moveIndex ? " is-selected" : ""}${idx < step.moveIndex ? " is-matched" : ""}`,
          m,
        ),
      ),
    );

    logList.replaceChildren(
      ...steps.map((s, idx) => {
        const btn = element("button", `obp-log-chip${idx === stepIndex ? " is-current" : ""}`);
        btn.type = "button";
        btn.textContent = idx === 0 ? t("เริ่ม", "Start") : `${idx}:${s.move}`;
        btn.addEventListener("click", () => {
          stopAuto();
          stepIndex = idx;
          clearFeedback(shell);
          render();
        });
        return btn;
      }),
    );

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = done;
    resultButton.disabled = done;

    setStatus(
      shell,
      done
        ? step.atOrigin
          ? t("กลับมาที่ (0, 0) (true)", "Returned to origin (true)")
          : t(`จบที่ (${step.x}, ${step.y}) (false)`, `Ended at (${step.x}, ${step.y}) (false)`)
        : t(`ก้าวที่ ${stepIndex} / ${moves.length} · ตำแหน่ง (${step.x}, ${step.y})`, `Move ${stepIndex} / ${moves.length} · (${step.x}, ${step.y})`),
      done ? (step.atOrigin ? "success" : "error") : "",
    );
  }

  render();
}
