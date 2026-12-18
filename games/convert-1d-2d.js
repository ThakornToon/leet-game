import {
  DEFAULT_COLS,
  DEFAULT_ROWS,
  MAX_DIM,
  MIN_DIM,
  build1DTo2DSteps,
  randomize1DTo2D,
} from "./convert-1d-2d-core.js";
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

const AUTO_DELAY_MS = 750;

function statBox(label, value, accent = false) {
  const item = element("div", `obp-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "obp-stat-label", label), element("strong", "obp-stat-value", value));
  return item;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Convert 1D Array Into 2D Array", "Convert 1D Array Into 2D Array"),
    description: t(
      "กระจายสมาชิกจากอาเรย์ 1 มิติลงตาราง 2 มิติขนาด m × n ทีละช่อง โดยใช้สูตรแถว r = floor(i / n) และคอลัมน์ c = i % n",
      "Distribute elements from a 1D array into an m × n 2D grid step by step using r = floor(i / n) and c = i % n.",
    ),
  });

  let rows = DEFAULT_ROWS;
  let cols = DEFAULT_COLS;
  let original = [1, 2, 3, 4, 5, 6];
  let steps = build1DTo2DSteps(original, rows, cols);
  let stepIndex = 0;
  let autoTimer = null;

  const statsRow = element("div", "obp-stats");

  const stepCard = element("section", "obp-step-card");
  const stepKicker = element("p", "obp-step-kicker", "");
  const stepTitle = element("h3", "obp-step-title", "");
  const stepBody = element("p", "obp-step-body", "");
  const stepMath = element("p", "obp-step-math", "");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath);

  const sourceCard = element("section", "cta-card");
  const matrixWrap = element("div", "oc-matrix-wrap");
  const matrixGrid = element("div", "tm-matrix");
  matrixWrap.append(matrixGrid);

  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("ลำดับช่อง (คลิกเพื่อข้ามไปขั้นนั้น)", "Placement history (click to jump)"));
  const logList = element("div", "obp-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, stepCard, sourceCard, matrixWrap, logSection);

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
    t("คำนวณพิกัด 2D จากดัชนี 1D", "Map 1D index to 2D coordinates"),
    t(
      "หากความยาวอาเรย์เท่ากับ m × n สมาชิกตำแหน่ง i จะอยู่ที่แถว floor(i / n) และคอลัมน์ i % n",
      "When length equals m × n, index i maps to row floor(i / n) and column i % n.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("กระจายข้อมูล 1 รอบ", "Single linear pass"),
    t("อ่านทุกสมาชิกใน original เพียงครั้งเดียว", "Reads each element of original once."),
    [
      [t("เวลา", "Time"), "O(m · n)", t("จำนวนช่องทั้งหมด", "Total grid cells")],
      [t("หน่วยความจำ", "Space"), "O(m · n)", t("ตารางผลลัพธ์ขนาด m × n", "Output 2D array")],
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
      const next = randomize1DTo2D(rows, cols);
      original = next.original;
      rebuild();
    },
  });

  function rebuild() {
    steps = build1DTo2DSteps(original, rows, cols);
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
    const next = randomize1DTo2D(rows, cols);
    original = next.original;
    rebuild();
  }

  function render() {
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;

    statsRow.replaceChildren(
      statBox(t("ความยาว 1D", "1D length"), String(original.length)),
      statBox(t("ขนาด 2D", "2D size"), `${rows} × ${cols}`),
      statBox(t("ดัชนี 1D (i)", "1D index"), step.kind === "place" ? String(step.idx) : "-"),
      statBox(t("พิกัด 2D (r, c)", "2D (r, c)"), step.kind === "place" ? `(${step.r}, ${step.c})` : "-", done),
    );

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Initial state");
      stepTitle.textContent = t(`เตรียมกระจาย ${original.length} ค่าลงตาราง ${rows} × ${cols}`, `Ready to map ${original.length} items into ${rows} × ${cols}`);
      stepBody.textContent = t(
        `กด "ขั้นถัดไป" เพื่อวางสมาชิกแต่ละตัวลงตำแหน่ง (r, c)`,
        `Press "Next step" to place each element at (r, c).`,
      );
      stepMath.textContent = `r = floor(i / ${cols}),  c = i % ${cols}`;
    } else if (step.kind === "place") {
      stepKicker.textContent = t(`ช่องที่ ${step.idx + 1} / ${original.length}`, `Item ${step.idx + 1} / ${original.length}`);
      stepTitle.textContent = t(
        `วาง original[${step.idx}] = ${step.val} → grid[${step.r}][${step.c}]`,
        `Place original[${step.idx}] = ${step.val} → grid[${step.r}][${step.c}]`,
      );
      stepBody.textContent = t(
        `คำนวณแถวจาก ${step.idx} ÷ ${cols} ได้ ${step.r} และคอลัมน์จาก ${step.idx} % ${cols} ได้ ${step.c}`,
        `Row = floor(${step.idx} / ${cols}) = ${step.r}, Col = ${step.idx} % ${cols} = ${step.c}.`,
      );
      stepMath.textContent = `grid[${step.r}][${step.c}] = ${step.val}`;
    } else {
      stepKicker.textContent = t("สรุปผลลัพธ์", "Final result");
      stepTitle.textContent = t(`แปลงเป็นตาราง ${rows} × ${cols} สำเร็จ`, `Converted to ${rows} × ${cols} grid`);
      stepBody.textContent = t(
        `จัดวางครบทุกช่องเรียบร้อยแล้ว`,
        `All ${original.length} elements placed.`,
      );
      stepMath.textContent = step.grid.map((r) => `[${r.join(", ")}]`).join("  |  ");
      showFeedback(shell, "success", t(`แปลงเป็น ${rows} × ${cols} เสร็จสมบูรณ์`, `Converted to ${rows} × ${cols}`));
    }

    const srcRow = element("div", "number-tiles");
    original.forEach((v, idx) => {
      const cls = step.kind === "place" && idx === step.idx ? "is-selected" : idx <= step.idx ? "is-matched" : "";
      srcRow.append(element("span", `choice-tile ${cls}`, String(v)));
    });
    sourceCard.replaceChildren(
      element("h3", "cp-section-title", t("อาเรย์ 1 มิติ (original)", "1D array (original)")),
      srcRow,
    );

    matrixGrid.style.setProperty("--tm-cols", String(cols));
    matrixGrid.replaceChildren();
    matrixGrid.append(element("div", "tm-corner", ""));
    for (let c = 0; c < cols; c += 1) {
      matrixGrid.append(element("div", `tm-col-header${step.kind === "place" && step.c === c ? " is-active" : ""}`, `C${c}`));
    }
    for (let r = 0; r < rows; r += 1) {
      matrixGrid.append(element("div", `tm-row-header${step.kind === "place" && step.r === r ? " is-active" : ""}`, `R${r}`));
      for (let c = 0; c < cols; c += 1) {
        const val = step.grid[r]?.[c] ?? null;
        const isCurrent = step.kind === "place" && step.r === r && step.c === c;
        const isDone = val !== null && !isCurrent;
        matrixGrid.append(
          element(
            "div",
            `tm-cell${isCurrent ? " is-current" : ""}${isDone ? " is-done" : ""}${val === null ? " is-empty" : ""}`,
            val === null ? "·" : String(val),
          ),
        );
      }
    }

    logList.replaceChildren(
      ...steps.map((s, idx) => {
        const btn = element("button", `obp-log-chip${idx === stepIndex ? " is-current" : ""}`);
        btn.type = "button";
        if (s.kind === "intro") btn.textContent = t("เริ่ม", "Start");
        else if (s.kind === "place") btn.textContent = `[${s.idx}]→(${s.r},${s.c})`;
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
        ? t(`แปลงเป็นตาราง ${rows} × ${cols} สำเร็จ`, `Converted to ${rows} × ${cols}`)
        : t(`ขั้นที่ ${stepIndex} / ${steps.length - 1}`, `Step ${stepIndex} / ${steps.length - 1}`),
      done ? "success" : "",
    );
  }

  render();
}
