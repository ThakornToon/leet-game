import {
  actionButton,
  answerPanel,
  clearFeedback,
  createGameShell,
  element,
  labelledInput,
  setStatus,
  sidePanel,
  settingsPanel,
  t,
} from "./shared.js?v=229";
import {
  LIMITS,
  buildSteps,
  choicesAt,
  createExample,
  createRng,
  generateBoard,
  parseSingleAnswer,
} from "./pizza-3n-slices-core.js?v=3";

const SVG_NS = "http://www.w3.org/2000/svg";

function newSeed() {
  return (Date.now() ^ Math.floor(Math.random() * 0x100000000)) >>> 0;
}

function chip(label, value, extraClass = "") {
  const item = element("span", `stat-chip ${extraClass}`.trim());
  item.append(document.createTextNode(`${label} `));
  item.append(element("strong", "", String(value)));
  return item;
}

function legendItem(className, label) {
  const item = element("span");
  const swatch = element("i", `pz-swatch ${className}`.trim());
  item.append(swatch, document.createTextNode(label));
  return item;
}

function polar(cx, cy, radius, degrees) {
  const radians = ((degrees - 90) * Math.PI) / 180;
  return { x: cx + radius * Math.cos(radians), y: cy + radius * Math.sin(radians) };
}

function sliceState(step, index) {
  const count = step.slices.length;
  const isDone = step.type === "reconstruction" || step.type === "done";
  const originalIndex = (linearIndex) => step.best.id === "excludeFirst" ? linearIndex + 1 : linearIndex;
  const chosen = new Set(isDone ? step.best.chosen.map((item) => item.index)
    : step.type === "backtrack"
      ? step.best.backtrack.slice(0, step.backtrackIndex + 1)
          .filter((item) => item.action === "take").map((item) => originalIndex(item.index))
      : []);
  const excluded = step.activeCase ? step.activeCase.excludedIndex
    : ["compare", "backtrack", "reconstruction", "done"].includes(step.type) ? step.best.excludedIndex : -1;
  const current = step.type === "row"
    ? (step.activeCase.id === "excludeFirst" ? step.rowIndex : step.rowIndex - 1)
    : step.type === "backtrack" ? originalIndex(step.decision.index)
    : -1;
  if (chosen.has(index)) return "is-chosen";
  if (current === index) return "is-current";
  if (excluded === index) return "is-excluded";
  if (step.type === "constraint" && (index === 0 || index === count - 1)) return "is-adjacent";
  return "is-neutral";
}

function buildPizzaContent(step) {
  const fragment = document.createDocumentFragment();
  const count = step.slices.length;
  const angle = 360 / count;
  const cx = 160;
  const cy = 160;
  const radius = 140;

  for (let index = 0; index < count; index += 1) {
    const start = -90 + index * angle;
    const end = start + angle;
    const startPoint = polar(cx, cy, radius, start);
    const endPoint = polar(cx, cy, radius, end);
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", `M ${cx} ${cy} L ${startPoint.x} ${startPoint.y} A ${radius} ${radius} 0 0 1 ${endPoint.x} ${endPoint.y} Z`);
    path.setAttribute("class", "pz-slice");

    const group = document.createElementNS(SVG_NS, "g");
    group.setAttribute("class", `pz-slice-group ${sliceState(step, index)}`);
    group.append(path);

    const labelPoint = polar(cx, cy, radius * 0.58, start + angle / 2);
    const text = document.createElementNS(SVG_NS, "text");
    text.setAttribute("x", String(labelPoint.x));
    text.setAttribute("y", String(labelPoint.y));
    text.setAttribute("class", "pz-slice-text");
    const value = document.createElementNS(SVG_NS, "tspan");
    value.setAttribute("x", String(labelPoint.x));
    value.setAttribute("dy", "-2");
    value.textContent = String(step.slices[index]);
    const number = document.createElementNS(SVG_NS, "tspan");
    number.setAttribute("x", String(labelPoint.x));
    number.setAttribute("dy", "11");
    number.setAttribute("class", "pz-slice-number");
    number.textContent = `#${index + 1}`;
    text.append(value, number);
    group.append(text);
    fragment.append(group);
  }

  if (step.type === "constraint") {
    const seam = document.createElementNS(SVG_NS, "line");
    const outer = polar(cx, cy, radius, -90);
    const inner = polar(cx, cy, radius * 0.75, -90);
    seam.setAttribute("x1", String(inner.x));
    seam.setAttribute("y1", String(inner.y));
    seam.setAttribute("x2", String(outer.x));
    seam.setAttribute("y2", String(outer.y));
    seam.setAttribute("class", "pz-seam");
    fragment.append(seam);
  }

  return fragment;
}

