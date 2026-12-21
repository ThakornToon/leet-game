import {
  actionButton,
  answerPanel,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  labelledInput,
  randomInteger,
  setStatus,
  showFeedback,
  sidePanel,
  settingsPanel,
  t,
} from "./shared.js";

const MIN_HOUSES = 3;
const MAX_HOUSES = 10;
const MIN_CEILING = 1;
const MAX_CEILING = 100;

function linearCase(values) {
  const m = values.length;
  const dp = new Array(m + 1).fill(0);
  const take = new Array(m).fill(false);
  for (let i = 1; i <= m; i += 1) {
    const prev1 = dp[i - 1];
    const prev2 = i >= 2 ? dp[i - 2] : 0;
    const withCurrent = values[i - 1] + prev2;
    take[i - 1] = withCurrent > prev1;
    dp[i] = take[i - 1] ? withCurrent : prev1;
  }
  const chosen = [];
  let i = m;
  while (i > 0) {
    if (take[i - 1]) {
      chosen.push(i - 1);
      i -= 2;
    } else {
      i -= 1;
    }
  }
  chosen.reverse();
  return { dp, take, chosen, total: dp[m] };
}

function solveCircular(nums) {
  const n = nums.length;
  if (n === 1) {
    return {
      caseA: null,
      caseB: null,
      final: { winner: "A", total: nums[0], chosen: [0], alternative: null },
    };
  }
  const a = linearCase(nums.slice(0, -1));
  const b = linearCase(nums.slice(1));
  const chosenA = a.chosen.slice();
  const chosenB = b.chosen.map((index) => index + 1);
  const caseA = { ...a, chosen: chosenA, values: nums.slice(0, -1), excluded: n - 1 };
  const caseB = { ...b, chosen: chosenB, values: nums.slice(1), excluded: 0 };
  const final =
    caseA.total >= caseB.total
      ? {
          winner: "A",
          total: caseA.total,
          chosen: chosenA,
          alternative: { winner: "B", total: caseB.total, chosen: chosenB },
        }
      : {
          winner: "B",
          total: caseB.total,
          chosen: chosenB,
          alternative: { winner: "A", total: caseA.total, chosen: chosenA },
        };
  return { caseA, caseB, final };
}

