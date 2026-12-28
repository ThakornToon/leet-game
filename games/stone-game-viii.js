import {
  DEFAULT_VALUES,
  LIMITS,
  buildSteps,
  generateRandomProblem,
  parseIntegerAnswer,
} from "./stone-game-viii-core.js?v=1";
import {
  actionButton,
  answerPanel,
  comparePanel,
  createGameShell,
  element,
  labelledInput,
  setStatus,
  settingsPanel,
  showFeedback,
  clearFeedback,
  sidePanel,
  t,
} from "./shared.js?v=230";

const AUTO_DELAY_MS = 900;

function statBox(label, value, accent = false) {
  const item = element("div", `sgviii-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "sgviii-stat-label", label), element("strong", "sgviii-stat-value", String(value)));
  return item;
}

function chip(index, value, state, badge = "", label = "") {
  const classes = ["sgviii-chip", `is-${state}`];
  if (badge) classes.push("has-badge");
  const node = element("div", classes.join(" "));
  node.append(
    element("span", "sgviii-chip-index", `#${index}`),
    element("strong", "sgviii-chip-value", value === null || value === undefined ? "—" : String(value)),
  );
  if (badge) node.append(element("span", "sgviii-chip-badge", badge));
  if (label) {
    node.title = label;
    node.setAttribute("aria-label", label);
  }
  return node;
}

function legendItem(state, label) {
  const item = element("span", `sgviii-legend-item is-${state}`);
  item.append(element("span", "sgviii-legend-swatch"), element("span", "sgviii-legend-label", label));
  return item;
}

function resultItem(label, value, accent = false) {
  const item = element("div", `sgviii-result-item${accent ? " is-accent" : ""}`);
  item.append(element("span", "sgviii-result-label", label), element("strong", "sgviii-result-value", String(value)));
  return item;
}

function playMovesText(stepList, n) {
  const cut = t("ตัด i=", "cut i=");
  const base = t("ฐาน i=", "base i=");
  const moves = stepList
    .filter((step) => step.kind === "dp" && (step.choice === "take" || step.choice === "base"))
    .map((step) => step.i)
    .sort((a, b) => a - b);
  return moves.map((i) => (i === n - 1 ? `${base}${i}` : `${cut}${i}`)).join(" → ");
}

function candidateRow(label, detail, { best = false, tied = false, badge = "" } = {}) {
  const classes = ["sgviii-candidate"];
  if (best) classes.push("is-best");
  if (tied) classes.push("is-tied");
  const row = element("div", classes.join(" "));
  const head = element("div", "sgviii-candidate-head");
  head.append(element("strong", "", label));
  if (badge) head.append(element("span", "sgviii-candidate-badge", badge));
  row.append(head, element("p", "sgviii-candidate-detail", detail));
  return row;
}

function note(text) {
  return element("div", "sgviii-candidate is-note", text);
}

function stoneProps(step, index) {
  if (step.kind === "intro" || step.kind === "done") return { state: "all", badge: "" };
  if (index > step.i) return { state: "future", badge: t("ยังไม่ตัด", "not cut") };
  if (index === step.i) return { state: "current", badge: t(`ตัดที่ i=${step.i}`, `cut i=${step.i}`) };
  return { state: "cut", badge: t("ในช่วงตัด", "in cut") };
}

function prefixProps(step, index) {
  if (step.kind === "intro" || step.kind === "done") return { state: "all", badge: "" };
  if (index > step.i) return { state: "future", badge: t("ยังไม่ตัด", "not cut") };
  if (index === step.i) return { state: "current", badge: t(`i=${step.i}`, `i=${step.i}`) };
  return { state: "cut", badge: t("ในช่วงตัด", "in cut") };
}

function dpProps(step, index) {
  if (index === 0) return { state: "unused", badge: "" };
  if (step.kind === "intro") return { state: "pending", badge: "" };
  if (step.kind === "done") {
    if (index === 1) return { state: "answer", badge: t("คำตอบ", "answer") };
    return { state: "computed", badge: "" };
  }
  if (index === step.i) return { state: "current", badge: t("กำลังคำนวณ", "now") };
  if (index === step.i + 1) return { state: "used", badge: t("ใช้งาน", "used") };
  if (index > step.i) return { state: "computed", badge: "" };
  return { state: "pending", badge: "" };
}

function dpLabel(step, index) {
  const value = step.dp[index];
  const state =
    index === 0
      ? t("ไม่ใช้", "unused")
      : step.kind === "intro"
        ? t("รอคำนวณ", "pending")
        : step.kind === "done"
          ? index === 1
            ? t("คำตอบ", "answer")
            : t("คำนวณแล้ว", "computed")
          : index === step.i
            ? t("กำลังคำนวณ", "current")
            : index === step.i + 1
              ? t("ใช้ในการคำนวณ", "used")
              : index > step.i
                ? t("คำนวณแล้ว", "computed")
                : t("รอคำนวณ", "pending");
  return t(
    `dp[${index}] = ${value === null || value === undefined ? "—" : value} (${state})`,
    `dp[${index}] = ${value === null || value === undefined ? "—" : value} (${state})`,
  );
}

