import {
  actionButton,
  answerPanel,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  labelledInput,
  randomInteger,
  settingsPanel,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const MIN_HOUSES = 3;
const MAX_HOUSES = 12;
const MIN_CEILING = 1;
const MAX_CEILING = 50;

export function solveHouseRobber(values) {
  const n = values.length;
  const dp = Array(n).fill(0);
  const take = Array(n).fill(false);

  for (let i = 0; i < n; i += 1) {
    const prev1 = i >= 1 ? dp[i - 1] : 0;
    const prev2 = i >= 2 ? dp[i - 2] : 0;
    const withCurrent = values[i] + prev2;
    take[i] = withCurrent > prev1;
    dp[i] = take[i] ? withCurrent : prev1;
  }

  const chosen = [];
  let index = n - 1;
  while (index >= 0) {
    if (take[index]) {
      chosen.unshift(index);
      index -= 2;
    } else {
      index -= 1;
    }
  }

  const total = chosen.reduce((sum, index) => sum + values[index], 0);
  const selected = Array(n).fill(false);
  chosen.forEach((index) => {
    selected[index] = true;
  });
  return { dp, take, chosen, selected, total };
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("House Robber — เดินตาม DP", "House Robber — walk the DP"),
    description: t(
      "มีบ้าน n หลังเรียงติดกัน แต่ละหลังมีเงินอยู่หนึ่งจำนวน คุณปล้นบ้านที่ไม่ติดกันได้ แล้วต้องการเก็บเงินให้มากที่สุด เดินจากบ้านซ้ายไปขวา ทีละบ้าน เทียบการเลือกสองแบบ",
      "There are n houses in a row, each with some money. You may rob non-adjacent houses and want the largest total. Walk left to right, one house at a time, comparing the two choices.",
    ),
  });

  let nums = [];
  let analysis = null;
  let steps = [];
  let stepIndex = 0;
  let houseCount = 5;
  let ceiling = 10;
  let autoPlaying = false;
  let autoTimer = null;
  let rowRefs = [];

  const statusBar = element("div", "hr-statusbar");
  const stepCount = element("strong", "", "1 / 1");
  const dpValue = element("strong", "", "—");
  const chosenCount = element("strong", "", "0");
  const stepChip = element("div", "hr-stat-chip");
  const dpChip = element("div", "hr-stat-chip");
  const chosenChip = element("div", "hr-stat-chip");
  stepChip.append(element("span", "hr-stat-label", t("ขั้น", "Step")), stepCount);
  dpChip.append(element("span", "hr-stat-label", t("dp ล่าสุด", "Latest dp")), dpValue);
  chosenChip.append(element("span", "hr-stat-label", t("แผนสุดท้าย", "Final plan")), chosenCount);
  statusBar.append(stepChip, dpChip, chosenChip);

  const houses = element("div", "hr-houses");
  const tableWrap = element("div", "hr-table-wrap");
  const tableTitle = element("p", "hr-table-title", t("ตาราง DP", "DP table"));
  const tableNote = element(
    "p",
    "hr-table-note",
    t("dp[-1] = dp[-2] = 0 · เติมทีละบ้าน · ค่าตัดสินใจเป็น dp[i] ชั่วคราว ยังไม่ใช่แผนสุดท้าย", "dp[-1] = dp[-2] = 0 · fill one house at a time · decisions are provisional dp[i] values, not the final plan"),
  );
  const table = element("table", "hr-table");
  const thead = document.createElement("thead");
  const headRow = document.createElement("tr");
  [
    t("บ้าน i", "House i"),
    t("เงิน", "Money"),
    t("dp[i−2]", "dp[i−2]"),
    t("dp[i−1]", "dp[i−1]"),
    t("take", "take"),
    t("dp[i]", "dp[i]"),
    t("ตัดสินใจ dp[i]", "dp[i] decision"),
  ].forEach((label) => {
    const th = document.createElement("th");
    th.scope = "col";
    th.textContent = label;
    headRow.append(th);
  });
  thead.append(headRow);
  const tbody = document.createElement("tbody");
  table.append(thead, tbody);
  tableWrap.append(tableTitle, tableNote, table);

  const stepCard = element("section", "hr-step");
  const kicker = element("p", "hr-kicker");
  const stepTitle = element("h3", "");
  const stepBody = element("p", "hr-body");
  const stepMath = element("p", "hr-math");
  const plan = element("div", "hr-plan");
  stepCard.append(kicker, stepTitle, stepBody, stepMath, plan);

  shell.board.append(statusBar, houses, tableWrap, stepCard);

  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resetButton = actionButton(t("เริ่มใหม่", "Restart"), resetRun, "button-outline");
  const randomButton = actionButton(t("สุ่มบ้านใหม่", "New random houses"), newPuzzleFromSettings, "button-secondary");
  shell.actions.append(nextButton, autoButton, resetButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("วิธีเล่น", "How to play"),
    t("เดินจากซ้ายไปขวา ทีละบ้าน", "Walk left to right, one house at a time"),
    t(
      "แต่ละขั้นจะเทียบระหว่างข้ามบ้านกับปล้นบ้าน และเก็บค่าที่ดีที่สุดไว้เป็น dp[i] ค่าเหล่านี้เป็นชั่วคราวจนกว่าจะย้อนกลับสร้างแผนสุดท้าย",
      "Each step compares skipping the house with robbing it and keeps the best as dp[i]. These values are provisional until you walk backward to build the final plan.",
    ),
  );

  const alternatives = comparePanel(
    shell.sidebar,
    t("ทางเลือก", "Alternatives"),
    t("เทียบวิธี", "Compare the approaches"),
    t("เลือกตามจำนวนบ้านและเวลาที่มี", "Choose based on the number of houses and time"),
    [
      [
        t("DP ต่อเนื่อง (rolling/dp array)", "Iterative DP (rolling/dp array)"),
        t("O(n)", "O(n)"),
        t("วิธีใน repo: C ใช้ rolling prevRob/maxRob, C++/RS ใช้ dp/rob-no_rob", "Repo approach: C uses rolling prevRob/maxRob; C++/RS use dp/rob-no_rob"),
      ],
      [
        t("recursive memoization (ดัชนีที่กำลังตัดสินใจ)", "Recursive memoization (current index)"),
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
    t("dp[i] ชั่วคราว", "Provisional dp[i]"),
    "",
  );
  formulaPanel.append(
    element("div", "hr-formula", t("dp[i] = max(dp[i−1], dp[i−2] + เงินบ้าน i)", "dp[i] = max(dp[i−1], dp[i−2] + money[i])")),
    element("p", "module-side-description", t("ฐาน: dp[-1] = 0 และ dp[-2] = 0", "Base cases: dp[-1] = 0 and dp[-2] = 0")),
  );

  const legendPanel = sidePanel(
    shell.sidebar,
    t("สัญลักษณ์", "Legend"),
    t("อ่านการแสดงผล", "Reading the board"),
    "",
  );
  legendPanel.append(
    legendRow("is-green", t("บ้านที่อยู่ในแผนสุดท้าย", "House in the final plan")),
    legendRow("is-orange", t("บ้านที่กำลังตัดสินใจ", "House being decided")),
    legendRow("is-gray", t("บ้านที่ไม่อยู่ในแผนสุดท้าย", "House not in the final plan")),
    legendRow("is-neutral", t("บ้านที่ผ่านแล้ว (ยังไม่กำหนดแผน)", "House already processed (plan not fixed)")),
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("กำหนดจำนวนบ้านและเพดานเงิน", "Set houses and money ceiling"),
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
  const applyButton = actionButton(t("ใช้ค่าและสุ่มใหม่", "Apply and generate a new row"), () => {
    const values = readSettings();
    if (!values) return;
    houseCount = values.count;
    ceiling = values.ceiling;
    newPuzzle();
  }, "button-outline");
  settings.append(housesField.label, ceilingField.label, settingHint, applyButton);

  const answer = answerPanel(shell, {
    title: t("คำตอบสูงสุด", "Maximum amount"),
    label: t("เงินรวมที่ได้ (ดอลลาร์)", "Total money collected ($)"),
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
      if (value !== analysis.total) {
        return { ok: false, message: t("ยังไม่ตรงกับผลลัพธ์ ลองดูขั้นสรุป", "Not the result yet — check the summary step.") };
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

  function newPuzzleFromSettings() {
    const values = readSettings();
    if (!values) return;
    houseCount = values.count;
    ceiling = values.ceiling;
    newPuzzle();
  }

  function newPuzzle() {
    stopAuto();
    nums = Array.from({ length: houseCount }, () => randomInteger(1, ceiling));
    analysis = solveHouseRobber(nums);
    steps = buildSteps(nums);
    stepIndex = 0;
    answer.reset();
    clearFeedback(shell);
    buildTable();
    render();
    setStatus(
      shell,
      t("กด “ขั้นถัดไป” เพื่อเริ่มดูวิธีทำ หรือเลือก “เล่นอัตโนมัติ”", "Press “Next step” or “Play auto” to walk through the solution."),
    );
  }

  function buildSteps(values) {
    const result = [{ kind: "intro" }];
    values.forEach((value, index) => {
      const prev1 = index >= 1 ? analysis.dp[index - 1] : 0;
      const prev2 = index >= 2 ? analysis.dp[index - 2] : 0;
      result.push({
        kind: "house",
        index,
        value,
        prev1,
        prev2,
        takeValue: value + prev2,
        dp: analysis.dp[index],
        take: analysis.take[index],
      });
    });
    result.push({ kind: "reconstruct", chosen: analysis.chosen, total: analysis.total });
    result.push({ kind: "done", chosen: analysis.chosen, total: analysis.total });
    return result;
  }

  function buildTable() {
    tbody.replaceChildren();
    rowRefs = nums.map((value, index) => {
      const tr = document.createElement("tr");
      const th = document.createElement("th");
      th.scope = "row";
      th.textContent = `i = ${index}`;
      const money = document.createElement("td");
      money.textContent = String(value);
      const prev2 = document.createElement("td");
      const prev1 = document.createElement("td");
      const takeCell = document.createElement("td");
      const dpCell = document.createElement("td");
      const decision = document.createElement("td");
      tr.append(th, money, prev2, prev1, takeCell, dpCell, decision);
      tbody.append(tr);
      return { tr, prev2, prev1, takeCell, dpCell, decision };
    });
  }

  function render() {
    const step = steps[stepIndex];
    const copy = describeStep(step);
    kicker.textContent = copy.kicker;
    stepTitle.textContent = copy.title;
    stepBody.textContent = copy.body;
    stepMath.textContent = copy.math;

    renderHouses(step);
    renderTable(step);
    renderPlan(step);

    stepCount.textContent = `${stepIndex + 1} / ${steps.length}`;
    const finished = stepIndex === steps.length - 1;
    dpValue.textContent = step.kind === "intro" ? "—" : finished ? `$${analysis.total}` : `$${step.dp}`;
    const showPlan = step.kind === "reconstruct" || step.kind === "done";
    tableNote.textContent = showPlan
      ? t("dp[-1] = dp[-2] = 0 · เส้นเขียวด้านข้าง = บ้านในแผนสุดท้าย (คอลัมน์ตัดสินใจยังเป็น dp[i])", "dp[-1] = dp[-2] = 0 · green left border = houses in the final plan (the decision column is still dp[i])")
      : t("dp[-1] = dp[-2] = 0 · ค่าตัดสินใจเป็น dp[i] ชั่วคราว ยังไม่ใช่แผนสุดท้าย", "dp[-1] = dp[-2] = 0 · decisions are provisional dp[i] values, not the final plan");
    chosenCount.textContent = showPlan ? String(analysis.selected.filter(Boolean).length) : "—";
    nextButton.disabled = finished;
    nextButton.textContent = finished ? t("อยู่ที่ขั้นสุดท้าย", "At the last step") : t("ขั้นถัดไป", "Next step");
    autoButton.textContent = autoPlaying ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
  }

  function describeStep(step) {
    const prefix = t(`ขั้น ${stepIndex + 1} จาก ${steps.length}`, `Step ${stepIndex + 1} of ${steps.length}`);

    if (step.kind === "intro") {
      return {
        kicker: `${prefix} · ${t("แนะนำ", "intro")}`,
        title: t("เลือกบ้านที่ไม่ติดกันให้ได้มากที่สุด", "Choose non-adjacent houses for the most money"),
        body: t(
          `มีบ้าน ${nums.length} หลังเรียงติดกัน เงินในแต่ละบ้านคือ ${nums.join(", ")} ทีละบ้านเทียบการเลือกของ dp[i] ซึ่งเป็นแค่ค่าชั่วคราว แผนสุดท้ายย้อนกลับมาทีหลัง และบ้านที่ปล้นต้องไม่ติดกัน`,
          `There are ${nums.length} houses in a row with money ${nums.join(", ")}. Each step compares the dp[i] choices, which are provisional; the final plan is built by walking backward. Robbed houses must not be adjacent.`,
        ),
        math: t("dp[i] = max(dp[i−1], dp[i−2] + เงินบ้าน i)", "dp[i] = max(dp[i−1], dp[i−2] + money[i])"),
      };
    }

    if (step.kind === "house") {
      const { index } = step;
      if (index === 0) {
        return {
          kicker: `${prefix} · dp[0] ${t("ชั่วคราว", "provisional")}`,
          title: t("dp[0] ใช้ 0 เป็นค่าก่อนหน้า", "dp[0] uses 0 for the previous states"),
          body: t(
            "ยังไม่มีบ้านก่อนหน้า ดังนั้น dp[-1] และ dp[-2] คือ 0 การปล้นบ้านนี้ให้เงินเท่ากับเงินในบ้าน นี่คือค่า dp[0] ชั่วคราว ยังไม่ใช่แผนสุดท้าย",
            "There is no earlier house, so dp[-1] and dp[-2] are 0; robbing this house gives its money. This is the provisional dp[0] value, not the final plan.",
          ),
          math: `dp[0] = max(0, ${step.value} + 0) = ${step.dp}`,
        };
      }

      if (step.take) {
        return {
          kicker: `${prefix} · dp[${index}] ${t("ชั่วคราว", "provisional")}`,
          title: t(`dp[${index}] เลือกบ้าน ${index + 1} ได้ ${step.takeValue}`, `dp[${index}] takes house ${index + 1} for ${step.takeValue}`),
          body: t(
            `ปล้นบ้านนี้ได้ ${step.value} + dp[${index - 2}] (${step.prev2}) = ${step.takeValue} ซึ่งมากกว่า dp[${index - 1}] = ${step.prev1} จึงเลือก นี่คือคำตัดสินใจของ dp[${index}] ชั่วคราว ไม่ใช่แผนสุดท้าย`,
            `Robbing it gives ${step.value} + dp[${index - 2}] (${step.prev2}) = ${step.takeValue}, which beats dp[${index - 1}] = ${step.prev1}. This is the provisional dp[${index}] decision, not the final plan.`,
          ),
          math: `dp[${index}] = max(${step.prev1}, ${step.value} + ${step.prev2}) = ${step.dp}`,
        };
      }

      return {
        kicker: `${prefix} · dp[${index}] ${t("ชั่วคราว", "provisional")}`,
        title: t(`dp[${index}] ข้ามบ้าน ${index + 1} คงไว้ ${step.dp}`, `dp[${index}] skips house ${index + 1}, keep ${step.dp}`),
        body: t(
          `dp[${index - 1}] = ${step.prev1} ไม่น้อยกว่า ${step.value} + dp[${index - 2}] = ${step.prev2} (${step.takeValue}) จึงข้ามบ้านนี้ นี่คือคำตัดสินใจของ dp[${index}] ชั่วคราว ไม่ใช่แผนสุดท้าย`,
          `dp[${index - 1}] = ${step.prev1} is at least ${step.value} + dp[${index - 2}] = ${step.prev2} (${step.takeValue}), so skip this house. This is the provisional dp[${index}] decision, not the final plan.`,
        ),
        math: `dp[${index}] = max(${step.prev1}, ${step.value} + ${step.prev2}) = ${step.dp}`,
      };
    }

    if (step.kind === "reconstruct") {
      return {
        kicker: `${prefix} · ${t("สร้างแผนสุดท้าย", "final plan")}`,
        title: t("ย้อนกลับเพื่อสร้างแผนสุดท้าย", "Walk backward to build the final plan"),
        body: t(
          "เริ่มจากบ้านสุด ถ้า dp[i] เท่ากับ dp[i−2] + เงินบ้าน i แปลว่าต้องเลือกบ้าน i แล้วข้ามบ้านถัดไป ถ้าไม่ตรง ข้ามบ้าน i แล้วไป i−1 ทำซ้ำจนถึงเริ่ม การตัดสินใจในแต่ละขั้นเป็นแค่ dp[i] ชั่วคราว ย้อนกลับมาจึงได้แผนสุดท้าย และบ้านที่เคยถูกเลือกใน dp อาจไม่อยู่ในแผนได้",
          "Start at the last house. If dp[i] equals dp[i−2] + money[i], house i was taken and the next house is skipped; otherwise skip house i and move to i−1. Repeat until the beginning. Each step is only a provisional dp[i] decision; walking backward produces the final plan, and a house taken in an earlier dp step may not be in it.",
        ),
        math: `${t("แผนสุดท้าย", "Final plan")}: บ้าน ${step.chosen.map((index) => index + 1).join(", ")} · $${step.total}`,
      };
    }

    const expression = step.chosen.map((index) => nums[index]).join(" + ");
    return {
      kicker: `${prefix} · ${t("สรุป", "summary")}`,
      title: t(`คำตอบ: $${step.total}`, `Answer: $${step.total}`),
      body: t(
        `แผนสุดท้าย: เลือกบ้าน ${step.chosen.map((index) => index + 1).join(", ")} รวมกันได้ ${expression} = ${step.total} ดอลลาร์`,
        `Final plan: rob houses ${step.chosen.map((index) => index + 1).join(", ")} for ${expression} = ${step.total}.`,
      ),
      math: `${expression} = ${step.total}`,
    };
  }

  function renderHouses(step) {
    houses.replaceChildren();
    nums.forEach((value, index) => {
      const card = element("div", "hr-house");
      if (step.kind === "house") {
        if (index === step.index) card.classList.add("is-current");
        else if (index < step.index) card.classList.add("is-past");
      } else {
        card.classList.add(analysis.selected[index] ? "is-chosen" : "is-skipped");
      }

      const indexLabel = element("span", "hr-house-index", t(`บ้าน ${index + 1}`, `House ${index + 1}`));
      const amount = element("strong", "", `$${value}`);
      const state = element("span", "hr-house-state", houseState(step, index));
      card.append(indexLabel, amount, state);
      houses.append(card);
    });
  }

  function houseState(step, index) {
    if (step.kind === "intro") return t("รอ", "pending");
    if (step.kind === "house") {
      if (index === step.index) return t("กำลังตัดสินใจ", "deciding");
      if (index < step.index) return t("ผ่านแล้ว", "processed");
      return t("รอ", "pending");
    }
    return analysis.selected[index] ? t("อยู่ในแผนสุดท้าย", "in the final plan") : t("ไม่อยู่ในแผนสุดท้าย", "not in the final plan");
  }

  function renderTable(step) {
    const computedThrough = step.kind === "intro" ? -1 : step.kind === "house" ? step.index : nums.length - 1;
    const showPlan = step.kind === "reconstruct" || step.kind === "done";
    rowRefs.forEach((ref, index) => {
      const filled = index <= computedThrough;
      ref.tr.classList.toggle("is-current", step.kind === "house" && index === step.index);
      ref.tr.classList.toggle("is-plan", showPlan && analysis.selected[index]);

      if (!filled) {
        [ref.prev2, ref.prev1, ref.takeCell, ref.dpCell, ref.decision].forEach((cell) => {
          cell.textContent = "—";
        });
        return;
      }

      const prev2 = index >= 2 ? analysis.dp[index - 2] : 0;
      const prev1 = index >= 1 ? analysis.dp[index - 1] : 0;
      ref.prev2.textContent = String(prev2);
      ref.prev1.textContent = String(prev1);
      ref.takeCell.textContent = String(nums[index] + prev2);
      ref.dpCell.textContent = String(analysis.dp[index]);
      ref.decision.textContent = analysis.take[index] ? t("เลือก", "take") : t("ข้าม", "skip");
      ref.decision.className = analysis.take[index] ? "hr-decision-yes" : "hr-decision-no";
    });
  }

  function renderPlan(step) {
    const show = step.kind === "reconstruct" || step.kind === "done";
    plan.hidden = !show;
    if (!show) {
      plan.replaceChildren();
      return;
    }
    plan.replaceChildren(
      ...step.chosen.map((index) =>
        element("span", "hr-plan-chip", t(`บ้าน ${index + 1} · $${nums[index]}`, `House ${index + 1} · $${nums[index]}`)),
      ),
      element("strong", "hr-plan-total", t(`รวม $${step.total}`, `Total $${step.total}`)),
    );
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
      t(`ดูครบทุกขั้นแล้ว คำตอบคือ $${analysis.total}`, `You walked every step — the answer is $${analysis.total}.`),
      "success",
    );
    showFeedback(
      shell,
      "success",
      t(
        `เลือกบ้าน ${analysis.chosen.map((index) => index + 1).join(", ")} รวม $${analysis.total}`,
        `Rob houses ${analysis.chosen.map((index) => index + 1).join(", ")} for $${analysis.total}.`,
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