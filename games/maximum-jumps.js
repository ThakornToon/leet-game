// Maximum Number of Jumps to Reach the Last Index (#2770)
// Forward dp: dp[j] = maximum jumps to reach index j, computed j = 1..n-1.

import {
  DEFAULT_TARGET,
  DEFAULT_VALUES,
  LIMITS,
  buildSteps,
  generateRandomProblem,
  parseIntegerAnswer,
} from "./maximum-jumps-core.js?v=2";
import {
  actionButton,
  answerPanel,
  comparePanel,
  createGameShell,
  element,
  labelledInput,
  clearFeedback,
  setStatus,
  settingsPanel,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js?v=230";
import { applyStickyActionBar } from "./sticky-actions.js?v=16";

const AUTO_DELAY_MS = 900;

function note(text) {
  return element("p", "mj-note", text);
}

function chip(index, value, state, badge, ariaLabel) {
  const chipElement = element("div", `mj-chip mj-chip--${state}`, "");
  chipElement.append(
    element("span", "mj-chip-index", `#${index}`),
    element("strong", "", value === null || value === undefined ? "—" : String(value)),
  );
  if (badge) chipElement.append(element("span", "mj-chip-badge", badge));
  chipElement.setAttribute("aria-label", ariaLabel);
  return chipElement;
}

function statBox(label, value, accent = false) {
  const box = element("div", `mj-stat${accent ? " mj-stat--accent" : ""}`);
  box.append(element("span", "mj-stat-label", label), element("strong", "mj-stat-value", String(value)));
  return box;
}

function legendItem(state, th, en) {
  return element("span", `mj-legend-item mj-legend-item--${state}`, `${t(th, en)}`);
}

function candidateRow(label, detail, badge, state) {
  const row = element("div", `mj-candidate-row mj-candidate-row--${state}`);
  row.append(
    element("div", "mj-candidate-label", label),
    element("div", "mj-candidate-detail", detail),
    element("span", "mj-candidate-badge", badge),
  );
  return row;
}

function valueProps(step, index) {
  if (step.kind === "intro") {
    if (index === 0) return { state: "start", badge: t("start", "start") };
    if (index === step.n - 1) return { state: "end", badge: t("end", "end") };
    return { state: "pending", badge: "" };
  }
  if (step.kind === "done") {
    if (step.path && step.path.includes(index)) {
      return {
        state: "path",
        badge: index === 0 ? t("start", "start") : index === step.n - 1 ? t("end", "end") : t("path", "path"),
      };
    }
    return { state: "plain", badge: "" };
  }
  if (index === step.j) return { state: "current", badge: t(`j=${index}`, `j=${index}`) };
  const candidate = step.candidates.find((item) => item.i === index);
  if (candidate) {
    if (candidate.chosen) return { state: "best", badge: t("best", "best") };
    if (candidate.reachable) return { state: "candidate", badge: t(`dp=${candidate.dpBefore}`, `dp=${candidate.dpBefore}`) };
    return { state: "dead", badge: t("dp=−1", "dp=-1") };
  }
  if (step.skipped.includes(index)) return { state: "skipped", badge: t("dist>target", "dist>target") };
  if (index > step.j) return { state: "pending", badge: "" };
  return { state: "computed", badge: "" };
}

function dpProps(step, index) {
  if (step.kind === "intro") return { state: "pending", value: null, badge: "—" };
  if (step.kind === "done") {
    if (index === step.n - 1) return { state: "answer", value: step.answer, badge: t("answer", "answer") };
    if (step.path && step.path.includes(index)) return { state: "used", value: step.dp[index], badge: t("path", "path") };
    return { state: "computed", value: step.dp[index], badge: "" };
  }
  if (index === step.j) return { state: "current", value: step.dpAfter, badge: t("current", "current") };
  if (index < step.j) {
    const used = step.bestI === index;
    return { state: used ? "used" : "computed", value: step.dp[index], badge: used ? t("used", "used") : "" };
  }
  return { state: "pending", value: null, badge: "—" };
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t(
      "Maximum Number of Jumps to Reach the Last Index",
      "Maximum Number of Jumps to Reach the Last Index",
    ),
    description: t(
      "เริ่มที่ดัชนี 0 และกระโดดไป j > i เมื่อ −target ≤ nums[j] − nums[i] ≤ target จงหาจำนวนก้าวสูงสุดถึงดัชนีสุดท้าย (หรือ -1 ถ้าไม่ถึง)",
      "Start at index 0 and jump to j > i when -target <= nums[j] - nums[i] <= target; return the maximum number of jumps to the last index, or -1.",
    ),
  });

  let values = [...DEFAULT_VALUES];
  let target = DEFAULT_TARGET;
  let maxN = LIMITS.defaultMaxN;
  let maxAbs = LIMITS.defaultMaxAbs;
  let maxTarget = LIMITS.defaultMaxTarget;
  let built = buildSteps({ n: values.length, values, target });
  let steps = built.steps;
  let stepIndex = 0;
  let autoTimer = null;
  let correct = false;

  const progressTrack = element("div", "mj-progress-track");
  progressTrack.setAttribute("role", "progressbar");
  progressTrack.setAttribute("aria-label", t("ความคืบหน้าของขั้นตอน", "Walkthrough progress"));
  const progressFill = element("span", "mj-progress-fill");
  progressTrack.append(progressFill);

  const statsRow = element("div", "mj-stats");

  const valuesPanel = element("section", "mj-panel");
  const valuesTitle = element("p", "mj-panel-title", t("ค่าในอาร์เรย์ / Array values", "Array values"));
  const valuesScroll = element("div", "mj-row-scroll");
  const valuesChips = element("div", "mj-chips");
  const valuesLegend = element("div", "mj-legend");
  const valuesSummary = element("p", "mj-summary");
  valuesScroll.append(valuesChips);
  valuesPanel.append(valuesTitle, valuesScroll, valuesLegend, valuesSummary);

  const dpPanel = element("section", "mj-panel");
  const dpTitle = element("p", "mj-panel-title", t("แถบ dp / dp row", "dp row"));
  const dpScroll = element("div", "mj-row-scroll");
  const dpChips = element("div", "mj-chips");
  const dpLegend = element("div", "mj-legend");
  const dpSummary = element("p", "mj-summary");
  dpScroll.append(dpChips);
  dpPanel.append(dpTitle, dpScroll, dpLegend, dpSummary);

  const boardGrid = element("div", "mj-grid");
  boardGrid.append(valuesPanel, dpPanel);

  const candidatesPanel = element("section", "mj-panel");
  const candidatesTitle = element("p", "mj-panel-title", t("ทางเลือกที่กระโดดได้ / Reachable jumps", "Reachable jumps"));
  const candidatesList = element("div", "mj-candidates");
  const candidatesSummary = element("p", "mj-candidates-summary");
  candidatesPanel.append(candidatesTitle, candidatesList, candidatesSummary);

  const stepCard = element("section", "mj-step-card");
  const stepHead = element("div", "mj-step-head");
  const stepKicker = element("span", "mj-kicker");
  const stepCounter = element("span", "mj-step-counter");
  stepHead.append(stepKicker, stepCounter);
  const stepTitle = element("h3", "mj-step-title");
  const stepBody = element("p", "mj-step-body");
  const stepDetail = element("div", "mj-step-detail");
  const stepMath = element("p", "mj-step-math");
  const resultBox = element("div", "mj-result");
  resultBox.hidden = true;
  stepCard.append(progressTrack, stepHead, stepTitle, stepBody, stepDetail, stepMath, resultBox);

  const logSection = element("section", "mj-log-section");
  const logTitle = element("p", "mj-log-title", t("ลำดับขั้น / Steps", "Steps"));
  const logList = element("div", "mj-log");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, boardGrid, candidatesPanel, stepCard, logSection);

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
  applyStickyActionBar(root, 2770);

  sidePanel(
    shell.sidebar,
    t("แนวคิด", "Approach"),
    t("dp forward / forward dp", "Forward dp"),
    t(
      "dp[j] คือจำนวนก้าวสูงสุดที่ไปถึงดัชนี j เริ่มที่ dp[0]=0 และอัปเดต j=1..n−1 โดย dp[j]=max(dp[i]+1) เมื่อ i<j, |nums[i]−nums[j]|≤target และ dp[i]≠−1 คำตอบคือ dp[n−1]",
      "dp[j] is the maximum number of jumps to reach index j. Start with dp[0]=0 and update j=1..n−1: dp[j]=max(dp[i]+1) for i<j with |nums[i]−nums[j]|≤target and dp[i]≠−1. The answer is dp[n−1].",
    ),
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("กำหนดเพดาน n ค่า และ target", "Set n, value, and target ceilings"),
  );
  const maxNField = labelledInput(t(`เพดาน n (${LIMITS.minN}–${LIMITS.maxN})`, `Max n (${LIMITS.minN}–${LIMITS.maxN})`), {
    type: "number",
    value: maxN,
    min: LIMITS.minN,
    max: LIMITS.maxN,
    step: 1,
  });
  const maxAbsField = labelledInput(t(`เพดานค่าสัมบูรณ์ (${LIMITS.minAbs}–${LIMITS.maxAbs})`, `Max absolute value (${LIMITS.minAbs}–${LIMITS.maxAbs})`), {
    type: "number",
    value: maxAbs,
    min: LIMITS.minAbs,
    max: LIMITS.maxAbs,
    step: 1,
  });
  const maxTargetField = labelledInput(t(`เพดาน target (${LIMITS.minTarget}–${LIMITS.maxTarget})`, `Max target (${LIMITS.minTarget}–${LIMITS.maxTarget})`), {
    type: "number",
    value: maxTarget,
    min: LIMITS.minTarget,
    max: LIMITS.maxTarget,
    step: 1,
  });
  const applyButton = actionButton(t("ใช้ค่าและสุ่มใหม่", "Apply and randomize"), applySettings, "button-outline");
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      `ค่าที่กรอกคือเพดาน (n: ${LIMITS.minN}–${maxN}, ค่า: −${maxAbs}–${maxAbs}, target: ${LIMITS.minTarget}–${maxTarget}) ปุ่ม "สุ่มพารามิเตอร์" ใช้เพดานเดิมจนกว่าจะเปลี่ยน`,
      `Values are ceilings (n: ${LIMITS.minN}–${maxN}, values: −${maxAbs}–${maxAbs}, target: ${LIMITS.minTarget}–${maxTarget}). "Randomize parameters" keeps these ceilings until you change them.`,
    ),
  );
  const settingsStatus = element("p", "mj-settings-status", "");
  settingsStatus.setAttribute("role", "status");
  settingsStatus.setAttribute("aria-live", "polite");
  [maxNField.input, maxAbsField.input, maxTargetField.input].forEach((input) => {
    input.addEventListener("input", () => input.setCustomValidity(""));
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        applySettings();
      }
    });
  });
  settings.append(maxNField.label, maxAbsField.label, maxTargetField.label, settingsHint, applyButton, settingsStatus);

  const answerCheck = answerPanel(shell, {
    title: t("จำนวนก้าวสูงสุด", "Maximum number of jumps"),
    label: t("จำนวนก้าว (จำนวนเต็ม, -1 ได้)", "Number of jumps (whole number, -1 allowed)"),
    placeholder: t("เช่น 3 หรือ -1", "e.g. 3 or -1"),
    type: "number",
    min: -1000000,
    max: 1000000,
    step: 1,
    validate(raw) {
      const parsed = parseIntegerAnswer(raw);
      if (!parsed.ok) {
        const messages = {
          empty: t("ใส่จำนวนก้าวเป็นจำนวนเต็มให้ถูกก่อน", "Enter a whole number first."),
          integer: t("ใช้เลขจำนวนเต็มเท่านั้น", "Use a whole number only."),
        };
        return { ok: false, message: messages[parsed.code] };
      }
      const answer = steps.at(-1).answer;
      if (parsed.value !== answer) {
        return {
          ok: false,
          message: t(
            "ยังไม่ใช่จำนวนก้าวที่ถูกต้อง ลองดูแถบ dp การเทียบตัวเลือก และเส้นทางอีกครั้ง",
            "Not the number of jumps yet — check the dp row, the candidate comparison, and the path.",
          ),
        };
      }
      correct = true;
      render();
      return {
        ok: true,
        message: t(`dp[n−1] = ${answer} — ตอบถูกต้อง!`, `dp[n−1] = ${answer} — correct!`),
      };
    },
  });

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("dp forward O(n²) หน่วยความจำ O(n)", "Forward dp O(n²), O(n) space"),
    t(
      "สำหรับแต่ละ j เล่นจับ i < j ทั้งหมด O(n²) ข้อสอบจริงยอมรับ n ถึง 1000; เกมจำกัด n ที่ 9 และค่า/เพดาน target ไว้เล็กเพื่ออ่านง่าย",
      "For each j we scan all i < j, so the game is O(n²). The original problem accepts n up to 1000; this game caps n at 9 and keeps values/target small for readability.",
    ),
    [
      [t("เวลา", "Time"), "O(n²)", t("หนึ่งผันผวน forward, แต่ละ j สแกน i < j", "one forward pass, each j scans i < j")],
      [t("หน่วยความจำ", "Space"), "O(n)", t("แถบ dp และเส้นทาง", "dp row and path")],
    ],
  );

  function updateSettingsHint() {
    settingsHint.textContent = t(
      `ค่าที่กรอกคือเพดาน (n: ${LIMITS.minN}–${maxN}, ค่า: −${maxAbs}–${maxAbs}, target: ${LIMITS.minTarget}–${maxTarget}) ปุ่ม "สุ่มพารามิเตอร์" ใช้เพดานเดิมจนกว่าจะเปลี่ยน`,
      `Values are ceilings (n: ${LIMITS.minN}–${maxN}, values: −${maxAbs}–${maxAbs}, target: ${LIMITS.minTarget}–${maxTarget}). "Randomize parameters" keeps these ceilings until you change them.`,
    );
  }

  function updateSettingsStatus(customNote = "") {
    settingsStatus.textContent = customNote || t(
      `เพดานปัจจุบัน: n ≤ ${maxN} · ค่าสัมบูรณ์ ≤ ${maxAbs} · target ≤ ${maxTarget}`,
      `Current ceilings: n ≤ ${maxN} · absolute value ≤ ${maxAbs} · target ≤ ${maxTarget}`,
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
    correct = false;
    answerCheck.reset();
    render();
  }

  function randomize(customNote = "") {
    stopAuto();
    const noteText = typeof customNote === "string" ? customNote : "";
    const next = generateRandomProblem(maxN, maxAbs, maxTarget, Math.random);
    values = next.values;
    target = next.target;
    built = buildSteps({ n: next.n, values, target });
    steps = built.steps;
    stepIndex = 0;
    correct = false;
    answerCheck.reset();
    updateSettingsStatus(noteText || t(
      `สุ่มใหม่: n = ${values.length} · target = ${target}`,
      `Randomized: n = ${values.length} · target = ${target}`,
    ));
    render();
  }

  function applySettings() {
    stopAuto();
    const rawN = maxNField.input.value.trim();
    const rawAbs = maxAbsField.input.value.trim();
    const rawTarget = maxTargetField.input.value.trim();
    const nextMaxN = Number(rawN);
    const nextMaxAbs = Number(rawAbs);
    const nextMaxTarget = Number(rawTarget);
    const validN = rawN !== "" && Number.isInteger(nextMaxN) && nextMaxN >= LIMITS.minN && nextMaxN <= LIMITS.maxN;
    const validAbs = rawAbs !== "" && Number.isInteger(nextMaxAbs) && nextMaxAbs >= LIMITS.minAbs && nextMaxAbs <= LIMITS.maxAbs;
    const validTarget = rawTarget !== "" && Number.isInteger(nextMaxTarget) && nextMaxTarget >= LIMITS.minTarget && nextMaxTarget <= LIMITS.maxTarget;

    maxNField.input.setCustomValidity(
      validN ? "" : t(`ใส่จำนวนเต็ม ${LIMITS.minN}–${LIMITS.maxN}`, `Enter a whole number ${LIMITS.minN}–${LIMITS.maxN}.`),
    );
    maxAbsField.input.setCustomValidity(
      validAbs ? "" : t(`ใส่จำนวนเต็ม ${LIMITS.minAbs}–${LIMITS.maxAbs}`, `Enter a whole number ${LIMITS.minAbs}–${LIMITS.maxAbs}.`),
    );
    maxTargetField.input.setCustomValidity(
      validTarget ? "" : t(`ใส่จำนวนเต็ม ${LIMITS.minTarget}–${LIMITS.maxTarget}`, `Enter a whole number ${LIMITS.minTarget}–${LIMITS.maxTarget}.`),
    );

    if (!maxNField.input.reportValidity() || !maxAbsField.input.reportValidity() || !maxTargetField.input.reportValidity()) {
      settingsStatus.textContent = t(
        "ยังใช้กระดานเดิม เพราะค่าตั้งไม่ถูกช่วง (ทุกช่องต้องเป็นจำนวนเต็มในช่วงที่กำหนด)",
        "Keeping the current board because the settings are outside the allowed range (all fields must be whole numbers in range).",
      );
      return;
    }

    maxN = nextMaxN;
    maxAbs = nextMaxAbs;
    maxTarget = nextMaxTarget;
    updateSettingsHint();
    randomize(t(
      `ใช้เพดานใหม่แล้ว: n ≤ ${maxN} · ค่าสัมบูรณ์ ≤ ${maxAbs} · target ≤ ${maxTarget}`,
      `Applied ceilings: n ≤ ${maxN} · absolute value ≤ ${maxAbs} · target ≤ ${maxTarget}`,
    ));
  }

  function move(delta) {
    stopAuto();
    const next = Math.max(0, Math.min(steps.length - 1, stepIndex + delta));
    if (next === stepIndex) return;
    stepIndex = next;
    render();
  }

  function renderStats(step) {
    statsRow.replaceChildren(
      statBox(t("จำนวนช่อง / n", "Length / n"), String(step.n)),
      statBox(t("target", "target"), String(step.target)),
      statBox(t("ดัชนีเป้าหมาย / j", "Target index / j"), step.kind === "dp" ? String(step.j) : step.kind === "done" ? t("done", "done") : "—"),
      statBox(t("ตัวเลือก i", "Candidate i count"), step.kind === "dp" ? String(step.candidates.length) : "—"),
      statBox(
        t("dp ที่กำลังดู / dp[j]", "dp being examined / dp[j]"),
        step.kind === "dp" ? `dp[${step.j}] = ${step.dpAfter}` : step.kind === "done" ? `dp[n−1] = ${step.answer}` : "—",
        step.kind === "done",
      ),
      statBox(t("คำตอบ / answer", "Answer"), step.kind === "done" ? String(step.answer) : "—"),
    );
  }

  function renderValues(step) {
    valuesChips.replaceChildren(
      ...step.values.map((value, index) => {
        const props = valueProps(step, index);
        return chip(
          index,
          value,
          props.state,
          props.badge,
          t(`nums[${index}] = ${value} · ${props.badge || t("ทุกค่า", "all values")}`, `nums[${index}] = ${value} · ${props.badge || "all values"}`),
        );
      }),
    );
    valuesLegend.replaceChildren(
      legendItem("start", t("จุดเริ่ม 0", "start index 0")),
      legendItem("end", t("จุดสิ้นสุด n−1", "end index n−1")),
      legendItem("current", t("j กำลังคำนวณ", "j being computed")),
      legendItem("best", t("ตัวแหล่งที่ดีที่สุด", "best source")),
      legendItem("dead", t("dp = −1", "dp = -1")),
      legendItem("pending", t("รอ / ยังไม่ดู", "pending / not examined")),
    );
    valuesSummary.textContent =
      step.kind === "intro"
        ? t(`n = ${step.n} · target = ${step.target} · เริ่มที่ 0 สิ้นสุดที่ ${step.n - 1}`, `n = ${step.n} · target = ${step.target} · start 0, end ${step.n - 1}`)
        : step.kind === "done"
          ? t(`dp[n−1] = ${step.answer} · เส้นทาง ${step.path ? step.path.join(" → ") : "ไม่มี"}`, `dp[n−1] = ${step.answer} · path ${step.path ? step.path.join(" → ") : "none"}`)
          : t(`j = ${step.j} · dp[${step.j}] = ${step.dpAfter} · ตัวเลือก ${step.candidates.length} · เกิน target ${step.skipped.length}`, `j = ${step.j} · dp[${step.j}] = ${step.dpAfter} · candidates ${step.candidates.length} · out of target ${step.skipped.length}`);
  }

  function renderDp(step) {
    dpChips.replaceChildren(
      ...step.dp.map((value, index) => {
        const props = dpProps(step, index);
        return chip(
          index,
          value,
          props.state,
          props.badge,
          t(`dp[${index}] = ${value === null || value === undefined ? "—" : value} · ${props.badge || t("ทุกค่า", "all values")}`, `dp[${index}] = ${value === null || value === undefined ? "—" : value} · ${props.badge || "all values"}`),
        );
      }),
    );
    dpLegend.replaceChildren(
      legendItem("current", t("dp[j] กำลังคำนวณ", "dp[j] current")),
      legendItem("used", t("dp[i] ที่ใช้ในการตัดสิน", "dp[i] used")),
      legendItem("computed", t("dp ที่คำนวณแล้ว", "computed dp")),
      legendItem("pending", t("dp ที่รอ", "pending dp")),
      legendItem("answer", t("คำตอบ dp[n−1]", "answer dp[n−1]")),
    );
    dpSummary.textContent =
      step.kind === "intro"
        ? t("ยังไม่มีค่า dp · เริ่มจาก dp[0]=0 แล้วคำนวณ j=1..n−1", "No dp values yet · start with dp[0]=0 and compute j=1..n−1")
        : step.kind === "done"
          ? t(`dp[n−1] = ${step.answer} คือจำนวนก้าวสูงสุด`, `dp[n−1] = ${step.answer} is the maximum number of jumps`)
          : step.base
            ? t(`ฐาน: dp[0] = 0 · ไม่มี i < 0`, `Base: dp[0] = 0 · no i < 0`)
            : t(`ตัวเลือก ${step.candidates.length} · dp[${step.j}] = ${step.dpAfter}${step.bestI === -1 ? " (ไม่มีตัวที่ไปถึงได้)" : ` (best i=${step.bestI})`}`, `${step.candidates.length} candidates · dp[${step.j}] = ${step.dpAfter}${step.bestI === -1 ? " (no reachable candidate)" : ` (best i=${step.bestI})`}`);
  }

  function renderCandidates(step) {
    if (step.kind === "intro") {
      candidatesTitle.textContent = t("ทางเลือกที่กระโดดได้ / Reachable jumps", "Reachable jumps");
      candidatesList.replaceChildren(note(t(
        "แต่ละขั้น j จะแสดง i < j ที่ระยะต่างไม่เกิน target พร้อม dp[i] และ dp[i]+1",
        "Each j step lists i < j within target, with dp[i] and dp[i]+1.",
      )));
      candidatesSummary.textContent = t(`n = ${step.n} · target = ${step.target}`, `n = ${step.n} · target = ${step.target}`);
      return;
    }
    if (step.kind === "done") {
      candidatesTitle.textContent = t("เส้นทางที่ดีที่สุด / Best path", "Best path");
      if (step.path) {
        candidatesList.replaceChildren(
          ...step.path.map((index, position) => {
            const previous = position === 0 ? null : step.path[position - 1];
            const diff = previous === null ? null : step.values[index] - step.values[previous];
            return candidateRow(
              `#${index} · ${step.values[index]}`,
              position === 0 ? t("จุดเริ่มต้น / start", "start") : t(`กระโดดครั้งที่ ${position} · diff = ${diff}`, `jump #${position} · diff = ${diff}`),
              position === 0 ? t("start", "start") : position === step.path.length - 1 ? t("end", "end") : "",
              position === 0 ? "start" : position === step.path.length - 1 ? "end" : "path",
            );
          }),
        );
        candidatesSummary.textContent = t(`dp[n−1] = ${step.answer} · ${step.path.length} จุดในเส้นทาง`, `dp[n−1] = ${step.answer} · ${step.path.length} nodes in the path`);
      } else {
        candidatesList.replaceChildren(note(t(
          "ไม่มีเส้นทางจาก 0 ถึงดัชนีสุดท้าย เพราะไม่มี i < j ที่ทำให้ dp[j] ≠ −1 ครบตามที่ต้องการ",
          "No path from index 0 to the last index because the dp chain never reaches it.",
        )));
        candidatesSummary.textContent = t("dp[n−1] = -1 · ไม่มีเส้นทาง", "dp[n−1] = -1 · no path");
      }
      return;
    }
    candidatesTitle.textContent = t("ทางเลือกที่กระโดดได้ / Reachable jumps", "Reachable jumps");
    if (step.base) {
      candidatesList.replaceChildren(note(t(
        "ดัชนี 0 ไม่มี i < 0 ดังนั้นฐาน dp[0] = 0 ใช้ได้ทันที",
        "Index 0 has no i < 0, so the base dp[0] = 0 holds immediately.",
      )));
      candidatesSummary.textContent = t(`ฐาน dp[${step.j}] = ${step.dpAfter}`, `Base dp[${step.j}] = ${step.dpAfter}`);
      return;
    }
    if (step.candidates.length === 0) {
      candidatesList.replaceChildren(note(t(
        "ไม่มี i < j ที่ระยะต่างไม่เกิน target · dp[j] = -1",
        "No i < j within target · dp[j] = -1.",
      )));
    } else {
      candidatesList.replaceChildren(
        ...step.candidates.map((candidate) => candidateRow(
          `#${candidate.i} · ${candidate.value}`,
          t(`diff = ${candidate.diff} · dp[i] = ${candidate.dpBefore} · dp[i]+1 = ${candidate.candidateValue}`, `diff = ${candidate.diff} · dp[i] = ${candidate.dpBefore} · dp[i]+1 = ${candidate.candidateValue}`),
          candidate.chosen ? t("best ✓", "best ✓") : candidate.best ? t("tie", "tie") : candidate.reachable ? "" : t("dead", "dead"),
          candidate.chosen ? "chosen" : candidate.best ? "best" : candidate.reachable ? "" : "dead",
        )),
      );
    }
    const bestText = step.bestI === -1
      ? t("ไม่มีตัวที่ไปถึงปลายทางได้", "no reachable candidate")
      : t(`i=${step.bestI} · dp[${step.bestI}]=${step.dp[step.bestI]} · dp[i]+1=${step.bestValue}`, `i=${step.bestI} · dp[${step.bestI}]=${step.dp[step.bestI]} · dp[i]+1=${step.bestValue}`);
    candidatesSummary.textContent = t(`${bestText} · ตาย ${step.candidates.filter((candidate) => !candidate.reachable).length} · เกิน target ${step.skipped.length}`, `${bestText} · dead ${step.candidates.filter((candidate) => !candidate.reachable).length} · out of target ${step.skipped.length}`);
  }

  function renderStepCard(step) {
    const total = steps.length;
    const pct = total > 1 ? ((stepIndex + 1) / total) * 100 : 100;
    progressFill.style.width = `${pct}%`;
    progressTrack.setAttribute("aria-valuemin", "1");
    progressTrack.setAttribute("aria-valuemax", String(total));
    progressTrack.setAttribute("aria-valuenow", String(stepIndex + 1));
    stepCounter.textContent = t(`ขั้นที่ ${stepIndex + 1} / ${total}`, `Step ${stepIndex + 1} / ${total}`);

    stepKicker.className = "mj-kicker";
    stepTitle.textContent = "";
    stepBody.textContent = "";
    stepDetail.replaceChildren();
    stepMath.textContent = "";
    resultBox.hidden = true;
    resultBox.replaceChildren();

    if (step.kind === "intro") {
      stepKicker.className = "mj-kicker mj-kicker--intro";
      stepKicker.textContent = t("เริ่มต้น / Start", "Start");
      stepTitle.textContent = t(`nums = [${step.values.join(", ")}] · target = ${step.target}`, `nums = [${step.values.join(", ")}] · target = ${step.target}`);
      stepBody.textContent = t(
        "เราเริ่มที่ดัชนี 0 และต้องการไปถึงดัชนีสุดท้าย การกระโดดหนึ่งก้าวจาก i ไป j (i<j) ใช้ได้เมื่อ −target ≤ nums[j]−nums[i] ≤ target; dp[j] คือจำนวนก้าวสูงสุดที่ไปถึง j; dp[0]=0 และ dp[j]=max(dp[i]+1) สำหรับ i<j ที่ไปถึงได้; คำตอบคือ dp[n−1]",
        "Start at index 0 and reach the last index. One jump from i to j (i<j) is allowed when -target ≤ nums[j]−nums[i] ≤ target; dp[j] is the maximum number of jumps to reach j; dp[0]=0 and dp[j]=max(dp[i]+1) for reachable i<j; the answer is dp[n−1].",
      );
      stepMath.textContent = t(
        "dp[0] = 0\ndp[j] = max(dp[i]+1) สำหรับ i<j ที่ |nums[i]−nums[j]| ≤ target และ dp[i] ≠ −1\nanswer = dp[n−1]",
        "dp[0] = 0\ndp[j] = max(dp[i]+1) for i<j with |nums[i]−nums[j]| ≤ target and dp[i] ≠ −1\nanswer = dp[n−1]",
      );
      stepDetail.replaceChildren(
        element("p", "mj-step-detail-line", t(
          "ถ้าไม่มี i ที่ไปถึง j ได้ dp[j] = -1 และ -1 ไม่ถูกใช้เป็น +1 เพราะหมายถึงไม่มีเส้นทาง",
          "If no i can reach j, dp[j] = -1; -1 is never used as +1 because it means no path.",
        )),
        element("p", "mj-step-detail-line", t(
          "คำตอบคือ dp[n−1] ไม่ใช่จำนวนก้าวที่น้อยที่สุด; เกมนี้ถามจำนวนก้าวสูงสุด",
          "The answer is dp[n−1], the maximum number of jumps, not the minimum.",
        )),
        element("p", "mj-step-detail-line", t(
          "ระหว่างคำนวณจะดู j จาก 1 ถึง n−1 เพราะ dp[j] อ่านเฉพาะ i<j ที่คำนวณแล้ว",
          "We compute j from 1 to n−1 because dp[j] reads only the i<j values that are already computed.",
        )),
      );
      return;
    }

    if (step.kind === "done") {
      stepKicker.className = "mj-kicker mj-kicker--done";
      stepKicker.textContent = t("ผลลัพธ์ / Result", "Result");
      stepTitle.textContent = step.answer === -1
        ? t(`dp[n−1] = -1 · ไม่มีเส้นทาง`, `dp[n−1] = -1 · no path`)
        : t(`dp[n−1] = ${step.answer}`, `dp[n−1] = ${step.answer}`);
      stepBody.textContent = t(
        step.answer === -1
          ? "ไม่พบเส้นทางจาก 0 ถึงดัชนีสุดท้ายที่ใช้เงื่อนไขการกระโดดได้ จึงตอบ -1"
          : `dp[n−1] = ${step.answer} คือจำนวนก้าวสูงสุดจาก 0 ถึงดัชนีสุดท้าย; เส้นทางหนึ่งที่ใช้ได้คือ ${step.path.join(" → ")}`,
        step.answer === -1
          ? "No path from index 0 to the last index satisfies the jump rule, so the answer is -1."
          : `dp[n−1] = ${step.answer} is the maximum number of jumps from index 0 to the last index; one valid path is ${step.path.join(" → ")}.`,
      );
      stepMath.textContent = t(
        step.answer === -1 ? "dp[n−1] = -1\nno path" : `dp[n−1] = ${step.answer}\npath: ${step.path.join(" → ")}`,
        step.answer === -1 ? "dp[n−1] = -1\nno path" : `dp[n−1] = ${step.answer}\npath: ${step.path.join(" → ")}`,
      );
      stepDetail.replaceChildren(
        element("p", "mj-step-detail-line", t(
          step.answer === -1 ? "ไม่มีทางจาก 0 ถึงปลายทางที่ผ่านเงื่อนไขระยะต่าง" : `เส้นทางมี ${step.path.length} จุด ใช้ ${step.pathLength} ครั้ง`,
          step.answer === -1 ? "There is no route from 0 to the end within the target distance." : `The path has ${step.path.length} nodes and uses ${step.pathLength} jumps.`,
        )),
        element("p", "mj-step-detail-line", t(
          step.answer === -1 ? "ถ้าต้องการลองอีกครั้ง ใช้ เริ่มใหม่ หรือสุ่มพารามิเตอร์" : "ถ้าอยากดูอีกอัน ใช้ สุ่มพารามิเตอร์",
          step.answer === -1 ? "Try again with Restart or Randomize parameters." : "Try another board with Randomize parameters.",
        )),
        element("p", "mj-step-detail-line", t(
          "dp[n−1] = -1 ไม่ใช่ 0; -1 เป็นสัญญาณว่าไม่มีเส้นทาง",
          "dp[n−1] = -1 is not 0; -1 signals that no path exists.",
        )),
      );
      resultBox.hidden = false;
      resultBox.classList.toggle("mj-result--empty", step.answer === -1);
      resultBox.append(
        element("p", "mj-result-line", t(`dp[n−1] = ${step.answer}`, `dp[n−1] = ${step.answer}`)),
        element("p", "mj-result-line", step.path ? t(`เส้นทาง: ${step.path.join(" → ")}`, `path: ${step.path.join(" → ")}`) : t("ไม่มีเส้นทาง", "no path")),
        element("p", "mj-result-line", t(`จำนวนก้าวสูงสุด = ${step.answer}`, `maximum jumps = ${step.answer}`)),
      );
      return;
    }

    stepKicker.className = step.base ? "mj-kicker mj-kicker--base" : "mj-kicker mj-kicker--step";
    stepKicker.textContent = step.base
      ? t(`ฐาน · j=${step.j}`, `Base · j=${step.j}`)
      : step.tie
        ? t(`j=${step.j} · มี tie`, `j=${step.j} · tie`)
        : t(`j=${step.j}`, `j=${step.j}`);
    stepTitle.textContent = step.base
      ? t(`dp[${step.j}] = ${step.dpAfter}`, `dp[${step.j}] = ${step.dpAfter}`)
      : t(`dp[${step.j}] = ${step.dpAfter}`, `dp[${step.j}] = ${step.dpAfter}`);

    if (step.base) {
      stepBody.textContent = t(
        "ดัชนี 0 คือจุดเริ่มต้น ไม่มี i < 0 ดังนั้น dp[0] = 0 และต้องกระโดด 0 ครั้งถึงตำแหน่งนี้",
        "Index 0 is the start: there is no i < 0, so dp[0] = 0 and it takes 0 jumps to reach it.",
      );
      stepMath.textContent = `dp[${step.j}] = 0\n(no i < ${step.j})`;
      stepDetail.replaceChildren(
        element("p", "mj-step-detail-line", t("ฐานนี้ถูกใช้โดย j=1 เมื่ออ่าน dp[0]", "This base is used by j=1 when it reads dp[0].")),
        element("p", "mj-step-detail-line", t("ถ้า n=2 ฐาน j=0 และ j=1 จะถูกคำนวณทันที", "If n=2 the base j=0 and j=1 are computed immediately.")),
      );
      return;
    }

    const bestText = step.bestI === -1
      ? t("ไม่มีตัว i ที่ไปถึง j ได้", "no i can reach j")
      : t(`ตัวที่ดีที่สุดคือ i=${step.bestI} (dp[${step.bestI}]=${step.dp[step.bestI]}, ได้ ${step.bestValue} ก้าว)`, `best is i=${step.bestI} (dp[${step.bestI}]=${step.dp[step.bestI]}, giving ${step.bestValue} jumps)`);
    stepBody.textContent = t(
      `ตรวจ i < j ที่ระยะต่างไม่เกิน target: มี ${step.candidates.length} ตัว และตัด ${step.skipped.length} ตัวเพราะเกิน target ${bestText}${step.tie ? " และมีตัวอื่นที่ได้ค่าเดียวกัน (tie)" : ""} dp[${step.j}] = ${step.dpAfter}`,
      `Check i < j within target: ${step.candidates.length} candidates and ${step.skipped.length} skipped for being out of target. ${bestText}${step.tie ? " Another candidate has the same value (tie)." : ""} dp[${step.j}] = ${step.dpAfter}`,
    );
    stepMath.textContent = t(
      `dp[${step.j}] = max(dp[i]+1 for i<j with |nums[i]−nums[j]| ≤ target) = ${step.dpAfter}`,
      `dp[${step.j}] = max(dp[i]+1 for i<j with |nums[i]−nums[j]| ≤ target) = ${step.dpAfter}`,
    );
    stepDetail.replaceChildren(
      element("p", "mj-step-detail-line", t(
        `มีตัวใน target ${step.candidates.length} ตัว และเกิน target ${step.skipped.length} ตัว`,
        `${step.candidates.length} candidates are within target and ${step.skipped.length} are out of target.`,
      )),
      element("p", "mj-step-detail-line", step.bestI === -1
        ? t("ทุกตัวใน target ชี้ไป -1 หรือไม่มีตัวเลย ดังนั้น dp[j] = -1", "Every in-target candidate leads to -1 (or there are none), so dp[j] = -1.")
        : t(`ใช้ i=${step.bestI} เพราะ dp[${step.bestI}]+1 = ${step.bestValue} ตัวสูงสุด`, `Use i=${step.bestI} because dp[${step.bestI}]+1 = ${step.bestValue}, the maximum.`)),
      element("p", "mj-step-detail-line", step.j === step.n - 1
        ? t("dp[n−1] คือคำตอบของเกมนี้", "dp[n−1] is the answer to this game.")
        : t(`dp[${step.j}] จะถูกใช้ใน j=${step.j + 1}`, `dp[${step.j}] will be used by j=${step.j + 1}.`)),
    );
  }

  function renderLog() {
    logList.replaceChildren(
      ...steps.map((step, index) => {
        const button = element("button", `mj-log-chip${index === stepIndex ? " is-active" : ""}`, step.kind === "intro" ? t("เริ่ม", "Start") : step.kind === "done" ? t("ผล", "Result") : `j=${step.j}`);
        button.type = "button";
        button.dataset.action = "jump";
        button.dataset.step = String(index);
        button.setAttribute("aria-label", t(`ไปยังขั้น ${index + 1}`, `Go to step ${index + 1}`));
        if (index === stepIndex) button.setAttribute("aria-current", "true");
        button.addEventListener("click", () => {
          stopAuto();
          stepIndex = index;
          render();
        });
        return button;
      }),
    );
  }

  function updateActions() {
    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = stepIndex === steps.length - 1;
    autoButton.disabled = stepIndex === steps.length - 1;
    if (autoTimer === null) autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
  }

  function render() {
    const step = steps[stepIndex];
    renderStats(step);
    renderValues(step);
    renderDp(step);
    renderCandidates(step);
    renderStepCard(step);
    renderLog();
    updateActions();

    if (step.kind === "done") {
      setStatus(
        shell,
        correct
          ? t(`ตอบถูกแล้ว: dp[n−1] = ${step.answer}`, `Correct: dp[n−1] = ${step.answer}`)
          : step.answer === -1
            ? t(`สรุป: dp[n−1] = -1 ไม่มีเส้นทาง`, `Summary: dp[n−1] = -1, no path`)
            : t(`สรุป: dp[n−1] = ${step.answer}`, `Summary: dp[n−1] = ${step.answer}`),
        step.answer === -1 ? "info" : "success",
      );
      if (correct) showFeedback(shell, "success", t(`dp[n−1] = ${step.answer} — ตอบถูกต้อง!`, `dp[n−1] = ${step.answer} — correct!`));
      return;
    }

    if (correct) {
      setStatus(shell, t("ตอบถูกแล้ว กดขั้นถัดไปได้", "Correct — keep stepping."), "success");
      showFeedback(shell, "success", t(`dp[n−1] = ${steps.at(-1).answer} — ตอบถูกต้อง!`, `dp[n−1] = ${steps.at(-1).answer} — correct!`));
      return;
    }

    if (step.kind === "dp") {
      setStatus(shell, t(`กำลังคำนวณ dp[${step.j}] ...`, `Computing dp[${step.j}] ...`), "");
      clearFeedback(shell);
      return;
    }

    setStatus(shell, t("กดขั้นถัดไปเพื่อดูการคำนวณ", "Press Next step to see the computation."), "");
    clearFeedback(shell);
  }

  updateSettingsStatus();
  render();
}