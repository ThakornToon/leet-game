import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  labelledInput,
  setStatus,
  showFeedback,
  sidePanel,
  settingsPanel,
  t,
} from "./shared.js";
import { applyStickyActionBar } from "./sticky-actions.js?v=12";
import {
  DEFAULT_GRID,
  LIMITS,
  buildSteps,
  evaluateGrid,
  generateProblem,
  generateRandomProblem,
  parseAnswer,
} from "./knight-tour-configuration-core.js?v=1";

function reasonText(reason) {
  if (reason === "permutation") {
    return t("เลขไม่ครบหรือซ้ำกัน", "missing or duplicate numbers");
  }
  if (reason === "start") {
    return t("0 ไม่อยู่มุมบนซ้าย", "0 is not at the top-left");
  }
  return t("กระดานไม่เป็นสี่เหลี่ยมจัตุรัส", "the board is not square");
}

function signText(value) {
  if (value > 0) return `+${value}`;
  if (value < 0) return `${value}`;
  return "0";
}

export function mount(root) {
  const defaultGrid = DEFAULT_GRID.map((row) => [...row]);
  const defaultProblem = {
    grid: defaultGrid,
    n: defaultGrid.length,
    kind: "default",
    ...evaluateGrid(defaultGrid),
  };
  let currentProblem = defaultProblem;
  let steps = buildSteps(defaultGrid);
  let stepIndex = 0;
  let autoPlaying = false;
  let autoTimer = null;

  const shell = createGameShell(root, {
    title: t("Check Knight Tour Configuration", "Check Knight Tour Configuration"),
    description: t(
      "กระดาน n×n (3–7) มีเลข 0..n²−1 ครบไม่ซ้ำ และ 0 อยู่มุมบนซ้าย เราเช็กว่าคู่ถัดไปแต่ละคู่เดินเป็นก้าวหมากม้าได้หรือไม่",
      "An n×n board (3–7) holds every number 0..n²−1 once, with 0 at the top-left. Check whether each consecutive pair is a legal knight move.",
    ),
  });

  function createBooleanAnswer() {
    const panel = element(
      "section",
      "answer-card module-side-panel answer-check-panel",
      "",
    );
    panel.append(
      element("p", "section-label", t("ตรวจคำตอบ", "Check answer")),
      element("h2", "", t("Valid หรือ Invalid?", "Valid or Invalid?")),
    );

    const field = element(
      "label",
      "module-field",
      t("เลือกคำตอบ", "Choose your answer"),
    );
    const select = element("select", "module-input ktc-answer-select", "");
    const placeholder = element("option", "", t("เลือก...", "Select..."));
    placeholder.value = "";
    select.append(placeholder);

    const validOption = element(
      "option",
      "",
      t("Valid · ถูกต้อง", "Valid · correct"),
    );
    validOption.value = "valid";
    select.append(validOption);

    const invalidOption = element(
      "option",
      "",
      t("Invalid · ไม่ถูกต้อง", "Invalid · incorrect"),
    );
    invalidOption.value = "invalid";
    select.append(invalidOption);
    field.append(select);

    const check = actionButton(
      t("ตรวจคำตอบ", "Check answer"),
      submit,
      "button-primary",
    );
    const message = element(
      "div",
      "result-message answer-check-message",
      "",
    );
    message.hidden = true;
    message.setAttribute("role", "status");
    panel.append(field, check, message);
    shell.sidebar.append(panel);

    let solved = false;

    function submit() {
      if (solved) return;
      const result = parseAnswer(select.value);
      if (!result.ok) {
        message.hidden = false;
        message.dataset.kind = "error";
        message.textContent = t(
          "เลือก Valid หรือ Invalid ก่อน",
          "Choose Valid or Invalid first.",
        );
        select.setAttribute("aria-invalid", "true");
        showFeedback(
          shell,
          "error",
          t("เลือก Valid หรือ Invalid ก่อน", "Choose Valid or Invalid first."),
        );
        setStatus(
          shell,
          t("เลือก Valid หรือ Invalid ก่อน", "Choose Valid or Invalid first."),
          "error",
        );
        return;
      }

      const expected = steps.at(-1).answer;
      if (result.value === expected) {
        solved = true;
        check.disabled = true;
        select.disabled = true;
        message.hidden = false;
        message.dataset.kind = "success";
        message.textContent = result.value
          ? t("ถูกต้อง! คำตอบคือ Valid", "Correct! The answer is Valid.")
          : t("ถูกต้อง! คำตอบคือ Invalid", "Correct! The answer is Invalid.");
        showFeedback(shell, "success", message.textContent);
        setStatus(shell, message.textContent, "success");
      } else {
        message.hidden = false;
        message.dataset.kind = "error";
        message.textContent = t(
          "ยังไม่ถูก — ลองใหม่",
          "Not yet — try again.",
        );
        select.setAttribute("aria-invalid", "true");
        showFeedback(
          shell,
          "error",
          t("ยังไม่ถูก — ลองใหม่", "Not yet — try again."),
        );
        setStatus(
          shell,
          t("ยังไม่ถูก — ลองใหม่", "Not yet — try again."),
          "error",
        );
      }
    }

    select.addEventListener("change", () => {
      if (solved) return;
      message.hidden = true;
      message.textContent = "";
      delete message.dataset.kind;
      select.removeAttribute("aria-invalid");
      clearFeedback(shell);
    });

    return {
      panel,
      input: select,
      check,
      message,
      isSolved() {
        return solved;
      },
      reset() {
        solved = false;
        check.disabled = false;
        select.disabled = false;
        select.value = "";
        select.removeAttribute("aria-invalid");
        message.hidden = true;
        message.textContent = "";
        delete message.dataset.kind;
        clearFeedback(shell);
      },
      clearUnsolved() {
        if (solved) return;
        message.hidden = true;
        message.textContent = "";
        delete message.dataset.kind;
        select.removeAttribute("aria-invalid");
        clearFeedback(shell);
      },
    };
  }

  const answer = createBooleanAnswer();

  sidePanel(
    shell.sidebar,
    t("วิธีคิด", "How it works"),
    t("เริ่มจาก 0 แล้วไล่เลขถัดไป", "Start at 0 and walk forward"),
    t(
      "0 ต้องอยู่มุมบนซ้าย หาตำแหน่งของ 0, 1, 2, ... แล้วเทียบคู่ที่ติดกันทีละคู่ ก้าวที่ถูกต้องคือ 2+1 หรือ 1+2 ถ้าคู่ทุกคู่ถูก และ 0 อยู่มุมบนซ้าย คำตอบคือ Valid มีคู่ไหนผิด หรือ 0 ไม่อยู่มุมบนซ้าย คือ Invalid",
      "0 must be at the top-left. Find the positions of 0, 1, 2, ... and compare each neighboring pair. A legal knight move is 2+1 or 1+2. Valid when every pair passes and 0 starts top-left; otherwise Invalid.",
    ),
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("ขนาดกระดาน", "Board size"),
  );
  const sizeField = labelledInput(t("ขนาดด้าน (3–7)", "Board side (3–7)"), {
    type: "number",
    value: 5,
    min: LIMITS.minN,
    max: LIMITS.maxN,
    step: 1,
  });
  const sizeHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "ขนาด 3–7 · 5×5, 6×6, 7×7 มีเส้นทางหมากม้าเต็มได้ · 3×3/4×4 ไม่มีเส้นทางเต็ม (ตัวอย่างไม่ถูกต้อง) · Apply หรือ Randomize",
      "Size 3–7 · 5×5, 6×6, 7×7 have a full knight tour · 3×3/4×4 have no full tour (invalid examples) · Apply or Randomize",
    ),
  );
  const applyButton = actionButton(
    t("ใช้ขนาดและสร้างใหม่", "Apply size and create new"),
    applySettings,
    "button-outline",
  );
  settings.append(sizeField.label, sizeHint, applyButton);
  sizeField.input.addEventListener("input", () => {
    sizeField.input.setCustomValidity("");
  });

  const stage = element("div", "ktc-stage", "");
  const gridPanel = element("section", "ktc-grid-panel", "");
  const gridHead = element("div", "ktc-panel-head", "");
  gridHead.append(
    element("h3", "", t("กระดาน", "Board")),
    element(
      "p",
      "",
      t(
        "เลข 0..n²−1 · 0 อยู่มุมบนซ้าย",
        "Numbers 0..n²−1 · 0 at the top-left",
      ),
    ),
  );
  const grid = element("div", "ktc-grid", "");
  const legend = element("div", "ktc-legend", "");
  const legendItem = (symbol, label, className) => {
    const row = element("span", "ktc-legend-item");
    row.append(
      element("span", `ktc-swatch ${className}`, symbol),
      element("span", "", label),
    );
    return row;
  };
  legend.append(
    legendItem("0", t("เริ่ม", "start"), "is-start"),
    legendItem("last", t("สุดท้าย", "end"), "is-end"),
    legendItem("•", t("กำลังตรวจ", "current"), "is-current"),
    legendItem("•", t("ผ่านแล้ว", "passed"), "is-ok"),
    legendItem("•", t("จุดผิดแรก", "first failure"), "is-bad"),
    legendItem("•", t("ไม่ตรวจยัง", "pending"), "is-pending"),
  );
  gridPanel.append(gridHead, grid, legend);

  const stepCard = element("section", "ktc-step-card", "");
  const stepKicker = element("p", "ktc-step-kicker", "");
  const stepTitle = element("h3", "", "");
  const stepBody = element("div", "ktc-step-body", "");
  const stepMath = element("p", "ktc-math", "");
  const stepStats = element("div", "ktc-step-stats", "");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath, stepStats);
  stage.append(gridPanel, stepCard);

  const logPanel = element("section", "ktc-log-panel", "");
  const logHead = element("div", "ktc-log-head", "");
  const logTitle = element("h3", "", t("ลำดับการตรวจ", "Check log"));
  const logCount = element("span", "ktc-log-count", "");
  logHead.append(logTitle, logCount);
  const logScroll = element("div", "ktc-log", "");
  const logList = element("div", "ktc-log-list", "");
  logScroll.append(logList);
  logPanel.append(logHead, logScroll);
  shell.board.append(stage, logPanel);

  const previousButton = actionButton(
    t("ขั้นก่อนหน้า", "Previous step"),
    goPrevious,
    "button-outline",
  );
  const nextButton = actionButton(
    t("ขั้นถัดไป", "Next step"),
    goNext,
    "button-primary",
  );
  const autoButton = actionButton(
    t("เล่นอัตโนมัติ", "Auto play"),
    toggleAuto,
    "button-outline",
  );
  const resultButton = actionButton(
    t("ไปที่ผลลัพธ์", "Jump to result"),
    jumpToResult,
    "button-outline",
  );
  const restartButton = actionButton(
    t("เริ่มใหม่", "Restart"),
    restart,
    "button-outline",
  );
  const randomizeButton = actionButton(
    t("สุ่มพารามิเตอร์", "Randomize parameters"),
    randomize,
    "button-outline",
  );

  const actionOrder = [
    previousButton,
    nextButton,
    autoButton,
    resultButton,
    restartButton,
    randomizeButton,
  ];
  shell.sidebar.classList.add("ktc-sidebar");
  const actionNames = [
    "previous",
    "next",
    "auto",
    "result",
    "restart",
    "randomize",
  ];
  actionOrder.forEach((button, index) => {
    button.dataset.action = actionNames[index];
    shell.actions.append(button);
  });
  applyStickyActionBar(root, 2596);

  function paragraph(th, en) {
    return element("p", "ktc-line", t(th, en));
  }

  function checkedPairsEn(count) {
    return count === 1 ? "1 pair" : `${count} pairs`;
  }

  function stat(label, value) {
    const wrap = element("div", "ktc-stat");
    wrap.append(
      element("span", "ktc-stat-label", label),
      element("strong", "", String(value)),
    );
    return wrap;
  }

  function cellClasses(step, value) {
    const classes = [];
    const last = step.totalCells - 1;
    if (value === 0) classes.push("is-start");
    if (value === last) classes.push("is-end");

    if (step.type === "intro" || step.type === "precheck") {
      if (value !== 0 && value !== last) classes.push("is-pending");
      return classes;
    }

    if (step.type === "pair") {
      const k = step.k;
      if (value < k) {
        classes.push("is-ok");
      } else if (value === k || value === k + 1) {
        classes.push("is-current");
        if (!step.isKnight) classes.push("is-bad");
        if (k > 0 && value === k) classes.push("is-ok");
      } else {
        classes.push("is-pending");
      }
      return classes;
    }

    if (step.type === "done") {
      if (step.answer) {
        classes.push("is-ok");
        return classes;
      }
      const badK = step.firstFailure?.k;
      if (badK == null) {
        if (value !== 0 && value !== last) classes.push("is-pending");
        return classes;
      }
      if (value < badK) {
        classes.push("is-ok");
      } else if (value === badK || value === badK + 1) {
        classes.push("is-bad");
        if (value === badK && badK > 0) classes.push("is-ok");
      } else {
        classes.push("is-pending");
      }
      return classes;
    }

    return classes;
  }

  function renderGrid(step) {
    grid.style.setProperty("--ktc-cols", String(step.n));
    grid.replaceChildren();
    for (let row = 0; row < step.n; row += 1) {
      for (let col = 0; col < step.n; col += 1) {
        const value = step.grid[row][col];
        const cell = element("div", "ktc-cell", "");
        cell.textContent = String(value);
        cell.classList.add(...cellClasses(step, value));
        cell.dataset.value = String(value);
        cell.dataset.row = String(row);
        cell.dataset.col = String(col);
        cell.setAttribute(
          "aria-label",
          t(
            `ช่อง ${value} อยู่แถว ${row} คอลัมน์ ${col}`,
            `cell ${value} at row ${row} column ${col}`,
          ),
        );
        grid.append(cell);
      }
    }
    grid.setAttribute("role", "img");
    grid.setAttribute(
      "aria-label",
      t(
        `กระดาน ${step.n}×${step.n} เริ่มที่ 0 มุมบนซ้าย`,
        `${step.n}×${step.n} board starting with 0 at the top-left`,
      ),
    );
  }

  function logRow(record, current, summary) {
    const row = element(
      "div",
      `ktc-log-row${current ? " is-current" : ""}${summary ? " is-summary" : ""}`,
    );
    if (record.kind === "done") {
      row.append(
        element("span", "ktc-log-index", "—"),
        element("span", "ktc-log-pair", t("สรุป", "Summary")),
        element(
          "span",
          "ktc-log-detail",
          `${record.answer ? t("Valid", "valid") : t("Invalid", "invalid")} · ${record.checkedPairs}/${record.totalPairs}`,
        ),
        element(
          "span",
          "ktc-log-result",
          record.answer ? t("Valid", "valid") : t("Invalid", "invalid"),
        ),
      );
    } else if (record.kind === "precheck") {
      row.append(
        element("span", "ktc-log-index", "—"),
        element("span", "ktc-log-pair", t("ตรวจกระดาน", "Board check")),
        element("span", "ktc-log-detail", record.detail),
        element("span", "ktc-log-result", t("ไม่", "no")),
      );
    } else {
      row.append(
        element("span", "ktc-log-index", String(record.k + 1)),
        element(
          "span",
          "ktc-log-pair",
          `${record.k} → ${record.k + 1}`,
        ),
        element(
          "span",
          "ktc-log-detail",
          `${record.from[0]},${record.from[1]} → ${record.to[0]},${record.to[1]} · Δ(${record.dr}, ${record.dc})`,
        ),
        element(
          "span",
          "ktc-log-result",
          record.isKnight ? t("ใช่", "yes") : t("ไม่", "no"),
        ),
      );
    }
    return row;
  }

  function doneLogRow(step) {
    return logRow({ kind: "done", ...step }, true, true);
  }

  function scrollLogToCurrent() {
    const current = logList.querySelector(".is-current");
    if (!current) {
      logScroll.scrollTop = 0;
      return;
    }
    const listRect = logScroll.getBoundingClientRect();
    const currentRect = current.getBoundingClientRect();
    const target =
      logScroll.scrollTop + currentRect.top - listRect.top - 4;
    logScroll.scrollTop = Math.max(
      0,
      Math.min(target, logScroll.scrollHeight - logScroll.clientHeight),
    );
  }

  function renderLog(step) {
    const rows = [];
    if (step.type === "intro") {
      logList.replaceChildren(
        element(
          "p",
          "ktc-log-empty",
          t("ยังไม่มีคู่ที่ถูกตรวจ", "No pairs checked yet."),
        ),
      );
    } else if (step.type === "precheck") {
      rows.push(
        logRow(
          {
            kind: "precheck",
            detail: reasonText(step.reason),
          },
          true,
          false,
        ),
      );
    } else if (step.type === "pair") {
      for (const pair of steps.slice(1, stepIndex + 1)) {
        if (pair.type === "pair") {
          rows.push(logRow(pair, pair.k === step.k, false));
        }
      }
    } else if (step.type === "done") {
      for (const pair of steps.slice(1, -1)) {
        if (pair.type === "pair") rows.push(logRow(pair, false, false));
      }
      rows.push(doneLogRow(step));
    }
    logList.replaceChildren(...rows);
    logCount.textContent = `${step.type === "intro" ? 0 : step.checkedPairs ?? 0} / ${step.totalPairs}`;
    scrollLogToCurrent();
  }

  function renderStepCard(step) {
    stepKicker.textContent = t(
      `ขั้น ${stepIndex + 1} / ${steps.length}`,
      `Step ${stepIndex + 1} / ${steps.length}`,
    );

    if (step.type === "intro") {
      stepTitle.textContent = t(
        "อ่านกฎและกระดาน",
        "Read the rules and the board",
      );
      stepBody.replaceChildren(
        paragraph(
          `กระดาน ${step.n}×${step.n} มี ${step.totalCells} ช่อง`,
          `The ${step.n}×${step.n} board has ${step.totalCells} cells`,
        ),
        paragraph(
          `เลข 0 ถึง ${step.totalCells - 1} ใช้ครบหนึ่งครั้ง และ 0 อยู่มุมบนซ้าย`,
          `The numbers 0 to ${step.totalCells - 1} each appear once, and 0 is at the top-left`,
        ),
        paragraph(
          `เราไล่เช็คคู่ถัดไป: 0→1, 1→2, ..., ${step.totalPairs - 1}→${step.totalCells - 1}`,
          `We check consecutive pairs: 0→1, 1→2, ..., ${step.totalPairs - 1}→${step.totalCells - 1}`,
        ),
        paragraph(
          "ก้าวหมากม้าคือย้าย 2 ช่องในแนวเดียว แล้ว 1 ช่องในแนวตั้ง (หรือสลับแนว)",
          "A knight move is 2 cells in one direction and 1 cell in the other (or swapped)",
        ),
        paragraph(
          "ถ้าคู่ทุกคู่ถูกต้อง และ 0 อยู่มุมบนซ้าย คำตอบคือ Valid",
          "If every pair is valid and 0 is top-left, the answer is Valid",
        ),
        paragraph(
          "ถ้ามีคู่ไหนไม่ถูกต้อง หรือ 0 ไม่อยู่มุมบนซ้าย คำตอบคือ Invalid",
          "If any pair is not, or 0 is not top-left, the answer is Invalid",
        ),
      );
      stepMath.textContent = t(
        `คู่ที่ต้องตรวจ = ${step.totalPairs} · ช่อง = ${step.totalCells}`,
        `Pairs to check = ${step.totalPairs} · cells = ${step.totalCells}`,
      );
      stepStats.replaceChildren(
        stat(t("ขนาด", "Size"), `${step.n}×${step.n}`),
        stat(t("ช่อง", "Cells"), step.totalCells),
        stat(t("คู่", "Pairs"), step.totalPairs),
        stat(t("เริ่ม", "Start"), "0 (0, 0)"),
      );
      return;
    }

    if (step.type === "precheck") {
      const label = reasonText(step.reason);
      stepTitle.textContent = t(
        "ตรวจกระดานก่อน",
        "Check the board first",
      );
      stepBody.replaceChildren(
        paragraph(label, label),
        paragraph(
          "ยังไม่มีคู่ที่ถูกเช็ค · ต้องผ่านข้อนี้ก่อน",
          "No pairs checked yet · this check must pass first",
        ),
      );
      stepMath.textContent = t(`เหตุผล: ${label}`, `Reason: ${label}`);
      stepStats.replaceChildren(
        stat(t("เหตุผล", "Reason"), label),
        stat(t("คู่ที่ตรวจ", "Pairs checked"), "0"),
        stat(t("คู่ทั้งหมด", "Total pairs"), step.totalPairs),
        stat(t("สถานะ", "Status"), t("ไม่ถูกต้อง", "invalid")),
      );
      return;
    }

    if (step.type === "pair") {
      const [r1, c1] = step.from;
      const [r2, c2] = step.to;
      stepTitle.textContent = t(
        `ตรวจคู่ ${step.k} → ${step.k + 1}`,
        `Check pair ${step.k} → ${step.k + 1}`,
      );
      stepBody.replaceChildren(
        paragraph(
          `ช่อง ${step.k} อยู่แถว ${r1} คอลัมน์ ${c1}`,
          `Cell ${step.k} is at row ${r1}, column ${c1}`,
        ),
        paragraph(
          `ช่อง ${step.k + 1} อยู่แถว ${r2} คอลัมน์ ${c2}`,
          `Cell ${step.k + 1} is at row ${r2}, column ${c2}`,
        ),
        paragraph(
          `ย้าย ${Math.abs(step.dr)} แถว และ ${Math.abs(step.dc)} คอลัมน์`,
          `Moves ${Math.abs(step.dr)} rows and ${Math.abs(step.dc)} columns`,
        ),
        paragraph(
          step.isKnight
            ? "ก้าวนี้เป็นหมากม้า (2+1 หรือ 1+2) · ถูกต้อง"
            : "ก้าวนี้ไม่ใช่หมากม้า (ต้อง 2+1 หรือ 1+2) · ไม่ถูกต้อง",
          step.isKnight
            ? "This move is a knight move (2+1 or 1+2) · valid"
            : "This move is not a knight move (needs 2+1 or 1+2) · invalid",
        ),
        ...(step.isKnight
          ? []
          : [
              paragraph(
                "จุดผิดแรก · การเช็คหยุดที่นี่",
                "First failure · checking stops here",
              ),
            ]),
      );
      stepMath.textContent = t(
        `Δ = (${step.dr}, ${step.dc}) · หมากม้า? ${step.isKnight ? t("ใช่", "yes") : t("ไม่", "no")}`,
        `Δ = (${step.dr}, ${step.dc}) · knight? ${step.isKnight ? t("yes", "yes") : t("no", "no")}`,
      );
      stepStats.replaceChildren(
        stat(
          t("คู่ที่ตรวจ", "Pairs checked"),
          `${step.checkedPairs}/${step.totalPairs}`,
        ),
        stat(t("จาก", "From"), `${step.k} (${r1}, ${c1})`),
        stat(t("ถึง", "To"), `${step.k + 1} (${r2}, ${c2})`),
        stat(
          t("ผล", "Result"),
          step.isKnight ? t("ถูกต้อง", "valid") : t("ไม่ถูกต้อง", "invalid"),
        ),
      );
      return;
    }

    const answer = step.answer;
    const failure = step.firstFailure;
    stepTitle.textContent = t(
      `สรุป: ${answer ? "Valid" : "Invalid"}`,
      `Summary: ${answer ? "Valid" : "Invalid"}`,
    );
    if (step.precheck) {
      const label = reasonText(step.precheck);
      stepBody.replaceChildren(
        paragraph(
          `ตรวจก่อนไม่ผ่าน: ${label} · จึงไม่ตรวจสอบคู่`,
          `The precheck failed: ${label} · no pairs were checked`,
        ),
        paragraph("คำตอบ Invalid", "Answer: Invalid"),
      );
    } else if (answer) {
      stepBody.replaceChildren(
        paragraph(
          `ตรวจครบทุกคู่ ${step.checkedPairs} คู่ (0→1 ถึง ${step.totalPairs - 1}→${step.totalCells - 1})`,
          `Checked all ${step.checkedPairs} pairs (0→1 through ${step.totalPairs - 1}→${step.totalCells - 1})`,
        ),
        paragraph("ทุกคู่เป็นก้าวหมากม้า", "Every pair is a knight move"),
        paragraph("0 อยู่มุมบนซ้าย", "0 is at the top-left"),
        paragraph("คำตอบ: Valid", "Answer: Valid"),
      );
    } else if (failure) {
      stepBody.replaceChildren(
        paragraph(
          `ตรวจ ${step.checkedPairs} คู่ แล้วพบจุดผิดแรก ${failure.k} → ${failure.k + 1}`,
          `Checked ${checkedPairsEn(step.checkedPairs)}, then hit the first failure ${failure.k} → ${failure.k + 1}`,
        ),
        paragraph(
          `ช่อง ${failure.k} อยู่ (${failure.from[0]}, ${failure.from[1]}) · ช่อง ${failure.k + 1} อยู่ (${failure.to[0]}, ${failure.to[1]}) · ระยะ (${failure.dr}, ${failure.dc})`,
          `Cell ${failure.k} is at (${failure.from[0]}, ${failure.from[1]}) · cell ${failure.k + 1} is at (${failure.to[0]}, ${failure.to[1]}) · delta (${failure.dr}, ${failure.dc})`,
        ),
        paragraph(
          "ก้าวนี้ไม่ใช่หมากม้า (ต้อง 2+1 หรือ 1+2)",
          "This move is not a knight move (needs 2+1 or 1+2)",
        ),
        paragraph(
          "การเช็คหยุดที่นี่ · คำตอบ: Invalid",
          "Checking stopped here · answer: Invalid",
        ),
      );
    } else {
      stepBody.replaceChildren(
        paragraph("ไม่พบจุดผิด", "No failure found"),
        paragraph("คำตอบ Invalid", "Answer: Invalid"),
      );
    }

    stepMath.textContent = t(
      `คำตอบ: ${answer ? "Valid" : "Invalid"} · ตรวจ ${step.checkedPairs}/${step.totalPairs} คู่`,
      `Answer: ${answer ? "Valid" : "Invalid"} · checked ${step.checkedPairs}/${step.totalPairs} pairs`,
    );
    stepStats.replaceChildren(
      stat(
        t("คำตอบ", "Answer"),
        answer ? t("Valid", "valid") : t("Invalid", "invalid"),
      ),
      stat(
        t("คู่ที่ตรวจ", "Pairs checked"),
        `${step.checkedPairs}/${step.totalPairs}`,
      ),
      stat(
        t("จุดผิดแรก", "First failure"),
        failure ? `${failure.k} → ${failure.k + 1}` : "—",
      ),
      stat(t("ช่อง", "Cells"), step.totalCells),
    );
  }

  function updateButtons() {
    const final = stepIndex === steps.length - 1;
    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = final;
    autoButton.disabled = final;
    resultButton.disabled = final;
    autoButton.textContent = autoPlaying
      ? t("หยุดอัตโนมัติ", "Stop auto")
      : t("เล่นอัตโนมัติ", "Auto play");
  }

  function statusFor(step) {
    if (step.type === "intro") {
      return t(
        `กระดาน ${step.n}×${step.n} · ใช้ ${step.totalPairs} คู่ · กดขั้นถัดไป`,
        `Board ${step.n}×${step.n} · ${step.totalPairs} pairs · press Next step`,
      );
    }
    if (step.type === "pair") {
      return t(
        `ตรวจคู่ ${step.k} → ${step.k + 1} · ${step.isKnight ? t("ถูกต้อง", "valid") : t("ไม่ถูกต้อง", "invalid")} · ${step.checkedPairs}/${step.totalPairs}`,
        `Checking pair ${step.k} → ${step.k + 1} · ${step.isKnight ? t("valid", "valid") : t("invalid", "invalid")} · ${step.checkedPairs}/${step.totalPairs}`,
      );
    }
    if (step.type === "precheck") {
      return t(
        "ตรวจกระดานก่อน · ยังไม่เริ่มตรวจคู่",
        "Checking the board first · no pairs checked yet",
      );
    }
    return t(
      `สรุป: ${step.answer ? "Valid" : "Invalid"} · ตรวจ ${step.checkedPairs}/${step.totalPairs} คู่`,
      `Summary: ${step.answer ? "Valid" : "Invalid"} · checked ${step.checkedPairs}/${step.totalPairs} pairs`,
    );
  }

  function render() {
    const step = steps[stepIndex];
    renderStepCard(step);
    renderGrid(step);
    renderLog(step);
    updateButtons();
    if (!answer.isSolved()) answer.clearUnsolved();
    setStatus(shell, statusFor(step));
  }

  function stopAuto() {
    if (autoTimer !== null) window.clearTimeout(autoTimer);
    autoTimer = null;
    autoPlaying = false;
    updateButtons();
  }

  function setProblem(next) {
    currentProblem = next;
    steps = buildSteps(next.grid);
    stepIndex = 0;
    stopAuto();
    answer.reset();
    syncSettings();
    render();
  }

  function syncSettings() {
    sizeField.input.value = String(currentProblem.n);
  }

  function applySettings() {
    const n = sizeField.input.valueAsNumber;
    if (!Number.isInteger(n) || n < LIMITS.minN || n > LIMITS.maxN) {
      sizeField.input.setCustomValidity(
        t("ใส่จำนวนเต็มตั้งแต่ 3 ถึง 7", "Enter a whole number from 3 to 7."),
      );
      sizeField.input.reportValidity();
      setStatus(
        shell,
        t(
          "ขนาดต้องเป็นจำนวนเต็ม 3–7; กระดานและขั้นเดิมยังคงอยู่",
          "Size must be a whole number from 3 to 7; the previous board and step stay.",
        ),
        "error",
      );
      return;
    }
    sizeField.input.setCustomValidity("");
    const kind = n === 5 ? "valid" : n >= 5 ? "random" : "invalid";
    const next = generateProblem({ rng: Math.random, n, kind });
    setProblem(next);
    setStatus(
      shell,
      t(
        `สร้างกระดานใหม่ ${n}×${n} · กดขั้นถัดไป`,
        `Created a new ${n}×${n} board · press Next step`,
      ),
      "info",
    );
  }

  function randomize() {
    const next = generateRandomProblem(Math.random);
    setProblem(next);
    setStatus(
      shell,
      t(
        `สร้างกระดานใหม่ ${next.n}×${next.n} · กดขั้นถัดไป`,
        `Created a new ${next.n}×${next.n} board · press Next step`,
      ),
      "info",
    );
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    answer.reset();
    clearFeedback(shell);
    render();
    setStatus(
      shell,
      t("เริ่มใหม่บนกระดานเดิม", "Restarted the same board."),
      "info",
    );
  }

  function goNext() {
    stopAuto();
    if (stepIndex < steps.length - 1) {
      stepIndex += 1;
      render();
    }
  }

  function goPrevious() {
    stopAuto();
    if (stepIndex > 0) {
      stepIndex -= 1;
      render();
    }
  }

  function jumpToResult() {
    stopAuto();
    stepIndex = steps.length - 1;
    render();
  }

  function toggleAuto() {
    if (autoPlaying) {
      stopAuto();
      return;
    }
    if (stepIndex >= steps.length - 1) return;
    autoPlaying = true;
    updateButtons();
    autoTimer = window.setTimeout(tick, 650);
  }

  function tick() {
    autoTimer = null;
    if (!autoPlaying) return;
    if (stepIndex >= steps.length - 1) {
      stopAuto();
      setStatus(shell, statusFor(steps.at(-1)), "success");
      return;
    }
    stepIndex += 1;
    render();
    if (stepIndex >= steps.length - 1) {
      stopAuto();
      setStatus(shell, statusFor(steps.at(-1)), "success");
    } else {
      autoTimer = window.setTimeout(tick, 650);
    }
  }

  syncSettings();
  render();
}