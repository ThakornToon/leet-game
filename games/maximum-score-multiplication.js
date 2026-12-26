import {
  actionButton,
  answerPanel,
  createGameShell,
  element,
  labelledInput,
  setStatus,
  settingsPanel,
  sidePanel,
  t,
} from "./shared.js";
import {
  LIMITS,
  buildSteps,
  createInstance,
  randomizeInstance,
} from "./maximum-score-multiplication-core.js?v=5";

const INITIAL = {
  n: 6,
  m: 4,
  nums: [-10, -18, 8, -17, -10, -14],
  multipliers: [-5, -6, -3, -3],
};

function stat(label, value) {
  const wrap = element("div", "msm-stat");
  wrap.append(element("span", "msm-stat-label", label), element("strong", "", value));
  return wrap;
}

function legendItem(symbol, label, className) {
  const row = element("div", "msm-legend-item");
  row.append(element("span", `msm-swatch ${className}`, symbol), element("span", "", label));
  return row;
}

function candidateRow(sideKey, label, index, number, previous, contribution, candidate, valid, chosen, tie, step) {
  const row = element("div", "msm-candidate");
  if (chosen) row.classList.add("is-chosen");
  if (tie) row.classList.add("is-tie");
  if (!valid) row.classList.add("is-invalid");

  const head = element("div", "msm-candidate-head");
  head.append(
    element("span", "", valid ? `${label} · nums[${index}] = ${number}` : t("ไม่มีทางเลือก", "no valid option")),
    element("strong", "", valid ? String(candidate) : "—"),
  );

  const math = element(
    "div",
    "msm-candidate-math",
    valid
      ? t(
          `dp[${step.k - 1}][${sideKey === "left" ? step.i - 1 : step.i}] + ${step.multiplier} * ${number} = ${previous} + ${contribution} = ${candidate}`,
          `dp[k-1][${sideKey === "left" ? step.i - 1 : step.i}] + ${step.multiplier} * ${number} = ${previous} + ${contribution} = ${candidate}`,
        )
      : t("ไม่มีทางเลือกในขั้นนี้", "no valid option in this step"),
  );

  row.append(head, math);
  return row;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("คะแนนสูงสุดจากการคูณ", "Maximum Score from Performing Multiplication Operations"),
    description: t(
      "เลือก m ครั้งจากปลายซ้าย/ขวาของ nums คูณด้วย multipliers ตามลำดับ แล้วบวกคะแนน; dp[k][i] คือคะแนนสูงสุดหลัง k ครั้งเมื่อเลือก i ตัวจากด้านซ้าย แล้วถอดเส้นทางที่ดีที่สุด",
      "Choose m times from either end of nums, multiply by multipliers in order, and add to the score; dp[k][i] is the best score after k picks with i from the left, then reconstruct the optimal path.",
    ),
  });

  let problem = INITIAL;
  let steps = buildSteps(problem).steps;
  let stepIndex = 0;
  let auto = false;
  let autoTimer = null;
  let currentAnswer = steps.at(-1).answer;

  const board = element("div", "msm-board");
  const instanceLine = element("p", "msm-instance", "");
  const numsPanel = element("section", "msm-panel");
  const numsHead = element("div", "msm-panel-head");
  numsHead.append(
    element("p", "section-label", t("แถว nums", "nums row")),
    element("span", "msm-hint", t("ปลายซ้าย/ขวา", "left/right ends")),
  );
  const numsHint = element(
    "p",
    "module-side-description",
    t("ช่องแรกคือปลายซ้าย ช่องสุดท้ายคือปลายขวา; ตัวที่ถูกเลือกจะถูกทำเครื่องหมาย", "The first chip is the left end and the last is the right end; picked numbers are marked."),
  );
  const numsTiles = element("div", "msm-numbers");
  numsPanel.append(numsHead, numsHint, numsTiles);

  const multipliersPanel = element("section", "msm-panel");
  const multipliersHead = element("div", "msm-panel-head");
  multipliersHead.append(
    element("p", "section-label", t("แถว multipliers", "multipliers row")),
    element("span", "msm-hint", t("ใช้ตามลำดับ 1..m", "used in order 1..m")),
  );
  const multipliersHint = element(
    "p",
    "module-side-description",
    t(
      "ตัวคูณ m ตัวถูกใช้ตามลำดับ ใช้แล้วจะถูกทำเครื่องหมายและตัวปัจจุบันถูกไฮไลต์",
      "The m multipliers are used in order; used ones are marked and the current one is highlighted.",
    ),
  );
  const multipliersTiles = element("div", "msm-multipliers");
  multipliersPanel.append(multipliersHead, multipliersHint, multipliersTiles);

  const stepCard = element("section", "msm-step-card");
  const kicker = element("p", "msm-step-kicker", "");
  const title = element("h3", "msm-step-title", "");
  const body = element("p", "msm-step-body", "");
  const math = element("div", "msm-math", "");
  const stats = element("div", "msm-step-stats", "");
  stepCard.append(kicker, title, body, math, stats);

  const tablePanel = element("section", "msm-panel");
  const tableHead = element("div", "msm-panel-head");
  tableHead.append(
    element("p", "section-label", t("ตาราง DP", "DP table")),
    element("span", "msm-hint", t("k แถว · i คอลัมน์", "k rows · i columns")),
  );
  const tableHint = element(
    "p",
    "module-side-description",
    t("dp[k][i] คือคะแนนสูงสุดหลัง k รอบเมื่อเลือก i ตัวจากด้านซ้าย · i > k ไม่มีสถานะ", "dp[k][i] is the best score after k picks with i from the left · i > k is no state"),
  );
  const legend = element("div", "msm-legend");
  const tableScroll = element("div", "msm-table-scroll");
  const table = element("div", "msm-table");
  table.setAttribute("role", "grid");
  tableScroll.append(table);
  legend.append(
    legendItem("0", t("ฐาน dp[0][0]", "base dp[0][0]"), "is-base"),
    legendItem("—", t("ยังไม่คำนวณ / ไม่มีสถานะ", "pending or no state"), "is-pending"),
    legendItem("◀ ▶", t("ตัวเลือก left/right ในขั้นนี้", "left/right candidates in this step"), "is-used"),
    legendItem("★", t("ช่องที่ดีที่สุดในแถวสุดท้าย", "best cell(s) in the last row"), "is-answer"),
  );
  tablePanel.append(tableHead, tableHint, legend, tableScroll);

  const focusPanel = element("section", "msm-focus");
  const focusHead = element("div", "msm-panel-head");
  focusHead.append(
    element("p", "section-label", t("สถานะปัจจุบัน", "Current state")),
    element("span", "msm-focus-note", ""),
  );
  const focusBody = element("div", "msm-focus-body", "");
  focusPanel.append(focusHead, focusBody);

  const pathPanel = element("section", "msm-path-panel");
  const pathHead = element("div", "msm-panel-head");
  pathHead.append(
    element("p", "section-label", t("เส้นทางที่ดีที่สุด", "Optimal path")),
    element("span", "msm-hint", ""),
  );
  const pathBody = element("div", "msm-path-body", "");
  pathPanel.append(pathHead, pathBody);

  board.append(instanceLine, numsPanel, multipliersPanel, stepCard, tablePanel, focusPanel, pathPanel);
  shell.board.append(board);

  const guide = sidePanel(shell.sidebar, t("วิธีคิด", "How it works"), t("DP สองปลาย", "Two-ended DP"));
  const recurrence = element("div", "msm-recurrence");
  recurrence.append(
    element("div", "msm-recurrence-title", t("ความสัมพันธ์", "Recurrence")),
    element(
      "div",
      "msm-math",
      t(
        "dp[k][i] = max(dp[k-1][i-1] + mult*nums[i-1], dp[k-1][i] + mult*nums[n-(k-i)]) · i=0 ใช้ขวาเท่านั้น · i=k ใช้ซ้ายเท่านั้น",
        "dp[k][i] = max(dp[k-1][i-1] + mult*nums[i-1], dp[k-1][i] + mult*nums[n-(k-i)]) · i=0 uses right only · i=k uses left only",
      ),
    ),
  );
  guide.append(
    element(
      "p",
      "module-side-description",
      t(
        "k คือจำนวนรอบที่ทำไป i คือจำนวนที่เลือกจากด้านซ้าย · หลัง k รอบ เหลือ nums[i .. n-(k-i)) · ตัวที่เลือกในขั้นนี้ถูกตัดออกจากช่วงก่อนขั้น",
        "k is the number of picks done, i is the number from the left · after k picks the remaining is nums[i .. n-(k-i)) · the number picked this step was removed from the before segment",
      ),
    ),
    recurrence,
    element(
      "div",
      "msm-example",
      t(
        "ตัวอย่างเริ่มต้น (6/4): k=1 i=0 · ก่อน 6 ตัว (0..5) เลือกขวา index5 = -14 × -5 = 70 · หลังเหลือ 0..4 (5 ตัว) -> dp[1][0] = 70",
        "Initial example (6/4): k=1 i=0 · before 6 (0..5) choose right index5 = -14 × -5 = 70 · after 0..4 (5) -> dp[1][0] = 70",
      ),
    ),
    element(
      "div",
      "msm-example",
      t(
        "กรณีสองทาง (6/4): k=2 i=1 · ซ้าย dp[1][0] = 70 + (-10 × -6 = 60) = 130 (ก่อน 0..4, หลัง 1..4) · ขวา dp[1][1] = 50 + (-14 × -6 = 84) = 134 (ก่อน 1..5, หลัง 1..4) -> max = 134 (R)",
        "Two cases (6/4): k=2 i=1 · left dp[1][0] = 70 + (-10 × -6 = 60) = 130 (before 0..4, after 1..4) · right dp[1][1] = 50 + (-14 × -6 = 84) = 134 (before 1..5, after 1..4) -> max = 134 (R)",
      ),
    ),
    element("p", "section-label", t("สัญลักษณ์", "Legend")),
    legendItem("0", t("ฐาน dp[0][0]", "base dp[0][0]"), "is-base"),
    legendItem("—", t("ยังไม่คำนวณ / ไม่มีสถานะ", "pending or no state"), "is-pending"),
    legendItem("◀ ▶", t("ตัวเลือก left/right ในขั้นนี้", "left/right candidates in this step"), "is-used"),
    legendItem("★", t("ช่องที่ดีที่สุดในแถวสุดท้าย", "best cell(s) in the last row"), "is-answer"),
    legendItem("L / R", t("ด้านที่เลือกในเส้นทาง", "side chosen in the path"), "is-picked-left"),
    element(
      "p",
      "section-label",
      t("คำตอบและเส้นทาง", "Answer and path"),
    ),
    element(
      "p",
      "module-side-description",
      t(
        "คำตอบคือค่ามากที่สุดของแถว dp[m] ไม่ใช่ช่องเดียว · ถ้าหลายช่องเท่ากัน ใช้ช่องแรกและแสดง pick ทุกครั้งด้านล่าง",
        "The answer is the maximum of row dp[m], not one fixed cell · if several cells tie, use the first and show every pick below",
      ),
    ),
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าคิวรี", "Queue settings"),
    t("ขนาด nums / multipliers", "nums / multipliers lengths"),
  );
  const nField = labelledInput(t(`ความยาว nums (${LIMITS.minN}–${LIMITS.maxN})`, `nums length (${LIMITS.minN}–${LIMITS.maxN})`), {
    type: "number",
    value: problem.n,
    min: LIMITS.minN,
    max: LIMITS.maxN,
    step: 1,
  });
  const mField = labelledInput(t(`ความยาว multipliers (1–${Math.min(LIMITS.maxM, problem.n)})`, `multipliers length (1–${Math.min(LIMITS.maxM, problem.n)})`), {
    type: "number",
    value: problem.m,
    min: 1,
    max: Math.min(LIMITS.maxM, problem.n),
    step: 1,
  });
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "Apply ใช้ขนาดที่กำหนดแล้วสร้างค่าใหม่ (n 1–8, m 1–min(n,6)) · สุ่มใช้ค่าที่เหมาะกับกระดาน",
      "Apply uses the exact sizes and generates new values (n 1–8, m 1–min(n,6)) · Random picks a fitting board",
    ),
  );
  const applyButton = actionButton(t("ใช้ขนาดและสร้างใหม่", "Apply size and create new"), applySettings, "button-outline");
  settings.append(nField.label, mField.label, settingsHint, applyButton);

  const answer = answerPanel(shell, {
    title: t("คะแนนสูงสุด", "Maximum score"),
    label: t("คะแนนที่มากที่สุด", "Maximum score value"),
    type: "number",
    min: -1000000,
    max: 1000000,
    step: 1,
    validate(value) {
      if (value.trim() === "") {
        return { ok: false, message: t("ใส่คะแนน", "Enter the score") };
      }
      const parsed = Number(value);
      if (!Number.isInteger(parsed)) {
        return { ok: false, message: t("ใส่จำนวนเต็ม", "Enter a whole number") };
      }
      if (parsed !== currentAnswer) {
        return {
          ok: false,
          message: t(`ยังไม่ถูก — คะแนนสูงสุดคือ ${currentAnswer}`, `Not yet — the maximum score is ${currentAnswer}`),
        };
      }
      return {
        ok: true,
        message: t(`ถูกต้อง! คะแนนสูงสุดคือ ${currentAnswer}`, `Correct! The maximum score is ${currentAnswer}`),
      };
    },
  });
  answer.input.disabled = true;
  answer.check.disabled = true;

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), newRound, "button-outline");
  previousButton.dataset.action = "previous";
  nextButton.dataset.action = "next";
  autoButton.dataset.action = "auto";
  resultButton.dataset.action = "result";
  restartButton.dataset.action = "restart";
  randomButton.dataset.action = "randomize";
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  render();

  function syncSettings() {
    nField.input.value = String(problem.n);
    mField.input.value = String(problem.m);
    mField.input.max = String(Math.min(LIMITS.maxM, problem.n));
    settingsHint.textContent = t(
      `Apply ใช้ขนาดที่กำหนดแล้วสร้างค่าใหม่ (n ${LIMITS.minN}–${LIMITS.maxN}, m 1–${Math.min(LIMITS.maxM, problem.n)}) · สุ่มใช้ค่าที่เหมาะกับกระดาน`,
      `Apply uses the exact sizes and generates new values (n ${LIMITS.minN}–${LIMITS.maxN}, m 1–${Math.min(LIMITS.maxM, problem.n)}) · Random picks a fitting board`,
    );
  }

  function setProblem(next) {
    problem = next;
    steps = buildSteps(problem).steps;
    currentAnswer = steps.at(-1).answer;
    stepIndex = 0;
    stopAuto();
    answer.reset();
    syncSettings();
    render();
  }

  function newRound() {
    setProblem(randomizeInstance());
    setStatus(shell, t("สร้างตัวอย่างใหม่", "Created a new example."), "success");
  }

  function restart() {
    setProblem(problem);
    setStatus(shell, t("เริ่มใหม่บนตัวอย่างเดิม", "Restarted the same board."));
  }

  function applySettings() {
    const n = nField.input.valueAsNumber;
    const m = mField.input.valueAsNumber;
    const mMax = Math.min(LIMITS.maxM, n);
    const valid =
      Number.isInteger(n) &&
      Number.isInteger(m) &&
      n >= LIMITS.minN &&
      n <= LIMITS.maxN &&
      m >= LIMITS.minM &&
      m <= mMax;
    if (!valid) {
      setStatus(shell, t("ตรวจสอบค่า: n 1–8 · m 1–min(n,6)", "Check values: n 1–8 · m 1–min(n,6)"), "error");
      return;
    }
    setProblem(createInstance({ n, m }));
    setStatus(shell, t(`สร้าง n=${n} m=${m} พร้อมค่าใหม่`, `Created n=${n} m=${m} with new values.`), "success");
  }

  function go(index) {
    stopAuto();
    const next = Math.max(0, Math.min(steps.length - 1, index));
    if (next !== steps.length - 1) answer.reset();
    stepIndex = next;
    render();
  }

  function nextStep() {
    go(stepIndex + 1);
  }

  function previousStep() {
    go(stepIndex - 1);
  }

  function showResult() {
    go(steps.length - 1);
  }

  function toggleAuto() {
    if (auto) {
      stopAuto();
      render();
      return;
    }
    if (stepIndex >= steps.length - 1) return;
    auto = true;
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    autoTimer = window.setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      render();
    }, 800);
  }

  function stopAuto() {
    if (autoTimer !== null) window.clearInterval(autoTimer);
    autoTimer = null;
    auto = false;
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
  }

  function stepRangeFor(step, side) {
    const afterStart = step.i;
    const afterEnd = step.n - (step.k - step.i);
    if (side === "left") {
      return { beforeStart: step.i - 1, beforeEnd: afterEnd, afterStart, afterEnd };
    }
    return { beforeStart: step.i, beforeEnd: afterEnd + 1, afterStart, afterEnd };
  }

  function stepRanges(step) {
    return stepRangeFor(step, step.choice);
  }

  function rangeText(start, end) {
    return end <= start ? t("ไม่มีตัว", "none") : `index ${start}..${end - 1}`;
  }

  function renderStep(step) {
    const total = steps.length;
    if (step.kind === "intro") {
      kicker.textContent = t(`ขั้น 1 / ${total} · กฎ`, `Step 1 / ${total} · Rules`);
      title.textContent = t("อ่านกฎและสถานะว่าง", "Read the rules and the empty state");
      body.textContent = t(
        `มี nums ความยาว ${step.n} และ multipliers ความยาว ${step.m} ต้องทำ ${step.m} รอบ แต่ละรอบเลือกปลายซ้ายหรือขวาที่เหลือ คูณด้วย multipliers ลำดับแล้วบวกคะแนน เริ่มจาก 0`,
        `nums has length ${step.n} and multipliers length ${step.m}; play ${step.m} rounds, taking the left or right remaining number, multiplying by the next multiplier, and adding to the score. Start at 0.`,
      );
      math.textContent = t(`score0 = 0 · dp[0][0] = 0 · ${step.m} รอบที่เหลือ`, `score0 = 0 · dp[0][0] = 0 · ${step.m} rounds left`);
      stats.replaceChildren(
        stat(t("n", "n"), String(step.n)),
        stat(t("m", "m"), String(step.m)),
        stat(t("รอบที่เหลือ", "Rounds left"), String(step.m)),
        stat(t("คำตอบ", "Answer"), "—"),
      );
      return;
    }

    if (step.kind === "done") {
      kicker.textContent = t(`ขั้น ${stepIndex + 1} / ${total} · ผลลัพธ์`, `Step ${stepIndex + 1} / ${total} · Result`);
      title.textContent = t(`ผลลัพธ์: คะแนนสูงสุด ${step.answer}`, `Result: maximum score ${step.answer}`);
      const tie = step.tie ? t(` · มี ${step.tieIndices.length} จุดเท่ากัน`, ` · ${step.tieIndices.length} ties`) : "";
      body.textContent = t(
        `แถว dp[${step.m}] สูงสุดคือ ${step.answer} ที่ i=${step.bestI}${tie} · ถอดเส้นทาง ${step.picks.length} ครั้งด้านล่าง`,
        `Row dp[${step.m}] peaks at ${step.answer} with i=${step.bestI}${tie} · the ${step.picks.length}-pick path is below`,
      );
      math.textContent = t(
        `max(dp[${step.m}][0..${step.m}]) = ${step.answer} · best i = ${step.bestI} · ${step.picks.length} picks`,
        `max(dp[m][0..m]) = ${step.answer} · best i = ${step.bestI} · ${step.picks.length} picks`,
      );
      stats.replaceChildren(
        stat(t("n / m", "n / m"), `${step.n} / ${step.m}`),
        stat(t("best i", "best i"), String(step.bestI)),
        stat(t("คะแนนสูงสุด", "Maximum score"), String(step.answer)),
        stat(t("จำนวนการเล่น", "Picks"), String(step.picks.length)),
      );
      return;
    }

    kicker.textContent = t(`ขั้น ${stepIndex + 1} / ${total} · DP k=${step.k} i=${step.i}`, `Step ${stepIndex + 1} / ${total} · DP k=${step.k} i=${step.i}`);
    title.textContent = t(`dp[${step.k}][${step.i}]`, `Compute dp[${step.k}][${step.i}]`);
    const side = step.choice === "left" ? t("ซ้าย", "left") : t("ขวา", "right");
    const tie = step.tie ? t(" · ทั้งสองทางเท่ากัน เลือกซ้ายก่อน", " · both sides tie, choose left first") : "";
    const before = stepRanges(step);
    const chosenIndex = step.choice === "left" ? step.leftIndex : step.rightIndex;
    const chosenNumber = step.choice === "left" ? step.leftNumber : step.rightNumber;
    const chosenContribution = step.choice === "left" ? step.leftContribution : step.rightContribution;
    const leftText = step.leftNumber === null
      ? t("— (i=0)", "— (i=0)")
      : `${step.leftNumber} (index ${step.leftIndex})`;
    const rightText = step.rightNumber === null
      ? t("— (i=k)", "— (i=k)")
      : `${step.rightNumber} (index ${step.rightIndex})`;
    const bothEnds = step.leftNumber !== null && step.rightNumber !== null;
    const endsText = bothEnds ? "" : ` · ปลายซ้าย ${leftText} · ปลายขวา ${rightText}`;
    const endsTextEn = bothEnds ? "" : ` · left end ${leftText} · right end ${rightText}`;
    const leftRange = stepRangeFor(step, "left");
    const rightRange = stepRangeFor(step, "right");
    if (bothEnds) {
      body.textContent = t(
        `มีสองกรณี: ซ้าย dp[${step.k - 1}][${step.i - 1}] = ${step.leftPrevious} + (${step.leftNumber} × ${step.multiplier} = ${step.leftContribution}) = ${step.leftCandidate} (ก่อน ${rangeText(leftRange.beforeStart, leftRange.beforeEnd)}, หลัง ${rangeText(leftRange.afterStart, leftRange.afterEnd)}); ขวา dp[${step.k - 1}][${step.i}] = ${step.rightPrevious} + (${step.rightNumber} × ${step.multiplier} = ${step.rightContribution}) = ${step.rightCandidate} (ก่อน ${rangeText(rightRange.beforeStart, rightRange.beforeEnd)}, หลัง ${rangeText(rightRange.afterStart, rightRange.afterEnd)}) -> dp[${step.k}][${step.i}] = max(${step.leftCandidate}, ${step.rightCandidate}) = ${step.value}, เลือก ${side}${tie}`,
        `Two cases: left dp[${step.k - 1}][${step.i - 1}] = ${step.leftPrevious} + (${step.leftNumber} × ${step.multiplier} = ${step.leftContribution}) = ${step.leftCandidate} (before ${rangeText(leftRange.beforeStart, leftRange.beforeEnd)}, after ${rangeText(leftRange.afterStart, leftRange.afterEnd)}); right dp[${step.k - 1}][${step.i}] = ${step.rightPrevious} + (${step.rightNumber} × ${step.multiplier} = ${step.rightContribution}) = ${step.rightCandidate} (before ${rangeText(rightRange.beforeStart, rightRange.beforeEnd)}, after ${rangeText(rightRange.afterStart, rightRange.afterEnd)}) -> dp[${step.k}][${step.i}] = max(${step.leftCandidate}, ${step.rightCandidate}) = ${step.value}, choose ${side === "left" ? "left" : "right"}${tie}.`,
      );
    } else {
      body.textContent = t(
        `ก่อนขั้นนี้เหลือ ${before.beforeEnd - before.beforeStart} ตัว (${rangeText(before.beforeStart, before.beforeEnd)})${endsText} · เลือก ${side} index ${chosenIndex} (${chosenNumber} × ${step.multiplier} = ${chosenContribution}) · หลังขั้นเหลือ ${step.remaining.length} ตัว (${rangeText(before.afterStart, before.afterEnd)}) → dp[${step.k}][${step.i}] = ${step.value}${tie}`,
        `Before this step there are ${before.beforeEnd - before.beforeStart} numbers (${rangeText(before.beforeStart, before.beforeEnd)})${endsTextEn} · choose ${side} index ${chosenIndex} (${chosenNumber} × ${step.multiplier} = ${chosenContribution}) · after this step ${step.remaining.length} remain (${rangeText(before.afterStart, before.afterEnd)}) → dp[${step.k}][${step.i}] = ${step.value}${tie}.`,
      );
    }
    if (step.i === 0) {
      math.textContent = t(
        `dp[${step.k}][0] = dp[${step.k - 1}][0] + ${step.multiplier} * ${step.rightNumber} = ${step.rightCandidate} (right only)`,
        `dp[k][0] = dp[k-1][0] + ${step.multiplier} * ${step.rightNumber} = ${step.rightCandidate} (right only)`,
      );
    } else if (step.i === step.k) {
      math.textContent = t(
        `dp[${step.k}][${step.k}] = dp[${step.k - 1}][${step.k - 1}] + ${step.multiplier} * ${step.leftNumber} = ${step.leftCandidate} (left only)`,
        `dp[k][k] = dp[k-1][k-1] + ${step.multiplier} * ${step.leftNumber} = ${step.leftCandidate} (left only)`,
      );
    } else {
      math.textContent = t(
        `dp[${step.k}][${step.i}] = max(${step.leftCandidate}, ${step.rightCandidate}) = ${step.value}`,
        `dp[k][i] = max(${step.leftCandidate}, ${step.rightCandidate}) = ${step.value}`,
      );
    }
    stats.replaceChildren(
      stat(t("k / i", "k / i"), `${step.k} / ${step.i}`),
      stat(t("multipliers[k-1]", "multipliers[k-1]"), String(step.multiplier)),
      stat(t("left / right", "left / right"), `${step.leftCandidate ?? "—"} / ${step.rightCandidate ?? "—"}`),
      stat(t(`dp[${step.k}][${step.i}]`, "dp[k][i]"), String(step.value)),
    );
  }

  function renderNums(step) {
    numsTiles.replaceChildren();
    const done = step.kind === "done";
    const values = problem.nums;
    for (let index = 0; index < problem.n; index += 1) {
      const tile = element("div", "msm-number");
      tile.append(
        element("span", "msm-number-index", String(index + 1)),
        element("strong", "msm-number-value", String(values[index])),
      );
      tile.setAttribute(
        "aria-label",
        t(`index ${index + 1}, value ${values[index]}`, `ดัชนี ${index + 1}, ค่า ${values[index]}`),
      );

      if (done) {
        const pick = step.picks.find((item) => item.index === index);
        if (pick) {
          tile.classList.add(pick.side === "L" ? "is-picked-left" : "is-picked-right");
          tile.append(element("span", "msm-number-side", pick.side));
        } else {
          tile.classList.add("is-remaining");
        }
      } else {
        const leftPicked = index < step.i;
        const rightPicked = index >= step.n - (step.k - step.i);
        if (leftPicked) tile.classList.add("is-picked-left");
        else if (rightPicked) tile.classList.add("is-picked-right");
        else tile.classList.add("is-remaining");
        if (index === step.leftIndex || index === step.rightIndex) tile.classList.add("is-end");
      }
      numsTiles.append(tile);
    }
  }

  function renderMultipliers(step) {
    multipliersTiles.replaceChildren();
    const done = step.kind === "done";
    const currentIndex = done ? problem.m : step.kind === "intro" ? -1 : step.k - 1;
    for (let index = 0; index < problem.m; index += 1) {
      const tile = element("div", "msm-number msm-multiplier");
      tile.append(
        element("span", "msm-number-index", String(index + 1)),
        element("strong", "msm-number-value", String(problem.multipliers[index])),
      );
      tile.setAttribute(
        "aria-label",
        t(`multiplier ${index + 1}, value ${problem.multipliers[index]}`, `ตัวคูณ ${index + 1}, ค่า ${problem.multipliers[index]}`),
      );
      if (done || index < currentIndex) tile.classList.add("is-used");
      else if (index === currentIndex) tile.classList.add("is-current");
      else tile.classList.add("is-upcoming");
      multipliersTiles.append(tile);
    }
  }

  function renderTable(step) {
    const m = step.m;
    table.style.setProperty("--msm-cols", String(m + 2));
    table.replaceChildren();

    table.append(element("div", "msm-corner", t("k \\ i", "k \\ i")));
    for (let i = 0; i <= m; i += 1) table.append(element("div", "msm-head", String(i)));

    for (let row = 0; row <= m; row += 1) {
      table.append(element("div", "msm-row-label", String(row)));
      for (let column = 0; column <= m; column += 1) {
        const cell = element("div", "msm-cell");
        cell.dataset.k = String(row);
        cell.dataset.i = String(column);
        const value = step.table[row]?.[column] ?? null;
        const invalid = column > row;
        cell.setAttribute("role", "gridcell");
        if (invalid) {
          cell.textContent = "·";
          cell.classList.add("is-invalid");
          cell.setAttribute("aria-label", t(`no state k=${row} i=${column}`, `ไม่มีสถานะ k=${row} i=${column}`));
        } else if (value === null) {
          cell.textContent = "·";
          cell.classList.add("is-pending");
          cell.setAttribute("aria-label", t(`pending k=${row} i=${column}`, `ยังไม่คำนวณ k=${row} i=${column}`));
        } else {
          cell.textContent = String(value);
          cell.classList.add("is-computed");
          if (value < 0) cell.classList.add("is-negative");
          cell.setAttribute("aria-label", t(`dp[${row}][${column}] = ${value}`, `dp[${row}][${column}] = ${value}`));
        }

        if (step.kind === "cell") {
          if (step.current.k === row && step.current.i === column) cell.classList.add("is-current");
          if (step.used.some((item) => item.k === row && item.i === column)) cell.classList.add("is-used");
          if (row === step.k && column <= step.i) cell.classList.add("is-row");
        }
        if (step.kind === "done") {
          if (row === m && step.table[m][column] === step.answer) cell.classList.add("is-answer");
          if (row === m && column === step.bestI) cell.classList.add("is-best");
          if (row === m) cell.classList.add("is-last-row");
        }
        if (row === 0 && column === 0) cell.classList.add("is-base");
        table.append(cell);
      }
    }
  }

  function renderCases(step) {
    const cases = element("div", "msm-cases");
    cases.append(element("p", "section-label", t("สองกรณี", "Two cases")));
    for (const side of ["left", "right"]) {
      const range = stepRangeFor(step, side);
      const chosen = step.choice === side;
      const number = side === "left" ? step.leftNumber : step.rightNumber;
      const index = side === "left" ? step.leftIndex : step.rightIndex;
      const contribution = side === "left" ? step.leftContribution : step.rightContribution;
      const candidate = side === "left" ? step.leftCandidate : step.rightCandidate;
      const previous = side === "left" ? step.leftPrevious : step.rightPrevious;
      const previousCell = side === "left" ? step.i - 1 : step.i;
      const card = element("div", `msm-case${chosen ? " is-chosen" : ""}`);
      const head = element("div", "msm-case-head");
      head.append(
        element("span", "", t(side === "left" ? "กรณีซ้าย" : "กรณีขวา", side === "left" ? "Left case" : "Right case")),
        element("strong", "", chosen ? t("เลือก", "chosen") : t("ทางเลือก", "alternative")),
      );
      const math = element(
        "div",
        "msm-case-math",
        t(
          `dp[${step.k - 1}][${previousCell}] = ${previous} · ก่อน ${rangeText(range.beforeStart, range.beforeEnd)} (${range.beforeEnd - range.beforeStart} ตัว) · เลือก ${side === "left" ? "ซ้าย" : "ขวา"} index ${index} ${number} × ${step.multiplier} = ${contribution} -> ${candidate} · หลัง ${rangeText(range.afterStart, range.afterEnd)} (${range.afterEnd - range.afterStart} ตัว)`,
          `dp[${step.k - 1}][${previousCell}] = ${previous} · before ${rangeText(range.beforeStart, range.beforeEnd)} (${range.beforeEnd - range.beforeStart} left) · choose ${side === "left" ? "left" : "right"} index ${index} ${number} × ${step.multiplier} = ${contribution} -> ${candidate} · after ${rangeText(range.afterStart, range.afterEnd)} (${range.afterEnd - range.afterStart} left)`,
        ),
      );
      card.append(head, math);
      cases.append(card);
    }
    cases.append(
      element(
        "div",
        "msm-case-result",
        t(
          `dp[${step.k}][${step.i}] = max(${step.leftCandidate}, ${step.rightCandidate}) = ${step.value} · เลือก ${step.choice === "left" ? "ซ้าย" : "ขวา"}`,
          `dp[${step.k}][${step.i}] = max(${step.leftCandidate}, ${step.rightCandidate}) = ${step.value} · choose ${step.choice === "left" ? "left" : "right"}`,
        ),
      ),
    );
    return cases;
  }

  function renderFocus(step) {
    focusBody.replaceChildren();

    if (step.kind === "intro") {
      const state = element("div", "msm-focus-state");
      state.append(element("strong", "", t("k=0 · i=0 · score 0", "k=0 · i=0 · score 0")));
      focusBody.append(
        state,
        element(
          "p",
          "module-side-description",
          t("กดขั้นถัดไปเพื่อเริ่ม k=1 และคำนวณ dp[1][0]/dp[1][1]", "Press Next to start k=1 and compute dp[1][0]/dp[1][1]"),
        ),
      );
      return;
    }

    if (step.kind === "done") {
      const state = element("div", "msm-focus-state");
      state.append(
        element("strong", "", t(`best i = ${step.bestI} · score ${step.answer}`, `best i = ${step.bestI} · score ${step.answer}`)),
        element("span", "", t(`${step.picks.length} picks`, `${step.picks.length} picks`)),
      );
      focusBody.append(
        state,
        element(
          "p",
          "module-side-description",
          t(
            "แถว dp[m] มีค่าสูงสุดคือผลลัพธ์; เส้นทางด้านล่างแสดงลำดับเลือกซ้าย/ขวาที่ทำให้ได้คะแนนนี้",
            "Row dp[m] contains the maximum; the path below shows the left/right sequence that produces it",
          ),
        ),
      );
      if (step.tie) {
        const chips = element("div", "msm-best-chips");
        for (const index of step.tieIndices) chips.append(element("span", "msm-chip", `i=${index} = ${step.table[step.m][index]}`));
        focusBody.append(element("p", "section-label", t("ช่องเท่ากัน", "Tied cells")), chips);
      }
      return;
    }

    const before = stepRanges(step);
    const chosenIndex = step.choice === "left" ? step.leftIndex : step.rightIndex;
    const beforeLength = before.beforeEnd - before.beforeStart;
    const afterLength = step.remaining.length;
    const bothCases = step.leftNumber !== null && step.rightNumber !== null;
    const state = element("div", "msm-focus-state");
    state.append(
      element("strong", "", t(`k=${step.k} · i=${step.i}`, `k=${step.k} · i=${step.i}`)),
      element("span", "", t(`${beforeLength} → ${afterLength} ตัว`, `${beforeLength} → ${afterLength} left`)),
    );
    focusBody.append(state);

    if (bothCases) {
      focusBody.append(renderCases(step));
    } else {
      const beforeBlock = element("div", "msm-remaining");
      beforeBlock.append(element("span", "msm-remaining-label", t(`ก่อนขั้น (${beforeLength} ตัว)`, `Before this step (${beforeLength} left)`)));
      for (let offset = 0; offset < beforeLength; offset += 1) {
        const index = before.beforeStart + offset;
        const chip = element("span", "msm-chip", `${index}: ${problem.nums[index]}`);
        if (index === chosenIndex) chip.classList.add("is-chosen");
        beforeBlock.append(chip);
      }
      focusBody.append(beforeBlock);

      const afterBlock = element("div", "msm-remaining");
      afterBlock.append(element("span", "msm-remaining-label", t(`หลังขั้น (${afterLength} ตัว)`, `After this step (${afterLength} left)`)));
      step.remaining.forEach((value, offset) => {
        afterBlock.append(element("span", "msm-chip", `${step.i + offset}: ${value}`));
      });
      focusBody.append(afterBlock);
    }

    const candidates = element("div", "msm-candidates");
    if (step.i > 0) {
      candidates.append(
        candidateRow(
          "left",
          t("ซ้าย", "left"),
          step.leftIndex,
          step.leftNumber,
          step.leftPrevious,
          step.leftContribution,
          step.leftCandidate,
          true,
          step.choice === "left",
          step.tie,
          step,
        ),
      );
    } else {
      const row = element("div", "msm-candidate is-invalid");
      const head = element("div", "msm-candidate-head");
      head.append(
        element("span", "", t("ไม่มีทางเลือกซ้าย (i=0)", "no left option (i=0)")),
        element("strong", "", "—"),
      );
      row.append(head, element("div", "msm-candidate-math", t("ต้องเลือกขวามา", "must pick right")));
      candidates.append(row);
    }

    if (step.i < step.k) {
      candidates.append(
        candidateRow(
          "right",
          t("ขวา", "right"),
          step.rightIndex,
          step.rightNumber,
          step.rightPrevious,
          step.rightContribution,
          step.rightCandidate,
          true,
          step.choice === "right",
          step.tie,
          step,
        ),
      );
    } else {
      const row = element("div", "msm-candidate is-invalid");
      const head = element("div", "msm-candidate-head");
      head.append(
        element("span", "", t("ไม่มีทางเลือกขวา (i=k)", "no right option (i=k)")),
        element("strong", "", "—"),
      );
      row.append(head, element("div", "msm-candidate-math", t("ต้องเลือกซ้ายมา", "must pick left")));
      candidates.append(row);
    }
    focusBody.append(candidates);

    const chosen = element("div", "msm-chosen-line");
    const chosenSide = step.choice === "left" ? t("ซ้าย", "left") : t("ขวา", "right");
    const chosenNumber = step.choice === "left" ? step.leftNumber : step.rightNumber;
    const chosenContribution = step.choice === "left" ? step.leftContribution : step.rightContribution;
    chosen.textContent = t(
      `เลือก ${chosenSide} index ${chosenIndex} (${chosenNumber} × ${step.multiplier} = ${chosenContribution}) -> dp[${step.k}][${step.i}] = ${step.value}`,
      `Chose ${step.choice === "left" ? "left" : "right"} index ${chosenIndex} (${chosenNumber} × ${step.multiplier} = ${chosenContribution}) -> dp[${step.k}][${step.i}] = ${step.value}`,
    );
    if (step.tie) chosen.append(element("span", "msm-tie-note", t(" · ทั้งสองทางเท่ากัน", " · both sides tie")));
    focusBody.append(chosen);
  }

  function renderPath(step) {
    if (step.kind !== "done") {
      pathPanel.hidden = true;
      pathBody.replaceChildren();
      return;
    }
    pathPanel.hidden = false;
    pathBody.replaceChildren();

    const leftCount = step.picks.filter((pick) => pick.side === "L").length;
    const rightCount = step.picks.length - leftCount;
    pathBody.append(
      element(
        "p",
        "msm-path-summary",
        t(`เลือกซ้าย ${leftCount} ครั้ง / ขวา ${rightCount} ครั้ง · คะแนนสะสม ${step.answer}`, `Left ${leftCount} / right ${rightCount} · final score ${step.answer}`),
      ),
    );

    const scroll = element("div", "msm-path-scroll");
    const table = element("table", "msm-path-table");
    const thead = element("thead");
    const headRow = element("tr");
    for (const label of [t("รอบ", "#"), t("ด้าน", "Side"), t("ตัวเลข", "Value"), t("ตัวคูณ", "Multiplier"), t("เพิ่ม", "Added"), t("สะสม", "Total")]) {
      headRow.append(element("th", "", label));
    }
    thead.append(headRow);
    const tbody = element("tbody");
    for (const pick of step.picks) {
      const row = element("tr");
      row.append(element("th", "", String(pick.operation)));
      const side = element("td", "msm-side-badge", pick.side);
      side.classList.add(pick.side === "L" ? "is-left" : "is-right");
      row.append(
        side,
        element("td", "", `#${pick.index + 1} · ${pick.value}`),
        element("td", "", String(pick.multiplier)),
        element("td", "", String(pick.contribution)),
        element("td", "", String(pick.scoreAfter)),
      );
      tbody.append(row);
    }
    table.append(thead, tbody);
    scroll.append(table);
    pathBody.append(scroll);
  }

  function syncAnswer(done) {
    if (done) {
      if (!answer.isSolved()) {
        answer.input.disabled = false;
        answer.check.disabled = false;
      }
    } else {
      answer.input.disabled = true;
      answer.check.disabled = true;
    }
  }

  function render() {
    const step = steps[stepIndex];
    const done = step.kind === "done";
    const intro = step.kind === "intro";

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = done;
    resultButton.disabled = done;
    autoButton.disabled = done;
    autoButton.textContent = auto ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");

    syncAnswer(done);
    instanceLine.textContent = t(`nums ${problem.n} · multipliers ${problem.m}`, `nums ${problem.n} · multipliers ${problem.m}`);
    renderStep(step);
    renderNums(step);
    renderMultipliers(step);
    renderTable(step);
    renderFocus(step);
    renderPath(step);

    if (done) {
      setStatus(
        shell,
        t(`ผลลัพธ์: คะแนนสูงสุด ${step.answer} · best i=${step.bestI} · ${step.picks.length} ครั้ง`, `Result: maximum score ${step.answer} · best i=${step.bestI} · ${step.picks.length} picks`),
        "success",
      );
    } else if (intro) {
      setStatus(shell, t("กดขั้นถัดไปเพื่อเริ่ม DP", "Press Next to start the DP"));
    } else {
      setStatus(
        shell,
        t(`k=${step.k} · i=${step.i} · dp=${step.value} · เลือก ${step.choice === "left" ? "ซ้าย" : "ขวา"}`, `k=${step.k} · i=${step.i} · dp=${step.value} · chose ${step.choice}`),
      );
    }
  }
}