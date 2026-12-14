import {
  actionButton,
  clearFeedback,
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
  MAX_INTERVAL_COUNT,
  MAX_TIME_RANGE,
  MIN_INTERVAL_COUNT,
  MIN_TIME_RANGE,
  buildNonOverlappingSteps,
  generateIntervals,
} from "./non-overlapping-intervals-core.js";

const AUTO_DELAY_MS = 850;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("ลบช่วงเวลาที่ทับกันให้น้อยที่สุด", "Non-overlapping Intervals"),
    description: t(
      "ดู greedy ทีละช่วง: เรียงตามเวลาสิ้นสุด แล้วเก็บช่วงที่เริ่มหลังหรือพร้อมเวลาสิ้นสุดของช่วงก่อนหน้า",
      "Follow the greedy scan one interval at a time: sort by end time and keep intervals that start at or after the last kept end.",
    ),
  });
  let intervalCount = 8;
  let timeRange = 20;
  let intervals = [];
  let steps = [];
  let stepIndex = 0;
  let autoTimer = null;

  const chart = element("section", "ni-chart");
  chart.setAttribute("aria-label", t("แผนภาพช่วงเวลาที่เรียงตามเวลาสิ้นสุด", "Intervals sorted by end time"));
  const chartHeading = element("p", "ni-chart-heading", t("เรียงตามเวลาสิ้นสุด · ช่วงที่แตะกันนับว่าไม่ทับ", "Sorted by end time · touching intervals do not overlap"));
  const axis = element("div", "ni-axis");
  const rows = element("div", "ni-rows");
  chart.append(chartHeading, axis, rows);

  const stepCard = element("section", "ni-step-card");
  const progress = element("p", "ni-progress");
  const stepTitle = element("h3", "ni-step-title");
  const stepDescription = element("p", "ni-step-description");
  const stepStats = element("div", "ni-step-stats");
  stepCard.append(progress, stepTitle, stepDescription, stepStats);

  const decisionPanel = element("section", "ni-decision-panel");
  const decisionTitle = element("h3", "", t("ช่วงที่เก็บไว้", "Intervals kept so far"));
  const acceptedList = element("div", "ni-accepted-list");
  decisionPanel.append(decisionTitle, acceptedList);

  const resultPanel = element("section", "ni-result");
  const resultTitle = element("h3", "", t("ผลลัพธ์", "Result"));
  const resultText = element("p", "ni-result-text");
  resultPanel.append(resultTitle, resultText);
  resultPanel.hidden = true;
  shell.board.append(chart, stepCard, decisionPanel, resultPanel);

  const previousButton = actionButton(t("ย้อนหนึ่งขั้น", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("พิจารณาช่วงถัดไป", "Consider next interval"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-outline");
  const restartButton = actionButton(t("เริ่มสแกนใหม่", "Restart scan"), restart, "button-outline");
  const newExampleButton = actionButton(t("สุ่มช่วงเวลาใหม่", "New random intervals"), newExample, "button-secondary");
  const randomizeButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomizeParameters, "button-secondary");
  shell.actions.append(previousButton, nextButton, autoButton, restartButton, newExampleButton, randomizeButton);

  sidePanel(
    shell.sidebar,
    t("กลยุทธ์ Greedy", "Greedy strategy"),
    t("เก็บช่วงที่จบเร็วที่สุด", "Keep the earliest finish"),
    t(
      "พิจารณาตามเวลาสิ้นสุดจากน้อยไปมาก ถ้าช่วงใหม่เริ่มก่อนเวลาสิ้นสุดของช่วงที่เก็บล่าสุด แปลว่าทับกันและควรลบ มิฉะนั้นให้เก็บไว้",
      "Scan intervals by increasing end time. If a candidate starts before the last kept end, it overlaps and should be removed; otherwise keep it.",
    ),
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("จำนวนช่วงและช่วงเวลา", "Interval count and timeline"),
  );
  settings.classList.add("ni-settings");
  const countField = labelledInput(
    t(`จำนวนช่วง (${MIN_INTERVAL_COUNT}–${MAX_INTERVAL_COUNT})`, `Interval count (${MIN_INTERVAL_COUNT}–${MAX_INTERVAL_COUNT})`),
    { type: "number", value: intervalCount, min: MIN_INTERVAL_COUNT, max: MAX_INTERVAL_COUNT, step: 1 },
  );
  const rangeField = labelledInput(
    t(`เวลาสิ้นสุดสูงสุด (${MIN_TIME_RANGE}–${MAX_TIME_RANGE})`, `Maximum time (${MIN_TIME_RANGE}–${MAX_TIME_RANGE})`),
    { type: "number", value: timeRange, min: MIN_TIME_RANGE, max: MAX_TIME_RANGE, step: 1 },
  );
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t("การสุ่มจะมีช่วงทับกันอย่างน้อยหนึ่งคู่เพื่อให้เห็นการตัดสินใจ", "Each generated example includes at least one overlapping pair."),
  );
  const applyButton = actionButton(t("ใช้ค่าและสุ่มใหม่", "Apply and randomize"), applySettings, "button-outline");
  settings.append(countField.label, rangeField.label, settingsHint, applyButton);
  countField.input.addEventListener("input", () => countField.input.setCustomValidity(""));
  rangeField.input.addEventListener("input", () => rangeField.input.setCustomValidity(""));

  newExample();

  function setRangeValidity(field, value, min, max, label) {
    const valid = Number.isInteger(value) && value >= min && value <= max;
    field.input.setCustomValidity(
      valid ? "" : t(`ใส่${label}เป็นจำนวนเต็ม ${min}–${max}`, `Enter ${label} as a whole number from ${min} to ${max}.`),
    );
    return valid;
  }

  function applySettings() {
    const nextCount = countField.input.valueAsNumber;
    const nextRange = rangeField.input.valueAsNumber;
    const validCount = setRangeValidity(countField, nextCount, MIN_INTERVAL_COUNT, MAX_INTERVAL_COUNT, t("จำนวนช่วง", "interval count"));
    const validRange = setRangeValidity(rangeField, nextRange, MIN_TIME_RANGE, MAX_TIME_RANGE, t("เวลาสูงสุด", "maximum time"));
    if (!validCount || !validRange) {
      countField.input.reportValidity();
      rangeField.input.reportValidity();
      return;
    }
    intervalCount = nextCount;
    timeRange = nextRange;
    newExample();
  }

  function newExample() {
    stopAuto();
    intervals = generateIntervals({ count: intervalCount, timeRange });
    steps = buildNonOverlappingSteps(intervals);
    stepIndex = 0;
    clearFeedback(shell);
    render();
  }

  function randomizeParameters() {
    intervalCount = randomInteger(MIN_INTERVAL_COUNT, MAX_INTERVAL_COUNT);
    timeRange = randomInteger(MIN_TIME_RANGE, MAX_TIME_RANGE);
    countField.input.setCustomValidity("");
    rangeField.input.setCustomValidity("");
    countField.input.value = String(intervalCount);
    rangeField.input.value = String(timeRange);
    newExample();
  }

  function stepCopy(step) {
    if (step.kind === "intro") {
      return [
        t("เริ่มจากช่วงที่จบก่อน", "Start with the earliest finish"),
        t(
          "เรียงช่วงตาม end จากน้อยไปมาก แล้วเริ่มสแกนโดยยังไม่มีช่วงที่เก็บไว้",
          "Sort intervals by increasing end time, then scan with no interval kept yet.",
        ),
      ];
    }
    if (step.kind === "done") {
      return [
        t("สแกนครบแล้ว", "Scan complete"),
        t(
          `เก็บได้ ${step.keptCount} ช่วง จึงต้องลบอย่างน้อย ${step.minimumRemovals} ช่วง`,
          `Keep ${step.keptCount} intervals, so the minimum removals is ${step.minimumRemovals}.`,
        ),
      ];
    }
    const { candidate, decision, reason, lastEndBefore } = step;
    if (reason === "first") {
      return [
        t(`พิจารณาช่วง [${candidate.start}, ${candidate.end}]`, `Consider [${candidate.start}, ${candidate.end}]`),
        t(`ยังไม่มีช่วงก่อนหน้า จึงเก็บช่วงแรกไว้และกำหนด end ล่าสุดเป็น ${candidate.end}`, `No earlier interval is kept, so keep this first one; last end becomes ${candidate.end}.`),
      ];
    }
    if (decision === "keep") {
      return [
        t(`เก็บช่วง [${candidate.start}, ${candidate.end}]`, `Keep [${candidate.start}, ${candidate.end}]`),
        t(
          `เริ่มที่ ${candidate.start} ≥ end ล่าสุด ${lastEndBefore} จึงไม่ทับกัน`,
          `Start ${candidate.start} ≥ last kept end ${lastEndBefore}, so the intervals do not overlap.`,
        ),
      ];
    }
    return [
      t(`ลบช่วง [${candidate.start}, ${candidate.end}]`, `Remove [${candidate.start}, ${candidate.end}]`),
      t(
        `เริ่มที่ ${candidate.start} < end ล่าสุด ${lastEndBefore} จึงทับกัน; เก็บช่วงก่อนหน้าที่จบเร็วกว่า`,
        `Start ${candidate.start} < last kept end ${lastEndBefore}, so it overlaps; keep the earlier-finishing interval.`,
      ),
    ];
  }

  function stat(label, value) {
    const item = element("div", "ni-stat");
    item.append(element("span", "ni-stat-label", label), element("strong", "", String(value)));
    return item;
  }

  function render() {
    const step = steps[stepIndex];
    const acceptedIds = new Set(step.accepted.map((interval) => interval.id));
    const removedIds = new Set(step.removed.map((interval) => interval.id));
    const ordered = step.ordered;
    const axisSpacer = element("span", "ni-axis-spacer");
    const axisTicks = element("span", "ni-axis-ticks");
    axisTicks.append(
      element("span", "", "0"),
      element("span", "", String(Math.floor(timeRange / 2))),
      element("span", "", String(timeRange)),
    );
    axis.replaceChildren(axisSpacer, axisTicks);
    rows.replaceChildren(...ordered.map((interval, index) => {
      const current = step.candidate?.id === interval.id;
      const status = current
        ? step.decision
        : acceptedIds.has(interval.id) ? "keep" : removedIds.has(interval.id) ? "remove" : "pending";
      const row = element("div", `ni-row is-${status}`);
      const label = element("span", "ni-interval-label", `I${interval.id + 1} [${interval.start}, ${interval.end}]`);
      const track = element("div", "ni-track");
      track.setAttribute("aria-label", t(
        `ช่วง ${interval.start} ถึง ${interval.end}`,
        `Interval ${interval.start} to ${interval.end}`,
      ));
      if (step.lastEnd !== null) {
        const boundary = element("span", "ni-boundary");
        boundary.style.left = `${(step.lastEnd / timeRange) * 100}%`;
        track.append(boundary);
      }
      const bar = element("span", "ni-bar");
      bar.style.left = `${(interval.start / timeRange) * 100}%`;
      bar.style.width = `${((interval.end - interval.start) / timeRange) * 100}%`;
      bar.title = `[${interval.start}, ${interval.end}]`;
      track.append(bar);
      row.append(label, track);
      row.setAttribute("aria-label", t(
        `ช่วง ${index + 1}: ${interval.start} ถึง ${interval.end}, ${status}`,
        `Interval ${index + 1}: ${interval.start} to ${interval.end}, ${status}`,
      ));
      return row;
    }));

    progress.textContent = t(`ขั้นที่ ${stepIndex + 1} จาก ${steps.length}`, `Step ${stepIndex + 1} of ${steps.length}`);
    const [title, description] = stepCopy(step);
    stepTitle.textContent = title;
    stepDescription.textContent = description;
    stepStats.replaceChildren(
      stat(t("พิจารณาแล้ว", "Processed"), step.processedCount),
      stat(t("เก็บไว้", "Kept"), step.accepted.length),
      stat(t("ลบ", "Removed"), step.removed.length),
    );

    decisionTitle.textContent = step.kind === "done" ? t("ช่วงที่เลือกได้", "Selected non-overlapping intervals") : t("ช่วงที่เก็บไว้", "Intervals kept so far");
    acceptedList.replaceChildren(...step.accepted.map((interval) =>
      element("span", "ni-accepted-chip", `[${interval.start}, ${interval.end}]`),
    ));
    if (step.accepted.length === 0) acceptedList.append(element("span", "ni-empty", t("ยังไม่มีช่วงที่เก็บไว้", "No intervals kept yet.")));

    resultPanel.hidden = step.kind !== "done";
    if (step.kind === "done") {
      resultText.textContent = t(
        `ลบขั้นต่ำ ${step.minimumRemovals} ช่วง · เก็บ ${step.keptCount} ช่วง`,
        `Minimum removals: ${step.minimumRemovals} · kept: ${step.keptCount}`,
      );
      setStatus(shell, t("สแกนเสร็จแล้ว","Scan complete"), "success");
    } else {
      clearFeedback(shell);
      setStatus(shell, step.kind === "intro"
        ? t("พร้อมเริ่มสแกนตามเวลาสิ้นสุด","Ready to scan by finish time")
        : t(`เก็บ end ล่าสุดไว้ที่ ${step.lastEnd ?? "—"}`, `Last kept end: ${step.lastEnd ?? "—"}`));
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

  function restart() {
    stopAuto();
    stepIndex = 0;
    clearFeedback(shell);
    render();
  }
}
