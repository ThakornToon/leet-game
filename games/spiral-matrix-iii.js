import {
  DEFAULT_COLS,
  DEFAULT_ROWS,
  MAX_DIM,
  MIN_DIM,
  SPIRAL_DIRS,
  buildSpiralIIISteps,
  randomizeSpiralIII,
} from "./spiral-matrix-iii-core.js";
import {
  actionButton,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  gridDimensionsControl,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const AUTO_DELAY_MS = 650;

function statBox(label, value, accent = false) {
  const item = element("div", `obp-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "obp-stat-label", label), element("strong", "obp-stat-value", value));
  return item;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Spiral Matrix III", "Spiral Matrix III"),
    description: t(
      "เริ่มเดินจาก (rStart, cStart) เป็นเกลียวตามเข็มนาฬิกา (→ ↓ ← ↑) ด้วยระยะก้าว 1, 1, 2, 2, 3, 3... และบันทึกเฉพาะช่องที่อยู่ในกระดาน",
      "Walk clockwise in a spiral (→ ↓ ← ↑) with leg lengths 1, 1, 2, 2, 3, 3... from (rStart, cStart), recording cells inside the grid.",
    ),
  });

  let rows = DEFAULT_ROWS;
  let cols = DEFAULT_COLS;
  let rStart = 1;
  let cStart = 1;
  let steps = buildSpiralIIISteps(rows, cols, rStart, cStart);
  let stepIndex = 0;
  let autoTimer = null;

  const statsRow = element("div", "obp-stats");

  const stepCard = element("section", "obp-step-card");
  const stepKicker = element("p", "obp-step-kicker", "");
  const stepTitle = element("h3", "obp-step-title", "");
  const stepBody = element("p", "obp-step-body", "");
  const stepMath = element("p", "obp-step-math", "");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath);

  const matrixWrap = element("div", "oc-matrix-wrap");
  const matrixGrid = element("div", "tm-matrix");
  matrixWrap.append(matrixGrid);

  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("ลำดับการเดิน (คลิกเพื่อข้ามไปขั้นนั้น)", "Visit history (click to jump)"));
  const logList = element("div", "obp-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, stepCard, matrixWrap, logSection);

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
    t("เดินเกลียวขยายระยะก้าวทีละ 2 ด้าน", "Expanding spiral legs (1,1,2,2,3,3...)"),
    t(
      "วนทิศ → ↓ ← ↑ โดยเพิ่มระยะก้าวทุกๆ 2 ทิศทาง แม้บางก้าวจะออกนอกขอบกระดาน แต่เมื่อวนกลับเข้ามาในขอบเขตก็บันทึกตามลำดับจนครบ",
      "Cycle directions → ↓ ← ↑, incrementing leg length every 2 turns. Skip out-of-bounds steps and record in-bounds cells until all are visited.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("เดินเกลียวครอบคลุมกระดาน", "Spiral sweep"),
    t("พื้นที่เกลียวกว้างสุดตามด้านที่ยาวที่สุดของกระดาน", "Spiral bounds scale with max(R, C)²."),
    [
      [t("เวลา", "Time"), "O(max(R, C)²)", t("R = แถว, C = คอลัมน์", "R = rows, C = cols")],
      [t("หน่วยความจำ", "Space"), "O(R · C)", t("เก็บลำดับพิกัดทั้งหมด", "Visited coordinates list")],
    ],
  );

  gridDimensionsControl(shell.sidebar, {
    rows,
    cols,
    minRows: MIN_DIM,
    maxRows: MAX_DIM,
    minCols: MIN_DIM,
    maxCols: MAX_DIM,
    onApply(nextRows, nextCols) {
      stopAuto();
      const next = randomizeSpiralIII(nextRows, nextCols);
      rows = next.rows;
      cols = next.cols;
      rStart = next.rStart;
      cStart = next.cStart;
      rebuild();
    },
  });

  function rebuild() {
    steps = buildSpiralIIISteps(rows, cols, rStart, cStart);
    stepIndex = 0;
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
    clearFeedback(shell);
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
    const next = randomizeSpiralIII(rows, cols);
    rStart = next.rStart;
    cStart = next.cStart;
    rebuild();
  }

  function render() {
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;
    const total = rows * cols;
    const dir = SPIRAL_DIRS[step.dirIdx];

    statsRow.replaceChildren(
      statBox(t("ขนาดกระดาน", "Grid"), `${rows} × ${cols}`),
      statBox(t("จุดเริ่ม", "Start"), `(${rStart}, ${cStart})`),
      statBox(t("ตำแหน่งล่าสุด", "Current"), `(${step.r}, ${step.c}) ${dir.arrow}`),
      statBox(t("เยี่ยมชมแล้ว", "Visited"), `${step.visited.length} / ${total}`, done),
    );

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Initial state");
      stepTitle.textContent = t(`เริ่มที่ (${rStart}, ${cStart}) เป็นช่องที่ 1`, `Start at (${rStart}, ${cStart}) as cell #1`);
      stepBody.textContent = t(
        `กด "ขั้นถัดไป" เพื่อเดินวนเป็นเกลียวจนครบทั้ง ${total} ช่อง`,
        `Press "Next step" to spiral until all ${total} cells are visited.`,
      );
      stepMath.textContent = `visited = [(${rStart}, ${cStart})]`;
    } else if (step.kind === "visit") {
      stepKicker.textContent = t(`ช่องที่ ${step.order} / ${total}`, `Cell ${step.order} / ${total}`);
      stepTitle.textContent = t(
        `เดินทิศ ${dir.arrow} (${dir.nameTh}) → เข้าช่อง (${step.r}, ${step.c})`,
        `Move ${dir.arrow} (${dir.nameEn}) → visited (${step.r}, ${step.c})`,
      );
      stepBody.textContent = t(
        `บันทึก (${step.r}, ${step.c}) เป็นลำดับที่ ${step.order}`,
        `Recorded (${step.r}, ${step.c}) as #${step.order}.`,
      );
      stepMath.textContent = `order[${step.r}][${step.c}] = ${step.order}`;
    } else {
      stepKicker.textContent = t("สรุปผลลัพธ์", "Final result");
      stepTitle.textContent = t(`กวาดพื้นที่ครบทั้ง ${total} ช่องแล้ว`, `Visited all ${total} cells in spiral order`);
      stepBody.textContent = t(
        `ลำดับพิกัดทั้งหมด: ${step.visited.map(([r, c]) => `[${r},${c}]`).join(" → ")}`,
        `Full spiral order: ${step.visited.map(([r, c]) => `[${r},${c}]`).join(" → ")}`,
      );
      stepMath.textContent = `totalVisited = ${total}`;
      showFeedback(shell, "success", t(`กวาดครบ ${total} ช่องสำเร็จ`, `Visited all ${total} cells`));
    }

    matrixGrid.style.setProperty("--tm-cols", String(cols));
    matrixGrid.replaceChildren();
    matrixGrid.append(element("div", "tm-corner", ""));
    for (let c = 0; c < cols; c += 1) {
      matrixGrid.append(element("div", `tm-col-header${step.c === c && !done ? " is-active" : ""}`, `C${c}`));
    }
    for (let r = 0; r < rows; r += 1) {
      matrixGrid.append(element("div", `tm-row-header${step.r === r && !done ? " is-active" : ""}`, `R${r}`));
      for (let c = 0; c < cols; c += 1) {
        const ord = step.orderGrid[r][c];
        const isCurrent = !done && r === step.r && c === step.c;
        const isDone = ord !== null && !isCurrent;
        matrixGrid.append(
          element(
            "div",
            `tm-cell${isCurrent ? " is-current" : ""}${isDone ? " is-done" : ""}${ord === null ? " is-empty" : ""}`,
            ord === null ? "·" : String(ord),
          ),
        );
      }
    }

    logList.replaceChildren(
      ...steps.map((s, idx) => {
        const btn = element("button", `obp-log-chip${idx === stepIndex ? " is-current" : ""}`);
        btn.type = "button";
        if (s.kind === "intro") btn.textContent = t("เริ่ม", "Start");
        else if (s.kind === "visit") btn.textContent = `${s.order}:(${s.r},${s.c})`;
        else btn.textContent = t("สรุป", "Result");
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
        ? t(`กวาดครบ ${total} ช่องแล้ว`, `Visited all ${total} cells`)
        : t(`ช่องที่ ${step.visited.length} / ${total} · (${step.r}, ${step.c})`, `Cell ${step.visited.length} / ${total} · (${step.r}, ${step.c})`),
      done ? "success" : "",
    );
  }

  render();
}
