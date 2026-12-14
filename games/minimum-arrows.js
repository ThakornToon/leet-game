import {
  actionButton,
  createGameShell,
  element,
  labelledInput,
  randomInteger,
  setStatus,
  settingsPanel,
  sidePanel,
  t,
} from "./shared.js";
import {
  MAX_BALLOON_COUNT,
  MAX_TIME_RANGE,
  MIN_BALLOON_COUNT,
  MIN_TIME_RANGE,
  buildArrowSteps,
  generateBalloons,
} from "./minimum-arrows-core.js";

const AUTO_DELAY_MS = 850;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("ยิงลูกศรให้แตกน้อยที่สุด", "Minimum Number of Arrows to Burst Balloons"),
    description: t(
      "เรียงลูกโป่งตามปลายขวา แล้วเลือกจุดยิงที่ปลายลูกโป่งซึ่งจบเร็วที่สุด",
      "Sort balloons by their right endpoint and shoot at the earliest end that is not already covered.",
    ),
  });
  let balloonCount = 8;
  let timeRange = 24;
  let balloons = [];
  let steps = [];
  let stepIndex = 0;
  let autoTimer = null;

  const chart = element("section", "ma-chart");
  chart.setAttribute("aria-label", t("ลูกโป่งบนเส้นจำนวนพร้อมตำแหน่งลูกศร", "Balloons on a number line with arrow positions"));
  const chartHeading = element("p", "ma-chart-heading", t(
    "ช่วง [start, end] รวมจุดปลายทั้งสอง · ลูกศรยิงลงที่ค่า x",
    "Each [start, end] includes both endpoints · arrows shoot at x",
  ));
  const axis = element("div", "ma-axis");
  const rows = element("div", "ma-rows");
  const arrowsPanel = element("div", "ma-arrows-panel");
  const arrowsHeading = element("span", "ma-arrows-heading", t("ลูกศรที่ยิงแล้ว", "Arrows fired"));
  const arrowsList = element("div", "ma-arrows-list");
  arrowsPanel.append(arrowsHeading, arrowsList);
  chart.append(chartHeading, axis, rows, arrowsPanel);

  const stepPanel = element("section", "ma-step-panel");
  const progress = element("p", "ma-progress");
  const stepTitle = element("h3", "ma-step-title");
  const stepMessage = element("p", "ma-step-message");
  const stepStats = element("div", "ma-step-stats");
  stepPanel.append(progress, stepTitle, stepMessage, stepStats);

  const resultPanel = element("section", "ma-result-panel");
  const resultTitle = element("h3", "", t("ยิงครบแล้ว", "All balloons burst"));
  const resultText = element("p", "ma-result-text");
  resultPanel.append(resultTitle, resultText);
  resultPanel.hidden = true;
  shell.board.append(chart, stepPanel, resultPanel);

  const previousButton = actionButton(t("ย้อนหนึ่งขั้น", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("พิจารณาลูกโป่งถัดไป", "Consider next balloon"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomizeButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomizeParameters, "button-secondary");
  shell.actions.classList.add("ma-actions");
  shell.actions.append(previousButton, nextButton, autoButton, restartButton, randomizeButton);

  sidePanel(
    shell.sidebar,
    t("กลยุทธ์ Greedy", "Greedy strategy"),
    t("ยิงที่ปลายซึ่งจบเร็วที่สุด", "Shoot at the earliest end"),
    t(
      "เรียงตาม end จากน้อยไปมาก แล้วยิงที่ end ของลูกโป่งแรกที่ยังไม่แตก ลูกศรที่ตำแหน่ง x จะทำให้ทุกช่วงที่ start ≤ x ≤ end แตก รวมถึงช่วงที่แตะจุดปลายพอดี",
      "Sort by increasing end and shoot at the first unburst balloon's end. An arrow at x bursts every interval satisfying start ≤ x ≤ end, including one that touches the arrow exactly.",
    ),
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าตัวอย่างสุ่ม", "Random example settings"),
    t("จำนวนลูกโป่งและช่วงเวลา", "Balloon count and timeline"),
  );
  settings.classList.add("ma-settings");
  const countField = labelledInput(
    t(`จำนวนลูกโป่ง (${MIN_BALLOON_COUNT}–${MAX_BALLOON_COUNT})`, `Balloon count (${MIN_BALLOON_COUNT}–${MAX_BALLOON_COUNT})`),
    { type: "number", value: balloonCount, min: MIN_BALLOON_COUNT, max: MAX_BALLOON_COUNT, step: 1 },
  );
  const rangeField = labelledInput(
    t(`เวลาสูงสุด (${MIN_TIME_RANGE}–${MAX_TIME_RANGE})`, `Maximum time (${MIN_TIME_RANGE}–${MAX_TIME_RANGE})`),
    { type: "number", value: timeRange, min: MIN_TIME_RANGE, max: MAX_TIME_RANGE, step: 1 },
  );
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t("ตัวอย่างมีทั้งช่วงที่ยิงร่วมกันได้และช่วงที่ต้องใช้ลูกศรใหม่", "Each example has both overlapping and separated balloons."),
  );
  const applyButton = actionButton(t("ใช้ค่าและสุ่มใหม่", "Apply and randomize"), applySettings, "button-outline");
  settings.append(countField.label, rangeField.label, settingsHint, applyButton);
  countField.input.addEventListener("input", () => countField.input.setCustomValidity(""));
  rangeField.input.addEventListener("input", () => rangeField.input.setCustomValidity(""));

  newExample();

  function applySettings() {
    const nextCount = countField.input.valueAsNumber;
    const nextRange = rangeField.input.valueAsNumber;
    const countValid = Number.isInteger(nextCount) && nextCount >= MIN_BALLOON_COUNT && nextCount <= MAX_BALLOON_COUNT;
    const rangeValid = Number.isInteger(nextRange) && nextRange >= MIN_TIME_RANGE && nextRange <= MAX_TIME_RANGE;
    countField.input.setCustomValidity(
      countValid ? "" : t(`เลือกจำนวนเต็ม ${MIN_BALLOON_COUNT}–${MAX_BALLOON_COUNT}`, `Choose a whole number from ${MIN_BALLOON_COUNT} to ${MAX_BALLOON_COUNT}.`),
    );
    rangeField.input.setCustomValidity(
      rangeValid ? "" : t(`เลือกจำนวนเต็ม ${MIN_TIME_RANGE}–${MAX_TIME_RANGE}`, `Choose a whole number from ${MIN_TIME_RANGE} to ${MAX_TIME_RANGE}.`),
    );
    if (!countValid || !rangeValid) {
      if (!countValid) countField.input.reportValidity();
      else rangeField.input.reportValidity();
      return;
    }
    balloonCount = nextCount;
    timeRange = nextRange;
    newExample();
  }

  function randomizeParameters() {
    balloonCount = randomInteger(MIN_BALLOON_COUNT, MAX_BALLOON_COUNT);
    timeRange = randomInteger(MIN_TIME_RANGE, MAX_TIME_RANGE);
    countField.input.value = String(balloonCount);
    rangeField.input.value = String(timeRange);
    countField.input.setCustomValidity("");
    rangeField.input.setCustomValidity("");
    newExample();
  }

  function newExample() {
    stopAuto();
    balloons = generateBalloons({ count: balloonCount, timeRange });
    steps = buildArrowSteps(balloons);
    stepIndex = 0;
    render();
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    render();
  }

  function chartStat(label, value) {
    const item = element("div", "ma-stat");
    item.append(element("span", "ma-stat-label", label), element("strong", "", String(value)));
    return item;
  }

  function stepCopy(step) {
    if (step.kind === "intro") {
      return [
        t("เรียงลูกโป่งตามปลายขวา", "Sort balloons by their right endpoint"),
        t(
          "เริ่มจากลูกโป่งที่ end น้อยที่สุด แล้ววางลูกศรที่ end นั้น เพราะเป็นจุดที่ยังอยู่ในลูกโป่งปัจจุบันและเหลือโอกาสครอบคลุมลูกโป่งถัดไปมากที่สุด",
          "Start with the smallest end and shoot there. This hits the current balloon while leaving the best chance to cover later balloons.",
        ),
      ];
    }
    if (step.kind === "done") {
      return [
        t("ครบทุกลูกโป่งแล้ว", "Every balloon is covered"),
        t(
          `ใช้ลูกศร ${step.arrowCount} ดอก และทุกลูกโป่งมีจุดยิงอยู่ภายในช่วง`,
          `Use ${step.arrowCount} arrows; each balloon contains at least one shot position.`,
        ),
      ];
    }
    const { candidate } = step;
    if (step.kind === "shoot") {
      const reason = step.arrows.length === 1
        ? t("ยังไม่มีลูกศร", "No arrow has been fired yet")
        : t(`เริ่มที่ ${candidate.start} > ลูกศรล่าสุด ${step.arrows.at(-2)}`, `Start ${candidate.start} > last arrow ${step.arrows.at(-2)}`);
      return [
        t(`ยิงที่ x = ${step.arrowPosition}`, `Shoot at x = ${step.arrowPosition}`),
        t(
          `ลูกโป่ง [${candidate.start}, ${candidate.end}] ยังไม่โดน และ ${reason} จึงต้องยิงใหม่ที่ปลายขวา`,
          `Balloon [${candidate.start}, ${candidate.end}] is not hit yet and ${reason}, so fire a new arrow at its right endpoint.`,
        ),
      ];
    }
    return [
      t(`ลูกโป่ง [${candidate.start}, ${candidate.end}] แตกแล้ว`, `Balloon [${candidate.start}, ${candidate.end}] is already burst`),
      t(
        `ลูกศรที่ x = ${step.arrowPosition} อยู่ในช่วง เพราะ ${candidate.start} ≤ ${step.arrowPosition} ≤ ${candidate.end} จึงไม่ต้องยิงเพิ่ม`,
        `The arrow at x = ${step.arrowPosition} lies inside the interval: ${candidate.start} ≤ ${step.arrowPosition} ≤ ${candidate.end}. No new arrow is needed.`,
      ),
    ];
  }

  function render() {
    const step = steps[stepIndex];
    const ordered = step.ordered;
    const coveredIds = new Set(step.coveredIds);
    const processedIds = new Set(step.processedIds);
    const axisSpacer = element("span", "ma-axis-spacer");
    const ticks = element("div", "ma-axis-ticks");
    ticks.append(
      element("span", "", "0"),
      element("span", "", String(Math.floor(timeRange / 2))),
      element("span", "", String(timeRange)),
    );
    axis.replaceChildren(axisSpacer, ticks);

    rows.replaceChildren(...ordered.map((balloon, index) => {
      const current = step.candidate?.id === balloon.id;
      const status = current
        ? step.kind
        : coveredIds.has(balloon.id) ? "popped" : processedIds.has(balloon.id) ? "missed" : "pending";
      const row = element("div", `ma-row is-${status}`);
      const label = element("span", "ma-balloon-label", `B${balloon.id + 1} [${balloon.start}, ${balloon.end}]`);
      const track = element("div", "ma-track");
      track.setAttribute("aria-label", t(
        `ลูกโป่ง ${balloon.start} ถึง ${balloon.end}`,
        `Balloon from ${balloon.start} to ${balloon.end}`,
      ));
      step.arrows.forEach((position, arrowIndex) => {
        const marker = element("span", `ma-arrow-marker${step.kind === "shoot" && arrowIndex === step.arrows.length - 1 ? " is-new" : ""}`);
        marker.style.left = `${(position / timeRange) * 100}%`;
        track.append(marker);
      });
      const bar = element("span", "ma-balloon-bar");
      bar.style.left = `${(balloon.start / timeRange) * 100}%`;
      bar.style.width = `${((balloon.end - balloon.start) / timeRange) * 100}%`;
      bar.title = `[${balloon.start}, ${balloon.end}]`;
      track.append(bar);
      row.append(label, track);
      row.setAttribute("aria-label", t(
        `ลูกโป่ง ${index + 1}: ${balloon.start} ถึง ${balloon.end}, ${status}`,
        `Balloon ${index + 1}: ${balloon.start} to ${balloon.end}, ${status}`,
      ));
      return row;
    }));

    arrowsList.replaceChildren(...step.arrows.map((position, index) =>
      element("span", "ma-arrow-chip", t(`ลูกศร ${index + 1} ที่ ${position}`, `Arrow ${index + 1} at ${position}`)),
    ));
    if (step.arrows.length === 0) arrowsList.append(element("span", "ma-no-arrows", t("ยังไม่ได้ยิง", "No arrows fired yet")));

    progress.textContent = t(`ขั้นที่ ${stepIndex + 1} จาก ${steps.length}`, `Step ${stepIndex + 1} of ${steps.length}`);
    const [title, message] = stepCopy(step);
    stepTitle.textContent = title;
    stepMessage.textContent = message;
    stepStats.replaceChildren(
      chartStat(t("พิจารณาแล้ว", "Processed"), step.processedCount),
      chartStat(t("ยิงแล้ว", "Arrows fired"), step.arrows.length),
      chartStat(t("แตกแล้ว", "Balloons burst"), step.coveredIds.length),
    );

    resultPanel.hidden = step.kind !== "done";
    if (step.kind === "done") {
      resultText.textContent = t(
        `จำนวนลูกศรขั้นต่ำ: ${step.arrowCount} ดอก`,
        `Minimum arrows required: ${step.arrowCount}`,
      );
      setStatus(shell, t("ยิงครบทุกลูกโป่งแล้ว", "Every balloon has been burst"), "success");
    } else {
      setStatus(shell, t("กำลังพิจารณาตาม end จากน้อยไปมาก", "Scanning in increasing end order"));
    }
    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = step.kind === "done";
    autoButton.disabled = step.kind === "done";
    autoButton.textContent = autoTimer === null ? t("เล่นอัตโนมัติ", "Auto play") : t("หยุดเล่นอัตโนมัติ", "Stop autoplay");
  }

  function stopAuto() {
    if (autoTimer !== null) {
      clearInterval(autoTimer);
      autoTimer = null;
    }
  }

  function previousStep() {
    stopAuto();
    stepIndex = Math.max(0, stepIndex - 1);
    render();
  }

  function nextStep() {
    stopAuto();
    stepIndex = Math.min(steps.length - 1, stepIndex + 1);
    render();
  }

  function toggleAuto() {
    if (autoTimer !== null) {
      stopAuto();
      render();
      return;
    }
    autoTimer = setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      if (stepIndex === steps.length - 1) stopAuto();
      render();
    }, AUTO_DELAY_MS);
    render();
  }
}
