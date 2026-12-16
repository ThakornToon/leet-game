import {
  MAX_COLS,
  MAX_MOVES,
  MAX_ROWS,
  MIN_COLS,
  MIN_MOVES,
  MIN_ROWS,
  MOD,
  buildSteps,
  randomizeParams,
} from "./out-of-boundary-paths-core.js";
import {
  actionButton,
  answerPanel,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  labelledInput,
  setStatus,
  settingsPanel,
  sidePanel,
  t,
} from "./shared.js";

const AUTO_DELAY_MS = 1100;

function statChip(label, value, isAccent = false) {
  const item = element("div", `obp-stat${isAccent ? " is-accent" : ""}`);
  item.append(element("span", "obp-stat-label", label), element("strong", "obp-stat-value", value));
  return item;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Out of Boundary Paths", "Out of Boundary Paths"),
    description: t(
      "นับจำนวนเส้นทางที่พาลูกบอลเดินออกจากขอบกริด m × n ภายในไม่เกิน maxMove ก้าว ดูการกระจายจำนวนวิธีในแต่ละก้าวทีละขั้น",
      "Count how many paths move the ball out of an m × n grid within maxMove steps. Watch path counts spread across cells step by step.",
    ),
  });

  let params = { rows: 2, cols: 2, maxMove: 2, startRow: 0, startCol: 0 };
  let steps = buildSteps(params);
  let stepIndex = 0;
  let autoTimer = null;

  const statsRow = element("div", "obp-stats");

  const stepCard = element("section", "obp-step-card");
  const stepKicker = element("p", "obp-step-kicker", "");
  const stepTitle = element("h3", "obp-step-title", "");
  const stepBody = element("p", "obp-step-body", "");
  const stepMath = element("p", "obp-step-math", "");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath);

  const stage = element("section", "obp-stage");
  const edgeTop = element("div", "obp-edge obp-edge-top");
  const edgeBottom = element("div", "obp-edge obp-edge-bottom");
  const edgeLeft = element("div", "obp-edge obp-edge-left");
  const edgeRight = element("div", "obp-edge obp-edge-right");
  const grid = element("div", "obp-grid");
  grid.setAttribute("role", "img");
  stage.append(edgeTop, edgeLeft, grid, edgeRight, edgeBottom);

  const legend = element("div", "obp-legend");
  legend.append(
    legendItem("is-start", t("จุดเริ่มต้น", "Start cell")),
    legendItem("is-active", t("มีลูกบอล (dp > 0)", "Active cell (dp > 0)")),
    legendItem("is-exit", t("ออกนอกขอบในก้าวนี้", "Exited boundary this step")),
  );

  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("ประวัติแต่ละก้าว (คลิกเพื่อข้ามไปขั้นนั้น)", "Move history (click to jump)"));
  const logList = element("div", "obp-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, stepCard, stage, legend, logSection);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("แนวคิด DP", "DP idea"),
    t("เก็บจำนวนวิธีในแต่ละช่องตามจำนวนก้าว", "Track ways per cell at each move"),
    t(
      "เริ่มจาก dp[startRow][startCol] = 1 เมื่อเดิน 1 ก้าว ทุกช่องที่มีค่า dp > 0 จะส่งต่อจำนวนวิธีไปยัง 4 ทิศทาง ถ้าข้ามขอบกริดให้บวกเข้าคำตอบสะสม",
      "Start with dp[startRow][startCol] = 1. Each move, every cell with dp > 0 passes its count to 4 neighbors; any move crossing the border adds to the answer.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("เทียบวิธีคิด", "Compare approaches"),
    t("ใช้ตาราง DP 2 มิติสลับรอบ ประหยัดหน่วยความจำกว่าการจำเส้นทางทั้งหมด", "Rolling 2D DP avoids enumerating every path."),
    [
      [t("DP ทีละก้าว", "Rolling 2D DP"), "O(maxMove · m · n)", t("อัปเดตเฉพาะช่องในกริด", "Update m × n cells per move")],
      [t("ลองทุกเส้นทาง", "Brute-force DFS"), "O(4^maxMove)", t("โตแบบเอกซ์โพเนนเชียล", "Exponential blow-up")],
    ],
  );

  const answer = answerPanel(shell, {
    title: t("ตรวจคำตอบ", "Check answer"),
    label: t(`จำนวนเส้นทางออกนอกขอบ (mod ${MOD})`, `Total out-of-boundary paths (mod ${MOD})`),
    placeholder: "6",
    type: "number",
    min: 0,
    step: 1,
    validate(value) {
      if (value.trim() === "") {
        return { ok: false, message: t("ใส่จำนวนเส้นทางที่เป็นไปได้", "Enter the path count.") };
      }
      const parsed = Number(value);
      if (!Number.isInteger(parsed) || parsed < 0) {
        return { ok: false, message: t("ใส่จำนวนเต็มที่ไม่ติดลบ", "Enter a non-negative integer.") };
      }
      const expected = steps[steps.length - 1].totalOut;
      if (parsed !== expected) {
        return {
          ok: false,
          message: t(`ยังไม่ตรง ลองเดินดูให้ครบ ${params.maxMove} ก้าว`, `Not quite. Walk through all ${params.maxMove} moves to check.`),
        };
      }
      return {
        ok: true,
        message: t(`ถูกต้อง! คำตอบคือ ${expected} เส้นทาง`, `Correct! The answer is ${expected} paths.`),
      };
    },
  });

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าขนาด", "Size settings"),
    t("กำหนดขนาดกริดและจำนวนก้าว", "Set grid size and max moves"),
  );
  const rowsField = labelledInput(t(`แถว m (${MIN_ROWS}–${MAX_ROWS})`, `Rows m (${MIN_ROWS}–${MAX_ROWS})`), {
    type: "number",
    value: params.rows,
    min: MIN_ROWS,
    max: MAX_ROWS,
    step: 1,
  });
  const colsField = labelledInput(t(`คอลัมน์ n (${MIN_COLS}–${MAX_COLS})`, `Columns n (${MIN_COLS}–${MAX_COLS})`), {
    type: "number",
    value: params.cols,
    min: MIN_COLS,
    max: MAX_COLS,
    step: 1,
  });
  const movesField = labelledInput(t(`จำนวนก้าวสูงสุด (${MIN_MOVES}–${MAX_MOVES})`, `Max moves (${MIN_MOVES}–${MAX_MOVES})`), {
    type: "number",
    value: params.maxMove,
    min: MIN_MOVES,
    max: MAX_MOVES,
    step: 1,
  });
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t("ปรับขนาดแล้วสุ่มจุดเริ่มต้นใหม่บนกริด", "Applies the size and picks a new starting cell."),
  );
  const applySettingsButton = actionButton(
    t("ใช้ค่าและสุ่มจุดเริ่มใหม่", "Apply size & randomize start"),
    applySettings,
    "button-outline",
  );
  for (const field of [rowsField, colsField, movesField]) {
    field.input.addEventListener("input", () => field.input.setCustomValidity(""));
  }
  settings.append(rowsField.label, colsField.label, movesField.label, settingsHint, applySettingsButton);

  function legendItem(cls, text) {
    const row = element("span", "obp-legend-item");
    row.append(element("span", `obp-legend-swatch ${cls}`), element("span", "", text));
    return row;
  }

  function applySettings() {
    const r = rowsField.input.valueAsNumber;
    const c = colsField.input.valueAsNumber;
    const m = movesField.input.valueAsNumber;
    rowsField.input.setCustomValidity(Number.isInteger(r) && r >= MIN_ROWS && r <= MAX_ROWS ? "" : t(`ใส่ ${MIN_ROWS}–${MAX_ROWS}`, `Enter ${MIN_ROWS}–${MAX_ROWS}`));
    colsField.input.setCustomValidity(Number.isInteger(c) && c >= MIN_COLS && c <= MAX_COLS ? "" : t(`ใส่ ${MIN_COLS}–${MAX_COLS}`, `Enter ${MIN_COLS}–${MAX_COLS}`));
    movesField.input.setCustomValidity(Number.isInteger(m) && m >= MIN_MOVES && m <= MAX_MOVES ? "" : t(`ใส่ ${MIN_MOVES}–${MAX_MOVES}`, `Enter ${MIN_MOVES}–${MAX_MOVES}`));
    if (!rowsField.input.reportValidity() || !colsField.input.reportValidity() || !movesField.input.reportValidity()) return;

    stopAuto();
    params = randomizeParams({ rows: r, cols: c, maxMove: m });
    rebuild();
  }

  function rebuild() {
    steps = buildSteps(params);
    stepIndex = 0;
    rowsField.input.value = String(params.rows);
    colsField.input.value = String(params.cols);
    movesField.input.value = String(params.maxMove);
    answer.reset();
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
    params = randomizeParams();
    rebuild();
  }

  function renderEdge(el, count, label) {
    el.textContent = count > 0 ? `${label} +${count}` : `${label} 0`;
    el.classList.toggle("has-exit", count > 0);
  }

  function render() {
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;

    statsRow.replaceChildren(
      statChip(t("ขนาดกริด", "Grid"), `${step.rows} × ${step.cols}`),
      statChip(t("ก้าว", "Move"), `${step.move} / ${step.maxMove}`),
      statChip(t("จุดเริ่ม", "Start"), `(${step.startRow}, ${step.startCol})`),
      statChip(t("ออกนอกขอบสะสม", "Total out"), String(step.totalOut), true),
    );

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น · ก้าวที่ 0", "Initial state · Move 0");
      stepTitle.textContent = t("วางลูกบอลที่จุดเริ่มต้น", "Place the ball at the starting cell");
      stepBody.textContent = t(
        `เริ่มต้นที่ตำแหน่ง (${step.startRow}, ${step.startCol}) มี 1 วิธี กด "ขั้นถัดไป" เพื่อเดิน 4 ทิศทาง`,
        `Start at (${step.startRow}, ${step.startCol}) with 1 way. Press "Next step" to move in 4 directions.`,
      );
      stepMath.textContent = `dp[${step.startRow}][${step.startCol}] = 1, totalOut = 0`;
    } else if (step.kind === "move") {
      stepKicker.textContent = t(`ก้าวที่ ${step.move} / ${step.maxMove}`, `Move ${step.move} / ${step.maxMove}`);
      stepTitle.textContent = t(
        `ก้าวที่ ${step.move}: ออกนอกขอบเพิ่ม +${step.moveOut} เส้นทาง`,
        `Move ${step.move}: +${step.moveOut} paths exited the boundary`,
      );
      stepBody.textContent = t(
        "แต่ละช่องที่มีค่าจากก้าวที่แล้วส่งต่อจำนวนวิธีไปยังบน ล่าง ซ้าย ขวา ช่องที่หลุดขอบจะถูกบวกเข้าคำตอบสะสม",
        "Each active cell from the previous move passes its count up, down, left, and right. Crossing an edge adds to totalOut.",
      );
      stepMath.textContent = `out(move ${step.move}) = top(${step.edgeOut.top}) + bottom(${step.edgeOut.bottom}) + left(${step.edgeOut.left}) + right(${step.edgeOut.right}) = ${step.moveOut} → totalOut = ${step.totalOut}`;
    } else {
      stepKicker.textContent = t(`สรุปผลลัพธ์ · ครบ ${step.maxMove} ก้าว`, `Summary · ${step.maxMove} moves complete`);
      stepTitle.textContent = t(
        `จำนวนเส้นทางออกนอกขอบทั้งหมด = ${step.totalOut}`,
        `Total out-of-boundary paths = ${step.totalOut}`,
      );
      stepBody.textContent = t(
        `ก้าวสุดท้ายมีเส้นทางหลุดขอบเพิ่ม +${step.moveOut} รวมทั้งหมดภายใน ${step.maxMove} ก้าวได้ ${step.totalOut} เส้นทาง`,
        `The final move added +${step.moveOut} exits, giving ${step.totalOut} total paths within ${step.maxMove} moves.`,
      );
      stepMath.textContent = `totalOut = ${step.totalOut} (mod ${MOD})`;
    }

    renderEdge(edgeTop, step.edgeOut.top, t("บน", "Top"));
    renderEdge(edgeBottom, step.edgeOut.bottom, t("ล่าง", "Bottom"));
    renderEdge(edgeLeft, step.edgeOut.left, t("ซ้าย", "Left"));
    renderEdge(edgeRight, step.edgeOut.right, t("ขวา", "Right"));

    grid.style.setProperty("--obp-cols", String(step.cols));
    grid.setAttribute(
      "aria-label",
      t(`กริด ${step.rows} คูณ ${step.cols} ในก้าวที่ ${step.move}`, `${step.rows} by ${step.cols} grid at move ${step.move}`),
    );
    grid.replaceChildren();
    for (let r = 0; r < step.rows; r += 1) {
      for (let c = 0; c < step.cols; c += 1) {
        const val = step.dp[r][c];
        const cell = element("div", "obp-cell");
        const isStart = r === step.startRow && c === step.startCol;
        if (isStart) cell.classList.add("is-start");
        if (val > 0) cell.classList.add("is-active");
        cell.append(
          element("span", "obp-cell-coord", `${r},${c}`),
          element("strong", "obp-cell-val", String(val)),
        );
        grid.append(cell);
      }
    }

    logList.replaceChildren(
      ...steps.map((s, idx) => {
        const btn = element("button", `obp-log-chip${idx === stepIndex ? " is-current" : ""}`);
        btn.type = "button";
        btn.textContent =
          idx === 0
            ? t("ก้าว 0", "Move 0")
            : t(`ก้าว ${s.move} (+${s.moveOut})`, `Move ${s.move} (+${s.moveOut})`);
        btn.addEventListener("click", () => {
          stopAuto();
          stepIndex = idx;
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
        ? t(`ครบ ${step.maxMove} ก้าว — คำตอบคือ ${step.totalOut} เส้นทาง`, `Done (${step.maxMove} moves) — total is ${step.totalOut} paths.`)
        : t(`ก้าวที่ ${step.move} / ${step.maxMove} · ออกนอกขอบสะสม ${step.totalOut}`, `Move ${step.move} / ${step.maxMove} · total out ${step.totalOut}`),
      done ? "success" : "",
    );
  }

  render();
}