function rowLegend(kind) {
  if (kind === "stones" || kind === "prefix") {
    return [
      legendItem("cut", t("ช่วงตัด 0..i", "cut range 0..i")),
      legendItem("current", t("จุดตัด i", "cut index i")),
      legendItem("future", t("ยังไม่ตัด >i", "not cut >i")),
      legendItem("all", t("ทุกหิน / intro-done", "all stones / intro-done")),
    ];
  }
  return [
    legendItem("current", t("dp[i] กำลังคำนวณ", "dp[i] current")),
    legendItem("used", t("dp[i+1] ใช้งาน", "dp[i+1] used")),
    legendItem("computed", t("dp ที่คำนวณแล้ว", "computed dp")),
    legendItem("pending", t("dp ที่รอ", "pending dp")),
    legendItem("answer", t("คำตอบ dp[1]", "answer dp[1]")),
  ];
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Stone Game VIII", "Stone Game VIII"),
    description: t(
      "Alice กับ Bob ผลัดกันหยิบ prefix หินซ้ายที่มีอย่างน้อย 2 ก้อน เข้าผลรวมใส่คะแนน แล้วแทนด้วยหินก้อนใหม่บนซ้าย; เกมจบเมื่อเหลือหินก้อนเดียว จงหาผลต่าง Alice − Bob เมื่อทั้งคู่เลือกแบบ optimal",
      "Alice and Bob each take a prefix of at least two left stones, score its sum, and replace it with one stone of that sum on the left; the game ends with one stone. Return Alice's score minus Bob's under optimal play.",
    ),
  });

  let values = [...DEFAULT_VALUES];
  let maxN = LIMITS.defaultMaxN;
  let maxAbs = LIMITS.defaultMaxAbs;
  let built = buildSteps({ n: values.length, values });
  let steps = built.steps;
  let stepIndex = 0;
  let autoTimer = null;
  let correct = false;

  const progressTrack = element("div", "sgviii-progress-track");
  progressTrack.setAttribute("role", "progressbar");
  progressTrack.setAttribute("aria-label", t("ความคืบหน้าของขั้นตอน", "Walkthrough progress"));
  const progressFill = element("span", "sgviii-progress-fill");
  progressTrack.append(progressFill);

  const statsRow = element("div", "sgviii-stats");

  const stonesPanel = element("section", "sgviii-panel");
  const stonesTitle = element("p", "sgviii-panel-title", t("แถวหิน / Stones", "Stones row"));
  const stonesScroll = element("div", "sgviii-row-scroll");
  const stonesChips = element("div", "sgviii-chips");
  const stonesLegend = element("div", "sgviii-legend");
  const stonesSummary = element("p", "sgviii-summary");
  stonesScroll.append(stonesChips);
  stonesPanel.append(stonesTitle, stonesScroll, stonesLegend, stonesSummary);

  const prefixPanel = element("section", "sgviii-panel");
  const prefixTitle = element("p", "sgviii-panel-title", t("ผลรวม prefix / Prefix sums", "Prefix sums"));
  const prefixScroll = element("div", "sgviii-row-scroll");
  const prefixChips = element("div", "sgviii-chips");
  const prefixLegend = element("div", "sgviii-legend");
  const prefixSummary = element("p", "sgviii-summary");
  prefixScroll.append(prefixChips);
  prefixPanel.append(prefixTitle, prefixScroll, prefixLegend, prefixSummary);

  const dpPanel = element("section", "sgviii-panel");
  const dpTitle = element("p", "sgviii-panel-title", t("แถบ dp / dp row", "dp row"));
  const dpScroll = element("div", "sgviii-row-scroll");
  const dpChips = element("div", "sgviii-chips");
  const dpLegend = element("div", "sgviii-legend");
  const dpSummary = element("p", "sgviii-summary");
  dpScroll.append(dpChips);
  dpPanel.append(dpTitle, dpScroll, dpLegend, dpSummary);

  const stepCard = element("section", "sgviii-step-card");
  const stepHead = element("div", "sgviii-step-head");
  const stepKicker = element("span", "sgviii-kicker");
  const stepCounter = element("span", "sgviii-step-counter");
  stepHead.append(stepKicker, stepCounter);
  const stepTitle = element("h3", "sgviii-step-title");
  const stepBody = element("p", "sgviii-step-body");
  const stepDetail = element("div", "sgviii-step-detail");
  const dpMeaning = element("div", "sgviii-dp-meaning");
  const dpMeaningTitle = element("p", "sgviii-dp-title");
  const dpFormula = element("p", "sgviii-dp-formula");
  const dpNote = element("p", "sgviii-dp-note");
  const stepCopy = element("div", "sgviii-step-copy");
  dpMeaning.append(dpMeaningTitle, dpFormula, dpNote);
  stepCopy.append(stepBody, stepDetail, dpMeaning);
  const setDetail = (pairs) => {
    stepDetail.replaceChildren(
      ...pairs.map(([th, en]) => element("p", "sgviii-step-detail-line", t(th, en))),
    );
  };
  const candidates = element("div", "sgviii-candidates");
  const stepMath = element("p", "sgviii-step-math");
  const resultBox = element("div", "sgviii-result");
  resultBox.hidden = true;
  stepCard.append(progressTrack, stepHead, stepTitle, stepCopy, candidates, stepMath, resultBox);

  const logSection = element("section", "sgviii-log-section");
  const logTitle = element("p", "sgviii-log-title", t("ลำดับขั้น / Steps", "Steps"));
  const logList = element("div", "sgviii-log");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, stonesPanel, prefixPanel, dpPanel, stepCard, logSection);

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

  sidePanel(
    shell.sidebar,
    t("แนวคิด", "Approach"),
    t("prefix sum + dp ย้อนกลับ", "Prefix sums + backward dp"),
    t(
      "ให้ prefix[i] = stones[0] + ... + stones[i] dp[i] คือผลต่างที่ดีที่สุดของคนถัดไปเมื่อจุดตัดถัดไปต้องอยู่ที่ i หรือหลังไป dp[n−1] = prefix[n−1] และ dp[i] = max(prefix[i] − dp[i+1], dp[i+1]) คำตอบคือ dp[1]",
      "Let prefix[i] be the sum through i. dp[i] is the best difference from the state where the next cut is at i or later. dp[n−1] = prefix[n−1], and dp[i] = max(prefix[i] − dp[i+1], dp[i+1]); the answer is dp[1].",
    ),
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("กำหนดเพดานจำนวนหินและค่าค่าสัมบูรณ์", "Set stone count and value ceilings"),
  );
  const maxNField = labelledInput(t(`เพดานจำนวนหิน (${LIMITS.minN}–${LIMITS.maxN})`, `Max stones (${LIMITS.minN}–${LIMITS.maxN})`), {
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
  const applyButton = actionButton(t("ใช้ค่าและสุ่มใหม่", "Apply and randomize"), applySettings, "button-outline");
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      `ค่าที่กรอกคือเพดาน (n: ${LIMITS.minN}–เพดาน, ค่า: −เพดาน–เพดาน) ปุ่ม “สุ่มพารามิเตอร์” ใช้เพดานเดิมจนกว่าจะเปลี่ยน`,
      `Values are ceilings (n: ${LIMITS.minN}–ceiling, values: −ceiling–ceiling). “Randomize parameters” keeps these ceilings until you change them.`,
    ),
  );
  const settingsStatus = element("p", "sgviii-settings-status", "");
  settingsStatus.setAttribute("role", "status");
  settingsStatus.setAttribute("aria-live", "polite");
  [maxNField.input, maxAbsField.input].forEach((input) => {
    input.addEventListener("input", () => input.setCustomValidity(""));
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        applySettings();
      }
    });
  });
  settings.append(maxNField.label, maxAbsField.label, settingsHint, applyButton, settingsStatus);

  const answerCheck = answerPanel(shell, {
    title: t("ผลต่าง Alice − Bob", "Score difference (Alice − Bob)"),
    label: t("ผลต่าง (จำนวนเต็ม อาจเป็นลบ)", "Difference (whole number, may be negative)"),
    placeholder: t("เช่น 5", "e.g. 5"),
    type: "number",
    min: -1000000,
    max: 1000000,
    step: 1,
    validate(raw) {
      const parsed = parseIntegerAnswer(raw);
      if (!parsed.ok) {
        const messages = {
          empty: t("ใส่ผลต่างเป็นจำนวนเต็มให้ถูกก่อน", "Enter a whole number first."),
          integer: t("ใช้เลขจำนวนเต็มเท่านั้น", "Use a whole number only."),
        };
        return { ok: false, message: messages[parsed.code] };
      }
      const answer = steps.at(-1).answer;
      if (parsed.value !== answer) {
        return {
          ok: false,
          message: t("ยังไม่ใช่ผลต่างที่ถูกต้อง ลองดูแถบ dp และการเทียบ take/skip อีกครั้ง", "Not the difference yet — check the dp row and the take/skip comparison."),
        };
      }
      correct = true;
      render();
      return {
        ok: true,
        message: t(`ผลต่างคือ ${answer} — ตอบถูกต้อง!`, `The difference is ${answer} — correct!`),
      };
    },
  });

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("dp ย้อนกลับ O(n)", "Backward dp in O(n)"),
    t(
      "เกมจำกัด n ที่ 8 และค่าสัมบูรณ์ที่ 20 เพื่อให้อ่านง่าย ข้อสอบจริงยอมรับ n ถึง 100000; นี่คือขีดจำกัดของเกม ไม่ใช่ข้อจำกัดของปัญหา",
      "The game caps n at 8 and absolute values at 20 for readability; the original problem allows n up to 100000. These are game limits, not problem constraints.",
    ),
    [
      [t("เวลา", "Time"), "O(n)", t("หนึ่งผันผวนย้อนกลับ", "one backward pass")],
      [t("หน่วยความจำ", "Space"), "O(n)", t("prefix และ dp", "prefix and dp")],
    ],
  );

  function updateSettingsStatus(customNote = "") {
    settingsStatus.textContent = customNote || t(
      `เพดานปัจจุบัน: n ≤ ${maxN} · ค่าสัมบูรณ์ ≤ ${maxAbs}`,
      `Current ceilings: n ≤ ${maxN} · absolute value ≤ ${maxAbs}`,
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
    const note = typeof customNote === "string" ? customNote : "";
    const next = generateRandomProblem(maxN, maxAbs, Math.random);
    values = next.values;
    built = buildSteps({ n: next.n, values });
    steps = built.steps;
    stepIndex = 0;
    correct = false;
    answerCheck.reset();
    updateSettingsStatus(note || t(
      `สุ่มใหม่แล้ว: n = ${values.length} (เพดาน n ≤ ${maxN}, ค่าสัมบูรณ์ ≤ ${maxAbs})`,
      `Randomized: n = ${values.length} (ceilings n ≤ ${maxN}, absolute value ≤ ${maxAbs})`,
    ));
    render();
  }

  function applySettings() {
    stopAuto();
    const rawN = maxNField.input.value.trim();
    const rawAbs = maxAbsField.input.value.trim();
    const nextMaxN = Number(rawN);
    const nextMaxAbs = Number(rawAbs);
    const validN = rawN !== "" && Number.isInteger(nextMaxN) && nextMaxN >= LIMITS.minN && nextMaxN <= LIMITS.maxN;
    const validAbs = rawAbs !== "" && Number.isInteger(nextMaxAbs) && nextMaxAbs >= LIMITS.minAbs && nextMaxAbs <= LIMITS.maxAbs;

    maxNField.input.setCustomValidity(
      validN ? "" : t(`ใส่จำนวนเต็ม ${LIMITS.minN}–${LIMITS.maxN}`, `Enter a whole number ${LIMITS.minN}–${LIMITS.maxN}.`),
    );
    maxAbsField.input.setCustomValidity(
      validAbs ? "" : t(`ใส่จำนวนเต็ม ${LIMITS.minAbs}–${LIMITS.maxAbs}`, `Enter a whole number ${LIMITS.minAbs}–${LIMITS.maxAbs}.`),
    );

    if (!maxNField.input.reportValidity() || !maxAbsField.input.reportValidity()) {
      settingsStatus.textContent = t(
        "ยังใช้กระดานเดิม เพราะค่าตั้งไม่ถูกช่วง (n และค่าสัมบูรณ์ต้องเป็นจำนวนเต็มในช่วงที่กำหนด)",
        "Keeping the current board because the settings are outside the allowed range.",
      );
      return;
    }

    maxN = nextMaxN;
    maxAbs = nextMaxAbs;
    randomize(t(
      `ใช้เพดานใหม่แล้ว: n ≤ ${maxN} · ค่าสัมบูรณ์ ≤ ${maxAbs}`,
      `Applied ceilings: n ≤ ${maxN} · absolute value ≤ ${maxAbs}`,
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
      statBox(t("จำนวนหิน", "Stones"), String(step.n)),
      statBox(t("ดัชนี i", "index i"), step.kind === "dp" ? String(step.i) : step.kind === "done" ? t("done", "done") : "—"),
      statBox(
        t("prefix[i]", "prefix[i]"),
        step.kind === "dp" ? String(step.prefix[step.i]) : step.kind === "done" ? String(step.prefix[step.n - 1]) : "—",
      ),
      statBox(
        t("dp[i+1]", "dp[i+1]"),
        step.kind === "dp" ? String(step.dpNext) : step.kind === "done" ? String(steps.at(-1).dp[1]) : "—",
        step.kind === "dp",
      ),
      statBox(
        t("take / skip", "take / skip"),
        step.kind === "dp"
          ? step.choice === "base"
            ? `${step.take} / —`
            : `${step.take} / ${step.skip}`
          : step.kind === "done"
            ? "—"
            : "—",
      ),
      statBox(
        t("dp[i]", "dp[i]"),
        step.kind === "dp"
          ? `dp[${step.i}] = ${step.dpValue}`
          : step.kind === "done"
            ? `dp[1] = ${step.answer}`
            : "—",
        step.kind === "done" || (step.kind === "dp" && step.choice !== "base"),
      ),
    );
  }

  function renderStones(step) {
    stonesChips.replaceChildren(
      ...step.values.map((value, index) => {
        const props = stoneProps(step, index);
        return chip(
          index,
          value,
          props.state,
          props.badge,
          t(`หิน #${index} = ${value} · ${props.badge || t("ทุกหิน", "all stones")}`, `Stone #${index} = ${value} · ${props.badge || "all stones"}`),
        );
      }),
    );
    stonesLegend.replaceChildren(...rowLegend("stones"));
    stonesSummary.textContent =
      step.kind === "intro"
        ? t(`หิน ${step.n} ก้อน · ผลรวมเริ่มต้น = ${step.values.reduce((sum, value) => sum + value, 0)}`, `${step.n} stones · initial sum = ${step.values.reduce((sum, value) => sum + value, 0)}`)
        : step.kind === "done"
          ? t(`ทุกหินถูกนำเข้าไปในคำนวณแล้ว · dp[1] = ${step.answer}`, `All stones are used in the computation · dp[1] = ${step.answer}`)
          : t(`ตัดที่ i=${step.i} ใช้หิน 0..${step.i} · prefix[${step.i}] = ${step.prefix[step.i]} · เหลือหิน ${step.i + 1}..${step.n - 1}`, `Cut at i=${step.i} uses stones 0..${step.i} · prefix[${step.i}] = ${step.prefix[step.i]} · remaining ${step.i + 1}..${step.n - 1}`);
  }

  function renderPrefix(step) {
    prefixChips.replaceChildren(
      ...step.prefix.map((value, index) => {
        const props = prefixProps(step, index);
        return chip(
          index,
          value,
          props.state,
          props.badge,
          t(`prefix[${index}] = ${value} · ${props.badge || t("ทุกจุด", "all points")}`, `prefix[${index}] = ${value} · ${props.badge || "all points"}`),
        );
      }),
    );
    prefixLegend.replaceChildren(...rowLegend("prefix"));
    prefixSummary.textContent =
      step.kind === "intro"
        ? t(`prefix[n−1] = ${step.prefix[step.n - 1]}`, `prefix[n−1] = ${step.prefix[step.n - 1]}`)
        : step.kind === "done"
          ? t(`prefix[n−1] = ${step.prefix[step.n - 1]}`, `prefix[n−1] = ${step.prefix[step.n - 1]}`)
          : t(`กำลังดู prefix[${step.i}] = ${step.prefix[step.i]} ซึ่งเป็นคะแนนถ้าตัดที่ i=${step.i}`, `Looking at prefix[${step.i}] = ${step.prefix[step.i]}, the score if cutting at i=${step.i}`);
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
          dpLabel(step, index),
        );
      }),
    );
    dpLegend.replaceChildren(...rowLegend("dp"));
    dpSummary.textContent =
      step.kind === "intro"
        ? t("ยังไม่มีค่า dp ที่คำนวณแล้ว · เริ่มจาก i=n−1 แล้วกลับมาที่ i=1", "No dp values yet · start at i=n−1 and move back to i=1")
        : step.kind === "done"
          ? t(`dp[1] = ${step.answer} คือผลต่าง Alice − Bob`, `dp[1] = ${step.answer} is the Alice − Bob difference`)
          : step.choice === "base"
            ? t(`กรณีฐาน: dp[${step.i}] = prefix[${step.i}] = ${step.dpValue} · ไม่มีทางเลือก`, `Base: dp[${step.i}] = prefix[${step.i}] = ${step.dpValue} · no choice`)
            : t(`take = ${step.take} · skip = ${step.skip} · dp[${step.i}] = ${step.dpValue} (${step.choice})`, `take = ${step.take} · skip = ${step.skip} · dp[${step.i}] = ${step.dpValue} (${step.choice})`);
  }

  function renderStepCard(step) {
    const total = steps.length;
    const pct = total > 1 ? ((stepIndex + 1) / total) * 100 : 100;
    progressFill.style.width = `${pct}%`;
    progressTrack.setAttribute("aria-valuemin", "1");
    progressTrack.setAttribute("aria-valuemax", String(total));
    progressTrack.setAttribute("aria-valuenow", String(stepIndex + 1));
    stepCounter.textContent = t(`ขั้นที่ ${stepIndex + 1} / ${total}`, `Step ${stepIndex + 1} / ${total}`);

    stepKicker.className = "sgviii-kicker";
    stepTitle.textContent = "";
    stepBody.textContent = "";
    stepDetail.replaceChildren();
    candidates.replaceChildren();
    stepMath.textContent = "";
    resultBox.hidden = true;
    resultBox.replaceChildren();

    if (step.kind === "intro") {
      stepKicker.className = "sgviii-kicker is-intro";
      stepKicker.textContent = t("เริ่มต้น", "Start");
      stepTitle.textContent = t(`หิน ${step.n} ก้อน: [${step.values.join(", ")}]`, `${step.n} stones: [${step.values.join(", ")}]`);
      stepBody.textContent = t(
        "แต่ละตาเลือก x>1 หินซ้าย เข้าผลรวมเป็นคะแนน แล้ววางหินก้อนใหม่บนซ้าย; เกมจบเมื่อเหลือหินก้อนเดียว ใช้ prefix ช่วยลดการคำนวณ แล้วคำนวณ dp จากหลังไปหน้า",
        "Each turn chooses x>1 left stones, scores their sum, and replaces them with one stone on the left; the game ends with one stone. Prefix sums simplify the scores; compute dp from the right back to the left.",
      );
      stepMath.textContent = `prefix[i] = sum(stones[0..i])\ndp[n−1] = prefix[n−1]\ndp[i] = max(prefix[i] − dp[i+1], dp[i+1])\nanswer = dp[1]`;
      candidates.append(note(t(
        "เริ่มจากกรณีฐาน i=n−1 ก่อน แล้วค่อย ๆ ย้อนกลับมาที่ i=1; dp[1] คือผลต่างที่ Alice ทำได้",
        "Start with the base i=n−1, then move back to i=1; dp[1] is Alice's optimal difference.",
      )));
      setDetail([
        [
          "แต่ละตาเลือก x>1 หินซ้าย (x จาก 2 ถึงจำนวนหินที่เหลือ) เข้าผลรวมเป็นคะแนน แล้ววางหินก้อนใหม่ค่าผลรวมบนซ้าย; เกมจบเมื่อเหลือหินก้อนเดียว; คำตอบคือ Alice − Bob (Alice เลือกให้ Alice−Bob มากที่สุด, Bob เลือกให้ Alice−Bob น้อยที่สุด).",
          "Each turn chooses x>1 left stones (x from 2 to the remaining count), scores their sum, and replaces them with one stone of that sum on the left; the game ends with one stone; the answer is Alice − Bob (Alice maximizes, Bob minimizes).",
        ],
        [
          "ถ้า n=2: เทิร์นแรกต้องหยิบทั้ง 2 ก้อน; คะแนน = prefix[1] = stones[0] + stones[1]; ไม่มีเทิร์นของ Bob; นี่คือกรณี special (ค่าเท่ากับ dp[1]).",
          "If n=2: the first turn must take both stones; the score is prefix[1] = stones[0] + stones[1]; Bob has no turn; this is the special case (equal to dp[1]).",
        ],
        [
          "prefix[i] = stones[0] + ... + stones[i]; dp[n] = 0 (ค่าเสมือน empty suffix ไม่มี index n; dp จริงขนาด n index 0..n−1); dp[n−1] = prefix[n−1] (ต้องหยิบทั้งหมด); dp[i] = max(prefix[i] − dp[i+1], dp[i+1]) สำหรับ i=n−2..1; คำตอบ = dp[1]; dp[0] มี index 0 แต่ไม่ถูกใช้ (เทิร์นแรกต้อง x>1).",
          "prefix[i] = stones[0] + ... + stones[i]; dp[n] = 0 (conceptual empty suffix; no index n; real dp size n, indices 0..n−1); dp[n−1] = prefix[n−1] (must take all); dp[i] = max(prefix[i] − dp[i+1], dp[i+1]) for i=n−2..1; answer = dp[1]; dp[0] has index 0 but is not used (the first turn requires x>1).",
        ],
      ]);
      return;
    }

    if (step.kind === "dp") {
      stepKicker.className = step.choice === "base" ? "sgviii-kicker is-base" : "sgviii-kicker is-step";
      stepKicker.textContent = step.choice === "base"
        ? t(`ฐาน · i=${step.i}`, `Base · i=${step.i}`)
        : t(`i=${step.i}`, `i=${step.i}`);
      stepTitle.textContent = step.choice === "base"
        ? t(`dp[${step.i}] = prefix[${step.i}] = ${step.dpValue}`, `dp[${step.i}] = prefix[${step.i}] = ${step.dpValue}`)
        : t(`dp[${step.i}] = ${step.dpValue}`, `dp[${step.i}] = ${step.dpValue}`);

      if (step.choice === "base") {
        stepBody.textContent = t(
          `จุดตัดสุดท้ายต้องใช้หินทั้งหมดที่เหลือ จึงไม่มีทางเลือก: dp[${step.i}] = prefix[${step.i}] = ${step.dpValue}`,
          `The last cut must use all remaining stones, so there is no choice: dp[${step.i}] = prefix[${step.i}] = ${step.dpValue}`,
        );
        stepMath.textContent = `dp[${step.i}] = prefix[${step.i}] = ${step.dpValue}`;
        candidates.append(note(t("กรณีฐาน: ไม่มี i+1 ให้เทียบ", "Base case: there is no i+1 to compare.")));
        setDetail([
          [
            `ที่ i=${step.i} (= n−1): เทิร์นที่เหลือต้องใช้หินทั้งหมด จึงไม่มีทางเลือก; dp[${step.i}] = prefix[${step.i}] = ${step.prefix[step.i]}; นี่คือ maxVal = ${step.dpValue}.`,
            `At i=${step.i} (= n−1): the remaining turn must use all stones, so there is no choice; dp[${step.i}] = prefix[${step.i}] = ${step.prefix[step.i]}; this is maxVal = ${step.dpValue}.`,
          ],
          [
            `dp[${step.i}] คือผลต่างจากสถานะเริ่มเทิร์นสุดท้าย (ไม่มีคู่แข่งเหลือ); จะถูกใช้ตอนอัปเดต i=${step.i - 1}: current = prefix[${step.i - 1}] − dp[${step.i}] (ถ้า n>2).`,
            `dp[${step.i}] is the difference from the last-turn state (no opponent remains); it is used when updating i=${step.i - 1}: current = prefix[${step.i - 1}] − dp[${step.i}] (if n>2).`,
          ],
          [
            `ถ้า n>2: base คือ i=n−1 แล้ว loop ลงมาถึง i=1; ถ้า n==2: i=1 เป็นทั้งฐานและคำตอบ.`,
            `If n>2: the base is i=n−1 and the loop goes down to i=1; if n==2: i=1 is both the base and the answer.`,
          ],
        ]);
        return;
      }

      stepBody.textContent = t(
        `ตัดที่ i=${step.i} ได้ prefix[${step.i}] = ${step.prefix[step.i]} แล้วเหลือให้คู่แข่ง dp[${step.i + 1}] = ${step.dpNext} → ได้ ${step.take}; เลื่อนคัตไป i+1 ได้ dp[${step.i + 1}] = ${step.skip} → ได้ ${step.skip}; เลือกค่ามากที่สุด`,
        `Cutting at i=${step.i} scores prefix[${step.i}] = ${step.prefix[step.i]} and leaves the opponent dp[${step.i + 1}] = ${step.dpNext} → ${step.take}; deferring the cut gives dp[${step.i + 1}] = ${step.skip} → ${step.skip}; take the larger value.`,
      );
      stepMath.textContent = `take = prefix[${step.i}] − dp[${step.i + 1}] = ${step.take}\nskip = dp[${step.i + 1}] = ${step.skip}\ndp[${step.i}] = max(${step.take}, ${step.skip}) = ${step.dpValue} (${step.choice})`;
      candidates.append(
        candidateRow(
          t(`ตัดที่ i=${step.i}`, `Cut at i=${step.i}`),
          t(`prefix[${step.i}] − dp[${step.i + 1}] = ${step.take}`, `prefix[${step.i}] − dp[${step.i + 1}] = ${step.take}`),
          {
            best: !step.tie && step.choice === "take",
            tied: step.tie,
            badge: step.tie ? t("เท่ากัน", "tie") : step.choice === "take" ? t("เลือก ✓", "best ✓") : "",
          },
        ),
        candidateRow(
          t(`เลื่อนคัตไป i=${step.i + 1}`, `Defer to i=${step.i + 1}`),
          t(`dp[${step.i + 1}] = ${step.skip}`, `dp[${step.i + 1}] = ${step.skip}`),
          {
            best: !step.tie && step.choice === "skip",
            tied: step.tie,
            badge: step.tie ? t("เท่ากัน", "tie") : step.choice === "skip" ? t("เลือก ✓", "best ✓") : "",
          },
        ),
      );
      setDetail([
        [
          `ที่ i=${step.i}: ตัดที่ i ได้ prefix[${step.i}] = ${step.prefix[step.i]} แล้วเหลือให้คู่แข่ง dp[${step.i + 1}] = ${step.dpNext} → take = prefix[${step.i}] − dp[${step.i + 1}] = ${step.take}. ทางเลือกที่สอง: ตัด x>=${step.i + 1} (เลื่อนคัต) ค่าที่ดีที่สุดคือ dp[${step.i + 1}] = ${step.skip} (maxVal ก่อน). dp[${step.i}] = max(take, skip) = ${step.dpValue} (${step.choice}).`,
          `At i=${step.i}: cutting at i gives prefix[${step.i}] = ${step.prefix[step.i]} and leaves the opponent dp[${step.i + 1}] = ${step.dpNext} → take = prefix[${step.i}] − dp[${step.i + 1}] = ${step.take}. The other option: cut x>=${step.i + 1} (defer); the best value is dp[${step.i + 1}] = ${step.skip} (maxVal before). dp[${step.i}] = max(take, skip) = ${step.dpValue} (${step.choice}).`,
        ],
        [
          "dp[i] คือผลต่างที่ดีที่สุดจาก i เป็นต้นไป; take คือตัดที่ i; skip คือตัด x>=i+1 (อาจเป็น i+1 หรือมากกว่า); ถ้า take > skip เลือก take; ถ้า skip > take เลือก skip; ถ้าเท่ากัน tie (ค่า dp[i] ไม่เปลี่ยน).",
          "dp[i] is the best difference from i onward; take is cutting at i; skip is cutting x>=i+1 (possibly i+1 or more); if take > skip choose take; if skip > take choose skip; if equal it is a tie (the dp[i] value is unchanged).",
        ],
        [
          `dp[${step.i}] จะถูกใช้ตอน i=${step.i - 1}; loop ลงมาถึง i=1 คำตอบ dp[1]; dp[0] ไม่ถูกใช้.`,
          `dp[${step.i}] is used when updating i=${step.i - 1}; the loop goes down to i=1, giving the answer dp[1]; dp[0] is not used.`,
        ],
      ]);
      return;
    }

    stepKicker.className = "sgviii-kicker is-done";
    stepKicker.textContent = t("ผลลัพธ์", "Result");
    stepTitle.textContent = t(`dp[1] = ${step.answer}`, `dp[1] = ${step.answer}`);
    stepBody.textContent = t(
      `dp[1] คือผลต่าง Alice − Bob เมื่อทั้งคู่เลือกแบบ optimal คำตอบคือ ${step.answer}`,
      `dp[1] is Alice's score minus Bob's under optimal play; the answer is ${step.answer}.`,
    );
    stepMath.textContent = `dp[1] = ${step.answer}\nAlice − Bob = ${step.answer}`;
    setDetail([
      [
        `หลัง loop ถึง i=1: maxVal = dp[1] = ${step.answer}; dp[1] คือผลต่าง Alice − Bob; คำตอบ = ${step.answer}. dp[0] ไม่ถูกใช้เพราะเทิร์นแรกต้อง x>1.`,
        `After the loop reaches i=1: maxVal = dp[1] = ${step.answer}; dp[1] is the Alice − Bob difference; the answer is ${step.answer}. dp[0] is not used because the first turn requires x>1.`,
      ],
      [
        `dp[n]=0 (ค่าเสมือน/ไม่มี index n), dp[n−1] เป็นฐาน (index สุดท้าย), dp[1] เป็นคำตอบ; ถ้า n==2: คำตอบ = stones[0]+stones[1] = dp[1] = ${step.answer}.`,
                `dp[n]=0 (conceptual/no index n), dp[n−1] is the base (last index), dp[1] is the answer; if n==2: the answer is stones[0]+stones[1] = dp[1] = ${step.answer}.`,
      ],
      [
        `dp[1] คือผลต่าง Alice − Bob; loop จบที่ i=1 คำตอบ dp[1]; ค่าสุดท้าย maxVal = dp[1] = ${step.answer}; dp[0] ไม่ถูกใช้.`,
        `dp[1] is the Alice − Bob difference; the loop ends at i=1 with the answer dp[1]; the final maxVal = dp[1] = ${step.answer}; dp[0] is not used.`,
      ],
    ]);
    const resultGrid = element("div", "sgviii-result-grid");
    resultGrid.append(
      resultItem(t("dp[1]", "dp[1]"), step.answer, true),
      resultItem(t("วิธีเลือกที่ดีที่สุด", "Best play"), playMovesText(steps, step.n)),
    );
    resultBox.append(
      element("p", "sgviii-result-line", t(`คำตอบ: ${step.answer}`, `Answer: ${step.answer}`)),
      resultGrid,
      element("p", "sgviii-result-answer", t(`คำตอบ → ${step.answer}`, `Answer → ${step.answer}`)),
    );
    resultBox.hidden = false;
  }

  function renderLog() {
    const chips = steps.map((step, index) => {
      const label = index === 0
        ? t("เริ่ม", "Start")
        : step.kind === "dp"
          ? step.choice === "base"
            ? t(`i=${step.i} ฐาน`, `i=${step.i} base`)
            : t(`i=${step.i} ${step.choice}`, `i=${step.i} ${step.choice}`)
          : t("ผล", "Result");
      const chip = element("button", `sgviii-log-chip${stepIndex === index ? " is-active" : ""}`, label);
      chip.type = "button";
      chip.addEventListener("click", () => {
        stopAuto();
        stepIndex = index;
        render();
      });
      return chip;
    });
    logList.replaceChildren(...chips);
  }

  function updateActions() {
    const done = stepIndex === steps.length - 1;
    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = done;
    resultButton.disabled = done;
    autoButton.disabled = done && autoTimer === null;
    autoButton.textContent = autoTimer !== null ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
  }

  function revealHighlights() {
  document.querySelectorAll(".sgviii-row-scroll").forEach((scroller) => {
    const highlights = scroller.querySelectorAll(".sgviii-chip.is-current, .sgviii-chip.is-used, .sgviii-chip.is-answer");
    if (highlights.length === 0) {
      scroller.scrollLeft = 0;
      return;
    }
    highlights.forEach((chip) => {
      const scrollerRect = scroller.getBoundingClientRect();
      const chipRect = chip.getBoundingClientRect();
      if (chipRect.left < scrollerRect.left + 2) {
        scroller.scrollLeft -= scrollerRect.left + 2 - chipRect.left;
      } else if (chipRect.right > scrollerRect.right - 2) {
        scroller.scrollLeft += chipRect.right - (scrollerRect.right - 2);
      }
    });
  });
}

