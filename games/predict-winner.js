import {
  MAX_LENGTH,
  MAX_VALUE,
  buildSteps,
  randomizePredictWinner,
} from "./predict-winner-core.js?v=490";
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

const AUTO_DELAY_MS = 1400;
const DEFAULT_LIMITS = Object.freeze({ maxLength: 6, maxValue: 20 });

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Predict the Winner", "Predict the Winner"),
    description: t(
      "สองผู้เล่นหยิบตัวเลขจากปลายแถวแบบเลือกจากปลายซ้ายหรือขวา ทั้งคู่เล่น optimal เพื่อทายว่าผู้เล่นแรกชนะหรือไม่ พร้อมดู DP ช่วง i..j ทีละช่วง",
      "Two players take numbers from either end with optimal play; predict whether the first player wins, with a step-by-step interval DP over i..j.",
    ),
  });

  let limits = { ...DEFAULT_LIMITS };
  let steps = [];
  let stepIndex = 0;
  let autoTimer = null;
  let autoRunning = false;

  const instanceLabel = element("p", "pw-instance");

  const numberSection = element("section", "pw-panel");
  const numberLabel = element("p", "pw-panel-label", t("แถวตัวเลข", "Number row"));
  const numberHint = element(
    "p",
    "pw-panel-note",
    t("อ่านจากซ้ายไปขวา; ช่วง i..j ที่กำลังคำนวณจะไฮไลต์ปลายทั้งสองข้างส้ม", "Numbers left to right; the current subarray's both ends are highlighted orange."),
  );
  const numberTiles = element("div", "pw-numbers");
  numberTiles.setAttribute("role", "list");
  numberSection.append(numberLabel, numberHint, numberTiles);

  const stepCard = element("section", "pw-step-card");
  const kicker = element("p", "pw-kicker");
  const title = element("h3", "pw-title");
  const body = element("p", "pw-body");
  const math = element("pre", "pw-math");
  stepCard.append(kicker, title, body, math);

  const tableSection = element("section", "pw-panel");
  const tableLabel = element("p", "pw-panel-label", t("ตาราง DP", "DP table"));
  const tableHint = element(
    "p",
    "pw-panel-note",
    t("แถว i คอลัมน์ j เก็บความได้เปรียบของผู้เล่นปัจจุบันสำหรับช่วง i..j เซลส้มคือเซลที่กำลังคำนวณ น้ำเงินคือเซลที่ใช้ และเขียวคือเซลคำตอบตอนจบ", "Row i and column j hold the current player's advantage on i..j. Orange is the cell being computed, blue the cells used, and green the final answer cell."),
  );
  const tableLegend = element("div", "pw-table-legend");
  const tableScroll = element("div", "pw-table-scroll");
  const table = element("div", "pw-table");
  table.setAttribute("role", "grid");
  table.setAttribute("aria-label", t("ตาราง DP ความได้เปรียบ", "Predict the Winner DP table"));
  tableScroll.append(table);
  tableSection.append(tableLabel, tableHint, tableLegend, tableScroll);

  const metrics = element("div", "pw-metrics");

  const answerPanel = element("section", "pw-answer-panel");
  const answerBody = element("div", "pw-answer-body");
  answerPanel.append(answerBody);
  answerPanel.hidden = true;

  shell.board.append(instanceLabel, numberSection, stepCard, tableSection, metrics, answerPanel);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-outline");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), jumpToResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-secondary");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("วิธีแก้", "Approach"),
    t("Interval DP ด้วยความได้เปรียบ", "Interval DP with a score difference"),
    t(
      "dp[i][j] คือความได้เปรียบของคะแนนของผู้เล่นปัจจุบัน (เขา − คู่ต่อสู้) ในช่วง i..j เมื่อทั้งสองคนเล่น optimal กรณีฐาน dp[i][i] = nums[i] และสำหรับช่วงที่ยาวขึ้น dp[i][j] = max(nums[i] - dp[i+1][j], nums[j] - dp[i][j-1]) การเลือกซ้าย/ขวาที่ดีที่สุดขึ้นกับ dp ของช่วงที่เหลือ สุดท้ายดู dp[0][n-1]: ถ้า >= 0 Player 1 ชนะ (รวมกรณีเสมอ) และ reconstruct การเล่นย้อนกลับจากช่วงสุดท้ายเพื่อแสดงลำดับการเล่น",
      "dp[i][j] is the current player's score advantage (me minus opponent) on subarray i..j under optimal play. Base dp[i][i] = nums[i]; for longer subarrays dp[i][j] = max(nums[i] - dp[i+1][j], nums[j] - dp[i][j-1]). The best end depends on the dp value of the remaining subarray. At the end, dp[0][n-1] >= 0 means Player 1 wins (including ties); reconstruct the moves backwards from the final subarray to show the optimal sequence.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ต้นทุน", "Cost"),
    t("ทำไม DP ช่วย", "Why DP helps"),
    "",
    [
      [t("Interval DP", "Interval DP"), "O(n²)", t("n² เซลของช่วง i..j", "the n² subarray states")],
      [t("Minimax แบบเรียกตัวเองไม่มี memo", "Naive minimax"), "O(2ⁿ)", t("state เดิมถูกคำนวณซ้ำ", "the same states are recomputed")],
      [t("Greedy หยิบปลายที่ใหญ่กว่า", "Greedy larger end"), t("ไม่รับประกัน", "not optimal"), t("อาจต้องยอมเสียปลายใหญ่เพื่อได้เปรียบระยะยาว", "a larger end may be wrong in the long run")],
      [t("พื้นที่", "Space"), "O(n²)", t("ตารางล่าสุด; เกมเก็บ snapshot ทุกขั้นเพื่อแสดง trace", "latest table; the game keeps snapshots for the trace")],
    ],
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("เพดานตัวอย่าง", "Instance ceilings"),
  );
  const maxLengthField = labelledInput(
    t(`ความยาวสูงสุด (1–${MAX_LENGTH})`, `Max length (1–${MAX_LENGTH})`),
    { type: "number", value: String(limits.maxLength), min: 1, max: MAX_LENGTH, step: 1 },
  );
  const maxValueField = labelledInput(
    t(`ค่าสูงสุด (0–${MAX_VALUE})`, `Max value (0–${MAX_VALUE})`),
    { type: "number", value: String(limits.maxValue), min: 0, max: MAX_VALUE, step: 1 },
  );
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "ค่าเหล่านี้คือเพดาน การสุ่มจะเลือกความยาว/ค่าไม่เกินเพดานและลองใหม่จนได้ตัวอย่างที่เล่นได้จริง (ถ้าเป็นไปได้)",
      "These are ceilings; random picks within them and retries for a playable example when possible.",
    ),
  );
  const applyLimitsButton = actionButton(
    t("ใช้เพดานและสุ่มใหม่", "Apply ceilings and randomize"),
    applyLimits,
    "button-outline",
  );
  settings.append(maxLengthField.label, maxValueField.label, settingsHint, applyLimitsButton);
  for (const field of [maxLengthField, maxValueField]) {
    field.input.addEventListener("input", () => field.input.setCustomValidity(""));
  }

  loadInstance(randomizePredictWinner(limits), t("เริ่มต้นด้วยตัวอย่างใหม่", "Starting from a new random instance."));

  function nextStep() {
    if (!steps.length || steps[stepIndex].kind === "done") return;
    stopAuto();
    stepIndex += 1;
    render();
    const step = steps[stepIndex];
    if (step.kind === "done") finishDone();
    else setStatus(shell, statusFor(step));
  }

  function previousStep() {
    if (stepIndex === 0) return;
    stopAuto();
    stepIndex -= 1;
    clearFeedback(shell);
    render();
    setStatus(shell, steps[stepIndex].kind === "intro" ? defaultStatus() : statusFor(steps[stepIndex]));
  }

  function jumpToResult() {
    if (!steps.length || stepIndex === steps.length - 1) return;
    stopAuto();
    stepIndex = steps.length - 1;
    clearFeedback(shell);
    render();
    finishDone();
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    clearFeedback(shell);
    render();
    setStatus(shell, defaultStatus());
  }

  function toggleAuto() {
    if (!steps.length || steps[stepIndex].kind === "done") return;
    if (autoTimer !== null) {
      stopAuto();
      return;
    }
    autoRunning = true;
    autoButton.textContent = t("หยุดการเล่น", "Stop auto play");
    autoTimer = window.setInterval(() => {
      if (steps[stepIndex].kind === "done") {
        stopAuto();
        return;
      }
      stepIndex += 1;
      render();
      if (steps[stepIndex].kind === "done") {
        stopAuto();
        finishDone();
      }
    }, AUTO_DELAY_MS);
  }

  function stopAuto() {
    if (autoTimer !== null) window.clearInterval(autoTimer);
    autoTimer = null;
    autoRunning = false;
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
  }

  function finishDone() {
    const step = steps[stepIndex];
    setStatus(shell, t("หาผลลัพธ์แล้ว", "Result ready"), "success");
    showFeedback(
      shell,
      "success",
      t(
        `${step.winner} ชนะ · dp ${step.diff} · Player 1 ${step.player1} / Player 2 ${step.player2}`,
        `${step.winner} wins · dp ${step.diff} · Player 1 ${step.player1} / Player 2 ${step.player2}`,
      ),
    );
  }

  function defaultStatus() {
    const step = steps[0];
    return t(
      `n=${step.n} · total=${step.total} · ${steps.length} ขั้น กดขั้นถัดไปเพื่อดู DP`,
      `n=${step.n} · total=${step.total} · ${steps.length} steps; press next to walk the DP.`,
    );
  }

  function statusFor(step) {
    if (step.kind === "intro") return defaultStatus();
    if (step.kind === "cell") {
      return t(
        `ช่วง [${step.i}..${step.j}] · dp = ${step.value} · เลือก ${step.choice === "left" ? "ซ้าย" : step.choice === "right" ? "ขวา" : "base"}`,
        `Subarray [${step.i}..${step.j}] · dp = ${step.value} · chose ${step.choice === "left" ? "left" : step.choice === "right" ? "right" : "base"}`,
      );
    }
    return t(`ขั้น ${stepIndex + 1} จาก ${steps.length}`, `Step ${stepIndex + 1} of ${steps.length}`);
  }

  function applyLimits() {
    const next = {
      maxLength: maxLengthField.input.valueAsNumber,
      maxValue: maxValueField.input.valueAsNumber,
    };
    const valid = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
    maxLengthField.input.setCustomValidity(
      valid(next.maxLength, 1, MAX_LENGTH) ? "" : t(`ใส่ความยาว 1–${MAX_LENGTH}`, `Enter a length ceiling from 1 to ${MAX_LENGTH}.`),
    );
    maxValueField.input.setCustomValidity(
      valid(next.maxValue, 0, MAX_VALUE) ? "" : t(`ใส่ค่า 0–${MAX_VALUE}`, `Enter a value ceiling from 0 to ${MAX_VALUE}.`),
    );
    const fields = [maxLengthField.input, maxValueField.input];
    if (!fields.every((field) => field.reportValidity())) return;
    limits = next;
    randomize(t("ใช้เพดานใหม่และสร้างตัวอย่าง", "New ceilings applied and a new instance generated."));
  }

  function randomize(notice) {
    const next = randomizePredictWinner(limits);
    loadInstance(next, notice ?? t("สุ่มพารามิเตอร์ใหม่", "New random parameters."));
  }

  function loadInstance(nextInstance, notice) {
    steps = buildSteps(nextInstance);
    stepIndex = 0;
    stopAuto();
    clearFeedback(shell);
    render();
    setStatus(shell, notice || defaultStatus());
  }

  function render() {
    if (!steps.length) return;
    const step = steps[stepIndex];
    instanceLabel.textContent = t(
      `ตัวอย่าง: n=${step.n} · total=${step.total} · เพดาน ${limits.maxLength}/${limits.maxValue} · [${step.nums.join(", ")}]`,
      `Instance: n=${step.n} · total=${step.total} · ceilings ${limits.maxLength}/${limits.maxValue} · [${step.nums.join(", ")}]`,
    );

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = step.kind === "done";
    nextButton.textContent = step.kind === "done"
      ? t("เสร็จสิ้น", "Done")
      : stepIndex === 0
        ? t("เริ่ม", "Start")
        : t("ขั้นถัดไป", "Next step");
    autoButton.disabled = step.kind === "done";
    resultButton.disabled = stepIndex === steps.length - 1;
    autoButton.textContent = autoRunning ? t("หยุดการเล่น", "Stop auto play") : t("เล่นอัตโนมัติ", "Auto play");

    const copy = stepCopy(step);
    kicker.textContent = t(`ขั้น ${stepIndex + 1} จาก ${steps.length}`, `Step ${stepIndex + 1} of ${steps.length}`);
    title.textContent = copy.title;
    body.textContent = copy.text;
    math.textContent = copy.math ?? "";
    math.hidden = !copy.math;

    renderNumbers(step);
    renderTable(step);
    renderMetrics(step);
    renderAnswer(step);
  }

  function stepCopy(step) {
    if (step.kind === "intro") {
      return {
        title: t("เริ่มจากตาราง DP ที่เป็นศูนย์ทุกเซลล์", "Start with an empty DP table"),
        text: t(
          `มี ${step.n} ตัวเลข รวม ${step.total} dp[i][j] คือความได้เปรียบของผู้เล่นปัจจุบัน (คะแนนเขา − คะแนนคู่ต่อสู้) จากช่วง i..j ทั้งสองคนเลือกแบบ optimal เริ่มจากช่วงความยาว 1 แล้วขยายไปทีละช่วง`,
          `There are ${step.n} numbers totaling ${step.total}. dp[i][j] is the current player's score advantage (me minus opponent) on subarray i..j under optimal play. Start with length-1 subarrays and expand outward.`,
        ),
        math: `n=${step.n} · total=${step.total} · table ${step.n}×${step.n}`,
      };
    }
    if (step.kind === "cell") {
      if (step.length === 1) {
        return {
          title: t(`ช่วง [${step.i}..${step.i}] · ตัวเลขเดียว`, `Subarray [${step.i}..${step.i}] · one number`),
          text: t(
            `dp[${step.i}][${step.i}] = nums[${step.i}] = ${step.value} · base case`,
            `dp[${step.i}][${step.i}] = nums[${step.i}] = ${step.value} · base case`,
          ),
          math: `dp[${step.i}][${step.i}] = ${step.value}`,
        };
      }
      const choiceText = step.choice === "left" ? "ซ้าย" : "ขวา";
      const tieText = step.tie ? " · ทั้งสองทางเท่ากัน เลือกซ้าย" : "";
      return {
        title: t(`ช่วง [${step.i}..${step.j}] · ความยาว ${step.length}`, `Subarray [${step.i}..${step.j}] · length ${step.length}`),
        text: t(
          `dp[${step.i}][${step.j}] = max(เลือกซ้าย: nums[${step.i}] - dp[${step.i + 1}][${step.j}] = ${step.left}, เลือกขวา: nums[${step.j}] - dp[${step.i}][${step.j - 1}] = ${step.right})${tieText} · เลือก ${choiceText} → dp = ${step.value}`,
          `dp[${step.i}][${step.j}] = max(left: nums[${step.i}] - dp[${step.i + 1}][${step.j}] = ${step.left}, right: nums[${step.j}] - dp[${step.i}][${step.j - 1}] = ${step.right})${tieText} · chose ${choiceText} → dp = ${step.value}`,
        ),
        math: `dp[${step.i}][${step.j}] = max(${step.left}, ${step.right}) = ${step.value}`,
      };
    }
    const titleText = step.tie ? t(`เสมอ — ${step.winner} ชนะ`, `Tie — ${step.winner} wins`) : t(`${step.winner} ชนะ`, `${step.winner} wins`);
    return {
      title: titleText,
      text: t(
        `dp[0][${step.n - 1}] = ${step.diff} · รวม ${step.total} · Player 1 = ${step.player1} · Player 2 = ${step.player2}${step.tie ? " · คะแนนเสมอ แต่ตามข้อกำหนด Player 1 ชนะ" : ""}`,
        `dp[0][${step.n - 1}] = ${step.diff} · total ${step.total} · Player 1 = ${step.player1} · Player 2 = ${step.player2}${step.tie ? " · tied, but Player 1 wins by the rules" : ""}`,
      ),
      math: `diff ${step.diff} · P1 ${step.player1} · P2 ${step.player2} · answer ${step.answer ? "true" : "false"}`,
    };
  }

  function renderNumbers(step) {
    const current = step.kind === "cell" ? step : null;
    numberTiles.replaceChildren(
      ...step.nums.map((value, index) => {
        const classes = ["pw-number"];
        if (current && (index === current.i || index === current.j)) classes.push("is-end");
        const tile = element("div", classes.join(" "));
        tile.setAttribute("role", "listitem");
        tile.setAttribute(
          "aria-label",
          t(`ตำแหน่ง ${index} ค่า ${value}`, `position ${index} value ${value}`),
        );
        tile.append(
          element("strong", "", `#${index}`),
          element("code", "", String(value)),
        );
        return tile;
      }),
    );
  }

  function renderTable(step) {
    const { n } = step;
    const dataTable = step.table;
    const current = step.current;
    const used = new Set((step.used ?? []).map((cell) => `${cell.row}:${cell.column}`));
    table.style.setProperty("--pw-cols", String(n));
    table.replaceChildren();

    const header = element("div", "pw-table-row pw-table-head");
    header.append(makecell("pw-cell pw-corner", "0\\1", t("i rows / j columns", "i rows / j columns"), "columnheader"));
    for (let column = 0; column < n; column += 1) {
      header.append(makecell("pw-cell pw-head", column, t(`j ${column}`, `j ${column}`), "columnheader"));
    }
    table.append(header);

    for (let row = 0; row < n; row += 1) {
      const rowElement = element("div", "pw-table-row");
      rowElement.append(makecell("pw-cell pw-row-label", row, t(`i ${row}`, `i ${row}`), "rowheader"));
      for (let column = 0; column < n; column += 1) {
        const classes = ["pw-cell"];
        if (current && row === current.row && column === current.column) classes.push("is-current");
        if (used.has(`${row}:${column}`)) classes.push("is-used");
        if (step.kind === "done" && row === 0 && column === n - 1) classes.push("is-answer");
        if (dataTable[row][column] < 0) classes.push("is-negative");
        rowElement.append(makecell(classes.join(" "), dataTable[row][column], t(`i ${row} j ${column} dp ${dataTable[row][column]}`, `i ${row}, j ${column}: dp ${dataTable[row][column]}`), "gridcell"));
      }
      table.append(rowElement);
    }
  }

  function makecell(className, value, label, role) {
    const cell = element("div", className, String(value));
    cell.setAttribute("role", role);
    cell.setAttribute("aria-label", label);
    return cell;
  }

  function renderMetrics(step) {
    metrics.replaceChildren(
      metric(t("จำนวนตัวเลข", "Numbers"), String(step.n)),
      metric(t("รวมคะแนน", "Total score"), String(step.total)),
      metric(t("dp ปัจจุบัน", "Current dp"), step.kind === "intro" ? "—" : String(step.value)),
      metric(t("ผลลัพธ์สุดท้าย", "Final difference"), step.kind === "done" ? String(step.diff) : "—"),
    );
  }

  function metric(label, value) {
    const item = element("div", "pw-metric");
    item.append(element("span", "", label), element("strong", "", value));
    return item;
  }

  function renderAnswer(step) {
    if (step.kind !== "done") {
      answerPanel.hidden = true;
      answerBody.replaceChildren();
      return;
    }
    answerPanel.hidden = false;
    const title = step.tie
      ? t(`เสมอ — ${step.winner} ชนะ`, `Tie — ${step.winner} wins`)
      : t(`${step.winner} ชนะ`, `${step.winner} wins`);
    const pieces = [
      element("h3", "pw-answer-title", title),
      element(
        "p",
        "pw-answer-text",
        t(
          `dp[0][${step.n - 1}] = ${step.diff} · รวม ${step.total} · Player 1 = ${step.player1} · Player 2 = ${step.player2}${step.tie ? " · คะแนนเสมอ แต่ตามข้อกำหนด Player 1 ชนะ" : ""}`,
          `dp[0][${step.n - 1}] = ${step.diff} · total ${step.total} · Player 1 = ${step.player1} · Player 2 = ${step.player2}${step.tie ? " · tied, but Player 1 wins by the rules" : ""}`,
        ),
      ),
    ];
    const list = element("div", "pw-answer-list");
    list.setAttribute("aria-label", t("ลำดับการเล่นแบบ optimal", "Optimal play sequence"));
    list.append(
      ...step.moves.map((move) => {
        const chip = element("span", `pw-move-chip ${move.player === 1 ? "is-p1" : "is-p2"}`);
        chip.append(
          element("strong", "", `P${move.player}`),
          element("span", "", move.side === "left" ? "ซ้าย" : "ขวา"),
          element("code", "", `#${move.index} = ${move.value}`),
        );
        return chip;
      }),
    );
    pieces.push(
      list,
      element("p", "pw-budget", t(`dp สุดท้าย ${step.diff} · Player 1 ${step.player1} / Player 2 ${step.player2}`, `Final dp ${step.diff} · Player 1 ${step.player1} / Player 2 ${step.player2}`)),
      element("p", "pw-answer-note", t("dp คือความได้เปรียบของผู้เล่นปัจจุบัน; ค่า ≥ 0 ทำให้ Player 1 ชนะ (รวมกรณีเสมอ)", "dp is the current player's advantage; >= 0 means Player 1 wins, including ties.")),
    );
    answerBody.replaceChildren(...pieces);
  }

  function legendItem(swatchClass, labelTh, labelEn) {
    const item = element("span", "pw-legend-item");
    item.append(element("span", `pw-legend-swatch ${swatchClass}`));
    item.append(document.createTextNode(t(labelTh, labelEn)));
    return item;
  }

  tableLegend.replaceChildren(
    legendItem("is-current", "เซลที่กำลังคำนวณ", "cell being computed"),
    legendItem("is-used", "เซลที่ใช้ในการคำนวณ", "cells used by the recurrence"),
    legendItem("is-answer", "เซลคำตอบ (0,n-1)", "answer cell (0,n-1)"),
    legendItem("is-negative", "ค่าลบ", "negative value"),
    legendItem("", "เซลอื่น", "other cells"),
  );
}