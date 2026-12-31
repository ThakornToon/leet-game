import {
  actionButton,
  answerPanel,
  clearFeedback,
  createGameShell,
  element,
  labelledInput,
  setStatus,
  settingsPanel,
  sidePanel,
  t,
} from "./shared.js?v=230";
import { applyStickyActionBar } from "./sticky-actions.js?v=16";
import {
  LIMITS,
  buildSteps,
  generateProblem,
  parseAnswer,
} from "./centennial-wheel-core.js?v=1";

const INITIAL_PROBLEM = { customers: [8, 3, 0, 4], boardingCost: 5, runningCost: 6 };
const AUTO_MS = 1100;

const GONDOLAS = [
  { id: 0, th: "แดง", en: "Red", fill: "#f6c1be", stroke: "#a63d3a", text: "#5c1917" },
  { id: 1, th: "น้ำเงิน", en: "Blue", fill: "#c2e0f8", stroke: "#2c6ca3", text: "#153e63" },
  { id: 2, th: "เขียว", en: "Green", fill: "#d2e8c8", stroke: "#467a3b", text: "#1f421a" },
  { id: 3, th: "ม่วง", en: "Purple", fill: "#dfd0f2", stroke: "#6c4f94", text: "#352052" },
];

// Slot order: 0 = bottom (boarding), 1 = left, 2 = top, 3 = right.
const WHEEL_SLOTS = [
  { x: 130, y: 176 },
  { x: 62, y: 108 },
  { x: 130, y: 40 },
  { x: 198, y: 108 },
];

const GONDOLA_PATH = "M -20 -9 L 20 -9 L 16 4 Q 14 12 0 12 Q -14 12 -16 4 Z";

function stat(label, value, extraClass = "") {
  const wrap = element("div", `cw-stat ${extraClass}`.trim());
  wrap.append(element("span", "", label), element("strong", "", String(value)));
  return wrap;
}

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  return node;
}

function getWheelSnapshot(built, rotationCount) {
  const passengers = [0, 0, 0, 0];
  const rotations = built.steps.filter((entry) => entry.type === "rotation");
  const limit = Math.max(0, Math.min(rotationCount, rotations.length));
  let lastBoardedId = -1;
  let lastBoardedCount = 0;

  for (let i = 0; i < limit; i += 1) {
    const gondolaId = i % 4;
    passengers[gondolaId] = rotations[i].boarded;
    lastBoardedId = gondolaId;
    lastBoardedCount = rotations[i].boarded;
  }

  return {
    shiftsDone: limit,
    passengers,
    lastBoardedId,
    lastBoardedCount,
  };
}

