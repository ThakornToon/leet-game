import {
  DEFAULT_COLS,
  DEFAULT_ROWS,
  MAX_DIM,
  MIN_DIM,
  buildShiftGridSteps,
  randomizeShiftGrid,
} from "./shift-grid-core.js";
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

const AUTO_DELAY_MS = 850;

const INITIAL_GRID = [
  [1, 2, 3],
  [4, 5, 6],
  [7, 8, 9],
];

function statBox(label, value, accent = false) {
  const item = element("div", `obp-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "obp-stat-label", label), element("strong", "obp-stat-value", value));
  return item;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Shift 2D Grid", "Shift 2D Grid"),
    description: t(
      "เลื่อนทุกช่องในตาราง 2 มิติไปทางขวา 1 ตำแหน่งต่อรอบ (ช่องสุดท้ายของแถวจะขึ้นแถวใหม่ และมุมขวาล่างจะวนกลับมาที่มุมซ้ายบน) ทั้งหมด k รอบ",
      "Shift every cell in the 2D grid right by 1 position per step (wrapping rows and bottom-right to top-left) for k shifts.",
    ),
  });

  let rows = DEFAULT_ROWS;
  let cols = DEFAULT_COLS;
  let grid = INITIAL_GRID.map((r) => [...r]);
  let k = 3;
  let steps = buildShiftGridSteps(grid, k);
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

  const flatWrap = element("div", "sg-flat-wrap");
  const flatLabel = element("p", "obp-log-title", t("มุมมองแถวเดียว 1D (เลื่อนขวาทีละ 1 ช่อง)", "Flattened 1D view (rotate right by 1)"));
  const flatStrip = element("div", "number-tiles");
  flatWrap.append(flatLabel, flatStrip);

  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("ลำดับการเลื่อน (คลิกเพื่อข้ามไปขั้นนั้น)", "Shift history (click to jump)"));
  const logList = element("div", "obp-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, stepCard, matrixWrap, flatWrap, logSection);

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
    t("แปลงพิกัดแบบวนรอบด้วย Modulo", "Circular index mapping via modulo"),
    t(
      "การเลื่อน 2 มิติเทียบเท่ากับการคลี่เป็นแถวเดียวความยาว m×n แล้วหมุนขวา k ครั้ง โดยดัชนีใหม่ = (idx + k) % (m × n)",
      "A 2D shift is equivalent to flattening into 1D of length m×n and rotating right by k: newIdx = (idx + k) % (m × n).",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("คำนวณตำแหน่งใหม่โดยตรง", "Direct index mapping"),
    t("วางทุกช่องลงตำแหน่งปลายทางได้ในรอบเดียว", "Places every cell at its final shifted position in one pass."),
    [
      [t("เวลา", "Time"), "O(m · n)", t("อ่านและเขียนทุกช่อง 1 ครั้ง", "One pass over m × n cells")],
      [t("หน่วยความจำ", "Space"), "O(m · n)", t("ตารางผลลัพธ์ใหม่", "Output 2D grid")],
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
      rows = nextRows;
      cols = nextCols;
      const next = randomizeShiftGrid(rows, cols);
      grid = next.grid;
      k = next.k;
      rebuild();
    },
  });

  function rebuild() {
    steps = buildShiftGridSteps(grid, k);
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
    const next = randomizeShiftGrid(rows, cols);
    grid = next.grid;
    k = next.k;
    rebuild();
  }

  function render() {
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;
    const total = rows * cols;

    statsRow.replaceChildren(
      statBox(t("ขนาดกระดาน", "Grid size"), `${rows} × ${cols}`),
      statBox(t("เลื่อนแล้ว", "Shifts"), `${step.shift} / ${k}`),
      statBox(t("ค่าที่วนมา (0,0)", "Wrapped to (0,0)"), step.wrappedVal !== null ? String(step.wrappedVal) : "-"),
      statBox(t("เลื่อนสุทธิ", "Net shift"), `+${step.shift % total}`, done),
    );

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Initial state");
      stepTitle.textContent = t(`ตารางขนาด ${rows} × ${cols} พร้อมเลื่อน ${k} รอบ`, `${rows} × ${cols} grid ready for ${k} shift(s)`);
      stepBody.textContent = t(
        `กด "ขั้นถัดไป" เพื่อดูการเลื่อนทุกช่องไปข้างหน้า 1 ตำแหน่งทีละรอบ`,
        `Press "Next step" to shift every element forward by 1 cell per round.`,
      );
      stepMath.textContent = `k = ${k},  totalCells = ${total},  k % ${total} = ${k % total}`;
    } else if (step.kind === "shift") {
      stepKicker.textContent = t(`รอบที่ ${step.shift} / ${k}`, `Shift ${step.shift} / ${k}`);
      stepTitle.textContent = t(
        `เลื่อนขวา 1 ตำแหน่ง → ค่า ${step.wrappedVal} วนมาที่ (0, 0)`,
        `Shifted right by 1 → ${step.wrappedVal} wrapped to (0, 0)`,
      );
      stepBody.textContent = t(
        `ทุกช่องขยับไป 1 ตำแหน่ง และค่าสุดท้าย (${step.wrappedVal}) วนกลับมาเริ่มต้นที่มุมซ้ายบน`,
        `Every cell moved forward by 1; the last value (${step.wrappedVal}) wrapped around to top-left.`,
      );
      stepMath.textContent = `flat = [${step.flat.join(", ")}]`;
    } else {
      stepKicker.textContent = t("สรุปผลลัพธ์", "Final result");
      stepTitle.textContent = t(`เลื่อนตารางครบ ${k} รอบแล้ว`, `Completed all ${k} shifts`);
      stepBody.textContent = t(
        `ได้ตารางผลลัพธ์หลังจากเลื่อนวนทั้งหมด ${k} ครั้ง`,
        `Final 2D grid after ${k} circular shifts.`,
      );
      stepMath.textContent = step.grid.map((row) => `[${row.join(", ")}]`).join("  |  ");
      showFeedback(shell, "success", t(`เลื่อนครบ ${k} รอบเรียบร้อย`, `Shifted ${k} time(s)`));
    }

    matrixGrid.style.setProperty("--tm-cols", String(cols));
    matrixGrid.replaceChildren();
    matrixGrid.append(element("div", "tm-corner", ""));
    for (let c = 0; c < cols; c += 1) {
      matrixGrid.append(element("div", "tm-col-header", `C${c}`));
    }
    for (let r = 0; r < rows; r += 1) {
      matrixGrid.append(element("div", "tm-row-header", `R${r}`));
      for (let c = 0; c < cols; c += 1) {
        const isWrapped = step.kind === "shift" && r === 0 && c === 0;
        const cell = element(
          "div",
          `tm-cell${isWrapped ? " is-current" : ""}`,
          String(step.grid[r][c]),
        );
        matrixGrid.append(cell);
      }
    }

    flatStrip.replaceChildren(
      ...step.flat.map((v, idx) =>
        element(
          "span",
          `choice-tile${step.kind === "shift" && idx === 0 ? " is-selected" : ""}`,
          String(v),
        ),
      ),
    );

    logList.replaceChildren(
      ...steps.map((s, idx) => {
        const btn = element("button", `obp-log-chip${idx === stepIndex ? " is-current" : ""}`);
        btn.type = "button";
        if (s.kind === "intro") btn.textContent = t("เริ่ม", "Start");
        else if (s.kind === "shift") btn.textContent = t(`รอบ ${s.shift}`, `Shift ${s.shift}`);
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
        ? t(`เลื่อนครบ ${k} รอบแล้ว`, `Completed ${k} shifts`)
        : t(`รอบที่ ${step.shift} / ${k}`, `Shift ${step.shift} / ${k}`),
      done ? "success" : "",
    );
  }

  render();
}
