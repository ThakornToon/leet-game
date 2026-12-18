import {
  DEFAULT_COLS,
  DEFAULT_ROWS,
  MAX_DIM,
  MIN_DIM,
  buildOddCellsSteps,
  randomizeOddCells,
} from "./odd-cells-core.js";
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

function statBox(label, value, accent = false) {
  const item = element("div", `obp-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "obp-stat-label", label), element("strong", "obp-stat-value", value));
  return item;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Cells with Odd Values in a Matrix", "Cells with Odd Values in a Matrix"),
    description: t(
      "เริ่มจากตารางค่า 0 ทั้งหมด แล้วเพิ่มค่า +1 ให้ทั้งแถว ri และทั้งคอลัมน์ ci ตามคำสั่ง [ri, ci] ทีละคู่ เพื่อนับจำนวนช่องที่เป็นเลขคี่",
      "Start with an all-zero matrix, increment row ri and column ci by +1 for each [ri, ci] pair, and count cells with odd values.",
    ),
  });

  let rows = DEFAULT_ROWS;
  let cols = DEFAULT_COLS;
  let indices = [
    [0, 1],
    [1, 1],
  ];
  let steps = buildOddCellsSteps(rows, cols, indices);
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

  const legend = element("div", "obp-legend");
  const addLegend = (swatchClass, label) => {
    const item = element("span", "obp-legend-item");
    item.append(element("span", `obp-legend-swatch ${swatchClass}`), element("span", "", label));
    legend.append(item);
  };
  addLegend("oc-swatch-odd", t("เลขคี่ (Odd)", "Odd value"));
  addLegend("oc-swatch-even", t("เลขคู่ (Even)", "Even value"));
  addLegend("oc-swatch-hit", t("แถว/คอลัมน์ที่เพิ่งเพิ่ม", "Incremented row/col"));

  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("ลำดับคำสั่ง (คลิกเพื่อข้ามไปขั้นนั้น)", "Operation history (click to jump)"));
  const logList = element("div", "obp-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, stepCard, matrixWrap, legend, logSection);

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
    t("นับจำนวนครั้งที่แถวและคอลัมน์ถูกบวก", "Count row and column increments"),
    t(
      "ค่าในช่อง (r, c) คือจำนวนครั้งที่แถว r ถูกเลือก + จำนวนครั้งที่คอลัมน์ c ถูกเลือก หากผลรวมเป็นเลขคี่ ช่องนั้นก็จะเป็นเลขคี่",
      "The value at (r, c) equals rowOps[r] + colOps[c]. A cell is odd iff this sum is odd.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("นับความถี่แถวและคอลัมน์", "Row & column parity count"),
    t("อัปเดตตัวนับแถว/คอลัมน์แล้วคำนวณจำนวนช่องคี่ได้ทันที", "Track row/col counts and compute odd cells."),
    [
      [t("เวลา", "Time"), "O(L + m · n)", t("L = จำนวนคำสั่ง", "L = number of indices")],
      [t("หน่วยความจำ", "Space"), "O(m + n)", t("เก็บตัวนับแถวและคอลัมน์", "Row & column counters")],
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
      const next = randomizeOddCells(rows, cols);
      indices = next.indices;
      rebuild();
    },
  });

  function rebuild() {
    steps = buildOddCellsSteps(rows, cols, indices);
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
    const next = randomizeOddCells(rows, cols);
    indices = next.indices;
    rebuild();
  }

  function render() {
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;

    statsRow.replaceChildren(
      statBox(t("ขนาดกระดาน", "Matrix"), `${rows} × ${cols}`),
      statBox(t("คำสั่งที่", "Operation"), `${Math.max(0, step.opIndex + 1)} / ${indices.length}`),
      statBox(t("พิกัด [ri, ci]", "Index pair"), step.kind === "op" ? `[${step.ri}, ${step.ci}]` : "-"),
      statBox(t("ช่องเลขคี่", "Odd cells"), String(step.oddCount), done || step.oddCount > 0),
    );

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Initial state");
      stepTitle.textContent = t(`เมทริกซ์ ${rows} × ${cols} ค่าเริ่มต้นเป็น 0 ทั้งหมด`, `${rows} × ${cols} matrix initialized to zeros`);
      stepBody.textContent = t(
        `มีคำสั่งทั้งหมด ${indices.length} คู่ กด "ขั้นถัดไป" เพื่อบวกแถวและคอลัมน์ทีละคู่`,
        `${indices.length} index pairs queued. Press "Next step" to apply each increment.`,
      );
      stepMath.textContent = `indices = [${indices.map(([r, c]) => `[${r},${c}]`).join(", ")}]`;
    } else if (step.kind === "op") {
      stepKicker.textContent = t(`คำสั่งที่ ${step.opIndex + 1} / ${indices.length}`, `Operation ${step.opIndex + 1} / ${indices.length}`);
      stepTitle.textContent = t(
        `เพิ่มแถว R${step.ri} (+1) และคอลัมน์ C${step.ci} (+1)`,
        `Increment row R${step.ri} (+1) and column C${step.ci} (+1)`,
      );
      stepBody.textContent = t(
        `ช่องจุดตัด (${step.ri}, ${step.ci}) เพิ่มขึ้น +2 ส่วนช่องอื่นในแถว/คอลัมน์นี้เพิ่ม +1 (ตอนนี้มีเลขคี่ ${step.oddCount} ช่อง)`,
        `Intersection (${step.ri}, ${step.ci}) gets +2; other cells in row/col get +1 (${step.oddCount} odd cells now).`,
      );
      stepMath.textContent = `row[${step.ri}] += 1,  col[${step.ci}] += 1   →   oddCount = ${step.oddCount}`;
    } else {
      stepKicker.textContent = t("สรุปผลลัพธ์", "Final result");
      stepTitle.textContent = t(`มีช่องที่เป็นเลขคี่ทั้งหมด ${step.oddCount} ช่อง`, `Total odd cells: ${step.oddCount}`);
      stepBody.textContent = t(
        `ดำเนินการครบทั้ง ${indices.length} คำสั่งแล้ว`,
        `All ${indices.length} operations complete.`,
      );
      stepMath.textContent = `oddCells = ${step.oddCount} / ${rows * cols}`;
      showFeedback(
        shell,
        "success",
        t(`จำนวนช่องเลขคี่ทั้งหมด: ${step.oddCount}`, `Odd-valued cells: ${step.oddCount}`),
      );
    }

    matrixGrid.style.setProperty("--tm-cols", String(cols));
    matrixGrid.replaceChildren();
    matrixGrid.append(element("div", "tm-corner", ""));
    for (let c = 0; c < cols; c += 1) {
      matrixGrid.append(element("div", `tm-col-header${step.kind === "op" && step.ci === c ? " is-active" : ""}`, `C${c}`));
    }
    for (let r = 0; r < rows; r += 1) {
      matrixGrid.append(element("div", `tm-row-header${step.kind === "op" && step.ri === r ? " is-active" : ""}`, `R${r}`));
      for (let c = 0; c < cols; c += 1) {
        const val = step.grid[r][c];
        const isOdd = val % 2 === 1;
        const isHit = step.kind === "op" && (step.ri === r || step.ci === c);
        const cell = element(
          "div",
          `tm-cell${isOdd ? " oc-is-odd" : ""}${isHit ? " oc-is-hit" : ""}`,
          String(val),
        );
        matrixGrid.append(cell);
      }
    }

    logList.replaceChildren(
      ...steps.map((s, idx) => {
        const btn = element("button", `obp-log-chip${idx === stepIndex ? " is-current" : ""}`);
        btn.type = "button";
        if (s.kind === "intro") btn.textContent = t("เริ่ม", "Start");
        else if (s.kind === "op") btn.textContent = `[${s.ri},${s.ci}]`;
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
        ? t(`ช่องเลขคี่ทั้งหมด ${step.oddCount} ช่อง`, `Total odd cells: ${step.oddCount}`)
        : t(`ขั้นที่ ${stepIndex} / ${steps.length - 1} · ช่องเลขคี่ ${step.oddCount}`, `Step ${stepIndex} / ${steps.length - 1} · Odd: ${step.oddCount}`),
      done ? "success" : "",
    );
  }

  render();
}
