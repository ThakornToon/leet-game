import {
  DEFAULT_K,
  DEFAULT_VALUES,
  LIMITS,
  buildSteps,
  randomBoard,
  parseInteger,
} from "./jump-game-vi-core.js?v=1";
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
  showFeedback,
  sidePanel,
  t,
} from "./shared.js?v=230";

const AUTO_DELAY_MS = 950;
const SVG_NS = "http://www.w3.org/2000/svg";

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    node.setAttribute(key, String(value));
  }
  return node;
}

function statBox(label, value, accent = false) {
  const item = element("div", `gjvi-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "gjvi-stat-label", label), element("strong", "gjvi-stat-value", value));
  return item;
}

function legendItem(cls, label) {
  const item = element("span", `gjvi-legend-item is-${cls}`);
  item.append(element("span", "gjvi-legend-swatch"), element("span", "", label));
  return item;
}

function boardCell(index, text, state, row, { tag = "", onClick = null, ariaExtra = "" } = {}) {
  const isInteractive = typeof onClick === "function";
  const cell = element(isInteractive ? "button" : "div", `gjvi-cell ${state}`);
  if (isInteractive) {
    cell.type = "button";
    cell.addEventListener("click", onClick);
  }
  cell.dataset.index = String(index);
  const head = element("div", "gjvi-cell-head");
  head.append(element("span", "gjvi-cell-index", `#${index}`));
  if (tag) head.append(element("span", "gjvi-cell-tag", tag));
  cell.append(head, element("strong", "gjvi-cell-value", String(text)));
  const kind = row === "score" ? t("คะแนน", "score") : t("ค่า", "value");
  const label = [
    t(`ช่อง ${index} ${kind} ${text}`, `Index ${index} ${row === "score" ? "score" : "value"} ${text}`),
    ariaExtra,
  ].filter(Boolean).join(" · ");
  cell.title = label;
  cell.setAttribute("aria-label", label);
  return cell;
}

function candidateRow(entry, targetIndex, targetValue, bestIndex, bestScore) {
  const isBest = entry.index === bestIndex;
  const tied = !isBest && entry.score === bestScore;
  const jump = targetIndex - entry.index;
  const total = entry.score + targetValue;
  const row = element("div", `gjvi-candidate${isBest ? " is-best" : ""}${tied ? " is-tied" : ""}`);
  const head = element("div", "gjvi-candidate-head");
  head.append(
    element(
      "strong",
      "",
      t(
        `จากช่อง #${entry.index} → #${targetIndex} (กระโดด +${jump})`,
        `From #${entry.index} → #${targetIndex} (jump +${jump})`,
      ),
    ),
  );
  if (isBest) head.append(element("span", "gjvi-candidate-badge", t("เลือก ✓", "best ✓")));
  else if (tied) head.append(element("span", "gjvi-candidate-badge is-alt", t("เท่ากัน", "tie")));

  const detail = element(
    "p",
    "gjvi-candidate-detail",
    `score[${entry.index}] (${entry.score}) + nums[${targetIndex}] (${targetValue}) = ${total}`,
  );
  row.append(head, detail);
  return row;
}

function resultItem(label, value, accent = false) {
  const item = element("div", `gjvi-result-item${accent ? " is-accent" : ""}`);
  item.append(element("span", "gjvi-result-label", label), element("strong", "gjvi-result-value", String(value)));
  return item;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Jump Game VI", "Jump Game VI"),
    description: t(
      "เริ่มที่ช่อง 0 กระโดดไปข้างหน้าได้ไม่เกิน k ช่องต่อครั้ง และต้องไปถึงช่องสุดท้าย คะแนนรวมคือผลรวมค่าของช่องที่ผ่านทุกช่อง จงหาคะแนนสูงสุด",
      "Start at index 0, jump forward at most k steps at a time, and reach the last index. The score is the sum of the values at every visited index; return the maximum possible score.",
    ),
  });

  let values = [...DEFAULT_VALUES];
  let k = DEFAULT_K;
  let maxN = LIMITS.maxN;
  let maxAbsValue = 99;
  let steps = buildSteps({ n: values.length, values, k }).steps;
  let stepIndex = 0;
  let autoTimer = null;
  let solved = false;
  let resizeObserver = null;
  let arcRaf = 0;

  // --- Board ---
  const progressTrack = element("div", "gjvi-progress-track");
  progressTrack.setAttribute("role", "progressbar");
  progressTrack.setAttribute("aria-label", t("ความคืบหน้าของขั้นตอน", "Walkthrough progress"));
  const progressFill = element("span", "gjvi-progress-fill");
  progressTrack.append(progressFill);

  const statsRow = element("div", "gjvi-stats");

  const boardPanel = element("section", "gjvi-panel");
  const boardHead = element("div", "gjvi-panel-head");
  const boardTitle = element("p", "gjvi-panel-title", t("ค่าแต่ละช่อง (nums) และคะแนนสะสม (score)", "Values (nums) and cumulative scores (score)"));
  const boardMeta = element("span", "gjvi-board-meta", "");
  boardHead.append(boardTitle, boardMeta);

  const rowsScroll = element("div", "gjvi-rows");
  const rowsInner = element("div", "gjvi-rows-inner");
  const numsRow = element("div", "gjvi-row");
  const numsHead = element("span", "gjvi-row-head", "nums");
  const numsCells = element("div", "gjvi-cells");
  const scoreRow = element("div", "gjvi-row gjvi-score-row");
  const scoreHead = element("span", "gjvi-row-head", "score");
  const scoreWrap = element("div", "gjvi-score-wrap");
  const scoreOverlay = svgEl("svg", {
    class: "gjvi-arc-overlay",
    "aria-hidden": "true",
    focusable: "false",
  });
  const scoreCells = element("div", "gjvi-cells");
  numsCells.dataset.row = "nums";
  scoreCells.dataset.row = "score";
  scoreWrap.append(scoreOverlay, scoreCells);
  numsRow.append(numsHead, numsCells);
  scoreRow.append(scoreHead, scoreWrap);
  rowsInner.append(numsRow, scoreRow);
  rowsScroll.append(rowsInner);

  const legend = element("div", "gjvi-legend");
  const boardHint = element(
    "p",
    "gjvi-hint",
    t(
      "score[i] = nums[i] + max(score[j]) เมื่อ j ∈ [max(0, i−k), i−1] · คลิกช่อง i เพื่อกระโดดไปขั้นที่คำนวณช่องนั้น",
      "score[i] = nums[i] + max(score[j]) for j ∈ [max(0, i−k), i−1] · click any cell i to jump to its step.",
    ),
  );
  boardPanel.append(boardHead, rowsScroll, legend, boardHint);

  const stepCard = element("section", "gjvi-step-card");
  const stepHead = element("div", "gjvi-step-head");
  const stepKicker = element("span", "gjvi-kicker");
  const stepCounter = element("span", "gjvi-step-counter");
  stepHead.append(stepKicker, stepCounter);
  const stepTitle = element("h3", "gjvi-step-title");
  const stepBody = element("p", "gjvi-step-body");
  const candidateList = element("div", "gjvi-candidates");
  const stepMath = element("p", "gjvi-step-math");
  const resultBox = element("div", "gjvi-result");
  resultBox.hidden = true;
  stepCard.append(progressTrack, stepHead, stepTitle, stepBody, candidateList, stepMath, resultBox);

  const pathPanel = element("section", "gjvi-path-panel");
  const pathTitle = element("p", "gjvi-panel-title", t("เส้นทางที่ดีที่สุด", "Best path"));
  const pathList = element("div", "gjvi-path-list");
  const pathSummary = element("div", "gjvi-path-summary");
  const pathHead = element("div", "gjvi-path-head");
  pathHead.append(
    element("span", "", t("ลำดับ", "Visit")),
    element("span", "", t("ช่อง", "Index")),
    element("span", "", t("ค่า", "Value")),
    element("span", "", t("กระโดด", "Jump")),
    element("span", "", t("สะสม", "Total")),
  );
  pathPanel.append(pathTitle, pathHead, pathList, pathSummary);
  pathPanel.hidden = true;

  const logSection = element("section", "gjvi-log-section");
  const logTitle = element("p", "gjvi-log-title", t("ลำดับขั้น (คลิกเพื่อข้ามไป)", "Steps (click to jump)"));
  const logList = element("div", "gjvi-log");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, boardPanel, stepCard, pathPanel, logSection);

  // Standard walkthrough buttons (UX_UI_STANDARD.md §3.1)
  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), () => move(-1), "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), () => move(1), "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  previousButton.dataset.action = "previous";
  nextButton.dataset.action = "next";
  autoButton.dataset.action = "auto";
  resultButton.dataset.action = "result";
  restartButton.dataset.action = "restart";
  randomButton.dataset.action = "randomize";
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  // Sidebar (stationary, never sticky)
  sidePanel(
    shell.sidebar,
    t("แนวคิด", "Approach"),
    t("DP สะสมจากช่วง k ช่องก่อนหน้า", "Cumulative DP over the last k"),
    t(
      "score[0] = nums[0] และสำหรับ i > 0 จะกระโดดมาจากช่วง [max(0, i−k), i−1] เท่านั้น ดังนั้น score[i] = nums[i] + max(score[j]) ในหน้าต่างนั้น แล้วเก็บจุดก่อนหน้าที่ดีที่สุดไว้ย้อนสร้างเส้นทาง คำตอบคือ score[n−1]",
      "score[0] = nums[0], and for i > 0 you may only jump from [max(0, i−k), i−1]. Thus score[i] = nums[i] + max(score[j]) over that window. Store the best predecessor to reconstruct the path; the answer is score[n−1].",
    ),
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("จำนวนช่อง ค่า และก้าวสูงสุด k", "Count, values, and max jump k"),
  );
  const maxNField = labelledInput(t(`เพดานจำนวนช่อง (${LIMITS.minN}–${LIMITS.maxN})`, `Max positions (${LIMITS.minN}–${LIMITS.maxN})`), {
    type: "number",
    value: maxN,
    min: LIMITS.minN,
    max: LIMITS.maxN,
    step: 1,
  });
  const maxAbsField = labelledInput(t("เพดานค่าสัมบูรณ์ (1–99)", "Max absolute value (1–99)"), {
    type: "number",
    value: maxAbsValue,
    min: 1,
    max: 99,
    step: 1,
  });
  const kField = labelledInput(t(`ก้าวสูงสุด k (1–${LIMITS.maxN})`, `Max jump k (1–${LIMITS.maxN})`), {
    type: "number",
    value: k,
    min: 1,
    max: LIMITS.maxN,
    step: 1,
  });
  const applyButton = actionButton(t("ใช้ค่าและเริ่มใหม่", "Apply and restart"), applySettings, "button-outline");
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      `เพดานที่กรอกใช้กับปุ่ม “สุ่มพารามิเตอร์” (n: ${LIMITS.minN}–เพดาน, ค่า: −เพดาน..เพดาน) ส่วน k จะถูกปรับให้อยู่ในช่วง 1..n ของกระดานปัจจุบัน`,
      `Ceilings apply to “Randomize parameters” (n: ${LIMITS.minN}–ceiling, values: −ceiling..ceiling); k is clamped to 1..n on the current board.`,
    ),
  );
  const settingsStatus = element("p", "gjvi-settings-status", "");
  settingsStatus.setAttribute("role", "status");
  settingsStatus.setAttribute("aria-live", "polite");

  [maxNField.input, maxAbsField.input, kField.input].forEach((input) => {
    input.addEventListener("input", () => input.setCustomValidity(""));
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        applySettings();
      }
    });
  });
  settings.append(maxNField.label, maxAbsField.label, kField.label, settingsHint, applyButton, settingsStatus);

  const answerCheck = answerPanel(shell, {
    title: t("คะแนนสูงสุด", "Maximum score"),
    label: t("คะแนนรวม (จำนวนเต็ม อาจเป็นลบ)", "Total score (integer, may be negative)"),
    placeholder: t("เช่น 7", "e.g. 7"),
    type: "number",
    min: -1000000,
    max: 1000000,
    step: 1,
    validate(raw) {
      const parsed = parseInteger(raw);
      if (!parsed.ok) {
        const messages = {
          empty: t("ใส่คะแนนจำนวนเต็มให้ถูกก่อน", "Enter a whole number first."),
          integer: t("ใช้เลขจำนวนเต็มเท่านั้น", "Use a whole number only."),
          range: t("คะแนนต้องอยู่ระหว่าง -1000000 และ 1000000", "The score must be between -1000000 and 1000000."),
        };
        return { ok: false, message: messages[parsed.code] };
      }
      const answer = steps.at(-1).answer;
      if (parsed.value !== answer) {
        return {
          ok: false,
          message: t("ยังไม่ใช่คะแนนสูงสุด ลองดูหน้าต่าง k และจุดต้นทางที่ดีที่สุดอีกครั้ง", "Not the maximum score yet — check the k window and best predecessor."),
        };
      }
      solved = true;
      render();
      return {
        ok: true,
        message: t(`คะแนนสูงสุดคือ ${answer} — ตอบถูกต้อง!`, `The maximum score is ${answer} — correct!`),
      };
    },
  });

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("ตารางคะแนน n ช่อง", "n-score DP table"),
    t("เกมนี้จำกัด n ที่ 12 เพื่อแสดงขั้นให้ชัด ข้อสอบจริงยอมรับ n ถึง 10⁵", "The game caps n at 12 for readability; the original allows n up to 10⁵."),
    [
      [t("เวลา", "Time"), "O(n·k)", t("เกมแสดงการเทียบหน้าต่าง k ช่อง (เฉลยเต็มใช้ deque ได้ O(n))", "Game shows the k-window scan (full solution uses a deque for O(n))")],
      [t("หน่วยความจำ", "Space"), "O(n)", t("อาเรย์ score และ prev", "score and prev arrays")],
    ],
  );

  function updateSettingsStatus(customNote = "") {
    settingsStatus.textContent = customNote || t(
      `เพดานปัจจุบัน: n ≤ ${maxN} · |ค่า| ≤ ${maxAbsValue} · k = ${k}`,
      `Current ceilings: n ≤ ${maxN} · |value| ≤ ${maxAbsValue} · k = ${k}`,
    );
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
      render();
      return;
    }
    if (stepIndex >= steps.length - 1) return;
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    autoButton.classList.add("is-active");
    autoTimer = window.setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      if (stepIndex >= steps.length - 1) stopAuto();
      render();
    }, AUTO_DELAY_MS);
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
    solved = false;
    answerCheck.reset();
    render();
  }

  function randomize() {
    stopAuto();
    const next = randomBoard(Math.random, maxN, maxAbsValue);
    values = next.values;
    k = next.k;
    kField.input.value = String(k);
    steps = buildSteps({ n: next.n, values, k }).steps;
    stepIndex = 0;
    solved = false;
    answerCheck.reset();
    updateSettingsStatus(t(
      `สุ่มใหม่แล้ว: n = ${values.length}, k = ${k} (เพดาน n ≤ ${maxN}, |ค่า| ≤ ${maxAbsValue})`,
      `Randomized: n = ${values.length}, k = ${k} (ceilings n ≤ ${maxN}, |value| ≤ ${maxAbsValue})`,
    ));
    render();
  }

  function applySettings() {
    stopAuto();
    const rawN = maxNField.input.value.trim();
    const rawAbs = maxAbsField.input.value.trim();
    const rawK = kField.input.value.trim();
    const nextMaxN = Number(rawN);
    const nextMaxAbs = Number(rawAbs);
    const nextK = Number(rawK);

    const validN = rawN !== "" && Number.isInteger(nextMaxN) && nextMaxN >= LIMITS.minN && nextMaxN <= LIMITS.maxN;
    const validAbs = rawAbs !== "" && Number.isInteger(nextMaxAbs) && nextMaxAbs >= 1 && nextMaxAbs <= 99;
    const validK = rawK !== "" && Number.isInteger(nextK) && nextK >= 1 && nextK <= LIMITS.maxN;

    maxNField.input.setCustomValidity(
      validN ? "" : t(`ใส่จำนวนเต็ม ${LIMITS.minN}–${LIMITS.maxN}`, `Enter a whole number ${LIMITS.minN}–${LIMITS.maxN}.`),
    );
    maxAbsField.input.setCustomValidity(
      validAbs ? "" : t("ใส่จำนวนเต็ม 1–99", "Enter a whole number 1–99."),
    );
    kField.input.setCustomValidity(
      validK ? "" : t(`ใส่จำนวนเต็ม 1–${LIMITS.maxN}`, `Enter a whole number 1–${LIMITS.maxN}.`),
    );

    if (!maxNField.input.reportValidity() || !maxAbsField.input.reportValidity() || !kField.input.reportValidity()) {
      return;
    }

    maxN = nextMaxN;
    maxAbsValue = nextMaxAbs;
    k = Math.min(nextK, values.length);
    kField.input.value = String(k);
    steps = buildSteps({ n: values.length, values, k }).steps;
    stepIndex = 0;
    solved = false;
    answerCheck.reset();
    updateSettingsStatus(t(
      `ใช้ค่าใหม่แล้ว: เพดาน n ≤ ${maxN}, |ค่า| ≤ ${maxAbsValue}, k = ${k}`,
      `Applied: ceilings n ≤ ${maxN}, |value| ≤ ${maxAbsValue}, k = ${k}`,
    ));
    render();
  }

  function move(delta) {
    stopAuto();
    const next = Math.max(0, Math.min(steps.length - 1, stepIndex + delta));
    if (next === stepIndex) return;
    stepIndex = next;
    render();
  }

  function drawArcs(step) {
    if (!scoreWrap.isConnected) return;
    const wrapRect = scoreWrap.getBoundingClientRect();
    if (wrapRect.width === 0 || wrapRect.height === 0) return;

    scoreOverlay.setAttribute("viewBox", `0 0 ${wrapRect.width} ${wrapRect.height}`);
    scoreOverlay.setAttribute("width", String(wrapRect.width));
    scoreOverlay.setAttribute("height", String(wrapRect.height));
    scoreOverlay.replaceChildren();

    const pairs = [];
    if (step.kind === "dp") {
      pairs.push({ from: step.bestIndex, to: step.index, cls: "is-best" });
    } else if (step.kind === "done" && step.path.length > 1) {
      for (let idx = 1; idx < step.path.length; idx += 1) {
        pairs.push({ from: step.path[idx - 1], to: step.path[idx], cls: "is-path" });
      }
    }
    if (pairs.length === 0) return;

    const defs = svgEl("defs");
    const addMarker = (id, cls) => {
      const m = svgEl("marker", {
        id,
        viewBox: "0 0 10 10",
        refX: "8",
        refY: "5",
        markerWidth: "5.5",
        markerHeight: "5.5",
        orient: "auto",
      });
      m.append(svgEl("path", { d: "M 0 1.5 L 8.5 5 L 0 8.5 z", class: cls }));
      defs.append(m);
    };
    addMarker("gjvi-arrow-best", "gjvi-marker-best");
    addMarker("gjvi-arrow-path", "gjvi-marker-path");
    scoreOverlay.append(defs);

    pairs.forEach(({ from, to, cls }) => {
      const aNode = scoreCells.querySelector(`[data-index="${from}"]`);
      const bNode = scoreCells.querySelector(`[data-index="${to}"]`);
      if (!aNode || !bNode) return;
      const aRect = aNode.getBoundingClientRect();
      const bRect = bNode.getBoundingClientRect();
      const x1 = aRect.left + aRect.width / 2 - wrapRect.left;
      const x2 = bRect.left + bRect.width / 2 - wrapRect.left;
      const y = aRect.top - wrapRect.top + 2;
      const span = Math.abs(x2 - x1);
      const lift = Math.min(28, Math.max(14, span * 0.22));
      const midX = (x1 + x2) / 2;
      const peakY = y - lift;

      scoreOverlay.append(
        svgEl("path", {
          d: `M ${x1} ${y} Q ${midX} ${peakY} ${x2} ${y}`,
          class: `gjvi-arc-line ${cls}`,
          "marker-end": cls === "is-best" ? "url(#gjvi-arrow-best)" : "url(#gjvi-arrow-path)",
        }),
      );

      const labelText = `+${to - from}`;
      const pillW = Math.max(22, labelText.length * 7 + 8);
      const labelY = y - lift * 0.56;
      scoreOverlay.append(
        svgEl("rect", {
          x: midX - pillW / 2,
          y: labelY - 8,
          width: pillW,
          height: 16,
          rx: 8,
          class: `gjvi-arc-pill ${cls}`,
        }),
      );
      const text = svgEl("text", {
        x: midX,
        y: labelY + 0.5,
        "text-anchor": "middle",
        "dominant-baseline": "central",
        class: `gjvi-arc-label ${cls}`,
      });
      text.textContent = labelText;
      scoreOverlay.append(text);
    });
  }

  function scheduleArcs(step) {
    if (arcRaf) cancelAnimationFrame(arcRaf);
    arcRaf = requestAnimationFrame(() => {
      arcRaf = 0;
      drawArcs(step);
    });
  }

  function renderStats(step) {
    statsRow.replaceChildren(
      statBox(t("จำนวนช่อง (n)", "Positions (n)"), String(step.n)),
      statBox(t("ก้าวสูงสุด (k)", "Max jump (k)"), String(step.k)),
      statBox(
        t("ดัชนีปัจจุบัน (i)", "Current index (i)"),
        step.kind === "done" ? String(step.n - 1) : step.kind === "dp" ? String(step.index) : "0",
      ),
      statBox(
        t("คะแนนปัจจุบัน / คำตอบ", "Score / answer"),
        step.kind === "done"
          ? String(step.answer)
          : step.kind === "dp"
            ? String(step.score)
            : String(step.scores[0]),
        step.kind === "done" || step.kind === "dp",
      ),
    );
  }

  function renderBoard(step) {
    const n = step.n;
    rowsScroll.style.setProperty("--gjvi-cols", String(n));
    boardMeta.textContent = t(
      `n = ${n} · k = ${step.k} · เพดาน ≤ ${maxN}`,
      `n = ${n} · k = ${step.k} · ceiling ≤ ${maxN}`,
    );

    const onClickFor = (index) => {
      if (index === 0) return () => { stopAuto(); stepIndex = 0; render(); };
      if (index >= 1 && index < n) return () => { stopAuto(); stepIndex = index; render(); };
      return null;
    };

    numsCells.replaceChildren(
      ...values.map((value, index) => {
        let state = "is-future";
        let tag = "";
        if (step.kind === "intro") {
          if (index === 0) { state = "is-base"; tag = t("เริ่ม", "start"); }
        } else if (step.kind === "done") {
          state = step.path.includes(index) ? "is-path" : "is-dim";
          if (index === n - 1) tag = t("จบ", "end");
        } else {
          if (index === step.index) { state = "is-current"; tag = t("บวก", "add"); }
          else if (index === step.bestIndex) state = "is-best";
          else if (index >= step.start && index < step.index) state = "is-window";
          else if (index < step.index) state = "is-computed";
        }
        return boardCell(index, value, state, "nums", { tag, onClick: onClickFor(index) });
      }),
    );

    scoreCells.replaceChildren(
      ...values.map((_, index) => {
        let text = "–";
        let state = "is-pending";
        let tag = "";
        let ariaExtra = "";
        if (step.kind === "intro") {
          if (index === 0) {
            text = String(step.scores[0]);
            state = "is-base";
            tag = t("ฐาน", "base");
          }
        } else if (step.kind === "done") {
          text = String(step.scores[index]);
          state = step.path.includes(index) ? "is-path" : "is-computed";
          if (index === n - 1) {
            state = "is-answer";
            tag = t("ตอบ", "ans");
          }
        } else {
          const i = step.index;
          if (index < i) {
            text = String(step.scores[index]);
            state = "is-computed";
            if (index >= step.start) {
              state = "is-window";
              ariaExtra = t("อยู่ในหน้าต่าง k ช่อง", "in k-window");
              if (index === step.bestIndex) {
                state = "is-window is-best";
                tag = "✓";
                ariaExtra = t("คะแนนสูงสุดในหน้าต่าง", "best in window");
              }
            }
          } else if (index === i) {
            text = String(step.score);
            state = "is-current";
            tag = "i";
            ariaExtra = t("กำลังคำนวณ", "computing");
          }
        }
        return boardCell(index, text, state, "score", { tag, onClick: onClickFor(index), ariaExtra });
      }),
    );

    const legendItems = [];
    if (step.kind === "done") {
      legendItems.push(legendItem("answer", t("คำตอบ score[n−1]", "answer score[n−1]")));
      legendItems.push(legendItem("path", t("ช่องบนเส้นทางที่ดีที่สุด", "optimal path")));
      legendItems.push(legendItem("dim", t("ไม่ได้ผ่าน", "skipped")));
    } else if (step.kind === "dp") {
      legendItems.push(legendItem("current", t("กำลังคำนวณช่อง i", "current index i")));
      legendItems.push(legendItem("best", t("คะแนนสูงสุดในหน้าต่าง (best)", "best in window")));
      legendItems.push(legendItem("window", t("หน้าต่าง k ช่องก่อนหน้า", "previous k window")));
      legendItems.push(legendItem("pending", t("ยังไม่คำนวณ", "pending")));
    } else {
      legendItems.push(legendItem("base", t("ค่าเริ่มต้น score[0]", "base score[0]")));
      legendItems.push(legendItem("pending", t("รอคำนวณ", "pending")));
    }
    legend.replaceChildren(...legendItems);

    scheduleArcs(step);
  }

  function renderStepCard(step) {
    const total = steps.length;
    const pct = total > 1 ? ((stepIndex + 1) / total) * 100 : 100;
    progressFill.style.width = `${pct}%`;
    progressTrack.setAttribute("aria-valuemin", "1");
    progressTrack.setAttribute("aria-valuemax", String(total));
    progressTrack.setAttribute("aria-valuenow", String(stepIndex + 1));
    stepCounter.textContent = t(`ขั้นที่ ${stepIndex + 1} / ${total}`, `Step ${stepIndex + 1} / ${total}`);

    stepKicker.textContent = "";
    stepTitle.textContent = "";
    stepBody.textContent = "";
    candidateList.replaceChildren();
    stepMath.textContent = "";
    resultBox.hidden = true;
    resultBox.replaceChildren();

    if (step.kind === "intro") {
      stepKicker.className = "gjvi-kicker is-intro";
      stepKicker.textContent = t("เริ่มต้น", "Start");
      stepTitle.textContent = t(`nums = [${step.values.join(", ")}] · k = ${step.k}`, `nums = [${step.values.join(", ")}] · k = ${step.k}`);
      stepBody.textContent = t(
        "เริ่มที่ช่อง 0 และต้องไปถึงช่องสุดท้าย แต่ละครั้งกระโดดไปข้างหน้าได้ไม่เกิน k ช่อง คะแนนรวมคือผลรวมค่าของช่องที่ผ่านทุกช่อง (รวมช่อง 0 และช่องสุดท้าย) ซึ่งอาจเป็นลบได้",
        "Start at index 0 and reach the last index; each jump moves forward at most k positions. The score is the sum of the values at every visited index, including the first and last, and may be negative.",
      );
      stepMath.textContent = "score[0] = nums[0]\nscore[i] = nums[i] + max(score[j])   สำหรับ j ∈ [max(0, i−k), i−1]";
      const introNote = step.n === 1
        ? t("มีช่องเดียว: อยู่ที่ช่องสุดท้ายแล้ว คำตอบคือ nums[0] โดยไม่ต้องกระโดด", "Only one index: already at the last index, so the answer is nums[0].")
        : t(`เริ่มคำนวณจาก i = 1 ถึง ${step.n - 1} โดยดูย้อนหลังไม่เกิน k = ${step.k} ช่อง`, `Compute i = 1 to ${step.n - 1}, looking back at most k = ${step.k} positions.`);
      candidateList.append(element("div", "gjvi-candidate is-note", introNote));
      return;
    }

    if (step.kind === "dp") {
      const i = step.index;
      const hasTie = step.window.some((entry) => entry.index !== step.bestIndex && entry.score === step.bestScore);
      stepKicker.className = "gjvi-kicker is-dp";
      stepKicker.textContent = t(`ดัชนี i = ${i} · หน้าต่าง [${step.start}, ${step.end}]`, `Index i = ${i} · window [${step.start}, ${step.end}]`);
      stepTitle.textContent = `score[${i}] = ${step.score}`;
      stepBody.textContent = t(
        `กระโดดมายังช่อง #${i} ได้จากช่วง [${step.start}, ${step.end}] (ไม่เกิน ${step.k} ช่อง) ค่าสูงสุดในหน้าต่างคือ score[${step.bestIndex}] = ${step.bestScore}${hasTie ? " (มีค่าเท่ากัน เลือกช่องซ้ายสุดก่อน)" : ""} นำมาบวกกับ nums[${i}] (${values[i]}) ได้ ${step.score}`,
        `Reach #${i} from window [${step.start}, ${step.end}] (at most ${step.k} steps). The best predecessor is score[${step.bestIndex}] = ${step.bestScore}${hasTie ? " (tie broken by leftmost index)" : ""}. Adding nums[${i}] (${values[i]}) gives ${step.score}.`,
      );
      stepMath.textContent = `score[${i}] = nums[${i}] + score[${step.bestIndex}] = (${values[i]}) + (${step.bestScore}) = ${step.score}`;
      for (const entry of step.window) {
        candidateList.append(candidateRow(entry, i, values[i], step.bestIndex, step.bestScore));
      }
      return;
    }

    // done
    const pathSum = step.path.reduce((sum, index) => sum + values[index], 0);
    stepKicker.className = "gjvi-kicker is-done";
    stepKicker.textContent = t("ผลลัพธ์", "Result");
    stepTitle.textContent = t(`คะแนนสูงสุด = ${step.answer}`, `Maximum score = ${step.answer}`);
    stepBody.textContent = t(
      `เส้นทางที่ดีที่สุด: ${step.path.join(" → ")} · เยี่ยมชม ${step.path.length} ช่อง · กระโดด ${step.path.length - 1} ครั้ง`,
      `Best path: ${step.path.join(" → ")} · ${step.path.length} visited · ${step.path.length - 1} jumps.`,
    );
    stepMath.textContent = `score[${step.n - 1}] = ${step.answer}\n${step.path.map((index) => `(${values[index]})`).join(" + ")} = ${pathSum}`;

    const resultGrid = element("div", "gjvi-result-grid");
    resultGrid.append(
      resultItem(t("คะแนนสูงสุด", "Maximum score"), step.answer, true),
      resultItem(t("ช่องที่ผ่าน", "Visited"), step.path.length),
      resultItem(t("จำนวนกระโดด", "Jumps"), step.path.length - 1),
      resultItem(t("ผลรวมเส้นทาง", "Path sum"), pathSum),
    );
    resultBox.append(
      element("p", "gjvi-result-line", t(`คำตอบสุดท้าย: ${step.answer}`, `Final answer: ${step.answer}`)),
      resultGrid,
    );
    if (step.answer < 0) {
      resultBox.append(element("p", "gjvi-result-note", t("คะแนนเป็นลบเพราะผลรวมค่าบนเส้นทางที่ดีที่สุดยังติดลบ", "The answer is negative because even the optimal path sums to a negative value.")));
    }
    resultBox.hidden = false;
  }

  function renderPath(step) {
    if (step.kind !== "done") {
      pathPanel.hidden = true;
      pathList.replaceChildren();
      pathSummary.replaceChildren();
      return;
    }
    pathPanel.hidden = false;
    let cumulative = 0;
    pathList.replaceChildren(
      ...step.path.map((index, position) => {
        cumulative += values[index];
        const row = element("div", "gjvi-path-row");
        row.append(
          element("span", "gjvi-path-visit", `#${position + 1}`),
          element("span", "gjvi-path-index", `#${index}`),
          element("span", "gjvi-path-value", String(values[index])),
          element("span", "gjvi-path-jump", position === 0 ? "—" : `+${index - step.path[position - 1]}`),
          element("span", "gjvi-path-total", String(cumulative)),
        );
        return row;
      }),
    );
    pathSummary.replaceChildren(
      element("p", "gjvi-path-summary-line", t(`รวมคะแนนทั้งหมด = ${step.answer}`, `Total score = ${step.answer}`)),
      element("p", "gjvi-path-note", t(
        `เยี่ยมชม ${step.path.length} ช่อง · กระโดด ${step.path.length - 1} ครั้ง (ทุกก้าว ≤ ${step.k})`,
        `${step.path.length} visited · ${step.path.length - 1} jumps (every jump ≤ ${step.k}).`,
      )),
    );
  }

  function renderLog() {
    logList.replaceChildren(
      ...steps.map((step, index) => {
        const label = index === 0
          ? t("เริ่ม", "Start")
          : step.kind === "dp"
            ? `i=${step.index}`
            : t("ผล", "Result");
        const chip = element("button", `gjvi-log-chip${stepIndex === index ? " is-active" : ""}`, label);
        chip.type = "button";
        chip.addEventListener("click", () => {
          stopAuto();
          stepIndex = index;
          render();
        });
        return chip;
      }),
    );
  }

  function updateActions() {
    const done = stepIndex === steps.length - 1;
    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = done;
    resultButton.disabled = done;
    autoButton.disabled = done && autoTimer === null;
    autoButton.textContent = autoTimer !== null ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
  }

  function render() {
    const step = steps[stepIndex];
    renderStats(step);
    renderBoard(step);
    renderStepCard(step);
    renderPath(step);
    renderLog();
    updateActions();

    if (step.kind === "done") {
      setStatus(shell, t(`สรุปผล: คะแนนสูงสุด = ${step.answer}`, `Result: maximum score = ${step.answer}`), "success");
      showFeedback(
        shell,
        "success",
        t(`สรุป: เส้นทาง ${step.path.join(" → ")} ได้คะแนนสูงสุด ${step.answer}`, `Summary: path ${step.path.join(" → ")} scores ${step.answer}.`),
      );
    } else if (solved) {
      const finalAnswer = steps.at(-1).answer;
      setStatus(shell, t(`ตอบถูกแล้ว! คะแนนสูงสุดคือ ${finalAnswer}`, `Solved! Maximum score is ${finalAnswer}`), "success");
      showFeedback(shell, "success", t(`ตอบถูกแล้ว! คะแนนสูงสุดคือ ${finalAnswer}`, `Already solved! Maximum score is ${finalAnswer}.`));
    } else if (step.kind === "dp") {
      setStatus(shell, t(`กำลังคำนวณ score[${step.index}] = ${step.score}`, `Computing score[${step.index}] = ${step.score}`));
      clearFeedback(shell);
    } else {
      setStatus(shell, t("กด “ขั้นถัดไป” เพื่อเริ่มคำนวณ", "Press “Next step” to start computing."));
      clearFeedback(shell);
    }
  }

  if ("ResizeObserver" in window) {
    resizeObserver = new ResizeObserver(() => {
      if (!shell.main.isConnected) {
        resizeObserver.disconnect();
        return;
      }
      scheduleArcs(steps[stepIndex]);
    });
    resizeObserver.observe(scoreWrap);
  }

  const onKeyDown = (event) => {
    if (!shell.main.isConnected) {
      window.removeEventListener("keydown", onKeyDown);
      resizeObserver?.disconnect();
      stopAuto();
      return;
    }
    const tag = event.target?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      move(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      move(-1);
    }
  };
  window.addEventListener("keydown", onKeyDown);

  updateSettingsStatus();
  render();
}
