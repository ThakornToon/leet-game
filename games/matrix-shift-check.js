import {
  actionButton,
  answerPanel,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  gridDimensionsControl,
  labelledInput,
  randomInteger,
  setStatus,
  showFeedback,
  sidePanel,
  settingsPanel,
  t,
} from "./shared.js";
import { applyStickyActionBar } from "./sticky-actions.js?v=16";
import {
  DEFAULT_K,
  DEFAULT_MATRIX,
  DEFAULT_ROWS,
  DEFAULT_COLS,
  LIMITS,
  buildSteps,
  parseBooleanAnswer,
} from "./matrix-shift-check-core.js?v=1";

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Matrix Similarity After Cyclic Shifts", "Matrix Similarity After Cyclic Shifts"),
    description: t(
      "เลื่อนแถวคู่ไปทางซ้ายและแถวคี่ทางขวา k ครั้ง แล้วเทียบกับเมทริกซ์เดิมทุกตำแหน่ง คำตอบคือ true ถ้าเหมือนกัน และ false ถ้ามีตัวเลขใดต่างกัน",
      "Shift even rows left and odd rows right k times, then compare every position with the original matrix. The answer is true if it is identical and false otherwise.",
    ),
  });

  const board = element("div", "ms-board");
  shell.board.append(board);

  const stats = element("div", "ms-stats");
  const stage = element("div", "ms-stage");
  const legend = element("div", "ms-legend");
  const stepCard = element("section", "ms-step-card");
  const log = element("div", "ms-log");
  const compare = element("section", "ms-compare");
  const result = element("div", "ms-result");

  function legendItem(swatchClass, label) {
    const item = element("div", "ms-legend-item");
    item.append(element("span", `ms-swatch ${swatchClass}`));
    item.append(element("span", "", label));
    return item;
  }

  legend.append(
    legendItem("ms-swatch--current", t("แถวที่กำลังเลื่อน", "Current row")),
    legendItem("ms-swatch--mismatch", t("จุดที่ต่างกัน", "Differs")),
  );
  board.append(stats, stage, legend, stepCard, log, compare, result);

  let rows = DEFAULT_ROWS;
  let cols = DEFAULT_COLS;
  let k = DEFAULT_K;
  let matrix = DEFAULT_MATRIX.map((row) => row.slice());
  let built = buildSteps({ matrix, k });
  let stepIndex = 0;
  let autoTimer = null;

  const beforePanel = makeMatrixPanel(t("ก่อนเลื่อน", "Before"), t("original", "original"));
  const afterPanel = makeMatrixPanel(t("หลังเลื่อน k", "After k shifts"), "");
  stage.append(beforePanel.wrap, afterPanel.wrap);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("กติกา", "Rule"),
    t("การเลื่อนแถวแบบสลับทิศ", "Alternating row shifts"),
    t(
      "แถวที่ดัชนีเป็นคู่ (0,2,4,...) เลื่อนไปทางซ้าย one position ต่อครั้ง ส่วนแถวที่ดัชนีเป็นคี่ (1,3,5,...) เลื่อนไปทางขวา one position ต่อครั้ง ทำแบบนี้ k ครั้ง แล้วเทียบกับเมทริกซ์เดิมทุกตำแหน่ง",
      "Even-indexed rows (0,2,4,...) shift left one position per operation, while odd-indexed rows (1,3,5,...) shift right one position per operation. Repeat k times, then compare every position with the original matrix.",
    ),
  );

  gridDimensionsControl(shell.sidebar, {
    rows,
    cols,
    minRows: LIMITS.minRows,
    maxRows: LIMITS.maxRows,
    minCols: LIMITS.minCols,
    maxCols: LIMITS.maxCols,
    onApply: (nextRows, nextCols) => {
      rows = nextRows;
      cols = nextCols;
      resetRound(randomMatrix(rows, cols), k, t("เปลี่ยนขนาดและสร้างกระดานใหม่", "Changed the size and created a new board."));
    },
  });

  const kPanel = settingsPanel(shell.sidebar, t("ตั้งค่า k", "k setting"), t("จำนวนการเลื่อน k", "Shift count k"));
  const kField = labelledInput(t(`k (${LIMITS.minK}–${LIMITS.maxK})`, `k (${LIMITS.minK}-${LIMITS.maxK})`), {
    type: "number",
    value: k,
    min: LIMITS.minK,
    max: LIMITS.maxK,
    step: 1,
  });
  const kHint = element(
    "p",
    "module-side-description setting-range",
    t(
      `ใช้ k_eff = k mod ${cols} ในการเลื่อนจริง; ถ้า k_eff = 0 ทุกแถวคงเดิม k ช่วง ${LIMITS.minK}–${LIMITS.maxK}`,
      `Use k_eff = k mod ${cols} for the actual shifts; if k_eff = 0 every row is unchanged. k is in ${LIMITS.minK}-${LIMITS.maxK}.`,
    ),
  );
  const kApply = actionButton(t("ใช้ค่า k", "Apply k"), () => {
    const next = kField.input.valueAsNumber;
    if (!Number.isInteger(next) || next < LIMITS.minK || next > LIMITS.maxK) {
      kField.input.setCustomValidity(t(`ใส่ k ตั้งแต่ ${LIMITS.minK} ถึง ${LIMITS.maxK}`, `Enter k from ${LIMITS.minK} to ${LIMITS.maxK}.`));
      kField.input.reportValidity();
      return;
    }
    kField.input.setCustomValidity("");
    resetRound(matrix, next, t("อัปเดตค่า k แล้ว", "Updated k."));
  }, "button-outline");
  kField.input.addEventListener("input", () => kField.input.setCustomValidity(""));
  kPanel.append(kField.label, kHint, kApply);

  let currentAnswerValue = built.answer;
  const answer = answerPanel(shell, {
    title: t("คำตอบ: เมทริกซ์เหมือนเดิมหรือไม่", "Answer: is the matrix the same?"),
    label: t("true / false (หรือ yes/no)", "true / false (or yes/no)"),
    placeholder: t("true หรือ false", "true or false"),
    validate(raw) {
      const parsed = parseBooleanAnswer(raw);
      if (!parsed.ok) {
        return { ok: false, message: t("ใส่ true หรือ false (หรือ yes/no)", "Enter true or false (or yes/no).") };
      }
      const correct = parsed.value === currentAnswerValue;
      return {
        ok: correct,
        message: correct
          ? t(`ตอบถูก: ${currentAnswerValue}`, `Correct: ${currentAnswerValue}`)
          : t(`ยังไม่ถูกต้อง คำตอบคือ ${currentAnswerValue}`, `Not correct. The answer is ${currentAnswerValue}.`),
      };
    },
  });

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("ความซับซ้อน", "Complexity"),
    t(
      "เกมนี้คำนวณค่า after ของแต่ละแถวและเทียบทุกคอลัมน์; พื้นที่ที่เก็บกระดานก่อน/หลังและขั้นตอนคือ O(m×n)",
      "The game computes each shifted row and compares every column; storing the before/after boards and steps uses O(m×n) space.",
    ),
    [
      [t("เวลา", "Time"), "O(m×n)", t("เลื่อนแต่ละแถวและเทียบทุกคอลัมน์", "Shift each row and compare every column")],
      [t("หน่วยความจำ", "Space"), "O(m×n)", t("เก็บกระดานก่อน/หลังและขั้นตอน", "Store the before/after boards and steps")],
    ],
  );

  resetRound(DEFAULT_MATRIX, DEFAULT_K, t("เริ่มจากกระดานตัวอย่าง", "Start from the example board."));
  applyStickyActionBar(root, 2946);

  function makeMatrixPanel(title, metaText) {
    const wrap = element("div", "ms-matrix-panel");
    const head = element("div", "ms-matrix-head");
    const titleLabel = element("p", "ms-matrix-title", title);
    const meta = element("span", "ms-matrix-meta", metaText);
    head.append(titleLabel, meta);
    const grid = element("div", "ms-matrix");
    wrap.append(head, grid);
    return { wrap, grid, meta };
  }

  function randomMatrix(nextRows, nextCols) {
    return Array.from({ length: nextRows }, () =>
      Array.from({ length: nextCols }, () => randomInteger(LIMITS.minValue, LIMITS.maxValue)),
    );
  }

  function resetRound(nextMatrix, nextK, message) {
    matrix = nextMatrix.map((row) => row.slice());
    k = nextK;
    built = buildSteps({ matrix, k });
    stepIndex = 0;
    currentAnswerValue = built.answer;
    answer.reset();
    clearFeedback(shell);
    render();
    setStatus(shell, message, "");
  }

  function stopAuto() {
    if (autoTimer !== null) clearInterval(autoTimer);
    autoTimer = null;
  }

  function finish() {
    const success = built.answer;
    setStatus(
      shell,
      success
        ? t("ตรวจครบแล้ว: เหมือนเดิม (true)", "Finished: the matrix is the same (true).")
        : t("ตรวจครบแล้ว: เปลี่ยนแล้ว (false)", "Finished: the matrix changed (false)."),
      success ? "success" : "error",
    );
    showFeedback(
      shell,
      success ? "success" : "error",
      success
        ? t("ทุกแถวเหมือนเดิมหลังเลื่อน k ครั้ง", "Every row matches after k shifts.")
        : t("มีอย่างน้อยหนึ่งตำแหน่งที่ต่างกัน", "At least one position differs."),
    );
  }

  function nextStep() {
    if (stepIndex >= built.steps.length - 1) return;
    stepIndex += 1;
    render();
    if (stepIndex === built.steps.length - 1) {
      stopAuto();
      render();
      finish();
    }
  }

  function previousStep() {
    if (stepIndex === 0) return;
    stopAuto();
    stepIndex -= 1;
    clearFeedback(shell);
    render();
    setStatus(shell, t("กำลังดูขั้นก่อนหน้า", "Viewing the previous step."), "");
  }

  function showResult() {
    stopAuto();
    stepIndex = built.steps.length - 1;
    render();
    finish();
  }

  function toggleAuto() {
    if (autoTimer !== null) {
      stopAuto();
      render();
      return;
    }
    autoTimer = setInterval(nextStep, 750);
    render();
  }

  function restart() {
    stopAuto();
    resetRound(matrix, k, t("เริ่มใหม่บนกระดานเดิม", "Restarted on the same board."));
  }

  function randomize() {
    stopAuto();
    resetRound(randomMatrix(rows, cols), k, t("สุ่มเมทริกซ์ใหม่", "Randomized a new matrix."));
  }

  function render() {
    const step = built.steps[stepIndex];
    const isDone = step.kind === "done";
    const currentRow = step.kind === "row" ? step.rowIndex : -1;
    kHint.textContent = t(
      `ใช้ k_eff = k mod ${cols} ในการเลื่อนจริง; ถ้า k_eff = 0 ทุกแถวคงเดิม k ช่วง ${LIMITS.minK}–${LIMITS.maxK}`,
      `Use k_eff = k mod ${cols} for the actual shifts; if k_eff = 0 every row is unchanged. k is in ${LIMITS.minK}-${LIMITS.maxK}.`,
    );
    const mismatchPositions = new Set();
    if (isDone) {
      built.final.forEach((row, rowIndex) => {
        row.forEach((value, column) => {
          if (value !== built.matrix[rowIndex][column]) mismatchPositions.add(`${rowIndex},${column}`);
        });
      });
    } else if (step.kind === "row") {
      step.comparisons.forEach((comparison) => {
        if (!comparison.equal) mismatchPositions.add(`${step.rowIndex},${comparison.column}`);
      });
    }

    renderStats(step);
    beforePanel.meta.textContent = t("original", "original");
    afterPanel.meta.textContent = t(`k = ${built.k} · k mod n = ${built.kEff}`, `k = ${built.k} · k mod n = ${built.kEff}`);
    renderMatrix(beforePanel.grid, built.matrix, currentRow, new Set(), false);
    renderMatrix(afterPanel.grid, built.final, currentRow, mismatchPositions, isDone || step.kind === "row");

    renderStep(step, stepIndex);
    renderCompare(step);
    renderLog();
    renderResult(step);

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = stepIndex === built.steps.length - 1;
    resultButton.disabled = stepIndex === built.steps.length - 1;
    autoButton.disabled = stepIndex === built.steps.length - 1 && autoTimer === null;
    autoButton.textContent = autoTimer === null ? t("เล่นอัตโนมัติ", "Auto play") : t("หยุดอัตโนมัติ", "Stop auto");
  }

  function renderStats(step) {
    stats.replaceChildren(
      statChip(t("ขนาด", "Size"), `${built.rows} × ${built.cols}`),
      statChip(t("k", "k"), String(built.k)),
      statChip(t("k mod n", "k mod n"), String(built.kEff)),
      statChip(
        t("แถวปัจจุบัน", "Current row"),
        step.kind === "row"
          ? `${step.rowIndex + 1} (${step.direction === "left" ? t("ซ้าย", "left") : t("ขวา", "right")})`
          : "—",
      ),
      statChip(t("คำตอบ", "Answer"), step.kind === "done" ? String(built.answer) : "—"),
    );
  }

  function statChip(label, value) {
    const chip = element("div", "ms-stat");
    chip.append(element("span", "ms-stat-label", label), element("strong", "ms-stat-value", value));
    return chip;
  }

  function renderMatrix(grid, values, currentRow, mismatchPositions, showMismatches) {
    grid.style.setProperty("--ms-cols", String(values[0].length));
    grid.replaceChildren(
      ...values.flatMap((row, rowIndex) =>
        row.map((value, column) => {
          let className = "ms-cell";
          if (rowIndex === currentRow) className += " ms-cell--current";
          if (showMismatches && mismatchPositions.has(`${rowIndex},${column}`)) className += " ms-cell--mismatch";
          const cell = element("div", className, String(value));
          cell.setAttribute(
            "aria-label",
            t(`แถว ${rowIndex + 1} คอลัมน์ ${column + 1}: ${value}`, `Row ${rowIndex + 1}, column ${column + 1}: ${value}`),
          );
          return cell;
        }),
      ),
    );
  }

  function renderStep(step, stepIndex) {
    if (step.kind === "intro") {
      setStepContent(
        stepKicker("เริ่มต้น / Start", stepIndex),
        t(`เมทริกซ์ ${built.rows}×${built.cols} · k = ${built.k}`, `Matrix ${built.rows}×${built.cols} · k = ${built.k}`),
        t(
          "แถวคู่ (0,2,4,...) เลื่อนซ้าย one position ต่อครั้ง และแถวคี่ (1,3,5,...) เลื่อนขวา one position ต่อครั้ง ทำ k ครั้ง แล้วเทียบกับเมทริกซ์เดิมทุกตำแหน่ง คำตอบ true ถ้าเหมือนทุกจุด และ false ถ้ามีจุดใดต่างกัน",
          "Even rows shift left one position per operation and odd rows shift right one position per operation. Repeat k times, then compare every position with the original. The answer is true if all positions match and false otherwise.",
        ),
        t(
          `k_eff = k mod n = ${built.k} mod ${built.cols} = ${built.kEff}\nแถวคู่: ซ้าย ${built.kEff}\nแถวคี่: ขวา ${built.kEff}\nคำตอบ = ทุกแถวเหมือนเดิม`,
          `k_eff = k mod n = ${built.k} mod ${built.cols} = ${built.kEff}\neven rows: left ${built.kEff}\nodd rows: right ${built.kEff}\nanswer = true if every row matches`,
        ),
        [
          t("ถ้า k_eff = 0 ทุกแถวคงเดิม", "If k_eff = 0 every row is unchanged."),
          t("เทียบ before[j] กับ after[j] สำหรับทุกคอลัมน์ j", "Compare before[j] with after[j] for every column j."),
          t("ถ้าเจอตำแหน่งต่างกันครั้งแรก คำตอบเป็น false", "The first differing position makes the answer false."),
        ],
      );
      return;
    }

    if (step.kind === "reduce") {
      setStepContent(
        stepKicker("ลด k / Reduce k", stepIndex),
        t(`k_eff = ${built.k} mod ${built.cols} = ${built.kEff}`, `k_eff = ${built.k} mod ${built.cols} = ${built.kEff}`),
        t(
          `k_eff = ${built.k} mod ${built.cols} = ${built.kEff} เลื่อนจริง ${built.kEff} ช่องต่อแถวทุกแถว; แถวคู่เลื่อนซ้าย, แถวคี่เลื่อนขวา`,
          `k_eff = ${built.k} mod ${built.cols} = ${built.kEff}; shift ${built.kEff} cells per row; even rows left, odd rows right.`,
        ),
        t(
          `k_eff = k mod n = ${built.k} mod ${built.cols} = ${built.kEff}\nเลื่อนจริง: ${built.kEff} ช่องต่อแถว\nทุกแถวใช้ค่าเดียวกัน`,
          `k_eff = k mod n = ${built.k} mod ${built.cols} = ${built.kEff}\nactual shift: ${built.kEff} cells per row\nall rows use the same value`,
        ),
        [
          t("ทิศทาง: แถวคู่ซ้าย, แถวคี่ขวา", "Direction: even rows left, odd rows right."),
          built.kEff === 0
            ? t("ถ้า k_eff = 0 ทุกแถวคงเดิม", "If k_eff is 0 every row is unchanged.")
            : t("ใช้ k_eff แทน k ในการคำนวณ after", "Use k_eff instead of k to compute after."),
        ],
      );
      return;
    }

    if (step.kind === "row") {
      const first = step.firstMismatch;
      const shiftFormula = step.direction === "left"
        ? `after[j] = before[(j + ${step.shift}) mod ${built.cols}]`
        : `after[j] = before[(j − ${step.shift} + ${built.cols}) mod ${built.cols}]`;
      const kEffLine = `k_eff = ${step.shift} · เลื่อนจริง ${step.shift} ช่อง`;
      const kEffLineEn = `k_eff = ${step.shift} · shift ${step.shift} cells`;
      setStepContent(
        stepKicker(t(`แถว ${step.rowIndex + 1} · ${step.rowIndex % 2 === 0 ? "แถวคู่ / even" : "แถวคี่ / odd"}`, `Row ${step.rowIndex + 1} · ${step.rowIndex % 2 === 0 ? "even" : "odd"}`), stepIndex),
        t(`${step.direction === "left" ? "เลื่อนซ้าย" : "เลื่อนขวา"} ${step.shift} ช่อง · k_eff = ${step.shift}`, `${step.direction === "left" ? "Left shift" : "Right shift"} by ${step.shift} · k_eff = ${step.shift}`),
        t(
          `${kEffLine} · before = [${step.before.join(", ")}] → after = [${step.after.join(", ")}]. ${step.rowMatches ? "ทุกตำแหน่งตรง" : `ต่างกัน ${step.mismatchCount} ตำแหน่ง`}${
            first ? ` ตำแหน่งแรกที่ต่างกันคือคอลัมน์ ${first.column + 1} (${first.before} → ${first.after})` : ""
          }`,
          `${kEffLineEn} · before = [${step.before.join(", ")}] → after = [${step.after.join(", ")}]. ${step.rowMatches ? "All positions match" : `${step.mismatchCount} positions differ`}${
            first ? ` The first difference is column ${first.column + 1} (${first.before} → ${first.after}).` : ""
          }`,
        ),
        `${t(kEffLine, kEffLineEn)}\n${shiftFormula}
equal = before[j] === after[j]
rowMatches = ${step.rowMatches}`,
        [
          t(kEffLine, kEffLineEn),
          t("ถ้า shift = 0 after จะเท่ากับ before", "If shift is 0, after equals before."),
          step.rowMatches
            ? t("ทุกคอลัมน์ในแถวนี้ตรง", "Every column in this row matches.")
            : t(`พบ ${step.mismatchCount} ตำแหน่งที่ต่างกัน; แถวนี้ทำให้คำตอบเป็น false ถ้าเป็นแถวแรกที่ไม่ตรง`, `${step.mismatchCount} positions differ; this row makes the answer false if it is the first mismatched row.`),
        ],
      );
      return;
    }

    const first = built.firstMismatch;
    const kEffLine = built.kEff === 0 ? "ไม่ต้องเลื่อน" : `เลื่อนจริง ${built.kEff} ช่องต่อแถว`;
    const kEffLineEn = built.kEff === 0 ? "no shift" : `shift ${built.kEff} cells per row`;
    setStepContent(
      stepKicker("ผลลัพธ์ / Result", stepIndex),
      built.answer
        ? t("เหมือนเดิม (true)", "Same (true)")
        : t("เปลี่ยนแล้ว (false)", "Changed (false)"),
      built.answer
        ? t(`k_eff = ${built.kEff} · ${kEffLine} · ทุกแถวเท่ากับเมทริกซ์เดิมหลังเลื่อน k ครั้ง คำตอบคือ true`, `k_eff = ${built.kEff} · ${kEffLineEn} · Every row equals the original after k shifts; the answer is true.`)
        : t(`k_eff = ${built.kEff} · ${kEffLine} · ไม่เหมือน: แถว ${first.row + 1} คอลัมน์ ${first.column + 1} (${first.before} → ${first.after}) คำตอบคือ false`, `k_eff = ${built.kEff} · ${kEffLineEn} · Not the same: row ${first.row + 1}, column ${first.column + 1} (${first.before} → ${first.after}); the answer is false.`),
      `answer = ${built.answer}\nfirstMismatch = ${first ? `row ${first.row + 1}, column ${first.column + 1} (${first.before} → ${first.after})` : "none"}\nk_eff = ${built.kEff} · ${t(kEffLine, kEffLineEn)}`,
      [
        t(`k = ${built.k} · k mod n = ${built.kEff} · ${kEffLine} · ขนาด ${built.rows}×${built.cols}`, `k = ${built.k} · k mod n = ${built.kEff} · ${kEffLineEn} · size ${built.rows}×${built.cols}`),
        built.answer
          ? t("กด true ในช่องตรวจคำตอบ", "Choose true in the answer panel.")
          : t("กด false ในช่องตรวจคำตอบ", "Choose false in the answer panel."),
      ],
    );
  }

  function renderCompare(step) {
    if (step.kind === "row") {
      const head = element("div", "ms-compare-head");
      head.append(
        element("h3", "", t(`แถว ${step.rowIndex + 1} · ${step.direction === "left" ? t("ซ้าย", "left") : t("ขวา", "right")}`, `Row ${step.rowIndex + 1} · ${step.direction === "left" ? "left" : "right"}`)),
        element("p", "ms-compare-summary", t(
          step.rowMatches ? `ทุก ${step.comparisons.length} ตำแหน่งตรง` : `ตรง ${step.comparisons.length - step.mismatchCount}/${step.comparisons.length} · ต่างกัน ${step.mismatchCount}`,
          `${step.comparisons.length - step.mismatchCount}/${step.comparisons.length} match · ${step.mismatchCount} differ`,
        )),
      );
      compare.replaceChildren(head);
      const list = element("div", "ms-compare-list");
      step.comparisons.forEach((comparison) => {
        const isFirst = Boolean(step.firstMismatch) && comparison.column === step.firstMismatch.column && !comparison.equal;
        list.append(compareRow(comparison, isFirst));
      });
      compare.append(list);
      return;
    }

    if (step.kind === "done") {
      const first = built.firstMismatch;
      const head = element("div", "ms-compare-head");
      head.append(
        element("h3", "", built.answer ? t("ทุกแถวตรง", "Every row matches") : t("พบตำแหน่งที่ต่างกัน", "A mismatch was found")),
        element("p", "ms-compare-summary", built.answer
          ? t("คำตอบ true: เมทริกซ์เหมือนเดิม", "Answer true: the matrix is the same.")
          : t(`คำตอบ false: แถว ${first.row + 1} คอลัมน์ ${first.column + 1} (${first.before} → ${first.after})`, `Answer false: row ${first.row + 1}, column ${first.column + 1} (${first.before} → ${first.after})`)),
      );
      compare.replaceChildren(
        head,
        element("p", "ms-compare-note", built.answer
          ? t("กด true ในช่องตรวจคำตอบเพื่อยืนยัน", "Choose true in the answer panel to confirm.")
          : t("กด false ในช่องตรวจคำตอบเพื่อยืนยัน", "Choose false in the answer panel to confirm.")),
      );
      return;
    }

    const head = element("div", "ms-compare-head");
    head.append(
      element("h3", "", step.kind === "intro" ? t("วิธีเทียบ", "How to compare") : t("ค่า k_eff", "k_eff")),
      element("p", "ms-compare-summary", step.kind === "intro"
        ? t("before[j] === after[j] สำหรับทุกคอลัมน์ j", "before[j] === after[j] for every column j")
        : t(`k_eff = ${built.kEff}`, `k_eff = ${built.kEff}`)),
    );
    compare.replaceChildren(
      head,
      element("p", "ms-compare-note", step.kind === "intro"
        ? t("แถวคู่เลื่อนซ้าย แถวคี่เลื่อนขวา; ถ้า k_eff = 0 ทุกแถวคงเดิม", "Even rows shift left, odd rows shift right; if k_eff = 0 every row is unchanged.")
        : built.kEff === 0
          ? t("ไม่ต้องเลื่อน คำตอบเป็น true เสมอ", "No shift is needed, so the answer is always true.")
          : t("ใช้ k_eff แทน k ในการคำนวณ after", "Use k_eff instead of k to compute after.")),
    );
  }

  function compareRow(comparison, isFirst) {
    const row = element("div", `ms-compare-row${isFirst ? " is-first-mismatch" : ""}`);
    row.append(
      element("span", "ms-compare-col", `j=${comparison.column}`),
      element("span", "ms-compare-value", String(comparison.before)),
      element("span", "ms-compare-value", String(comparison.after)),
      element("span", `ms-compare-badge ${comparison.equal ? "is-match" : "is-mismatch"}`, comparison.equal ? t("ตรง", "match") : t("ต่างกัน", "differs")),
    );
    row.setAttribute(
      "aria-label",
      t(`คอลัมน์ ${comparison.column + 1}: ก่อน ${comparison.before} หลัง ${comparison.after} ${comparison.equal ? "ตรง" : "ต่างกัน"}`, `Column ${comparison.column + 1}: before ${comparison.before}, after ${comparison.after}, ${comparison.equal ? "match" : "differs"}`),
    );
    return row;
  }

  function renderResult(step) {
    if (step.kind !== "done") {
      result.hidden = true;
      result.replaceChildren();
      return;
    }
    result.hidden = false;
    result.classList.toggle("ms-result--true", built.answer);
    result.classList.toggle("ms-result--false", !built.answer);
    const first = built.firstMismatch;
    result.replaceChildren(
      element("p", "ms-result-label", t("คำตอบ / Answer", "Answer")),
      element("strong", "ms-result-value", String(built.answer)),
      element("p", "ms-result-detail", built.answer
        ? t("ทุกแถวเหมือนเดิมหลังเลื่อน k ครั้ง", "Every row matches after k shifts.")
        : t(`ไม่เหมือน: แถว ${first.row + 1} คอลัมน์ ${first.column + 1} (${first.before} → ${first.after})`, `Not the same: row ${first.row + 1}, column ${first.column + 1} (${first.before} → ${first.after})`)),
      element("p", "ms-result-meta", t(`k = ${built.k} · k mod n = ${built.kEff} · ${built.rows}×${built.cols}`, `k = ${built.k} · k mod n = ${built.kEff} · ${built.rows}×${built.cols}`)),
    );
  }

  function renderLog() {
    log.replaceChildren(
      ...built.steps.map((step, index) => {
        const label = step.kind === "intro"
          ? t("เริ่ม", "Start")
          : step.kind === "reduce"
            ? t("ลด k", "Reduce k")
            : step.kind === "done"
              ? t("ผล", "Result")
              : t(`แถว ${step.rowIndex + 1}`, `Row ${step.rowIndex + 1}`);
        const button = element("button", `ms-log-chip${index === stepIndex ? " is-active" : ""}`, label);
        button.type = "button";
        button.dataset.action = "jump";
        button.dataset.step = String(index);
        button.setAttribute("aria-label", t(`ไปยังขั้น ${index + 1}`, `Go to step ${index + 1}`));
        if (index === stepIndex) button.setAttribute("aria-current", "true");
        button.addEventListener("click", () => {
          stopAuto();
          stepIndex = index;
          clearFeedback(shell);
          render();
          setStatus(shell, t(`กำลังดูขั้น ${index + 1}`, `Viewing step ${index + 1}`), "");
        });
        return button;
      }),
    );
  }

  function stepKicker(label, index) {
    return t(`ขั้น ${index + 1} จาก ${built.steps.length} · ${label}`, `Step ${index + 1} of ${built.steps.length} · ${label}`);
  }

  function setStepContent(kicker, title, body, math, details) {
    const detailsBox = element("div", "ms-details");
    details.forEach((line) => detailsBox.append(element("p", "ms-detail-line", line)));
    stepCard.replaceChildren(
      element("p", "ms-kicker", kicker),
      element("h3", "ms-title", title),
      element("p", "ms-body", body),
      element("pre", "ms-math", math),
      detailsBox,
    );
  }
}