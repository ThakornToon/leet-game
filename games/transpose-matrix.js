import {
  DEFAULT_COLS,
  DEFAULT_ROWS,
  MAX_DIM,
  MIN_DIM,
  buildTransposeSteps,
  randomizeMatrix,
} from "./transpose-matrix-core.js";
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

const INITIAL_MATRIX = [
  [1, 2, 3],
  [4, 5, 6],
];

function statBox(label, value, accent = false) {
  const item = element("div", `obp-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "obp-stat-label", label), element("strong", "obp-stat-value", value));
  return item;
}

function renderMatrixCard(title, rows, cols, matrix, { activeCoord, copiedSet, isTarget }) {
  const panel = element("section", "tm-panel");
  const header = element("div", "tm-panel-header");
  header.append(
    element("h3", "tm-panel-title", title),
    element("span", "tm-dim-badge", `${rows} × ${cols}`),
  );

  const grid = element("div", "tm-matrix");
  grid.style.setProperty("--tm-cols", String(cols));

  // Corner + column headers
  grid.append(element("div", "tm-corner", ""));
  for (let c = 0; c < cols; c += 1) {
    const isActiveCol = activeCoord && activeCoord[1] === c;
    grid.append(element("div", `tm-col-header${isActiveCol ? " is-active" : ""}`, `C${c}`));
  }

  for (let r = 0; r < rows; r += 1) {
    const isActiveRow = activeCoord && activeCoord[0] === r;
    grid.append(element("div", `tm-row-header${isActiveRow ? " is-active" : ""}`, `R${r}`));
    for (let c = 0; c < cols; c += 1) {
      const val = matrix[r][c];
      const isCurrent = activeCoord && activeCoord[0] === r && activeCoord[1] === c;
      const isDone = isTarget ? val !== null && !isCurrent : copiedSet.has(`${r},${c}`) && !isCurrent;
      const cell = element(
        "div",
        `tm-cell${isCurrent ? " is-current" : ""}${isDone ? " is-done" : ""}${val === null ? " is-empty" : ""}`,
        val === null ? "·" : String(val),
      );
      cell.setAttribute("aria-label", `(${r}, ${c}): ${val === null ? "empty" : val}`);
      grid.append(cell);
    }
  }

  panel.append(header, grid);
  return panel;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Transpose Matrix", "Transpose Matrix"),
    description: t(
      "สลับแถวและคอลัมน์ของเมทริกซ์ขนาด m × n ให้เป็น n × m โดยย้ายค่าจากตำแหน่ง (r, c) ไปยัง (c, r) ทีละช่อง",
      "Transpose an m × n matrix into an n × m matrix by moving each entry from (r, c) to (c, r) step by step.",
    ),
  });

  let rows = DEFAULT_ROWS;
  let cols = DEFAULT_COLS;
  let matrix = INITIAL_MATRIX.map((r) => [...r]);
  let steps = buildTransposeSteps(matrix);
  let stepIndex = 0;
  let autoTimer = null;

  const statsRow = element("div", "obp-stats");

  const stepCard = element("section", "obp-step-card");
  const stepKicker = element("p", "obp-step-kicker", "");
  const stepTitle = element("h3", "obp-step-title", "");
  const stepBody = element("p", "obp-step-body", "");
  const stepMath = element("p", "obp-step-math", "");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath);

  const boardsRow = element("div", "tm-boards");

  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("ลำดับช่อง (คลิกเพื่อข้ามไปขั้นนั้น)", "Cell history (click to jump)"));
  const logList = element("div", "obp-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, stepCard, boardsRow, logSection);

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
    t("สลับดัชนีแถวและคอลัมน์", "Swap row and column indices"),
    t(
      "เมทริกซ์ต้นฉบับขนาด m × n จะกลายเป็นขนาด n × m โดยทุกตำแหน่ง (r, c) จะถูกวางลงที่ตำแหน่ง (c, r) ในเมทริกซ์ใหม่",
      "An m × n matrix becomes n × m, and every element at (r, c) maps to (c, r) in the transposed matrix.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("สร้างเมทริกซ์ผลลัพธ์ขนาด n × m", "Build n × m output matrix"),
    t("วนลูปอ่านและคัดลอกทุกช่องเพียงครั้งเดียว", "Reads and writes every cell exactly once."),
    [
      [t("เวลา", "Time"), "O(m · n)", t("ประมวลผลครบทั้ง m × n ช่อง", "Visits all m × n cells")],
      [t("หน่วยความจำ", "Space"), "O(m · n)", t("เมทริกซ์ผลลัพธ์ขนาด n × m", "Output matrix of size n × m")],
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
      matrix = randomizeMatrix(rows, cols);
      rebuild();
    },
  });

  function rebuild() {
    steps = buildTransposeSteps(matrix);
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
    matrix = randomizeMatrix(rows, cols);
    rebuild();
  }

  function render() {
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;
    const m = matrix.length;
    const n = matrix[0].length;

    statsRow.replaceChildren(
      statBox(t("ต้นฉบับ", "Original"), `${m} × ${n}`),
      statBox(t("ผลลัพธ์", "Transposed"), `${n} × ${m}`),
      statBox(
        t("พิกัดที่ย้าย", "Mapping"),
        step.kind === "copy" ? `(${step.r},${step.c}) → (${step.c},${step.r})` : "-",
        step.kind === "copy",
      ),
      statBox(t("ความคืบหน้า", "Progress"), `${step.copiedCount} / ${m * n}`, done),
    );

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Initial state");
      stepTitle.textContent = t(`เตรียมแปลงเมทริกซ์ ${m} × ${n} เป็น ${n} × ${m}`, `Ready to transpose ${m} × ${n} matrix into ${n} × ${m}`);
      stepBody.textContent = t(
        `กด "ขั้นถัดไป" เพื่อย้ายค่าแต่ละช่องจาก (r, c) ไปยัง (c, r)`,
        `Press "Next step" to copy each cell from (r, c) to (c, r).`,
      );
      stepMath.textContent = "T[c][r] = M[r][c]";
    } else if (step.kind === "copy") {
      stepKicker.textContent = t(`ช่องที่ ${step.copiedCount} / ${m * n}`, `Cell ${step.copiedCount} / ${m * n}`);
      stepTitle.textContent = t(
        `ย้าย M[${step.r}][${step.c}] = ${step.value} → T[${step.c}][${step.r}]`,
        `Copy M[${step.r}][${step.c}] = ${step.value} → T[${step.c}][${step.r}]`,
      );
      stepBody.textContent = t(
        `แถว ${step.r} คอลัมน์ ${step.c} ของต้นฉบับ กลายเป็นแถว ${step.c} คอลัมน์ ${step.r} ในผลลัพธ์`,
        `Row ${step.r}, Col ${step.c} in original becomes Row ${step.c}, Col ${step.r} in transposed.`,
      );
      stepMath.textContent = `T[${step.c}][${step.r}] = M[${step.r}][${step.c}] = ${step.value}`;
    } else {
      stepKicker.textContent = t("สรุปผลลัพธ์", "Final result");
      stepTitle.textContent = t(`Transpose เมทริกซ์ขนาด ${n} × ${m} เสร็จสมบูรณ์`, `Transposed ${n} × ${m} matrix complete`);
      stepBody.textContent = t(
        `ย้ายครบทั้ง ${m * n} ช่องแล้ว แถวและคอลัมน์สลับตำแหน่งกันเรียบร้อย`,
        `All ${m * n} entries have been placed at their swapped coordinates.`,
      );
      stepMath.textContent = step.transposed.map((row) => `[${row.join(", ")}]`).join("  |  ");
      showFeedback(
        shell,
        "success",
        t(`Transpose สำเร็จ: ${m} × ${n} → ${n} × ${m}`, `Transposed: ${m} × ${n} → ${n} × ${m}`),
      );
    }

    boardsRow.replaceChildren(
      renderMatrixCard(t("เมทริกซ์ต้นฉบับ M", "Original matrix M"), m, n, matrix, {
        activeCoord: step.kind === "copy" ? [step.r, step.c] : null,
        copiedSet: step.copied,
        isTarget: false,
      }),
      renderMatrixCard(t("เมทริกซ์ผลลัพธ์ T", "Transposed matrix T"), n, m, step.transposed, {
        activeCoord: step.kind === "copy" ? [step.c, step.r] : null,
        copiedSet: step.copied,
        isTarget: true,
      }),
    );

    logList.replaceChildren(
      ...steps.map((s, idx) => {
        const chip = element("button", `obp-log-chip${idx === stepIndex ? " is-current" : ""}`);
        chip.type = "button";
        if (s.kind === "intro") chip.textContent = t("เริ่ม", "Start");
        else if (s.kind === "copy") chip.textContent = `(${s.r},${s.c})→(${s.c},${s.r})`;
        else chip.textContent = t("สรุป", "Done");
        chip.addEventListener("click", () => {
          stopAuto();
          stepIndex = idx;
          clearFeedback(shell);
          render();
        });
        return chip;
      }),
    );

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = done;
    resultButton.disabled = done;

    setStatus(
      shell,
      done
        ? t(`Transpose เสร็จสมบูรณ์ (${n} × ${m})`, `Transpose complete (${n} × ${m})`)
        : step.kind === "copy"
          ? t(`ขั้นที่ ${stepIndex} / ${steps.length - 1} · M[${step.r}][${step.c}] → T[${step.c}][${step.r}]`, `Step ${stepIndex} / ${steps.length - 1} · M[${step.r}][${step.c}] → T[${step.c}][${step.r}]`)
          : t(`พร้อมเริ่ม · เมทริกซ์ ${m} × ${n}`, `Ready · ${m} × ${n} matrix`),
      done ? "success" : "",
    );
  }

  render();
}