function renderCases(step, host) {
  const showResult = ["compare", "backtrack", "reconstruction", "done"].includes(step.type);
  host.replaceChildren();
  step.cases.forEach((item, index) => {
    const isBest = item.id === step.best.id && showResult;
    const isActive = step.activeCase?.id === item.id;
    const card = element("div", `pz-case${isBest ? " is-best" : ""}${isActive ? " is-active" : ""}`);
    const head = element("div", "pz-case-head");
    head.append(element("span", "", t(
      `กรณี ${index + 1} · ตัดชิ้น ${item.excludedIndex + 1} (ค่า ${item.excludedValue})`,
      `Case ${index + 1} · exclude slice ${item.excludedIndex + 1} (value ${item.excludedValue})`,
    )));
    head.append(element("strong", "pz-case-max", showResult ? String(item.max) : "—"));
    if (isBest) head.append(element("span", "pz-case-badge", t("ดีที่สุด", "best")));
    card.append(head);

    const array = element("div", "pz-case-array");
    const excludedChip = element("span", "pz-chip is-excluded");
    excludedChip.append(element("strong", "", String(item.excludedValue)));
    excludedChip.append(element("small", "", t("ตัด", "cut")));
    if (item.id === "excludeFirst") array.append(excludedChip);
    item.linear.forEach((value) => array.append(element("span", "pz-chip", String(value))));
    if (item.id === "excludeLast") array.append(excludedChip);
    card.append(array);
    host.append(card);
  });
}

function renderTable(step, table) {
  const n = step.n;
  const active = step.activeCase ?? step.best;
  const rows = Math.min(step.rowIndex, active.linear.length);
  const thead = document.createElement("thead");
  const headRow = document.createElement("tr");
  const corner = document.createElement("th");
  corner.scope = "col";
  corner.textContent = "i / k";
  headRow.append(corner);
  for (let k = 0; k <= n; k += 1) {
    const th = document.createElement("th");
    th.scope = "col";
    th.textContent = String(k);
    headRow.append(th);
  }
  thead.append(headRow);

  const tbody = document.createElement("tbody");
  for (let i = 0; i <= rows; i += 1) {
    const tr = document.createElement("tr");
    if (step.type === "row" && i === step.rowIndex) tr.classList.add("is-current-row");
    const th = document.createElement("th");
    th.scope = "row";
    th.append(document.createTextNode(String(i)));
    if (i > 0) {
      const small = document.createElement("small");
      small.textContent = `a[${i - 1}]=${active.linear[i - 1]}`;
      th.append(small);
    }
    tr.append(th);
    for (let k = 0; k <= n; k += 1) {
      const td = document.createElement("td");
      const value = active.dp[i][k];
      td.textContent = Number.isFinite(value) ? String(value) : "—";
      if (!Number.isFinite(value)) td.classList.add("is-empty");
      if ((step.type === "reconstruction" || step.type === "done")
        && i === active.linear.length && k === n) {
        td.classList.add("is-best-cell");
      }
      if (step.type === "backtrack") {
        const { from, to } = step.decision;
        if (i === from.i && k === from.k) td.classList.add("is-current-cell");
        if (i === to.i && k === to.k) td.classList.add("is-source-cell");
      }
      tr.append(td);
    }
    tbody.append(tr);
  }

  table.replaceChildren(thead, tbody);
}

function formatScore(value) {
  return Number.isFinite(value) ? String(value) : "—";
}

function renderChoice(host, linear, dp, i, k) {
  const { skip, take, base, value } = choicesAt(linear, dp, i, k);
  const row = element("div", "pz-choice");
  row.append(element("strong", "", t(`เลือก ${k} ชิ้นจาก ${i} ชิ้นแรก`, `Choose ${k} from the first ${i} slices`)));
  row.append(element("span", "", t(
    `ข้ามชิ้นที่ ${i} ได้ ${formatScore(skip)} จาก dp[${i - 1}][${k}]`,
    `Skip slice ${i} → ${formatScore(skip)} from dp[${i - 1}][${k}]`,
  )));
  const baseLabel = i >= 2 ? `dp[${i - 2}][${k - 1}]` : t("ค่าเริ่มต้น", "base case");
  row.append(element("span", "", t(
    `เลือกชิ้นที่ ${i} ได้ ${Number.isFinite(take) ? `${linear[i - 1]} + ${formatScore(base)} = ${take}` : "เป็นไปไม่ได้"} จาก ${baseLabel}`,
    `Take slice ${i} → ${Number.isFinite(take) ? `${linear[i - 1]} + ${formatScore(base)} = ${take}` : "impossible"} using ${baseLabel}`,
  )));
  row.append(element("strong", "pz-choice-result", t(
    `ค่าสูงสุด ${formatScore(value)}`, `Maximum ${formatScore(value)}`,
  )));
  host.append(row);
}