function buildSteps(nums) {
  const { caseA, caseB, final } = solveCircular(nums);
  const steps = [
    { kind: "intro" },
    { kind: "strategy" },
    { kind: "caseSetup", case: "A", excluded: nums.length - 1 },
  ];
  caseA.values.forEach((value, i) => {
    steps.push({
      kind: "house",
      case: "A",
      excluded: nums.length - 1,
      index: i,
      value,
      prev1: i >= 1 ? caseA.dp[i] : 0,
      prev2: i >= 2 ? caseA.dp[i - 1] : 0,
      takeValue: value + (i >= 2 ? caseA.dp[i - 1] : 0),
      dp: caseA.dp[i + 1],
      take: caseA.take[i],
    });
  });
  steps.push({
    kind: "caseComplete",
    case: "A",
    excluded: nums.length - 1,
    total: caseA.total,
    chosen: caseA.chosen,
  });
  steps.push({ kind: "caseSetup", case: "B", excluded: 0 });
  caseB.values.forEach((value, i) => {
    steps.push({
      kind: "house",
      case: "B",
      excluded: 0,
      index: i + 1,
      value,
      prev1: i >= 1 ? caseB.dp[i] : 0,
      prev2: i >= 2 ? caseB.dp[i - 1] : 0,
      takeValue: value + (i >= 2 ? caseB.dp[i - 1] : 0),
      dp: caseB.dp[i + 1],
      take: caseB.take[i],
    });
  });
  steps.push({
    kind: "caseComplete",
    case: "B",
    excluded: 0,
    total: caseB.total,
    chosen: caseB.chosen,
  });
  steps.push({ kind: "compare", caseA, caseB, final });
  steps.push({ kind: "done", caseA, caseB, final });
  return steps;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("House Robber II — วงกลมและสองกรณี", "House Robber II — circle and two cases"),
    description: t(
      "มีบ้าน n หลังเรียงเป็นวงกลม บ้านแรกกับบ้านสุดอยู่ติดกัน และปล้นบ้านที่ติดกันไม่ได้ แบ่งเป็นสองกรณี: ไม่ปล้นบ้านสุด หรือไม่ปล้นบ้านแรก แล้ว solve DP แถวตรงทั้งสองกรณีและเลือกค่าสูงสุด",
      "There are n houses in a circle, and the first and last houses are adjacent. You cannot rob adjacent houses. Split into two linear cases — exclude the last house or exclude the first house — solve each with DP, then take the larger total.",
    ),
  });

  let nums = [];
  let analysis = null;
  let steps = [];
  let stepIndex = 0;
  let houseCount = 5;
  let ceiling = 50;
  let autoPlaying = false;
  let autoTimer = null;
  let rowRefs = [];

  const statusBar = element("div", "hr-statusbar");
  const stepCount = element("strong", "", "1 / 1");
  const caseChip = element("strong", "", "—");
  const dpValue = element("strong", "", "—");
  const chosenCount = element("strong", "", "—");
  const stepChip = element("div", "hr-stat-chip");
  const caseStat = element("div", "hr-stat-chip");
  const dpChip = element("div", "hr-stat-chip");
  const chosenChip = element("div", "hr-stat-chip");
  stepChip.append(element("span", "hr-stat-label", t("ขั้น", "Step")), stepCount);
  caseStat.append(element("span", "hr-stat-label", t("กรณี", "Case")), caseChip);
  dpChip.append(element("span", "hr-stat-label", t("dp ล่าสุด", "Latest dp")), dpValue);
  chosenChip.append(element("span", "hr-stat-label", t("เลือก", "Selected")), chosenCount);
  statusBar.append(stepChip, caseStat, dpChip, chosenChip);

  const caseBar = element("div", "hr2-casebar");
  const caseACard = element("div", "hr2-case-card is-pending");
  const caseBCard = element("div", "hr2-case-card is-pending");
  const buildCaseCard = (card, key, rule) => {
    const head = element("div", "hr2-case-head");
    const badge = element("span", "hr2-case-badge", `กรณี ${key}`);
    const ruleEl = element("span", "hr2-case-rule", rule);
    head.append(badge, ruleEl);
    const meta = element("div", "hr2-case-meta", "รอ");
    card.append(head, meta);
    caseBar.append(card);
    return { card, meta };
  };
  const caseARefs = buildCaseCard(caseACard, "A", t("ไม่ปล้นบ้านสุด", "exclude last house"));
  const caseBRefs = buildCaseCard(caseBCard, "B", t("ไม่ปล้นบ้านแรก", "exclude first house"));

  const ring = element("div", "hr2-ring");
  const ringCaption = element(
    "p",
    "hr2-ring-caption",
    t("วงกลม: บ้าน 1 กับบ้าน n ติดกัน · สีแดงคือบ้านที่ถูกตัดออกในกรณีปัจจุบัน", "Circle: house 1 and house n are adjacent · red means the house excluded in the current case"),
  );
  const ringWrap = element("div", "hr2-ring-wrap");
  ringWrap.append(ring, ringCaption);

  const tableWrap = element("div", "hr-table-wrap");
  const tableTitle = element("p", "hr-table-title", t("ตาราง DP สองกรณี", "Two-case DP table"));
  const tableNote = element(
    "p",
    "hr-table-note",
    t("dp[0] = 0 · กรณี A ตัดบ้านสุด · กรณี B ตัดบ้านแรก (dpB[1] = 0) · ค่าที่ยังไม่ได้คำนวณคือ —", "dp[0] = 0 · case A excludes the last house · case B excludes the first house (dpB[1] = 0) · uncalculated values are —"),
  );
  const table = element("table", "hr-table");
  const thead = document.createElement("thead");
  const headRow = document.createElement("tr");
  [
    t("บ้าน i", "House i"),
    t("เงิน", "Money"),
    t("dp A", "dp A"),
    t("dp B", "dp B"),
    t("take A", "take A"),
    t("take B", "take B"),
  ].forEach((label) => {
    const th = document.createElement("th");
    th.scope = "col";
    th.textContent = label;
    headRow.append(th);
  });
  thead.append(headRow);
  const tbody = document.createElement("tbody");
  const tfoot = document.createElement("tfoot");
  const footRow = document.createElement("tr");
  ["Total", "—", "—", "—", "—", "—"].forEach((text) => {
    const td = document.createElement("th");
    td.scope = "row";
    td.textContent = text;
    footRow.append(td);
  });
  tfoot.append(footRow);
  table.append(thead, tbody, tfoot);
  tableWrap.append(tableTitle, tableNote, table);

  const stepCard = element("section", "hr-step");
  const kicker = element("p", "hr-kicker");
  const stepTitle = element("h3", "");
  const stepBody = element("p", "hr-body");
  const stepMath = element("p", "hr-math");
  const plan = element("div", "hr-plan");
  stepCard.append(kicker, stepTitle, stepBody, stepMath, plan);

  shell.board.append(statusBar, caseBar, ringWrap, tableWrap, stepCard);

  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resetButton = actionButton(t("เริ่มใหม่", "Restart"), resetRun, "button-outline");
  const randomButton = actionButton(t("สุ่มสถานการณ์ใหม่", "New random scenario"), newScenario, "button-secondary");
  shell.actions.append(nextButton, autoButton, resetButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("วิธีเล่น", "How to play"),
    t("แบ่งวงกลมเป็นสองแถวตรง", "Split the circle into two straight rows"),
    t(
      "บ้านแรกกับบ้านสุดติดกัน ดังนั้นไม่สามารถปล้นทั้งสองข้างพร้อมกันได้ แปลงปัญหาเป็นกรณี A ที่ตัดบ้านสุดออก และกรณี B ที่ตัดบ้านแรกออก แล้วแก้ DP แถวละกรณีและเลือกค่ามากที่สุด",
      "The first and last houses are adjacent, so you cannot rob both. Split the problem into case A with the last house removed and case B with the first house removed, solve each row with DP, then take the larger total.",
    ),
  );

  const alternatives = comparePanel(
    shell.sidebar,
    t("ทางเลือก", "Alternatives"),
    t("เทียบวิธี", "Compare the approaches"),
    t("เลือกตามจำนวนบ้านและเวลาที่มี", "Choose based on the number of houses and time"),
    [
      [
        t("DP แบ่งสองกรณี (ตัดบ้านสุด / ตัดบ้านแรก)", "DP with two cases (drop last / drop first)"),
        t("O(n)", "O(n)"),
        t("วิธีใน repo: แก้ช่วง [0,n−2] และ [1,n−1] แล้ว max", "Repo approach: solve [0,n−2] and [1,n−1], then take the max"),
      ],
      [
        t("recursive memoization บนวงกลม (ช่วงเริ่ม/จบ)", "Recursive memoization on the circle (start/end)"),
        t("O(n)", "O(n)"),
        t("ถูกต้องแต่ใช้ stack มากกว่า DP แบบวน", "Correct but uses more stack than the iterative DP"),
      ],
      [
        t("ทดลองทุกส่วนผสม (brute force DFS)", "Try every subset (brute force DFS)"),
        t("O(2^n)", "O(2^n)"),
        t("ใช้แค่ข้อมูลเล็กมากเพื่อตรวจสอบ", "Only practical for tiny inputs to verify"),
      ],
    ],
  );

  const formulaPanel = sidePanel(
    shell.sidebar,
    t("สูตร", "Formula"),
    t("dp รายกรณีและการเลือกกรณี", "Per-case dp and choosing the case"),
    "",
  );
  formulaPanel.append(
    element("div", "hr-formula", t("dp[i] = max(dp[i−1], เงินบ้าน i + dp[i−2])", "dp[i] = max(dp[i−1], money[i] + dp[i−2])")),
    element("p", "module-side-description", t("ฐาน dp[0] = 0 · กรณี A คิดบ้าน 1 ถึง n−1 · กรณี B คิดบ้าน 2 ถึง n · คำตอบคือ max(ผลรวม A, ผลรวม B)", "Base dp[0] = 0 · case A covers houses 1 to n−1 · case B covers houses 2 to n · the answer is max(total A, total B)")),
  );

  const legendPanel = sidePanel(
    shell.sidebar,
    t("สัญลักษณ์", "Legend"),
    t("อ่านวงกลมและตาราง", "Reading the circle and table"),
    "",
  );
  legendPanel.append(
    legendRow("is-green", t("บ้านในแผนสุดท้าย", "House in the final plan")),
    legendRow("is-orange", t("บ้านที่กำลังตัดสินใจ", "House being decided")),
    legendRow("is-gray", t("บ้านที่ไม่ปล้น / ไม่ใช่คำตอบ", "House skipped / not the answer")),
    legendRow("is-red", t("บ้านที่ถูกตัดออกในกรณีปัจจุบัน", "House excluded in the current case")),
    legendRow("is-neutral", t("บ้านที่ผ่านแล้วยังไม่กำหนดแผน", "House processed but plan not fixed")),
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("จำนวนบ้านและเพดานเงิน", "House count and money ceiling"),
  );
  const housesField = labelledInput(t(`จำนวนบ้าน (${MIN_HOUSES}–${MAX_HOUSES})`, `Number of houses (${MIN_HOUSES}–${MAX_HOUSES})`), {
    type: "number",
    value: String(houseCount),
    min: MIN_HOUSES,
    max: MAX_HOUSES,
    step: 1,
  });
  const ceilingField = labelledInput(t(`เพดานเงินต่อบ้าน (${MIN_CEILING}–${MAX_CEILING})`, `Money ceiling per house (${MIN_CEILING}–${MAX_CEILING})`), {
    type: "number",
    value: String(ceiling),
    min: MIN_CEILING,
    max: MAX_CEILING,
    step: 1,
  });
  const settingHint = element(
    "p",
    "module-side-description setting-range",
    t("แต่ละบ้านจะได้เงินสุ่มตั้งแต่ 1 ถึงเพดานที่เลือก", "Each house gets a random amount from 1 to the chosen ceiling."),
  );
  const applyButton = actionButton(t("ใช้ค่าและสุ่มใหม่", "Apply and randomize"), () => {
    const values = readSettings();
    if (!values) return;
    houseCount = values.count;
    ceiling = values.ceiling;
    newPuzzle();
  }, "button-outline");
  settings.append(housesField.label, ceilingField.label, settingHint, applyButton);

  const answer = answerPanel(shell, {
    title: t("เงินรวมสูงสุด", "Maximum amount"),
    label: t("ดอลลาร์ที่เก็บได้ (ดอลลาร์)", "Money collected ($)"),
    placeholder: t("เช่น 12", "e.g. 12"),
    type: "number",
    min: 0,
    step: 1,
    validate(raw) {
      const text = raw.trim();
      if (!/^\d+$/.test(text)) {
        return { ok: false, message: t("ใส่จำนวนเต็มไม่ติดลบ", "Enter a non-negative whole number.") };
      }
      const value = Number(text);
      if (value !== analysis.final.total) {
        return { ok: false, message: t("ยังไม่ตรงกับผลลัพธ์ ลองดูขั้นเปรียบเทียบ", "Not the result yet — check the comparison step.") };
      }
      return { ok: true, message: t(`ถูกต้อง! คุณได้ $${value}`, `Correct! You collected $${value}.`) };
    },
  });

  newPuzzle();

  function legendRow(className, text) {
    const row = element("div", "hr-legend-item");
    const swatch = element("span", `hr-legend-swatch ${className}`);
    row.append(swatch, element("span", "", text));
    return row;
  }

  function readSettings() {
    const count = housesField.input.valueAsNumber;
    const cap = ceilingField.input.valueAsNumber;
    housesField.input.setCustomValidity(
      Number.isInteger(count) && count >= MIN_HOUSES && count <= MAX_HOUSES
        ? ""
        : t(`ใส่จำนวนบ้าน ${MIN_HOUSES}–${MAX_HOUSES}`, `Enter a house count from ${MIN_HOUSES} to ${MAX_HOUSES}.`),
    );
    ceilingField.input.setCustomValidity(
      Number.isInteger(cap) && cap >= MIN_CEILING && cap <= MAX_CEILING
        ? ""
        : t(`ใส่เพดานเงิน ${MIN_CEILING}–${MAX_CEILING}`, `Enter a ceiling from ${MIN_CEILING} to ${MAX_CEILING}.`),
    );
    if (!housesField.input.reportValidity() || !ceilingField.input.reportValidity()) return null;
    return { count, ceiling: cap };
  }

  function newPuzzle() {
    stopAuto();
    nums = Array.from({ length: houseCount }, () => randomInteger(1, ceiling));
    analysis = solveCircular(nums);
    steps = buildSteps(nums);
    stepIndex = 0;
    answer.reset();
    clearFeedback(shell);
    buildTable();
    render();
    setStatus(
      shell,
      t("กด “ขั้นถัดไป” เพื่อเริ่มดูวิธีทำ หรือเลือก “เล่นอัตโนมัติ”", 'Press “Next step” or “Play auto” to start.'),
    );
  }

  function newScenario() {
    stopAuto();
    clearFeedback(shell);
    nums = Array.from({ length: houseCount }, () => randomInteger(1, ceiling));
    analysis = solveCircular(nums);
    steps = buildSteps(nums);
    stepIndex = 0;
    answer.reset();
    buildTable();
    render();
    setStatus(
      shell,
      t("สุ่มสถานการณ์ใหม่แล้ว กด “ขั้นถัดไป” เพื่อเริ่ม", "New scenario generated. Press “Next step” to start."),
    );
  }

  function buildTable() {
    tbody.replaceChildren();
    rowRefs = nums.map((value, index) => {
      const tr = document.createElement("tr");
      const th = document.createElement("th");
      th.scope = "row";
      th.textContent = `บ้าน ${index + 1}`;
      const money = document.createElement("td");
      money.textContent = `$${value}`;
      const dpA = document.createElement("td");
      const dpB = document.createElement("td");
      const takeACell = document.createElement("td");
      const takeBCell = document.createElement("td");
      tr.append(th, money, dpA, dpB, takeACell, takeBCell);
      tbody.append(tr);
      return { tr, dpA, dpB, takeACell, takeBCell };
    });

    footRow.replaceChildren();
    ["Total", "—", "—", "—", "—", "—"].forEach((text) => {
      const td = document.createElement("th");
      td.scope = "row";
      td.textContent = text;
      footRow.append(td);
    });
    tfoot.append(footRow);
  }

  function render() {
    const step = steps[stepIndex];
    const copy = describeStep(step);
    kicker.textContent = copy.kicker;
    stepTitle.textContent = copy.title;
    stepBody.textContent = copy.body;
    stepMath.textContent = copy.math;

    renderCaseBar(step);
    renderRing(step);
    renderTable(step);
    renderPlan(step);

    stepCount.textContent = `${stepIndex + 1} / ${steps.length}`;
    const finished = stepIndex === steps.length - 1;
    caseChip.textContent =
      step.kind === "house"
        ? `กรณี ${step.case}`
        : step.kind === "compare"
          ? t("เทียบผล", "Compare")
          : step.kind === "done"
            ? t("เสร็จสิ้น", "Done")
            : step.kind === "caseComplete"
              ? `กรณี ${step.case} เสร็จ`
              : t("เตรียม", "Setup");
    dpValue.textContent =
      step.kind === "house"
        ? `$${step.dp}`
        : step.kind === "caseComplete"
          ? `$${step.total}`
          : step.kind === "compare" || step.kind === "done"
            ? `$${step.final.total}`
            : "—";
    chosenCount.textContent =
      step.kind === "caseComplete"
        ? String(step.chosen.length)
        : step.kind === "compare" || step.kind === "done"
          ? String(step.final.chosen.length)
          : "—";
    nextButton.disabled = finished;
    nextButton.textContent = finished ? t("อยู่ที่ขั้นสุดท้าย", "At the last step") : t("ขั้นถัดไป", "Next step");
    autoButton.textContent = autoPlaying ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
  }

  function completedCasesForStep(step) {
    const completed = new Set();
    if (step.kind === "caseComplete") completed.add(step.case);
    if (["caseComplete", "caseSetup", "house"].includes(step.kind) && step.case === "B") completed.add("A");
    if (step.kind === "compare" || step.kind === "done") {
      completed.add("A");
      completed.add("B");
    }
    return completed;
  }

  function caseAThrough(step) {
    if (step.kind === "house" && step.case === "A") return step.index;
    if (step.kind === "caseComplete" || step.kind === "compare" || step.kind === "done") return nums.length - 2;
    if ((step.kind === "caseSetup" || step.kind === "house") && step.case === "B") return nums.length - 2;
    return -1;
  }

  function caseBThrough(step) {
    if (step.kind === "house" && step.case === "B") return step.index;
    if (step.kind === "caseComplete") return step.case === "B" ? nums.length - 1 : 0;
    if (step.kind === "compare" || step.kind === "done") return nums.length - 1;
    return 0;
  }

  function renderCaseBar(step) {
    const completed = completedCasesForStep(step);
    const active = step.kind === "caseSetup" || step.kind === "house" ? step.case : null;
    const winner = step.kind === "compare" || step.kind === "done" ? step.final.winner : null;

    [["A", caseACard, caseARefs, analysis.caseA], ["B", caseBCard, caseBRefs, analysis.caseB]].forEach(
      ([key, card, refs, currentCase]) => {
        const isDone = completed.has(key);
        const isWinner = winner === key;
        card.classList.toggle("is-active", active === key && !isDone);
        card.classList.toggle("is-done", isDone && active !== key && !isWinner);
        card.classList.toggle("is-winner", isWinner);
        card.classList.toggle("is-pending", !isDone && active !== key && !isWinner);

        if (isDone) {
          refs.meta.textContent = isWinner
            ? t(`ชนะ · บ้าน ${key === "A" ? 1 : 2}–${key === "A" ? nums.length - 1 : nums.length} · $${currentCase.total} · ${currentCase.chosen.length} หลัง`, `Wins · houses ${key === "A" ? 1 : 2}–${key === "A" ? nums.length - 1 : nums.length} · $${currentCase.total} · ${currentCase.chosen.length} houses`)
            : t(`เสร็จสิ้น · บ้าน ${key === "A" ? 1 : 2}–${key === "A" ? nums.length - 1 : nums.length} · $${currentCase.total} · ${currentCase.chosen.length} หลัง`, `Done · houses ${key === "A" ? 1 : 2}–${key === "A" ? nums.length - 1 : nums.length} · $${currentCase.total} · ${currentCase.chosen.length} houses`);
        } else if (active === key) {
          refs.meta.textContent = t(
            key === "A" ? `ตัดบ้าน ${nums.length} ออก · เริ่มที่บ้าน 1` : `ตัดบ้าน 1 ออก · เริ่มที่บ้าน 2`,
            key === "A" ? `exclude house ${nums.length} · start at house 1` : `exclude house 1 · start at house 2`,
          );
        } else {
          refs.meta.textContent = t(
            key === "A" ? `ตัดบ้าน ${nums.length} ออก` : `ตัดบ้าน 1 ออก`,
            key === "A" ? `exclude house ${nums.length}` : "exclude house 1",
          );
        }
      },
    );
  }

  function ringState(step, index, n) {
    if (step.kind === "intro" || step.kind === "strategy") return { kind: "pending", text: t("รอ", "pending"), aria: t("รอ", "pending") };
    if (step.kind === "caseSetup") {
      return index === step.excluded
        ? { kind: "excluded", text: t("ตัดออก", "excluded"), aria: t("ถูกตัดออก", "excluded") }
        : { kind: "pending", text: t("รอ", "pending"), aria: t("รอ", "pending") };
    }
    if (step.kind === "house") {
      if (index === step.excluded) return { kind: "excluded", text: t("ตัดออก", "excluded"), aria: t("ถูกตัดออก", "excluded") };
      if (index === step.index) return { kind: "current", text: t("ตัดสิน", "deciding"), aria: t("กำลังตัดสินใจ", "deciding") };
      if (step.case === "A" && index < step.index && index < n - 1) {
        return { kind: "processed", text: t("ผ่าน", "processed"), aria: t("ผ่านแล้ว", "processed") };
      }
      if (step.case === "B" && index > 0 && index < step.index) {
        return { kind: "processed", text: t("ผ่าน", "processed"), aria: t("ผ่านแล้ว", "processed") };
      }
      return { kind: "pending", text: t("รอ", "pending"), aria: t("รอ", "pending") };
    }
    if (step.kind === "caseComplete") {
      if (index === step.excluded) return { kind: "excluded", text: t("ตัดออก", "excluded"), aria: t("ถูกตัดออก", "excluded") };
      if (step.chosen.includes(index)) return { kind: "chosen", text: t("ในแผน", "in plan"), aria: t("อยู่ในแผนสุดท้าย", "in the final plan") };
      return { kind: "skipped", text: t("ข้าม", "skipped"), aria: t("ไม่ปล้น", "skipped") };
    }
    if (step.kind === "compare" || step.kind === "done") {
      if (step.final.chosen.includes(index)) return { kind: "chosen", text: t("ในแผน", "in plan"), aria: t("อยู่ในแผนสุดท้าย", "in the final plan") };
      const winnerExcluded = step.final.winner === "A" ? n - 1 : 0;
      if (index === winnerExcluded) return { kind: "excluded", text: t("ตัดออก", "excluded"), aria: t("ถูกตัดออกในกรณีที่ชนะ", "excluded in the winning case") };
      return { kind: "skipped", text: t("ข้าม", "not in plan"), aria: t("ไม่ใช่แผนสุดท้าย", "not the final plan") };
    }
    return { kind: "pending", text: t("รอ", "pending"), aria: t("รอ", "pending") };
  }

  function renderRing(step) {
    ring.replaceChildren();
    nums.forEach((value, index) => {
      const angle = -90 + (360 * index) / nums.length;
      const state = ringState(step, index, nums.length);
      const card = element("div", `hr-house hr2-house is-${state.kind}`);
      card.style.setProperty("--angle", `${angle}deg`);
      card.setAttribute("aria-label", `บ้าน ${index + 1} · $${value} · ${state.aria}`);
      const indexLabel = element("span", "hr-house-index", String(index + 1));
      const amount = element("strong", "", `$${value}`);
      const stateEl = element("span", "hr-house-state", state.text);
      card.append(indexLabel, amount, stateEl);
      ring.append(card);
    });
  }

  function renderTable(step) {
    const completed = completedCasesForStep(step);
    const showA = completed.has("A");
    const showB = completed.has("B");
    const throughA = caseAThrough(step);
    const throughB = caseBThrough(step);
    const planChosen =
      step.kind === "caseComplete"
        ? step.chosen
        : step.kind === "compare" || step.kind === "done"
          ? step.final.chosen
          : [];
    const excluded =
      step.kind === "caseSetup" || step.kind === "house" || step.kind === "caseComplete"
        ? step.excluded
        : step.kind === "compare" || step.kind === "done"
          ? step.final.winner === "A"
            ? nums.length - 1
            : 0
          : null;

    rowRefs.forEach((ref, index) => {
      const dpAValue = index < nums.length - 1 && index <= throughA ? analysis.caseA.dp[index + 1] : null;
      const dpBValue = index === 0 ? 0 : index <= throughB ? analysis.caseB.dp[index] : null;
      const takeAValue = index < nums.length - 1 && index <= throughA ? (analysis.caseA.take[index] ? "take" : "skip") : null;
      const takeBValue = index >= 1 && index <= throughB ? (analysis.caseB.take[index - 1] ? "take" : "skip") : null;

      ref.dpA.textContent = dpAValue === null ? "—" : String(dpAValue);
      ref.dpB.textContent = dpBValue === null ? "—" : String(dpBValue);
      ref.takeACell.textContent = takeAValue ?? "—";
      ref.takeACell.className = takeAValue === "take" ? "hr-decision-yes" : takeAValue === "skip" ? "hr-decision-no" : "";
      ref.takeBCell.textContent = takeBValue ?? "—";
      ref.takeBCell.className = takeBValue === "take" ? "hr-decision-yes" : takeBValue === "skip" ? "hr-decision-no" : "";

      const past =
        step.kind === "house" &&
        ((step.case === "A" && index < step.index && index < nums.length - 1) ||
          (step.case === "B" && index > 0 && index < step.index));
      ref.tr.classList.toggle("is-current", step.kind === "house" && index === step.index);
      ref.tr.classList.toggle("is-past", past);
      ref.tr.classList.toggle("is-excluded", excluded === index);
      ref.tr.classList.toggle("is-plan", (step.kind === "caseComplete" || step.kind === "compare" || step.kind === "done") && planChosen.includes(index));
    });

    footRow.children[2].textContent = showA ? String(analysis.caseA.total) : "—";
    footRow.children[3].textContent = showB ? String(analysis.caseB.total) : "—";
    footRow.children[0].textContent = "Total";
  }

  function renderPlan(step) {
    const show = ["caseComplete", "compare", "done"].includes(step.kind);
    plan.hidden = !show;
    if (!show) {
      plan.replaceChildren();
      return;
    }
    if (step.kind === "caseComplete") {
      plan.replaceChildren(
        element("span", "hr2-plan-label", t(`กรณี ${step.case} สำเร็จ`, `Case ${step.case} complete`)),
        ...step.chosen.map((index) => element("span", "hr-plan-chip", `บ้าน ${index + 1} · $${nums[index]}`)),
        element("strong", "hr-plan-total", t(`รวม $${step.total}`, `Total $${step.total}`)),
      );
      return;
    }
    if (step.kind === "compare") {
      const final = step.final;
      const groupA = element("div", "hr2-plan-group");
      groupA.append(
        element("span", "hr2-plan-label", t(`กรณี A: $${step.caseA.total}`, `Case A: $${step.caseA.total}`)),
        ...step.caseA.chosen.map((index) => element("span", "hr-plan-chip", `บ้าน ${index + 1} · $${nums[index]}`)),
      );
      const groupB = element("div", "hr2-plan-group");
      groupB.append(
        element("span", "hr2-plan-label", t(`กรณี B: $${step.caseB.total}`, `Case B: $${step.caseB.total}`)),
        ...step.caseB.chosen.map((index) => element("span", "hr-plan-chip", `บ้าน ${index + 1} · $${nums[index]}`)),
      );
      plan.replaceChildren(
        groupA,
        groupB,
        element("strong", "hr-plan-total", t(`เลือก $${final.total} (${final.winner === "A" ? "กรณี A" : "กรณี B"})`, `Choose $${final.total} (${final.winner === "A" ? "case A" : "case B"})`)),
      );
      return;
    }
    const final = step.final;
    plan.replaceChildren(
      element("span", "hr2-plan-label", t("แผนสุดท้าย", "Final plan")),
      ...final.chosen.map((index) => element("span", "hr-plan-chip", `บ้าน ${index + 1} · $${nums[index]}`)),
      element("strong", "hr-plan-total", t(`รวม $${final.total}`, `Total $${final.total}`)),
    );
  }

  function describeStep(step) {
    const prefix = t(`ขั้น ${stepIndex + 1} จาก ${steps.length}`, `Step ${stepIndex + 1} of ${steps.length}`);

    if (step.kind === "intro") {
      return {
        kicker: `${prefix} · ${t("แนะนำ", "intro")}`,
        title: t("บ้านเรียงเป็นวงกลม บ้านแรกกับบ้านสุดติดกัน", "Houses form a circle; the first and last are adjacent"),
        body: t(
          `มีบ้าน ${nums.length} หลังเรียงเป็นวงกลม เงินในแต่ละบ้านคือ ${nums.map((value) => `$${value}`).join(", ")} คุณปล้นบ้านที่ไม่ติดกันเท่านั้น และบ้านแรกกับบ้านสุดถือเป็นติดกันด้วย ดังนั้นไม่สามารถปล้นทั้งสองข้างพร้อมกันได้`,
          `There are ${nums.length} houses in a circle with money ${nums.map((value) => `$${value}`).join(", ")}. You may only rob non-adjacent houses, and house 1 is adjacent to house n, so you cannot rob both ends.`,
        ),
        math: t("ปล้นบ้านที่ไม่ติดกัน ให้ผลรวมสูงสุด", "Rob non-adjacent houses for the maximum total"),
      };
    }

    if (step.kind === "strategy") {
      return {
        kicker: `${prefix} · ${t("กลยุทธ์", "strategy")}`,
        title: t("แบ่งเป็นกรณี A และกรณี B แล้วแก้ DP แถวตรง", "Split into cases A and B, then solve each linear row"),
        body: t(
          "กรณี A ตัดบ้านสุดออก เหลือบ้าน 1 ถึง n−1 เป็นแถวตรง กรณี B ตัดบ้านแรกออก เหลือบ้าน 2 ถึง n แก้ DP แถวละกรณี แล้วเทียบผลรวมทั้งสองกรณี คำตอบคือค่าที่มากกว่า (ถ้าเท่ากันใช้กรณี A)",
          "Case A removes the last house, leaving houses 1 to n−1 in a row. Case B removes the first house, leaving houses 2 to n. Solve each row with DP, compare the totals, and take the larger one (case A on a tie).",
        ),
        math: t("คำตอบ = max(กรณี A, กรณี B)", "Answer = max(case A, case B)"),
      };
    }

    if (step.kind === "caseSetup") {
      const caseNumber = step.case;
      return {
        kicker: `${prefix} · ${t("เตรียมกรณี", "prepare case")} ${caseNumber}`,
        title: t(
          caseNumber === "A" ? `กรณี A: ตัดบ้าน ${nums.length} ออก` : `กรณี B: ตัดบ้าน 1 ออก`,
          caseNumber === "A" ? `Case A: remove house ${nums.length}` : `Case B: remove house 1`,
        ),
        body: t(
          caseNumber === "A"
            ? `ปิดบ้านสุด ${nums.length} เพื่อให้บ้าน 1–${nums.length - 1} เป็นแถวตรง เริ่ม DP ที่บ้าน 1 โดย dp[0] = 0`
            : `ปิดบ้านแรก 1 เพื่อให้บ้าน 2–${nums.length} เป็นแถวตรง ใช้ฐาน 0 ที่บ้าน 1 แล้วเริ่ม DP ที่บ้าน 2`,
          caseNumber === "A"
            ? `Close house ${nums.length} so houses 1–${nums.length - 1} form a straight row. Start DP at house 1 with dp[0] = 0.`
            : `Close house 1 so houses 2–${nums.length} form a straight row. Use a zero base at house 1, then start DP at house 2.`,
        ),
        math: t("dp[0] = 0 · เริ่มที่บ้านถัดไป", "dp[0] = 0 · start at the next house"),
      };
    }

    if (step.kind === "house") {
      const houseNumber = step.index + 1;
      const caseLabel = step.case === "A" ? "กรณี A" : "กรณี B";
      if (step.take) {
        return {
          kicker: `${prefix} · ${caseLabel} · dp[${houseNumber}] ${t("ชั่วคราว", "provisional")}`,
          title: t(`${caseLabel} · บ้าน ${houseNumber} ปล้นได้ $${step.takeValue}`, `${caseLabel} · rob house ${houseNumber} for $${step.takeValue}`),
          body: t(
            `ปล้นบ้าน ${houseNumber} ได้ $${step.value} + dp[${houseNumber - 2}] (${step.prev2}) = $${step.takeValue} ซึ่งมากกว่า dp[${houseNumber - 1}] = $${step.prev1} จึงเลือก นี่คือค่า dp[${houseNumber}] ชั่วคราวของกรณี ${step.case} ไม่ใช่แผนสุดท้าย`,
            `Robbing house ${houseNumber} gives $${step.value} + dp[${houseNumber - 2}] (${step.prev2}) = $${step.takeValue}, which beats dp[${houseNumber - 1}] = $${step.prev1}. Take it; this is the provisional dp[${houseNumber}] for case ${step.case}, not the final plan.`,
          ),
          math: `dp[${houseNumber}] = max(${step.prev1}, ${step.value} + ${step.prev2}) = ${step.dp}`,
        };
      }
      return {
        kicker: `${prefix} · ${caseLabel} · dp[${houseNumber}] ${t("ชั่วคราว", "provisional")}`,
        title: t(`${caseLabel} · ข้ามบ้าน ${houseNumber} คงไว้ $${step.dp}`, `${caseLabel} · skip house ${houseNumber}, keep $${step.dp}`),
        body: t(
          `dp[${houseNumber - 1}] = $${step.prev1} ไม่น้อยกว่า $${step.value} + dp[${houseNumber - 2}] = $${step.prev2} (${step.takeValue}) จึงข้ามบ้าน ${houseNumber} นี่คือ dp[${houseNumber}] ชั่วคราวของกรณี ${step.case}`,
          `dp[${houseNumber - 1}] = $${step.prev1} is at least $${step.value} + dp[${houseNumber - 2}] = $${step.prev2} (${step.takeValue}), so skip house ${houseNumber}. This is the provisional dp[${houseNumber}] for case ${step.case}.`,
        ),
        math: `dp[${houseNumber}] = max(${step.prev1}, ${step.value} + ${step.prev2}) = ${step.dp}`,
      };
    }

    if (step.kind === "caseComplete") {
      return {
        kicker: `${prefix} · ${t("กรณีเสร็จสิ้น", "case complete")} ${step.case}`,
        title: t(`กรณี ${step.case} ได้ $${step.total}`, `Case ${step.case} totals $${step.total}`),
        body: t(
          `กรณี ${step.case} ครบแล้ว แผนที่ได้คือ บ้าน ${step.chosen.map((index) => index + 1).join(", ")} รวม $${step.total} ค่าใช่ของแถวตรงนี้ แต่ยังต้องเทียบกับอีกกรณีก่อนสรุป`,
          `Case ${step.case} is complete. Its plan is houses ${step.chosen.map((index) => index + 1).join(", ")} for $${step.total}. This is valid for this linear row, but still compare with the other case.`,
        ),
        math: `กรณี ${step.case}: $${step.total}`,
      };
    }

    if (step.kind === "compare") {
      const final = step.final;
      return {
        kicker: `${prefix} · ${t("เทียบผล", "compare")}`,
        title: t(`กรณี A $${step.caseA.total} เทียบ กรณี B $${step.caseB.total} → เลือก $${final.total}`, `Case A $${step.caseA.total} vs case B $${step.caseB.total} → choose $${final.total}`),
        body: t(
          `กรณี A ได้ $${step.caseA.total} (บ้าน ${step.caseA.chosen.map((index) => index + 1).join(", ")}) และกรณี B ได้ $${step.caseB.total} (บ้าน ${step.caseB.chosen.map((index) => index + 1).join(", ")}) ค่าที่มากกว่าคือ $${final.total} จากกรณี ${final.winner}`,
          `Case A totals $${step.caseA.total} (houses ${step.caseA.chosen.map((index) => index + 1).join(", ")}) and case B totals $${step.caseB.total} (houses ${step.caseB.chosen.map((index) => index + 1).join(", ")}). The larger total is $${final.total} from case ${final.winner}.`,
        ),
        math: `max($${step.caseA.total}, $${step.caseB.total}) = $${final.total}`,
      };
    }

    const final = step.final;
    return {
      kicker: `${prefix} · ${t("สรุป", "summary")}`,
      title: t(`คำตอบ: $${final.total}`, `Answer: $${final.total}`),
      body: t(
        `แผนสุดท้ายคือกรณี ${final.winner}: เลือกบ้าน ${final.chosen.map((index) => index + 1).join(", ")} รวมกันได้ $${final.total} นี่คือเงินรวมสูงสุด`,
        `The final plan is case ${final.winner}: rob houses ${final.chosen.map((index) => index + 1).join(", ")} for $${final.total}. This is the maximum total.`,
      ),
      math: `${final.chosen.map((index) => `$${nums[index]}`).join(" + ")} = $${final.total}`,
    };
  }

  function nextStep() {
    if (stepIndex >= steps.length - 1) return;
    stopAuto();
    setStep(stepIndex + 1);
    if (stepIndex === steps.length - 1) finishRun();
    else setStatus(shell, t(`กำลังที่ขั้น ${stepIndex + 1} จาก ${steps.length}`, `Step ${stepIndex + 1} of ${steps.length}.`));
  }

  function toggleAuto() {
    if (autoPlaying) {
      stopAuto();
      setStatus(shell, t("หยุดการเดินอัตโนมัติ", "Auto-play paused."));
      return;
    }
    if (stepIndex >= steps.length - 1) stepIndex = 0;
    startAuto();
    setStatus(shell, t("กำลังเดินอัตโนมัติ...", "Playing auto..."));
  }

  function startAuto() {
    stopAuto();
    autoPlaying = true;
    render();
    autoTimer = setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        finishRun();
        return;
      }
      setStep(stepIndex + 1);
    }, 1400);
  }

  function stopAuto() {
    autoPlaying = false;
    if (autoTimer !== null) clearInterval(autoTimer);
    autoTimer = null;
  }

  function setStep(index) {
    stepIndex = Math.max(0, Math.min(steps.length - 1, index));
    render();
  }

  function finishRun() {
    stopAuto();
    render();
    setStatus(
      shell,
      t(`ดูครบทุกขั้นแล้ว คำตอบคือ $${analysis.final.total}`, `You walked every step — the answer is $${analysis.final.total}.`),
      "success",
    );
    showFeedback(
      shell,
      "success",
      t(
        `เลือกบ้าน ${analysis.final.chosen.map((index) => index + 1).join(", ")} รวม $${analysis.final.total}`,
        `Rob houses ${analysis.final.chosen.map((index) => index + 1).join(", ")} for $${analysis.final.total}.`,
      ),
    );
  }

  function resetRun() {
    stopAuto();
    stepIndex = 0;
    answer.reset();
    clearFeedback(shell);
    render();
    setStatus(
      shell,
      t("กด “ขั้นถัดไป” เพื่อเริ่มดู หรือเลือก “เล่นอัตโนมัติ”", "Back to the first step. Press “Next step” or “Play auto”."),
    );
  }
}