function render() {
    const step = steps[stepIndex];
    renderStats(step);
    renderStones(step);
    renderPrefix(step);
    renderDp(step);
    renderStepCard(step);
    renderLog();
    revealHighlights();
    updateActions();

    if (step.kind === "done") {
      setStatus(shell, t(`สรุปผล: dp[1] = ${step.answer}`, `Result: dp[1] = ${step.answer}`), "success");
      showFeedback(
        shell,
        "success",
        t(`สรุป: dp[1] = ${step.answer} · Alice − Bob = ${step.answer}`, `Summary: dp[1] = ${step.answer} · Alice − Bob = ${step.answer}`),
      );
    } else if (correct) {
      const answer = steps.at(-1).answer;
      setStatus(shell, t(`ตอบถูกต้องแล้ว! dp[1] = ${answer}`, `Solved! dp[1] = ${answer}`), "success");
      showFeedback(shell, "success", t(`ตอบถูกต้องแล้ว! dp[1] = ${answer}`, `Already solved! dp[1] = ${answer}.`));
    } else if (step.kind === "dp") {
      setStatus(shell, step.choice === "base"
        ? t(`กำลังคำนวณกรณีฐาน dp[${step.i}]`, `Computing base dp[${step.i}]`)
        : t(`กำลังเทียบ take/skip สำหรับ dp[${step.i}]`, `Comparing take/skip for dp[${step.i}]`));
      clearFeedback(shell);
    } else {
      setStatus(shell, t("กด “ขั้นถัดไป” เพื่อเริ่มคำนวณ dp", "Press “Next step” to start computing dp."));
      clearFeedback(shell);
    }
  }

  const onKeyDown = (event) => {
    if (!shell.main.isConnected) {
      window.removeEventListener("keydown", onKeyDown);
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

  dpMeaningTitle.textContent = t("dp[i] คืออะไร", "What is dp[i]?");
  dpFormula.textContent = `dp[n] = 0 (ค่าเสมือน empty suffix; ไม่มี index n ในอาร์เรย์)
dp[n−1] = prefix[n−1]  (last real element)
dp[i] = max(prefix[i] − dp[i+1], dp[i+1])   (1 ≤ i ≤ n−2)
answer = dp[1]
dp[0] ไม่ถูกใช้ (มี index 0 แต่เกมไม่ใช้ เพราะเทิร์นแรก x>1)`;
  dpNote.textContent = t(
    "dp[i] = ผลต่างคะแนนที่ดีที่สุด (คนปัจจุบัน − คู่แข่ง) จากสถานะที่เหลือตั้งแต่ i ถึง n−1. dp[i+1] คือค่าที่ดีที่สุดจาก i+1 เป็นต้นไป (maxVal); prefix[i] − dp[i+1] คือถ้าตัดที่ i แล้วให้อีกคนเล่น; dp[i] = max(ตัดที่ i, ตัด x>=i+1). dp[1] คือคำตอบ; dp[0] มี index 0 แต่ไม่ถูกใช้ (เทิร์นแรกต้อง x>1).",
    "dp[i] is the best score difference (current player − opponent) from the remaining stones from i through n−1. dp[i+1] is the best value from i+1 onward (maxVal); prefix[i] − dp[i+1] is what happens if we cut at i; dp[i] = max(cut at i, cut x>=i+1). dp[1] is the answer; dp[0] has index 0 but is not used (the first turn requires x>1).",
  );
  updateSettingsStatus();
  render();
}