function renderLog(step, steps, stepIndex, log) {
  const visible = steps.slice(0, stepIndex + 1).filter((item) => item.type !== "intro");
  if (visible.length === 0) {
    log.replaceChildren(element("li", "pz-log-empty", t(
      "ยังไม่มีขั้น — กดขั้นถัดไป",
      "No steps yet — press Next step",
    )));
    return;
  }
  const rows = visible.map((item, index) => {
    const li = element("li", item.type === "done" ? "is-done" : "");
    li.append(element("span", "pz-log-index", String(index + 1)));
    let text = "";
    if (item.type === "constraint") {
      text = t("วงกลม: ชิ้นแรกกับชิ้นสุดท้ายติดกัน", "Circle: first and last slices are adjacent");
    } else if (item.type === "cases") {
      text = t("ลองตัดชิ้นแรกและชิ้นสุดท้ายแยกกัน", "Try excluding the first and last slices in separate cases");
    } else if (item.type === "recurrence") {
      text = t("DP: dp[i][k] = max(skip, take)", "DP: dp[i][k] = max(skip, take)");
    } else if (item.type === "row") {
      const k = Math.min(item.rowIndex, item.n);
      const value = item.dp[item.rowIndex][k];
      text = t(
        `กรณี ${item.activeCase.id === "excludeFirst" ? 1 : 2} แถว ${item.rowIndex} · dp[${item.rowIndex}][${k}] = ${formatScore(value)}`,
        `Case ${item.activeCase.id === "excludeFirst" ? 1 : 2}, row ${item.rowIndex} · dp[${item.rowIndex}][${k}] = ${formatScore(value)}`,
      );
    } else if (item.type === "compare") {
      text = t(`เทียบผลทั้งสองกรณี ได้ ${item.best.max}`, `Compare both cases → ${item.best.max}`);
    } else if (item.type === "backtrack") {
      text = item.decision.action === "take"
        ? t(`ย้อนกลับ: เลือกชิ้นที่ ${item.decision.index + 1} ในรายการ`, `Backtrack: take linear slice ${item.decision.index + 1}`)
        : t(`ย้อนกลับ: ข้ามชิ้นที่ ${item.decision.index + 1} ในรายการ`, `Backtrack: skip linear slice ${item.decision.index + 1}`);
    } else if (item.type === "reconstruction") {
      text = t(
        `backtrack: เลือก ${item.best.chosen.map((item2) => item2.value).join(", ")}`,
        `backtrack: chose ${item.best.chosen.map((item2) => item2.value).join(", ")}`,
      );
    } else if (item.type === "done") {
      text = t(
        `สรุป: max ${item.max} · ชิ้น ${item.best.chosen.map((item2) => item2.index + 1).join(", ")}`,
        `summary: max ${item.max} · slices ${item.best.chosen.map((item2) => item2.index + 1).join(", ")}`,
      );
    }
    li.append(document.createTextNode(text));
    return li;
  });
  log.replaceChildren(...rows);
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("พิซซ่า 3n ชิ้น", "Pizza With 3n Slices"),
    description: t(
      "เดินแยกพิซซ่าวงกลมเป็น 2 กรณีเชิงเส้น แล้วใช้ DP หาผลรวมสูงสุดและ backtrack หาชิ้นที่เลือก",
      "Split the circular pizza into two linear cases, run a DP for exactly n picks, then backtrack to the best slices.",
    ),
  });

  let maxN = LIMITS.maxN;
  let board = createExample();
  let steps = buildSteps(board.slices);
  let stepIndex = 0;
  let autoPlaying = false;
  let autoTimer = null;

  const pizza = document.createElementNS(SVG_NS, "svg");
  pizza.setAttribute("class", "pz-pizza");
  pizza.setAttribute("viewBox", "0 0 320 320");
  pizza.setAttribute("role", "img");

  const pizzaCard = element("section", "pz-card");
  const pizzaHead = element("div", "pz-card-head");
  const pizzaTitle = element("p", "pz-card-title", t("พิซซ่า", "Pizza"));
  const pizzaMeta = element("span", "pz-card-meta", "");
  pizzaHead.append(pizzaTitle, pizzaMeta);
  const pizzaWrap = element("div", "pz-pizza-wrap");
  pizzaWrap.append(pizza);
  const pizzaLegend = element("div", "pz-legend");
  pizzaLegend.append(
    legendItem("is-neutral", t("ชิ้นปกติ", "Other slice")),
    legendItem("is-excluded", t("ตัดออก", "Excluded")),
    legendItem("is-chosen", t("เลือก", "Chosen")),
    legendItem("is-current", t("กำลังพิจารณา", "Considering")),
  );
  const casesHost = element("div", "pz-cases");
  pizzaCard.append(pizzaHead, pizzaWrap, pizzaLegend, casesHost);

  const stepCard = element("section", "pz-step-card");
  const stepKicker = element("p", "pz-kicker");
  const stepTitle = element("h3", "");
  const stepBody = element("p", "pz-body");
  const stepMath = element("p", "pz-math");
  const choiceDetails = element("div", "pz-choice-details");
  const resultChips = element("div", "pz-result-chips");
  resultChips.hidden = true;
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath, choiceDetails, resultChips);

  const tableCard = element("section", "pz-card pz-table-card");
  const tableHead = element("div", "pz-card-head");
  const tableTitle = element("p", "pz-card-title", t("ตาราง DP", "DP table"));
  const tableMeta = element("span", "pz-card-meta", "");
  tableHead.append(tableTitle, tableMeta);
  const tableLinear = element("div", "pz-linear");
  const tableWrap = element("div", "pz-table-wrap");
  const table = document.createElement("table");
  table.className = "pz-dp-table";
  tableWrap.append(table);
  tableCard.append(tableHead, tableLinear, tableWrap);

  const statsRow = element("div", "stat-row pz-stats");
  const log = element("ol", "pz-log");
  log.setAttribute("aria-label", t("ลำดับขั้นที่ผ่านมา", "Steps so far"));
  const logCard = element("section", "pz-card pz-log-card");
  const logHead = element("div", "pz-card-head");
  logHead.append(
    element("p", "pz-card-title", t("ลำดับขั้น", "Step log")),
    element("span", "pz-card-meta", t("เฉพาะขั้นที่ผ่านมา", "Only steps so far")),
  );
  logCard.append(logHead, log);
  const details = element("div", "pz-details");
  details.append(statsRow, logCard);

  const stage = element("div", "pz-stage");
  stage.append(pizzaCard, stepCard);
  shell.board.append(stage, tableCard, details);

  const answer = answerPanel(shell, {
    title: t("ค่าสูงสุดของผลรวม", "Maximum total"),
    label: t("ใส่ผลรวมที่มากที่สุดจาก n ชิ้น", "Enter the maximum total of n chosen slices"),
    placeholder: t("เช่น 10", "e.g. 10"),
    validate(raw) {
      const expected = steps.at(-1).best.max;
      const result = parseSingleAnswer(raw, expected);
      if (result.ok) {
        return {
          ok: true,
          message: t(`ถูกต้อง! ค่าสูงสุดคือ ${expected}`, `Correct! The maximum is ${expected}.`),
        };
      }
      if (stepIndex === steps.length - 1) {
        if (result.code === "empty") {
          return { ok: false, message: t("ใส่ผลรวมที่ต้องการก่อน", "Enter the maximum total first.") };
        }
        if (result.code === "notInteger") {
          return { ok: false, message: t("ใช้เฉพาะจำนวนเต็มเท่านั้น", "Use whole numbers only.") };
        }
        return {
          ok: false,
          message: t(`ยังไม่ถูก ค่าสูงสุดคือ ${expected}`, `Not yet. The maximum is ${expected}.`),
        };
      }
      return {
        ok: false,
        message: t("ยังไม่ตรงกับคำตอบ ลองเดินขั้นต่อ", "Not matching yet. Keep stepping to observe."),
      };
    },
  });

  answer.panel.append(element("p", "module-side-description", t(
    "ใส่ผลรวมที่มากที่สุดจาก n ชิ้นที่เลือก (จำนวนเต็มหนึ่งค่า)",
    "Enter the maximum total of the n chosen slices (a single integer).",
  )));

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("ขอบเขตค่า n", "n limit"),
  );
  const nField = labelledInput(
    t(`n สูงสุด (${LIMITS.minN}–${LIMITS.maxN})`, `Maximum n (${LIMITS.minN}–${LIMITS.maxN})`),
    { type: "number", value: maxN, min: LIMITS.minN, max: LIMITS.maxN, step: 1 },
  );
  const settingsHint = element("p", "module-side-description setting-range", t(
    "ค่านี้เป็นขอบเขตบนของ n กระดานใหม่จะสุ่ม n ระหว่าง 1 กับค่าที่เลือก",
    "This is the upper bound for n; a new board picks n between 1 and the chosen maximum.",
  ));
  const settingsApply = actionButton(
    t("ใช้ค่าและสร้างกระดานใหม่", "Apply and create a new board"),
    applySettings,
    "button-outline",
  );
  settings.append(nField.label, settingsHint, settingsApply);

  const ideaList = element("ol", "pz-idea-list");
  ideaList.append(
    element("li", "", t(
      "พิซซ่าวงกลม: ตัดชิ้นแรกหรือชิ้นสุดท้ายออก เพื่อทำให้เป็นเส้นตรง",
      "Circular pizza: drop the first or last slice to make it a line",
    )),
    element("li", "", t(
      "DP: dp[i][k] = max(ไม่เลือกชิ้น i, เลือกชิ้น i + dp[i-2][k-1])",
      "DP: dp[i][k] = max(skip slice i, take slice i + dp[i-2][k-1])",
    )),
    element("li", "", t(
      "Backtrack จาก dp[m][n] เพื่อหาว่าชิ้นไหนถูกเลือก",
      "Backtrack from dp[m][n] to find which slices were chosen",
    )),
  );
  sidePanel(
    shell.sidebar,
    t("หลักการ", "The idea"),
    t("วิธีคิด Pizza With 3n Slices", "How to solve Pizza With 3n Slices"),
    t(
      "แยกเป็น 2 กรณีเชิงเส้น แล้วใช้ DP นับจำนวนชิ้นที่เลือก ตามด้วย backtracking เพื่อฟื้นชุดที่ดีที่สุด",
      "Split into two linear cases, run a DP over the number of picks, then backtrack to recover the best set.",
    ),
  ).append(ideaList);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), jumpToResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  previousButton.dataset.action = "previous";
  nextButton.dataset.action = "next";
  autoButton.dataset.action = "auto";
  resultButton.dataset.action = "result";
  restartButton.dataset.action = "restart";
  randomButton.dataset.action = "randomize";
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  render();

  function loadBoard() {
    board = generateBoard({ maxN, rng: createRng(newSeed()) });
    steps = buildSteps(board.slices);
    stepIndex = 0;
  }

  function stopAuto() {
    if (autoTimer !== null) {
      clearInterval(autoTimer);
      autoTimer = null;
    }
    autoPlaying = false;
  }

  function startAuto() {
    if (stepIndex >= steps.length - 1) return;
    autoPlaying = true;
    autoTimer = setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      if (!answer.isSolved()) answer.reset();
      render();
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
      }
    }, 1500);
  }

  function toggleAuto() {
    if (autoPlaying) {
      stopAuto();
      render();
      return;
    }
    startAuto();
    render();
  }

  function showStep(index) {
    stepIndex = index;
    if (!answer.isSolved()) answer.reset();
    render();
  }

  function nextStep() {
    stopAuto();
    if (stepIndex < steps.length - 1) showStep(stepIndex + 1);
  }

  function previousStep() {
    stopAuto();
    if (stepIndex > 0) showStep(stepIndex - 1);
  }

  function jumpToResult() {
    stopAuto();
    if (stepIndex === steps.length - 1) return;
    showStep(steps.length - 1);
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    if (!answer.isSolved()) answer.reset();
    render();
    setStatus(shell, t(
      "เริ่มใหม่บนกระดานเดิม กดขั้นถัดไป",
      "Restarted the same pizza; press Next step.",
    ));
  }

  function randomize() {
    stopAuto();
    loadBoard();
    answer.reset();
    clearFeedback(shell);
    render();
    setStatus(shell, t(
      "สร้างกระดานใหม่ สุ่ม n และค่า",
      "Created a new pizza with a new n and values.",
    ), "success");
  }

  function applySettings() {
    const nextMaxN = nField.input.valueAsNumber;
    const valid = Number.isInteger(nextMaxN) && nextMaxN >= LIMITS.minN && nextMaxN <= LIMITS.maxN;
    nField.input.setCustomValidity(
      valid
        ? ""
        : t(
            `ใส่จำนวนเต็มตั้งแต่ ${LIMITS.minN} ถึง ${LIMITS.maxN}`,
            `Enter a whole number from ${LIMITS.minN} to ${LIMITS.maxN}.`,
          ),
    );
    if (!valid) {
      setStatus(shell, t(
        `กรุณาใส่จำนวนเต็มตั้งแต่ ${LIMITS.minN} ถึง ${LIMITS.maxN}`,
        `Enter a whole number from ${LIMITS.minN} to ${LIMITS.maxN}.`,
      ), "error");
      return;
    }
    maxN = nextMaxN;
    stopAuto();
    loadBoard();
    answer.reset();
    clearFeedback(shell);
    render();
    setStatus(shell, t(
      "ใช้ขอบเขตใหม่และสร้างกระดานแล้ว",
      "Applied the new n limit and created a new pizza.",
    ), "success");
  }

  function render() {
    const step = steps[stepIndex];
    const total = steps.length;
    const caseLabel = (id) => id === "excludeFirst"
      ? t("ตัดชิ้น 1", "exclude slice 1")
      : t(`ตัดชิ้น ${step.slices.length}`, `exclude slice ${step.slices.length}`);
    const bestCaseLabel = caseLabel(step.best.id);
    const showCase = ["compare", "backtrack", "reconstruction", "done"].includes(step.type);
    const showChosen = step.type === "reconstruction" || step.type === "done";

    pizza.setAttribute(
      "aria-label",
      t(
        `พิซซ่า ${step.slices.length} ชิ้น เลือก ${step.n} ชิ้น`,
        `Pizza with ${step.slices.length} slices, choose ${step.n}`,
      ),
    );
    pizza.replaceChildren(buildPizzaContent(step));
    pizzaMeta.textContent = `${step.slices.length} ชิ้น · n = ${step.n}${showCase ? ` · ${bestCaseLabel}` : ""}`;
    casesHost.hidden = ["intro", "constraint"].includes(step.type);
    renderCases(step, casesHost);

    stepKicker.textContent = step.type === "intro"
      ? t("เริ่มต้น", "Start")
      : t(`ขั้น ${stepIndex + 1} จาก ${total}`, `Step ${stepIndex + 1} of ${total}`);
    choiceDetails.replaceChildren();

    if (step.type === "intro") {
      stepTitle.textContent = t("พิซซ่าวงกลม 3n ชิ้น", "Circular pizza with 3n slices");
      stepBody.textContent = t(
        "มีชิ้นทั้งหมด 3n ชิ้นเรียงเป็นวงกลม ต้องเลือกพอดี n ชิ้น และไม่เลือกชิ้นที่ติดกัน รวมถึงชิ้นแรกกับชิ้นสุดท้าย เป้าหมายคือผลรวมของชิ้นที่เลือกสูงสุด",
        "There are 3n slices in a circle. Choose exactly n slices, no two adjacent, including the first and last. Maximize the total.",
      );
      stepMath.textContent = t(
        "slices.length = 3n · เลือก n ชิ้น · ไม่ตรงกันแบบวงกลม",
        "slices.length = 3n · choose n slices · no adjacent circular pairs",
      );
    } else if (step.type === "constraint") {
      stepTitle.textContent = t("ชิ้นแรกกับชิ้นสุดท้ายติดกัน", "First and last slices are adjacent");
      stepBody.textContent = t(
        "พิซซ่าเป็นวงกลม ชิ้นแรกและชิ้นสุดท้ายอยู่ติดกันด้วย ดังนั้นการเลือกทั้งสองชิ้นไม่ถูกต้อง แม้ในรายการเส้นจะดูไม่ติดกัน",
        "The pizza is a circle, so the first and last slices are adjacent too; selecting both is invalid even though they look separate in a list.",
      );
      stepMath.textContent = t(
        "คู่ที่ติดกันรวม (0,1) … (3n-2,3n-1) และ (3n-1,0)",
        "Adjacent pairs include (0,1) … (3n-2,3n-1) and (3n-1,0)",
      );
    } else if (step.type === "cases") {
      stepTitle.textContent = t("แยกเป็น 2 กรณีเชิงเส้น", "Split into two linear cases");
      stepBody.textContent = t(
        "ชิ้นแรกกับชิ้นสุดท้ายติดกัน จึงมีอย่างน้อยหนึ่งชิ้นที่ไม่ได้เลือก ลองตัดชิ้นแรกออกแล้วหาคำตอบ จากนั้นลองตัดชิ้นสุดท้ายออกแล้วหาอีกครั้ง",
        "The first and last slices touch, so at least one must be left out. Solve once with the first slice excluded and once with the last slice excluded.",
      );
      stepMath.textContent = t(
        "กรณี 1 ตัดชิ้นแรก · กรณี 2 ตัดชิ้นสุดท้าย",
        "Case 1 excludes the first slice. Case 2 excludes the last.",
      );
    } else if (step.type === "recurrence") {
      stepTitle.textContent = t("DP สำหรับกรณีเชิงเส้น", "DP for the linear case");
      stepBody.textContent = t(
        "dp[i][k] คือผลรวมสูงสุดเมื่อเลือกให้ครบ k ชิ้นจาก i ชิ้นแรก ถ้าข้ามชิ้นปัจจุบัน ใช้คำตอบจาก i−1 ชิ้น ถ้าเลือกชิ้นนี้ ต้องข้ามชิ้นก่อนหน้าด้วย จึงเหลือเลือกอีก k−1 ชิ้นจาก i−2 ชิ้น",
        "dp[i][k] is the best sum when choosing exactly k of the first i slices. Skipping uses the first i−1 slices. Taking adds this slice and leaves k−1 picks among the first i−2 slices.",
      );
      stepMath.textContent = t(
        "dp[i][k] = max(dp[i−1][k], a[i−1] + dp[i−2][k−1])\nเริ่มที่ dp[0][0] = 0 และ dp[i][0] = 0 ช่องที่เลือกครบไม่ได้แสดงเป็น —",
        "dp[i][k] = max(dp[i−1][k], a[i−1] + dp[i−2][k−1])\nStart with dp[0][0] = 0 and dp[i][0] = 0. A dash means the required picks are impossible.",
      );
    } else if (step.type === "row") {
      const i = step.rowIndex;
      const a = step.linear;
      const dp = step.dp;
      const active = step.activeCase;
      const original = active.id === "excludeFirst" ? i : i - 1;
      const caseNumber = active.id === "excludeFirst" ? 1 : 2;
      stepTitle.textContent = t(`กรณี ${caseNumber} · พิจารณาชิ้นที่ ${i}`, `Case ${caseNumber} · consider slice ${i}`);
      stepBody.textContent = t(
        `ชิ้นนี้มีค่า ${a[i - 1]} เป็นชิ้นที่ ${original + 1} ของพิซซ่าเดิม ลองข้ามหรือเลือก แล้วเก็บผลรวมที่มากกว่าในแต่ละค่า k`,
        `This slice has value ${a[i - 1]} and was slice ${original + 1} on the pizza. For each k, compare skipping and taking it.`,
      );
      stepMath.textContent = "dp[i][k] = max(skip, take)";
      for (let k = 1; k <= Math.min(i, step.n); k += 1) {
        renderChoice(choiceDetails, a, dp, i, k);
      }
    } else if (step.type === "compare") {
      stepTitle.textContent = t("เทียบผลเมื่อเลือกครบ n ชิ้น", "Compare the totals for exactly n slices");
      stepBody.textContent = step.cases[0].max === step.cases[1].max
        ? t("ทั้งสองกรณีได้ผลรวมเท่ากัน ใช้กรณีตัดชิ้นแรกเพื่อย้อนหาชิ้นที่เลือกต่อ",
            "Both cases give the same total. Use the first case to recover the selected slices.")
        : t(`กรณีตัดชิ้นแรกได้ ${step.cases[0].max} และกรณีตัดชิ้นสุดท้ายได้ ${step.cases[1].max} เลือกกรณีที่มีผลรวมสูงกว่า`,
            `Excluding the first slice gives ${step.cases[0].max}. Excluding the last gives ${step.cases[1].max}. Keep the larger total.`);
      stepMath.textContent = `max(${step.cases[0].max}, ${step.cases[1].max}) = ${step.best.max}`;
    } else if (step.type === "backtrack") {
      const { from, to, action, index } = step.decision;
      const choice = choicesAt(step.best.linear, step.best.dp, from.i, from.k);
      const original = step.best.id === "excludeFirst" ? index + 1 : index;
      stepTitle.textContent = action === "take"
        ? t(`ย้อนกลับแล้วเลือกชิ้นที่ ${original + 1}`, `Backtrack and take slice ${original + 1}`)
        : t(`ย้อนกลับแล้วข้ามชิ้นที่ ${original + 1}`, `Backtrack and skip slice ${original + 1}`);
      stepBody.textContent = action === "take"
        ? t("ค่าจากการเลือกตรงกับค่าที่เก็บไว้ จึงเลือกชิ้นนี้ แล้วย้อนข้ามชิ้นก่อนหน้าที่ติดกัน",
            "Taking this slice matches the stored maximum. Take it and move back past its neighbor.")
        : t("การข้ามชิ้นนี้ให้ค่าที่เก็บไว้ จึงย้อนกลับไปดูชิ้นก่อนหน้าโดยยังต้องเลือกอีกเท่าเดิม",
            "Skipping this slice gives the stored maximum. Move back one slice with the same number of picks left.");
      stepMath.textContent = t(
        `dp[${from.i}][${from.k}] = ${formatScore(choice.value)} → dp[${to.i}][${to.k}]`,
        `dp[${from.i}][${from.k}] = ${formatScore(choice.value)} → dp[${to.i}][${to.k}]`,
      );
      renderChoice(choiceDetails, step.best.linear, step.best.dp, from.i, from.k);
    } else if (step.type === "reconstruction") {
      const chosenText = step.best.chosen
        .map((item) => t(`ชิ้น ${item.index + 1} (ค่า ${item.value})`, `slice ${item.index + 1} (value ${item.value})`))
        .join(", ");
      stepTitle.textContent = t("กลับตามเส้นทางที่ดีที่สุด", "Backtrack the optimal path");
      stepBody.textContent = t(
        `เมื่อเลือกครบ n ชิ้นแล้ว ได้ ${chosenText} ผลรวม ${step.best.max}`,
        `All n slices have been selected. The choices are ${chosenText}, totaling ${step.best.max}.`,
      );
      stepMath.textContent = t(
        `ผลรวม = ${step.best.chosen.map((item) => item.value).join(" + ")} = ${step.best.max}`,
        `Sum = ${step.best.chosen.map((item) => item.value).join(" + ")} = ${step.best.max}`,
      );
    } else {
      const chosenText = step.best.chosen
        .map((item) => t(`ชิ้น ${item.index + 1} (ค่า ${item.value})`, `slice ${item.index + 1} (value ${item.value})`))
        .join(", ");
      stepTitle.textContent = t(`สรุป: ผลรวมสูงสุด ${step.best.max}`, `Summary: maximum ${step.best.max}`);
      stepBody.textContent = t(
        `เลือกชิ้น ${chosenText} ได้ผลรวม ${step.best.max}; นี่คือคำตอบของปัญหา`,
        `Choosing ${chosenText} gives ${step.best.max}; this is the answer.`,
      );
      stepMath.textContent = t(`max sum = ${step.best.max}`, `max sum = ${step.best.max}`);
    }

    if (showChosen) {
      resultChips.hidden = false;
      const chips = step.best.chosen.map((item) => {
        const chipItem = element("span", "pz-result-chip");
        chipItem.append(element("strong", "", String(item.value)));
        chipItem.append(element("small", "", t(`ชิ้น ${item.index + 1}`, `slice ${item.index + 1}`)));
        return chipItem;
      });
      const maxChip = element("span", "pz-result-chip is-max");
      maxChip.append(element("strong", "", String(step.best.max)));
      maxChip.append(element("small", "", t("ผลรวมสูงสุด", "max sum")));
      resultChips.replaceChildren(...chips, maxChip);
    } else {
      resultChips.hidden = true;
      resultChips.replaceChildren();
    }

    const tableCase = step.activeCase ?? step.best;
    tableCard.hidden = ["intro", "constraint", "cases", "recurrence"].includes(step.type);
    tableMeta.textContent = `${caseLabel(tableCase.id)} · n=${step.n}`;
    tableLinear.replaceChildren(
      element("span", "pz-linear-label", `a = [${tableCase.linear.join(", ")}]`),
      element("span", "pz-linear-note", t(
        `ตัดชิ้น ${tableCase.excludedIndex + 1} (ค่า ${tableCase.excludedValue})`,
        `excluded slice ${tableCase.excludedIndex + 1} (value ${tableCase.excludedValue})`,
      )),
    );
    renderTable(step, table);

    statsRow.replaceChildren(
      chip(t("n ชิ้นที่เลือก", "Picks"), String(step.n)),
      chip(t("จำนวนชิ้น", "Slices"), String(step.slices.length)),
      chip(t("กรณีทดสอบ", "Test case"), step.activeCase ? caseLabel(step.activeCase.id) : showCase ? bestCaseLabel : "—"),
      chip(t("ค่าสูงสุด", "Max"), showCase ? String(step.best.max) : "—"),
      chip(t("เลือกแล้ว", "Chosen"), showChosen ? String(step.best.chosen.length) : "—"),
    );
    renderLog(step, steps, stepIndex, log);

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = stepIndex === total - 1;
    resultButton.disabled = stepIndex === total - 1;
    autoButton.textContent = autoPlaying
      ? t("หยุดอัตโนมัติ", "Stop auto")
      : t("เล่นอัตโนมัติ", "Auto play");

    if (step.type === "intro") {
      setStatus(shell, t("เริ่มจากพิซซ่านี้ กดขั้นถัดไปเพื่อเริ่ม", "Start from this pizza; press Next step to begin."));
    } else if (step.type === "done") {
      setStatus(shell, t("เดินครบทุกขั้นแล้ว ตรวจคำตอบได้", "All steps are done; check your answer."), "success");
    } else {
      setStatus(shell, t(`ขั้น ${stepIndex + 1} จาก ${total}`, `Step ${stepIndex + 1} of ${total}`));
    }
  }
}