function createWheelSvg(snapshot, { compact = false, showArrow = !compact } = {}) {
  const svg = svgEl("svg", {
    viewBox: "0 0 260 228",
    class: compact ? "cw-wheel-svg is-compact" : "cw-wheel-svg",
    "aria-hidden": "true",
    focusable: "false",
  });

  // A-frame stand and ground line (drawn behind rim and gondolas)
  svg.append(
    svgEl("line", { x1: 66, y1: 214, x2: 194, y2: 214, stroke: "#30362f", "stroke-width": compact ? 4 : 2.6, "stroke-linecap": "round" }),
    svgEl("line", { x1: 122, y1: 118, x2: 96, y2: 214, stroke: "#30362f", "stroke-width": compact ? 4 : 2.6, "stroke-linecap": "round" }),
    svgEl("line", { x1: 138, y1: 118, x2: 164, y2: 214, stroke: "#30362f", "stroke-width": compact ? 4 : 2.6, "stroke-linecap": "round" }),
  );

  // Outer rim and 4 spokes
  svg.append(
    svgEl("circle", { cx: 130, cy: 108, r: 68, fill: "none", stroke: "#30362f", "stroke-width": compact ? 3.5 : 2.4 }),
    svgEl("line", { x1: 130, y1: 40, x2: 130, y2: 176, stroke: "#30362f", "stroke-width": compact ? 3 : 2 }),
    svgEl("line", { x1: 62, y1: 108, x2: 198, y2: 108, stroke: "#30362f", "stroke-width": compact ? 3 : 2 }),
    svgEl("circle", { cx: 130, cy: 108, r: 16, fill: "#fffefa", stroke: "#30362f", "stroke-width": compact ? 3.5 : 2.4 }),
  );

  // Optional CCW arrow from bottom to right
  if (showArrow) {
    svg.append(
      svgEl("path", {
        d: "M 168 186 A 88 88 0 0 0 212 142",
        fill: "none",
        stroke: "#2f7d4f",
        "stroke-width": 2.4,
        "stroke-linecap": "round",
        "stroke-dasharray": "4 3",
      }),
      svgEl("path", {
        d: "M 205 147 L 213 139 L 217 150",
        fill: "none",
        stroke: "#2f7d4f",
        "stroke-width": 2.4,
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
      }),
    );
  }

  // Highlighted boarding zone indicator under bottom gondola
  if (!compact) {
    svg.append(
      svgEl("polygon", {
        points: "130,194 123,205 137,205",
        fill: "#d9a400",
        stroke: "#8a6400",
        "stroke-width": 1.2,
      }),
    );
  }

  // 4 upright colored gondolas
  const shiftMod = snapshot.shiftsDone % 4;
  for (const gondola of GONDOLAS) {
    const slotIndex = (gondola.id - shiftMod + 4) % 4;
    const pos = WHEEL_SLOTS[slotIndex];
    const isLatest = snapshot.lastBoardedId === gondola.id;
    const count = snapshot.passengers[gondola.id];

    const group = svgEl("g", {
      transform: `translate(${pos.x}, ${pos.y})`,
      class: isLatest ? "cw-gondola-node is-latest" : "cw-gondola-node",
    });

    if (isLatest && !compact) {
      group.append(
        svgEl("path", {
          d: GONDOLA_PATH,
          fill: "none",
          stroke: "#2f7d4f",
          "stroke-width": 5.5,
          opacity: 0.35,
          "stroke-linejoin": "round",
        }),
      );
    }

    group.append(
      svgEl("path", {
        d: GONDOLA_PATH,
        fill: gondola.fill,
        stroke: isLatest ? "#1e6b3f" : gondola.stroke,
        "stroke-width": isLatest ? (compact ? 4 : 3) : (compact ? 3 : 2.2),
        "stroke-linejoin": "round",
      }),
    );

    const num = svgEl("text", {
      x: 0,
      y: 6,
      "text-anchor": "middle",
      "font-size": compact ? 18 : 16,
      "font-weight": 800,
      fill: gondola.text,
    });
    num.textContent = String(count);
    group.append(num);

    if (isLatest && !compact && snapshot.lastBoardedCount > 0) {
      const badge = svgEl("g", { transform: "translate(0, -20)" });
      badge.append(
        svgEl("rect", {
          x: -16,
          y: -10,
          width: 32,
          height: 16,
          rx: 8,
          fill: "#1e6b3f",
        }),
      );
      const badgeText = svgEl("text", {
        x: 0,
        y: 2,
        "text-anchor": "middle",
        "font-size": 10.5,
        "font-weight": 800,
        fill: "#ffffff",
      });
      badgeText.textContent = `+${snapshot.lastBoardedCount}`;
      badge.append(badgeText);
      group.append(badge);
    }

    svg.append(group);
  }

  return svg;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Maximum Profit of Operating a Centennial Wheel", "Maximum Profit of Operating a Centennial Wheel"),
    description: t(
      "ชิงช้าสวรรค์มีกระเช้า 4 ใบ แต่ละใบนั่งได้สูงสุด 4 คน ก่อนหมุนแต่ละรอบมีคนกลุ่มใหม่มาเข้าคิว ค่าโดยสารคิดตามจำนวนคนที่ขึ้น และต้นทุนคิดต่อการหมุน 1 รอบ คำตอบคือจำนวนรอบที่น้อยที่สุดที่ทำให้กำไรสะสมสูงสุด (หรือ -1 ถ้าไม่เคยมีกำไรเป็นบวก)",
      "The Centennial Wheel has 4 gondolas that hold 4 people each, and up to 4 riders board per rotation. New customers arrive before each rotation, revenue is per rider, and running cost is per rotation. Return the minimum number of rotations to reach the maximum cumulative profit, or -1 if no rotation is profitable.",
    ),
  });

  let problem = INITIAL_PROBLEM;
  let built = buildSteps(problem);
  let stepIndex = 0;
  let autoTimer = null;
  let autoPlaying = false;
  let maxArrivals = LIMITS.maxArrivals;
  let maxArrival = LIMITS.maxArrival;
  let maxBoardingCost = LIMITS.maxBoardingCost;
  let maxRunningCost = LIMITS.maxRunningCost;

  const board = element("div", "cw-board");
  const stage = element("div", "cw-stage");
  const visual = element("section", "cw-visual");
  const stepCard = element("section", "cw-step-card");
  const stripSection = element("section", "cw-strip-card");
  const ledger = element("section", "cw-ledger");
  stage.append(visual, stepCard);
  board.append(stage, stripSection, ledger);
  shell.board.append(board);

  const visualHead = element("div", "cw-visual-head");
  const visualTitle = element("h3", "cw-visual-title", t("ชิงช้าสวรรค์ (Centennial Wheel)", "Centennial Wheel"));
  const visualSub = element("p", "cw-visual-sub", t("กระเช้า 4 ใบ · นั่งได้ใบละ 4 คน · หมุนทวนเข็ม (ล่าง → ขวา)", "4 gondolas · up to 4 riders each · rotates CCW (bottom → right)"));
  const problemLine = element("p", "cw-problem", "");
  visualHead.append(visualTitle, visualSub);

  const wheel = element("div", "cw-wheel");
  const wheelCanvas = element("div", "cw-wheel-canvas");
  const wheelLegend = element("p", "cw-wheel-legend", t("▲ จุดขึ้นกระเช้าอยู่ด้านล่าง · ตัวเลขในกระเช้าคือจำนวนผู้โดยสาร", "▲ Boarding happens at the bottom · numbers show riders in each gondola"));
  const wheelCaption = element("p", "cw-wheel-caption", "");

  const waiting = element("div", "cw-waiting");
  const waitingTop = element("div", "cw-waiting-top");
  const waitingTitle = element("span", "cw-waiting-title", t("คนรอในคิวหลังขึ้นกระเช้า", "Waiting queue after boarding"));
  const waitingCount = element("strong", "cw-waiting-count", "0");
  waitingTop.append(waitingTitle, waitingCount);
  const waitingBar = element("div", "cw-waiting-bar");
  const waitingFill = element("div", "cw-waiting-fill");
  waitingBar.append(waitingFill);
  waiting.append(waitingTop, waitingBar);

  const wheelStats = element("div", "cw-wheel-stats");
  const statDefs = [
    ["arrivals", t("คนมาใหม่", "Arrivals")],
    ["boarded", t("ขึ้นกระเช้า", "Boarded")],
    ["revenue", t("รายรับรอบนี้", "Revenue")],
    ["cost", t("ต้นทุนรอบนี้", "Cost")],
    ["profit", t("กำไรสะสม", "Cumulative profit")],
    ["max", t("สูงสุดตอนนี้", "Current max")],
    ["best", t("รอบสูงสุด", "Best rotation")],
  ];
  const statEls = statDefs.map(([key, label]) => {
    const wrap = stat(label, "0", key === "profit" ? "is-profit" : key === "max" ? "is-max" : "");
    wheelStats.append(wrap);
    return { key, strong: wrap.querySelector("strong") };
  });
  const setStat = (key, value) => {
    const item = statEls.find((entry) => entry.key === key);
    if (item) item.strong.textContent = String(value);
  };

  wheel.append(wheelCanvas, wheelLegend, wheelCaption, waiting, wheelStats);
  visual.append(visualHead, problemLine, wheel);

  const chart = element("section", "cw-chart");
  const chartHead = element("div", "cw-chart-head");
  const chartTitle = element("h4", "cw-chart-title", t("กราฟกำไรสะสมแต่ละรอบ", "Cumulative profit trend"));
  chartHead.append(chartTitle);
  const chartBody = element("div", "cw-chart-body");
  chart.append(chartHead, chartBody);
  visual.append(chart);

  const stepKicker = element("p", "cw-kicker", "");
  const stepTitle = element("h3", "cw-step-title", "");
  const stepBody = element("p", "cw-step-body", "");
  const stepMath = element("p", "cw-step-math", "");
  const stepIdeas = element("ol", "cw-ideas");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath, stepIdeas);

  const stripHead = element("div", "cw-strip-head");
  stripHead.append(
    element("h3", "cw-strip-title", t("ภาพรวมการหมุนทีละรอบ", "Shift-by-shift overview")),
    element("p", "cw-strip-hint", t("คลิกวงล้อรอบใดก็ได้เพื่อกระโดดไปดูรอบนั้น", "Click any wheel to jump to that shift")),
  );
  const stripList = element("div", "cw-strip");
  stripSection.append(stripHead, stripList);

  const ledgerHead = element("div", "cw-ledger-head");
  const ledgerTitle = element("h3", "cw-ledger-title", t("บันทึกการหมุน", "Rotation log"));
  const ledgerHint = element("p", "cw-ledger-hint", t("คลิกแต่ละแถวเพื่อดูรอบนั้น · ตราสีเหลืองคือยอดสูงสุด", "Click any row to inspect it · amber marks the highest profit"));
  ledgerHead.append(ledgerTitle, ledgerHint);
  const ledgerList = element("div", "cw-ledger-list");
  ledger.append(ledgerHead, ledgerList);

  sidePanel(
    shell.sidebar,
    t("วิธีคิด", "How it works"),
    t("จำลองแต่ละการหมุน", "Simulate each rotation"),
    t(
      "ก่อนแต่ละรอบให้คนใหม่เข้าคิว รับขึ้นกระเช้าล่างสุดไม่เกิน 4 คน แล้วหมุนทวนเข็มนาฬิกา คิดกำไร (รายรับ − ต้นทุน) และจดรอบที่ได้กำไรสะสมสูงสุด หากไม่เคยเป็นบวกคำตอบคือ -1",
      "Before each rotation, add new customers to the queue, board at most 4 into the bottom gondola, and rotate counter-clockwise. Compute profit (revenue − cost) and record the highest cumulative profit. If it is never positive, the answer is -1.",
    ),
  );
  const algorithm = element("ol", "cw-algorithm");
  algorithm.append(
    element("li", "", t("คนกลุ่มใหม่เดินเข้าคิว (ก่อนขึ้นกระเช้า)", "New arrivals join the queue (before boarding).")),
    element("li", "", t("รับผู้โดยสารขึ้นกระเช้าล่างสุดสูงสุด 4 คน", "Board up to 4 riders into the bottom gondola.")),
    element("li", "", t("กำไรรอบนี้ = (คนที่ขึ้น × ค่าโดยสาร) − ต้นทุนต่อรอบ", "Round profit = (boarded × boarding cost) − running cost.")),
    element("li", "", t("ถ้ากำไรสะสมมากกว่าเดิม ให้จดเป็นยอดสูงสุดใหม่และรอบนั้น", "If cumulative profit beats the old maximum, update the maximum and its rotation.")),
  );
  shell.sidebar.append(algorithm);

  const answer = answerPanel(shell, {
    title: t("จำนวนรอบที่จะหยุด", "Rotations to stop"),
    label: t("จำนวนรอบที่น้อยที่สุดเพื่อได้กำไรสูงสุด (-1 = ไม่ทำกำไรได้)", "Minimum rotations to reach the maximum profit (-1 = no positive profit)"),
    placeholder: "-1",
    type: "number",
    min: -1,
    max: 500,
    step: 1,
    validate: (raw) => {
      const result = parseAnswer(raw, built.answer);
      if (result.ok) {
        return {
          ok: true,
          message: built.answer === -1
            ? t("ถูกต้อง! ไม่มีทางทำกำไรบวก คำตอบคือ -1", "Correct! No positive profit is possible, so the answer is -1.")
            : t(`ถูกต้อง! หยุดที่รอบ ${built.answer} ได้กำไรสูงสุด ${built.maxProfit}`, `Correct! Stop at rotation ${built.answer} for the maximum profit of ${built.maxProfit}.`),
        };
      }
      if (result.code === "empty") {
        return { ok: false, message: t("ใส่จำนวนรอบก่อนตรวจคำตอบ", "Enter the number of rotations before checking.") };
      }
      if (result.code === "integer") {
        return { ok: false, message: t("ใช้จำนวนเต็มเท่านั้น (รวม -1)", "Use a whole number, including -1.") };
      }
      return {
        ok: false,
        message: built.answer === -1
          ? t(`ยังไม่ตรง — คำตอบคือ -1 เพราะกำไรสูงสุด ${built.maxProfit} ไม่เป็นบวก`, `Not yet — the answer is -1 because the maximum profit ${built.maxProfit} is not positive.`)
          : t(`ยังไม่ตรง — คำตอบคือ ${built.answer} เพื่อกำไรสูงสุด ${built.maxProfit}`, `Not yet — the answer is ${built.answer} for a maximum profit of ${built.maxProfit}.`),
      };
    },
  });

  const settings = settingsPanel(shell.sidebar, t("ตั้งค่าการสุ่ม", "Randomization"), t("ขอบเขตพารามิเตอร์", "Parameter bounds"));
  const arrivalsField = labelledInput(t("จำนวนการมา (3–8)", "Arrivals (3–8)"), { type: "number", value: maxArrivals, min: 3, max: 8, step: 1 });
  const arrivalField = labelledInput(t("ผู้โดยสารต่อการมา (0–20)", "Customers per arrival (0–20)"), { type: "number", value: maxArrival, min: 0, max: 20, step: 1 });
  const boardingField = labelledInput(t("ค่าโดยสารสูงสุด (1–20)", "Maximum boarding cost (1–20)"), { type: "number", value: maxBoardingCost, min: 1, max: 20, step: 1 });
  const runningField = labelledInput(t("ต้นทุนต่อการหมุนสูงสุด (1–60)", "Maximum running cost per rotation (1–60)"), { type: "number", value: maxRunningCost, min: 1, max: 60, step: 1 });
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t("ค่านี้ใช้เป็นขอบเขตบนของค่าสุ่ม; กดปุ่มเพื่อสร้างปัญหาใหม่", "These are upper bounds for the randomized values; press the button to create a new problem."),
  );
  const applyButton = actionButton(
    t("ใช้ค่าและสุ่มใหม่", "Apply and randomize"),
    () => {
      const fields = [arrivalsField.input, arrivalField.input, boardingField.input, runningField.input];
      const ranges = [[3, 8], [0, 20], [1, 20], [1, 60]];
      let valid = true;
      fields.forEach((input, index) => {
        const [min, max] = ranges[index];
        const value = input.valueAsNumber;
        const ok = Number.isInteger(value) && value >= min && value <= max;
        input.setCustomValidity(ok ? "" : t(`ใส่จำนวนเต็มตั้งแต่ ${min} ถึง ${max}`, `Enter a whole number from ${min} to ${max}.`));
        if (!ok) valid = false;
      });
      if (!valid || !fields.every((input) => input.reportValidity())) return;
      maxArrivals = arrivalsField.input.valueAsNumber;
      maxArrival = arrivalField.input.valueAsNumber;
      maxBoardingCost = boardingField.input.valueAsNumber;
      maxRunningCost = runningField.input.valueAsNumber;
      randomize();
      setStatus(shell, t("ตั้งค่าใหม่และสร้างปัญหา", "Settings applied and a new problem created."), "success");
    },
    "button-outline",
  );
  settings.append(arrivalsField.label, arrivalField.label, boardingField.label, runningField.label, settingsHint, applyButton);

  const prevButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), () => {
    stopAuto();
    goTo(stepIndex - 1);
  }, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), () => {
    stopAuto();
    goTo(stepIndex + 1);
  }, "button-primary");
  const jumpButton = actionButton(t("ไปที่สรุป", "Jump to summary"), () => {
    stopAuto();
    goTo(built.steps.length - 1);
  }, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), () => {
    stopAuto();
    restart();
  }, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize"), () => randomize(), "button-outline");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), () => toggleAuto(), "button-outline");
  shell.actions.append(prevButton, nextButton, jumpButton, restartButton, randomButton, autoButton);
  applyStickyActionBar(root, 1599);

  function goTo(index) {
    stepIndex = Math.max(0, Math.min(built.steps.length - 1, index));
    render();
  }

  function restart() {
    stepIndex = 0;
    answer.reset();
    clearFeedback(shell);
    render();
  }

  function randomize() {
    stopAuto();
    problem = generateProblem({
      maxArrivals,
      maxArrival,
      minBoardingCost: LIMITS.minBoardingCost,
      maxBoardingCost,
      minRunningCost: LIMITS.minRunningCost,
      maxRunningCost,
    });
    built = buildSteps(problem);
    stepIndex = 0;
    answer.reset();
    clearFeedback(shell);
    render();
    setStatus(shell, t("สร้างปัญหาใหม่", "New problem generated."), "info");
  }

  function stopAuto() {
    if (autoTimer) clearInterval(autoTimer);
    autoTimer = null;
    autoPlaying = false;
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
    delete autoButton.dataset.active;
  }

  function toggleAuto() {
    if (autoTimer) {
      stopAuto();
      render();
      return;
    }
    if (stepIndex === built.steps.length - 1) {
      stepIndex = 0;
      render();
    }
    autoPlaying = true;
    autoButton.textContent = t("หยุดการเล่น", "Stop auto");
    autoButton.dataset.active = "true";
    autoTimer = setInterval(() => {
      if (stepIndex >= built.steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      render();
      if (stepIndex === built.steps.length - 1) stopAuto();
    }, AUTO_MS);
  }

  function render() {
    const step = built.steps[stepIndex];
    const isIntro = step.type === "intro";
    const isDone = step.type === "done";
    const arrivals = isIntro || isDone ? 0 : step.arrivals;
    const boarded = isIntro || isDone ? 0 : step.boarded;
    const waitingAfter = isIntro || isDone ? 0 : step.waitingAfter;
    const revenue = isIntro || isDone ? 0 : step.revenue;
    const cost = isIntro || isDone ? 0 : step.cost;
    const cumulative = isDone ? built.maxProfit : isIntro ? 0 : step.cumulativeProfit;
    const maxSoFar = isDone ? built.maxProfit : isIntro ? 0 : step.maxProfitSoFar;
    const bestRotation = isDone ? built.bestRotation : isIntro ? 0 : step.bestRotation;

    const currentShifts = isIntro ? 0 : isDone ? built.totalRotations : step.rotation;
    const snapshot = getWheelSnapshot(built, currentShifts);

    problemLine.textContent = t(
      `กลุ่มคนมาแต่ละรอบ: [${problem.customers.join(", ")}] · ค่าโดยสาร ${problem.boardingCost}/คน · ต้นทุน ${problem.runningCost}/รอบ`,
      `Arrivals: [${problem.customers.join(", ")}] · boarding cost ${problem.boardingCost}/rider · running cost ${problem.runningCost}/rotation`,
    );

    wheel.classList.toggle("is-idle", isIntro);
    wheel.classList.toggle("is-done", isDone);
    wheelCanvas.replaceChildren(createWheelSvg(snapshot));

    const waitingScale = Math.max(1, ...built.steps.filter((entry) => entry.type === "rotation").map((entry) => entry.waitingBefore + entry.arrivals));
    const waitingWidth = isIntro || isDone ? 0 : Math.min(100, (waitingAfter / waitingScale) * 100);
    waitingCount.textContent = t(`${isIntro || isDone ? 0 : waitingAfter} คน`, `${isIntro || isDone ? 0 : waitingAfter}`);
    waitingFill.style.width = `${waitingWidth}%`;
    waitingFill.classList.toggle("is-zero", waitingWidth === 0);

    setStat("arrivals", arrivals);
    setStat("boarded", boarded);
    setStat("revenue", revenue);
    setStat("cost", cost);
    setStat("profit", cumulative);
    setStat("max", maxSoFar);
    setStat("best", bestRotation > 0 ? t(`รอบ ${bestRotation}`, `Shift ${bestRotation}`) : "—");

    if (isIntro) {
      wheelCaption.textContent = t("หมุนไปแล้ว 0 รอบ · กระเช้าทั้งหมดยังว่าง", "0 shifts done · all gondolas are empty");
    } else if (isDone) {
      wheelCaption.textContent = t(
        `หมุนครบ ${built.totalRotations} รอบแล้ว · คิวว่างเปล่า`,
        `${built.totalRotations} shifts done · queue is empty`,
      );
    } else {
      const gondola = GONDOLAS[snapshot.lastBoardedId];
      wheelCaption.textContent = t(
        `หมุนไปแล้ว ${step.rotation} รอบ · กระเช้า${gondola.th}รับ ${boarded} คนแล้วเลื่อนขึ้นทางขวา`,
        `${step.rotation} shift${step.rotation === 1 ? "" : "s"} done · ${gondola.en} gondola boarded ${boarded} and rotated right`,
      );
    }

    renderStepCard(step, snapshot);
    renderShiftStrip(step);
    renderLedger(step);
    renderChart(step);

    prevButton.disabled = stepIndex === 0;
    nextButton.disabled = stepIndex === built.steps.length - 1;
    jumpButton.disabled = stepIndex === built.steps.length - 1;
    autoButton.textContent = autoPlaying ? t("หยุดการเล่น", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
    if (autoTimer) autoButton.dataset.active = "true";
    else delete autoButton.dataset.active;

    if (isIntro) {
      setStatus(
        shell,
        t(`ปัจจุบัน: customers = [${problem.customers.join(", ")}], ค่าโดยสาร ${problem.boardingCost}, ต้นทุน/รอบ ${problem.runningCost}`, `Current: customers = [${problem.customers.join(", ")}], boarding cost ${problem.boardingCost}, running cost ${problem.runningCost} per rotation.`),
        "info",
      );
    } else if (isDone) {
      setStatus(
        shell,
        t(`สรุป: กำไรสูงสุด ${built.maxProfit} ที่รอบ ${built.bestRotation} · คำตอบ ${built.answer}`, `Summary: maximum profit ${built.maxProfit} at rotation ${built.bestRotation} · answer ${built.answer}`),
        "success",
      );
    } else {
      setStatus(
        shell,
        t(`รอบ ${step.rotation}/${built.totalRotations} · กำไรสะสม ${step.cumulativeProfit}${step.isBest ? " (สูงสุดใหม่)" : ""}`, `Shift ${step.rotation}/${built.totalRotations} · cumulative profit ${step.cumulativeProfit}${step.isBest ? " (new max)" : ""}`),
        "info",
      );
    }
  }

  function renderShiftStrip(step) {
    const activeRotation = step.type === "intro" ? 0 : step.type === "done" ? -1 : step.rotation;
    const rotations = built.steps.filter((entry) => entry.type === "rotation");
    const fragment = document.createDocumentFragment();

    // Shift 0 card
    const zeroCard = element("button", `cw-shift-item${activeRotation === 0 ? " is-current" : ""}`);
    zeroCard.type = "button";
    zeroCard.append(
      createWheelSvg(getWheelSnapshot(built, 0), { compact: true, showArrow: false }),
      element("span", "cw-shift-label", t("หมุน 0 รอบ", "0 Shifts Done")),
      element("span", "cw-shift-meta", t("เริ่มต้น · กำไร 0", "Start · profit 0")),
    );
    zeroCard.addEventListener("click", () => {
      stopAuto();
      goTo(0);
    });
    fragment.append(zeroCard);

    for (const rot of rotations) {
      const isBest = rot.rotation === built.bestRotation && built.maxProfit > 0;
      const card = element(
        "button",
        `cw-shift-item${activeRotation === rot.rotation ? " is-current" : ""}${isBest ? " is-best" : ""}`,
      );
      card.type = "button";
      card.append(
        createWheelSvg(getWheelSnapshot(built, rot.rotation), { compact: true, showArrow: false }),
        element("span", "cw-shift-label", t(`หมุน ${rot.rotation} รอบ`, `${rot.rotation} Shift${rot.rotation === 1 ? "" : "s"} Done`)),
        element(
          "span",
          "cw-shift-meta",
          t(`ขึ้น ${rot.boarded} · สะสม ${rot.cumulativeProfit}`, `+${rot.boarded} · total ${rot.cumulativeProfit}`),
        ),
      );
      if (isBest) {
        card.append(element("span", "cw-shift-badge", t("สูงสุด", "Best")));
      }
      card.addEventListener("click", () => {
        stopAuto();
        goTo(rot.rotation);
      });
      fragment.append(card);
    }

    stripList.replaceChildren(fragment);
  }

  function renderStepCard(step, snapshot) {
    stepCard.dataset.kind = step.type;
    if (step.type === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Start");
      stepTitle.textContent = t("ทำความเข้าใจชิงช้าสวรรค์", "Meet the wheel");
      stepBody.textContent = t(
        `ชิงช้าสวรรค์มีกระเช้า 4 สี (แดง น้ำเงิน เขียว ม่วง) นั่งได้ใบละ 4 คน ก่อนหมุนแต่ละรอบมีคนกลุ่มใหม่มาเข้าคิว: [${problem.customers.join(", ")}] ค่าโดยสาร ${problem.boardingCost} ต่อคน และต้นทุนหมุนรอบละ ${problem.runningCost} คำตอบคือจำนวนรอบที่น้อยที่สุดที่กำไรสะสมสูงสุด (หรือ -1 ถ้าไม่เคยมีกำไรเป็นบวก)`,
        `The wheel has 4 colored gondolas (red, blue, green, purple) holding up to 4 riders each. Before each rotation, new customers arrive: [${problem.customers.join(", ")}]. Revenue is ${problem.boardingCost} per rider and running cost is ${problem.runningCost} per rotation. Return the minimum rotations to reach the maximum cumulative profit, or -1 if no rotation is profitable.`,
      );
      stepMath.textContent = t(
        `กำไรต่อรอบ = (คนที่ขึ้น × ${problem.boardingCost}) − ${problem.runningCost}\nรับขึ้นได้สูงสุด 4 คนต่อรอบ`,
        `Round profit = (boarded × ${problem.boardingCost}) − ${problem.runningCost}\nUp to 4 riders board per rotation`,
      );
      stepIdeas.replaceChildren(
        element("li", "", t("คนกลุ่มใหม่เดินเข้าคิวก่อนเริ่มขึ้นกระเช้า", "New arrivals join the queue before boarding.")),
        element("li", "", t("กระเช้าใบล่างสุดรับคนได้ไม่เกิน 4 คน แล้วหมุนทวนเข็มนาฬิกา (ล่าง → ขวา)", "The bottom gondola boards up to 4 riders, then rotates CCW (bottom → right).")),
        element("li", "", t("เช็กกำไรสะสมทุกรอบแล้วจำรอบที่ได้ยอดสูงสุด", "Track cumulative profit every shift and remember the earliest peak.")),
      );
      return;
    }

    if (step.type === "done") {
      stepKicker.textContent = t("สรุป", "Summary");
      stepTitle.textContent = built.answer === -1
        ? t("ไม่มีกำไรบวก (คำตอบ -1)", "No positive profit (answer -1)")
        : t(`กำไรสูงสุด ${built.maxProfit} ที่รอบ ${built.bestRotation}`, `Maximum profit ${built.maxProfit} at rotation ${built.bestRotation}`);
      stepBody.textContent = built.answer === -1
        ? t(
          `กำไรสูงสุดคือ ${built.maxProfit} ที่รอบ ${built.bestRotation} แต่ยังไม่เป็นบวก จึงไม่มีจุดหยุดที่ได้กำไร คำตอบคือ -1`,
          `The highest profit is ${built.maxProfit} at rotation ${built.bestRotation}, which is not positive, so no stopping point is profitable. The answer is -1.`,
        )
        : t(
          `หยุดหลังหมุนรอบที่ ${built.answer} จะได้กำไรสูงสุด ${built.maxProfit} ซึ่งเป็นรอบแรกที่ไปถึงยอดนี้ คำตอบจึงเป็น ${built.answer}`,
          `Stop after rotation ${built.answer} for the maximum profit of ${built.maxProfit}, the earliest rotation that reaches this peak. The answer is ${built.answer}.`,
        );
      stepMath.textContent = t(
        `กำไรสูงสุด = ${built.maxProfit} (รอบที่ ${built.bestRotation})\nคำตอบ = ${built.answer}`,
        `Maximum profit = ${built.maxProfit} (rotation ${built.bestRotation})\nAnswer = ${built.answer}`,
      );
      stepIdeas.replaceChildren(
        element("li", "", t("ตอบเป็นจำนวนรอบที่ต้องหมุน หรือ -1 ถ้าไม่คุ้ม", "Enter the number of rotations to stop, or -1 if never profitable.")),
        element("li", "", t("ถ้ามีหลายรอบที่กำไรสูงสุดเท่ากัน ให้เลือกรอบที่น้อยที่สุด", "If the peak profit ties, pick the earliest rotation.")),
        element("li", "", t("ต้องเป็นกำไรบวก (> 0) เท่านั้นถึงจะคุ้มหมุน", "Only a strictly positive peak (> 0) counts.")),
      );
      return;
    }

    const gondola = GONDOLAS[snapshot.lastBoardedId];
    const beforeQueue = step.waitingBefore + step.arrivals;
    const previousProfit = step.cumulativeProfit - step.delta;
    stepKicker.textContent = t(`รอบที่ ${step.rotation} จาก ${built.totalRotations}`, `Shift ${step.rotation} of ${built.totalRotations}`);
    stepTitle.textContent = t(
      `รอบที่ ${step.rotation}: กระเช้า${gondola.th}รับ ${step.boarded} คน`,
      `Shift ${step.rotation}: ${gondola.en} gondola boards ${step.boarded}`,
    );
    stepBody.textContent = t(
      `เดิมมีคนรอ ${step.waitingBefore} คน + มาใหม่ ${step.arrivals} คน = รวมรอ ${beforeQueue} คน กระเช้า${gondola.th}ที่อยู่ด้านล่างจึงรับขึ้นได้ ${step.boarded} คน (เหลือรอ ${step.waitingAfter} คน) แล้วหมุนทวนเข็มนาฬิกาไปทางขวา`,
      `Queue had ${step.waitingBefore} waiting + ${step.arrivals} new arrivals = ${beforeQueue} waiting. The bottom ${gondola.en} gondola boards ${step.boarded} (${step.waitingAfter} still waiting), then rotates counter-clockwise to the right.`,
    );
    stepMath.textContent = t(
      `รอบนี้: (${step.boarded} × ${problem.boardingCost}) − ${problem.runningCost} = ${step.delta}\nกำไรสะสม: ${previousProfit} + (${step.delta}) = ${step.cumulativeProfit}${step.isBest ? " ★ สูงสุดใหม่" : ` (สูงสุดเดิม ${step.maxProfitSoFar})`}`,
      `This shift: (${step.boarded} × ${problem.boardingCost}) − ${problem.runningCost} = ${step.delta}\nTotal profit: ${previousProfit} + (${step.delta}) = ${step.cumulativeProfit}${step.isBest ? " ★ new max" : ` (best so far ${step.maxProfitSoFar})`}`,
    );
    stepIdeas.replaceChildren(
      element("li", "", t(
        step.isBest
          ? `กำไรสะสม ${step.cumulativeProfit} แซงยอดสูงสุดเดิมแล้ว → อัปเดตเป็นรอบที่ดีที่สุด (รอบ ${step.rotation})`
          : `กำไรสะสม ${step.cumulativeProfit} ยังไม่แซงยอดสูงสุด ${step.maxProfitSoFar} → คงรอบที่ดีที่สุดไว้ที่รอบ ${step.bestRotation}`,
        step.isBest
          ? `Cumulative profit ${step.cumulativeProfit} beats the previous best → update best shift to ${step.rotation}.`
          : `Cumulative profit ${step.cumulativeProfit} does not beat ${step.maxProfitSoFar} → keep best shift at ${step.bestRotation}.`,
      )),
      element("li", "", t(
        step.waitingAfter > 0
          ? `ยังมีคนรอในคิวอีก ${step.waitingAfter} คน จึงต้องหมุนต่อในรอบถัดไป`
          : step.rotation < built.totalRotations
            ? "คิวว่างชั่วคราว แต่ยังมีคนกลุ่มใหม่กำลังจะมาในรอบถัดไป"
            : "ไม่มีคนรอและไม่มีคนมาเพิ่มแล้ว นี่คือรอบสุดท้าย",
        step.waitingAfter > 0
          ? `${step.waitingAfter} riders are still waiting, so the wheel must run again.`
          : step.rotation < built.totalRotations
            ? "The queue is empty right now, but more arrivals are scheduled."
            : "No riders remain in the queue and no more arrivals are left.",
      )),
    );
  }

  function renderLedger(step) {
    if (step.type === "intro") {
      ledgerList.replaceChildren(element("div", "cw-ledger-empty", t("ยังไม่มีการหมุน — กดขั้นถัดไปหรือคลิกวงล้อด้านบน", "No rotations yet — press Next step or click a wheel above.")));
      return;
    }
    const currentRotation = step.type === "rotation" ? step.rotation : 0;
    const fragment = document.createDocumentFragment();
    for (const row of built.steps.filter((entry) => entry.type === "rotation")) {
      const gondola = GONDOLAS[(row.rotation - 1) % 4];
      const rowElement = element(
        "button",
        `cw-ledger-row${row.rotation === currentRotation ? " is-current" : ""}${row.rotation === built.bestRotation && built.maxProfit > 0 ? " is-best" : ""}`,
      );
      rowElement.type = "button";
      if (row.rotation === currentRotation) rowElement.setAttribute("aria-current", "step");
      rowElement.addEventListener("click", () => {
        stopAuto();
        goTo(row.rotation);
      });
      const index = element("div", "cw-ledger-index", String(row.rotation));
      const swatch = element("span", "cw-ledger-dot");
      swatch.style.background = gondola.fill;
      swatch.style.borderColor = gondola.stroke;
      const main = element("div", "cw-ledger-main");
      main.append(
        element("div", "cw-ledger-line", t(
          `รอบ ${row.rotation} (กระเช้า${gondola.th}): มา ${row.arrivals} · ขึ้น ${row.boarded} · รอ ${row.waitingAfter}`,
          `Shift ${row.rotation} (${gondola.en}): ${row.arrivals} arrivals · ${row.boarded} boarded · ${row.waitingAfter} waiting`,
        )),
        element("div", "cw-ledger-math", t(
          `+${row.revenue} − ${row.cost} = ${row.delta} · สะสม ${row.cumulativeProfit}`,
          `+${row.revenue} − ${row.cost} = ${row.delta} · total ${row.cumulativeProfit}`,
        )),
      );
      rowElement.append(index, swatch, main);
      if (row.rotation === built.bestRotation && built.maxProfit > 0) {
        rowElement.append(element("span", "cw-badge", t("สูงสุด", "Highest")));
      }
      fragment.append(rowElement);
    }
    ledgerList.replaceChildren(fragment);
  }

  function renderChart(step) {
    const allRotations = built.steps.filter((entry) => entry.type === "rotation");
    const visible = step.type === "intro"
      ? []
      : step.type === "done"
        ? allRotations
        : allRotations.filter((entry) => entry.rotation <= step.rotation);
    chartBody.replaceChildren();
    if (visible.length === 0) {
      chartBody.append(element("div", "cw-chart-empty", t("กดขั้นถัดไปเพื่อดูกราฟแนวโน้มกำไร", "Step forward to see the profit trend.")));
      return;
    }
    const width = 360;
    const height = 170;
    const pad = { left: 40, right: 14, top: 16, bottom: 26 };
    const values = visible.map((entry) => entry.cumulativeProfit);
    const minY = Math.min(0, ...values);
    const maxY = Math.max(0, ...values);
    const span = Math.max(1, maxY - minY);
    const xAt = (index) => pad.left + (visible.length === 1 ? (width - pad.left - pad.right) / 2 : (index / (visible.length - 1)) * (width - pad.left - pad.right));
    const yAt = (value) => pad.top + (1 - (value - minY) / span) * (height - pad.top - pad.bottom);
    const svg = svgEl("svg", {
      viewBox: `0 0 ${width} ${height}`,
      role: "img",
      "aria-label": t(`${visible.length} การหมุน กำไรสะสมล่าสุด ${visible.at(-1).cumulativeProfit} ยอดสูงสุด ${built.maxProfit}`, `${visible.length} rotations, latest cumulative profit ${visible.at(-1).cumulativeProfit}, maximum ${built.maxProfit}`),
    });
    svg.append(svgEl("title", {}));
    svg.querySelector("title").textContent = t("แนวกำไรสะสมแต่ละการหมุน", "Cumulative profit per rotation");

    [0, 0.5, 1].forEach((fraction) => {
      const value = minY + fraction * span;
      const y = yAt(value);
      svg.append(svgEl("line", { x1: pad.left, x2: width - pad.right, y1: y, y2: y, stroke: "#dde2d4", "stroke-width": 1 }));
      const label = svgEl("text", { x: pad.left - 8, y: y + 3, "text-anchor": "end", "font-size": 10, fill: "#6b7366" });
      label.textContent = String(Math.round(value));
      svg.append(label);
    });

    const zeroY = yAt(0);
    svg.append(svgEl("line", { x1: pad.left, x2: width - pad.right, y1: zeroY, y2: zeroY, stroke: "#b9c2b2", "stroke-width": 1, "stroke-dasharray": "4 4" }));
    const points = visible.map((entry, index) => `${xAt(index)},${yAt(entry.cumulativeProfit)}`).join(" ");
    svg.append(svgEl("polyline", { points, fill: "none", stroke: "#2f7d4f", "stroke-width": 2.5, "stroke-linejoin": "round", "stroke-linecap": "round" }));

    visible.forEach((entry, index) => {
      const isBest = entry.rotation === built.bestRotation;
      const isCurrent = index === visible.length - 1;
      svg.append(svgEl("circle", {
        cx: xAt(index),
        cy: yAt(entry.cumulativeProfit),
        r: isBest ? 5 : 3.5,
        fill: isBest ? "#d9a400" : isCurrent ? "#2f7d4f" : "#ffffff",
        stroke: isBest ? "#8a6400" : "#2f7d4f",
        "stroke-width": 2,
      }));
    });

    const last = visible.at(-1);
    const lastLabel = svgEl("text", { x: xAt(visible.length - 1), y: yAt(last.cumulativeProfit) - 8, "text-anchor": "middle", "font-size": 11, fill: "#343a32" });
    lastLabel.textContent = String(last.cumulativeProfit);
    svg.append(lastLabel);
    chartBody.append(svg);
  }

  render();
}
