import {
  MAX_ATTACKS,
  MAX_DURATION,
  MAX_GAP,
  buildSteps,
  randomizeTeemo,
} from "./teemo-core.js?v=510";
import {
  actionButton,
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
} from "./shared.js";

const AUTO_DELAY_MS = 1400;
const DEFAULT_LIMITS = Object.freeze({ maxAttacks: 6, maxDuration: 5, maxGap: 8 });

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Teemo Attacking", "Teemo Attacking"),
    description: t(
      "รวมช่วงเวลาที่พิษมีผลจากการโจมตีแต่ละครั้ง โดยนับเวลาที่ทับกันเพียงครั้งเดียว",
      "Place poison intervals from each attack on a timeline and count the total poisoned time without double-counting overlaps, with randomized parameters.",
    ),
  });

  let limits = { ...DEFAULT_LIMITS };
  let steps = [];
  let stepIndex = 0;
  let autoTimer = null;
  let autoRunning = false;

  const instanceLabel = element("p", "tm-instance");

  const attackSection = element("section", "tm-panel");
  const attackLabel = element("p", "tm-panel-label", t("จังหวะการโจมตี", "Attack times"));
  const attackHint = element(
    "p",
    "tm-panel-note",
    t("แต่ละการ์ดคือเวลาที่ Teemo โจมตี; การ์ดในขั้นนี้ถูกไฮไลต์", "Each card is an attack time; the current step's attack is highlighted."),
  );
  const attackTiles = element("div", "tm-attacks");
  attackTiles.setAttribute("role", "list");
  attackSection.append(attackLabel, attackHint, attackTiles);

  const timelineSection = element("section", "tm-panel");
  const timelineLabel = element("p", "tm-panel-label", t("ไทม์ไลน์พิษ", "Poison timeline"));
  const timelineHint = element(
    "p",
    "tm-panel-note",
    t("สีเขียวคือช่วงที่พิษรวมแล้ว เส้นส้มคือช่วงของการโจทย์ขั้นนี้ และช่วงที่ทับซ้อนไม่ถูกนับซ้อน", "Green is the merged poison coverage, orange is the current attack's interval, and overlaps are not counted twice."),
  );
  const timeline = element("div", "tm-timeline");
  timelineSection.append(timelineLabel, timelineHint, timeline);

  const logSection = element("section", "tm-panel");
  const logLabel = element("p", "tm-panel-label", t("บันทึกการโจทย์", "Attack log"));
  const logHint = element(
    "p",
    "tm-panel-note",
    t("แต่ละแถวแสดงช่วง, ประเภท, เวลาที่เพิ่ม, และผลรวมรวมหลังการโจทย์ครั้งนั้น", "Each row shows the interval, type, added time, and the running total after that attack."),
  );
  const logScroll = element("div", "tm-log-scroll");
  const log = element("div", "tm-log");
  logScroll.append(log);
  logSection.append(logLabel, logHint, logScroll);

  const stepCard = element("section", "tm-step-card");
  const kicker = element("p", "tm-kicker");
  const title = element("h3", "tm-title");
  const body = element("p", "tm-body");
  const math = element("pre", "tm-math");
  stepCard.append(kicker, title, body, math);

  const metrics = element("div", "tm-metrics");

  const answerPanel = element("section", "tm-answer-panel");
  const answerBody = element("div", "tm-answer-body");
  answerPanel.append(answerBody);
  answerPanel.hidden = true;

  shell.board.append(instanceLabel, attackSection, timelineSection, logSection, stepCard, metrics, answerPanel);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-outline");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), jumpToResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-secondary");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("วิธีแก้", "Approach"),
    t("รวมช่วงพิษแบบเรียงเวลา", "Merge poison intervals in time order"),
    t(
      "แต่ละการโจทย์เวล้า t สร้างช่วง [t, t+duration) วนตาม timeSeries ที่เรียงเวลาแล้ว: ถ้าเริ่มเท่าหรือหลังจุดสิ้นสุดของช่วงล่าสุด ให้เป็นช่วงใหม่และเติม duration ทั้งลงใน total ถ้าเริ่มก่อนจุดสิ้นสุดล่าสุด ช่วงนี้ทับซ้อน ให้ขยายจุดสิ้นสุดล่าสุดถ้าต้องและเติมแค่ส่วนที่เกินจุดสิ้นสุดล่าสุด สุดท้าย total คือความยาวของ union ของช่วง",
      "Each attack at time t creates [t, t+duration). Walk the ascending timeSeries: if the start is at or after the last merged end, add a new interval and add the full duration to total; if it starts before the last end, it overlaps, so extend the last interval when needed and add only the part beyond the last end. The final total is the length of the union.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ต้นทุน", "Cost"),
    t("ทำไมวิธีนี้ใช้", "Why this works"),
    "",
    [
      [t("รวมช่วง O(n)", "Linear merge"), "O(n)", t("วนการโจทย์ครั้งเดียวหลังเรียงเวลา", "one pass after sorting")],
      [t("ทุกคู่ของช่วง", "All pairs"), "O(n²)", t("ตรวจสอบทุกช่วงกับทุกช่วง", "compare every pair of intervals")],
      [t("นับเวลาทีละมิลลิวินาที", "Minute-by-minute"), "O(range)", t("เสียดสีเมื่อเวลาเป็นค่าจริงใหญ่", "wasteful when time values are large")],
      [t("พื้นที่", "Space"), "O(n)", t("ช่วงที่รวมแล้วและการบันทึกแต่ละขั้น", "merged intervals plus per-step records")],
    ],
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("เพดานตัวอย่าง", "Instance ceilings"),
  );
  const maxAttacksField = labelledInput(
    t(`จำนวนการโจทย์สูงสุด (1–${MAX_ATTACKS})`, `Max attacks (1–${MAX_ATTACKS})`),
    { type: "number", value: String(limits.maxAttacks), min: 1, max: MAX_ATTACKS, step: 1 },
  );
  const maxDurationField = labelledInput(
    t(`ระยะพิษสูงสุด (1–${MAX_DURATION})`, `Max duration (1–${MAX_DURATION})`),
    { type: "number", value: String(limits.maxDuration), min: 1, max: MAX_DURATION, step: 1 },
  );
  const maxGapField = labelledInput(
    t(`ช่วงเวลาสูงสุดระหว่างการโจทย์ (0–${MAX_GAP})`, `Max gap between attacks (0–${MAX_GAP})`),
    { type: "number", value: String(limits.maxGap), min: 0, max: MAX_GAP, step: 1 },
  );
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "ค่าเหล่านี้คือเพดาน การสุ่มจะเลือกจำนวนการโจทย์/ระยะพิษ/ช่วงเวลาไม่เกินเพดานและลองใหม่เพื่อได้ทั้งช่วงที่ขาดและช่วงที่ทับซ้อนเมื่อเป็นไปได้",
      "These are ceilings; random picks within them and retries for a mix of gaps and overlaps when possible.",
    ),
  );
  const applyLimitsButton = actionButton(
    t("ใช้เพดานและสุ่มใหม่", "Apply ceilings and randomize"),
    applyLimits,
    "button-outline",
  );
  settings.append(maxAttacksField.label, maxDurationField.label, maxGapField.label, settingsHint, applyLimitsButton);
  for (const field of [maxAttacksField, maxDurationField, maxGapField]) {
    field.input.addEventListener("input", () => field.input.setCustomValidity(""));
  }

  loadInstance(randomizeTeemo(limits), t("เริ่มต้นด้วยตัวอย่างใหม่", "Starting from a new random instance."));

  function nextStep() {
    if (!steps.length || steps[stepIndex].kind === "done") return;
    stopAuto();
    stepIndex += 1;
    render();
    const step = steps[stepIndex];
    if (step.kind === "done") finishDone();
    else setStatus(shell, statusFor(step));
  }

  function previousStep() {
    if (stepIndex === 0) return;
    stopAuto();
    stepIndex -= 1;
    clearFeedback(shell);
    render();
    setStatus(shell, steps[stepIndex].kind === "intro" ? defaultStatus() : statusFor(steps[stepIndex]));
  }

  function jumpToResult() {
    if (!steps.length || stepIndex === steps.length - 1) return;
    stopAuto();
    stepIndex = steps.length - 1;
    clearFeedback(shell);
    render();
    finishDone();
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    clearFeedback(shell);
    render();
    setStatus(shell, defaultStatus());
  }

  function toggleAuto() {
    if (!steps.length || steps[stepIndex].kind === "done") return;
    if (autoTimer !== null) {
      stopAuto();
      return;
    }
    autoRunning = true;
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    autoTimer = window.setInterval(() => {
      if (steps[stepIndex].kind === "done") {
        stopAuto();
        return;
      }
      stepIndex += 1;
      render();
      if (steps[stepIndex].kind === "done") {
        stopAuto();
        finishDone();
      }
    }, AUTO_DELAY_MS);
  }

  function stopAuto() {
    if (autoTimer !== null) window.clearInterval(autoTimer);
    autoTimer = null;
    autoRunning = false;
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
  }

  function finishDone() {
    const step = steps[stepIndex];
    setStatus(shell, t("หาผลลัพธ์แล้ว", "Result ready"), "success");
    showFeedback(
      shell,
      "success",
      t(`พิษรวม ${step.total} · ${step.merged.length} ช่วงที่รวม`, `Total poison ${step.total} · ${step.merged.length} merged intervals`),
    );
  }

  function defaultStatus() {
    const step = steps[0];
    return t(
      `attacks=${step.n} · duration=${step.duration} · กดขั้นถัดไปเพื่อรวมช่วงพิษ`,
      `attacks=${step.n} · duration=${step.duration} · press next to merge the poison intervals.`,
    );
  }

  function statusFor(step) {
    if (step.kind === "intro") return defaultStatus();
    if (step.kind === "attack") {
      return t(
        `การโจทย์ ${step.attackIndex + 1} t=${step.record.time} · เพิ่ม ${step.record.added} · total ${step.total}`,
        `Attack ${step.attackIndex + 1} t=${step.record.time} · added ${step.record.added} · total ${step.total}`,
      );
    }
    return t(`ขั้น ${stepIndex + 1} จาก ${steps.length}`, `Step ${stepIndex + 1} of ${steps.length}`);
  }

  function applyLimits() {
    const next = {
      maxAttacks: maxAttacksField.input.valueAsNumber,
      maxDuration: maxDurationField.input.valueAsNumber,
      maxGap: maxGapField.input.valueAsNumber,
    };
    const valid = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
    maxAttacksField.input.setCustomValidity(
      valid(next.maxAttacks, 1, MAX_ATTACKS) ? "" : t(`ใส่จำนวนการโจทย์ 1–${MAX_ATTACKS}`, `Enter an attack-count ceiling from 1 to ${MAX_ATTACKS}.`),
    );
    maxDurationField.input.setCustomValidity(
      valid(next.maxDuration, 1, MAX_DURATION) ? "" : t(`ใส่ระยะพิษ 1–${MAX_DURATION}`, `Enter a duration ceiling from 1 to ${MAX_DURATION}.`),
    );
    maxGapField.input.setCustomValidity(
      valid(next.maxGap, 0, MAX_GAP) ? "" : t(`ใส่ช่วงเวลา 0–${MAX_GAP}`, `Enter a gap ceiling from 0 to ${MAX_GAP}.`),
    );
    const fields = [maxAttacksField.input, maxDurationField.input, maxGapField.input];
    if (!fields.every((field) => field.reportValidity())) return;
    limits = next;
    randomize(t("ใช้เพดานใหม่และสร้างตัวอย่าง", "New ceilings applied and a new instance generated."));
  }

  function randomize(notice) {
    const next = randomizeTeemo(limits);
    loadInstance(next, notice ?? t("สุ่มพารามิเตอร์ใหม่", "New random parameters."));
  }

  function loadInstance(nextInstance, notice) {
    steps = buildSteps(nextInstance);
    stepIndex = 0;
    stopAuto();
    clearFeedback(shell);
    render();
    setStatus(shell, notice || defaultStatus());
  }

  function render() {
    if (!steps.length) return;
    const step = steps[stepIndex];
    instanceLabel.textContent = t(
      `ตัวอย่าง: attacks=${step.n} · duration=${step.duration} · เพดาน ${limits.maxAttacks}/${limits.maxDuration}/${limits.maxGap} · times=[${step.timeSeries.join(", ")}]`,
      `Instance: attacks=${step.n} · duration=${step.duration} · ceilings ${limits.maxAttacks}/${limits.maxDuration}/${limits.maxGap} · times=[${step.timeSeries.join(", ")}]`,
    );

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = step.kind === "done";
    nextButton.textContent = step.kind === "done"
      ? t("เสร็จสิ้น", "Done")
      : stepIndex === 0
        ? t("เริ่ม", "Start")
        : t("ขั้นถัดไป", "Next step");
    autoButton.disabled = step.kind === "done";
    resultButton.disabled = stepIndex === steps.length - 1;
    autoButton.textContent = autoRunning ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");

    const copy = stepCopy(step);
    kicker.textContent = t(`ขั้น ${stepIndex + 1} จาก ${steps.length}`, `Step ${stepIndex + 1} of ${steps.length}`);
    title.textContent = copy.title;
    body.textContent = copy.text;
    math.textContent = copy.math ?? "";
    math.hidden = !copy.math;

    renderAttacks(step);
    renderTimeline(step);
    renderLog(step);
    renderMetrics(step);
    renderAnswer(step);
  }

  function stepCopy(step) {
    if (step.kind === "intro") {
      return {
        title: t("เริ่มจากไทม์ไลน์การโจทย์", "Start with the attack timeline"),
        text: t(
          `timeSeries=[${step.timeSeries.join(", ")}] · duration=${step.duration} แต่ละการโจทย์สร้างช่วง [t, t+duration) เวลาพิษรวมคือความยาวของช่วงที่รวมกัน ทับซ้อนไม่นับซ้อน วนตามลำดับ: ถ้าเริ่มเท่าหรือหลังจุดสิ้นสุดล่าสุดจะเพิ่มครบ duration ถ้าเริ่มก่อนจุดสิ้นสุดล่าสุดจะขยายจุดสิ้นสุดล่าสุดและเฉพาะส่วนที่เกิน`,
          `timeSeries=[${step.timeSeries.join(", ")}] · duration=${step.duration}. Each attack creates [t, t+duration); the total is the union length, with overlaps counted once. Walk in time order: start at or after the last end adds the full duration; starting earlier extends the last interval and adds only the part beyond it.`,
        ),
        math: `attacks=${step.n} · duration=${step.duration} · last end=${step.timeSeries.at(-1) + step.duration}`,
      };
    }
    if (step.kind === "attack") {
      const { record } = step;
      const relation = record.relation === "new"
        ? t("ไม่ทับซ้อนกับจุดสิ้นสุดล่าสุด", "does not overlap the last interval")
        : t("ทับซ้อนกับจุดสิ้นสุดล่าสุด", "overlaps the last interval");
      return {
        title: t(`การโจทย์ ${step.attackIndex + 1}: t = ${record.time}`, `Attack ${step.attackIndex + 1}: t = ${record.time}`),
        text: t(
          `ช่วง [${record.start}, ${record.end}) · ${relation} · จุดสิ้นสุดล่าสุดจบ ${record.lastEndBefore ?? "—"} → ${record.lastEndAfter ?? "—"} · เพิ่ม ${record.added} · total ${record.totalBefore} → ${record.totalAfter}`,
          `Interval [${record.start}, ${record.end}) · ${relation} · last end ${record.lastEndBefore ?? "—"} → ${record.lastEndAfter ?? "—"} · added ${record.added} · total ${record.totalBefore} → ${record.totalAfter}`,
        ),
        math: `added ${record.added} · total ${record.totalAfter} · merged ${step.merged.length}`,
      };
    }
    return {
      title: t(`พิษรวม ${step.total}`, `Total poison ${step.total}`),
      text: t(
        `attacks=${step.n} · duration=${step.duration} · ช่วงที่รวม ${step.merged.length} · total=${step.total} ผลรวมของเวลาเพิ่มทุกครั้งเท่ากัน`,
        `attacks=${step.n} · duration=${step.duration} · ${step.merged.length} merged intervals · total=${step.total}; the per-attack added times sum to the total.`,
      ),
      math: `total ${step.total} · merged ${step.merged.length} · attacks ${step.n}`,
    };
  }

  function renderAttacks(step) {
    const current = step.kind === "attack" ? step.attackIndex : null;
    attackTiles.replaceChildren(
      ...step.timeSeries.map((time, index) => {
        const classes = ["tm-attack"];
        if (current === index) classes.push("is-current");
        const tile = element("div", classes.join(" "));
        tile.setAttribute("role", "listitem");
        tile.setAttribute(
          "aria-label",
          t(`การโจทย์ ${index} เวลา ${time}`, `attack ${index} at time ${time}`),
        );
        tile.append(
          element("strong", "", `#${index}`),
          element("code", "", `t=${time}`),
        );
        return tile;
      }),
    );
  }

  function renderTimeline(step) {
    const maxEnd = Math.max(1, step.timeSeries.at(-1) + step.duration);
    const wrap = element("div", "tm-timeline");
    const labels = element("div", "tm-timeline-labels");
    labels.append(element("span", "", "0"), element("span", "", String(maxEnd)));
    const track = element("div", "tm-track");
    track.setAttribute("role", "img");
    track.setAttribute(
      "aria-label",
      t(
        `ช่วงพิษรวม: ${step.merged.map((interval) => `[${interval.start}, ${interval.end})`).join(", ") || "ว่าง"}`,
        `merged poison intervals: ${step.merged.map((interval) => `[${interval.start}, ${interval.end})`).join(", ") || "none"}`,
      ),
    );
    for (const interval of step.merged) {
      const segment = element("div", "tm-segment");
      segment.style.left = `${(interval.start / maxEnd) * 100}%`;
      segment.style.width = `${((interval.end - interval.start) / maxEnd) * 100}%`;
      segment.setAttribute(
        "aria-label",
        t(`ช่วง ${interval.start} ถึง ${interval.end}`, `interval ${interval.start} to ${interval.end}`),
      );
      track.append(segment);
    }
    if (step.kind === "attack") {
      const { start, end } = step.record.newInterval;
      const next = element("div", "tm-new");
      next.style.left = `${(start / maxEnd) * 100}%`;
      next.style.width = `${((end - start) / maxEnd) * 100}%`;
      next.setAttribute(
        "aria-label",
        t(`การโจทย์ ${step.attackIndex + 1} ช่วง ${start} ถึง ${end}`, `attack ${step.attackIndex + 1} interval ${start} to ${end}`),
      );
      track.append(next);
    }
    if (step.kind === "intro") {
      const empty = element("div", "tm-empty");
      empty.textContent = t("รอการโจทย์", "Waiting for attacks");
      track.append(empty);
    }
    const foot = element("div", "tm-timeline-foot");
    foot.append(
      element("span", "tm-total-badge", t(`รวม ${step.total}`, `Total ${step.total}`)),
      element("span", "tm-timeline-note", t("ความยาวของช่วงที่รวม", "length of the union")),
    );
    wrap.append(labels, track, foot);
    timeline.replaceChildren(wrap);
  }

  function renderLog(step) {
    const head = element("div", "tm-log-head");
    for (const [labelTh, labelEn] of [
      ["#", "#"],
      ["เวลา", "time"],
      ["จบ", "end"],
      ["ประเภท", "type"],
      ["เพิ่ม", "added"],
      ["รวม after", "total after"],
    ]) {
      head.append(element("span", "tm-log-cell", t(labelTh, labelEn)));
    }
    log.replaceChildren(head);

    if (step.records.length === 0) {
      const empty = element("div", "tm-log-empty");
      empty.textContent = t("ยังไม่มีการโจทย์", "No attacks yet");
      log.append(empty);
      return;
    }

    for (const record of step.records) {
      const row = element("div", "tm-log-row");
      if (step.kind === "attack" && record.index === step.attackIndex) row.classList.add("is-current");
      if (record.relation === "overlap") row.classList.add("is-overlap");
      const cells = [
        String(record.index + 1),
        String(record.time),
        String(record.end),
        record.relation === "new" ? t("ใหม่", "new") : t("ทับซ้อน", "overlap"),
        String(record.added),
        String(record.totalAfter),
      ];
      cells.forEach((value, index) => row.append(element("span", "tm-log-cell", value)));
      log.append(row);
    }
  }

  function renderMetrics(step) {
    const attacks = step.kind === "intro" ? 0 : step.kind === "attack" ? step.index : step.n;
    const total = step.kind === "intro" ? 0 : step.total;
    const added = step.kind === "attack" ? String(step.record.added) : "—";
    metrics.replaceChildren(
      metric(t("การโจทย์ที่ผ่าน", "Attacks processed"), String(attacks)),
      metric(t("ระยะพิษ", "Duration"), String(step.duration)),
      metric(t("เวลาพิษรวม", "Total poison"), String(total)),
      metric(t("เพิ่มในขั้นนี้", "Added this step"), added),
    );
  }

  function metric(label, value) {
    const item = element("div", "tm-metric");
    item.append(element("span", "", label), element("strong", "", value));
    return item;
  }

  function renderAnswer(step) {
    if (step.kind !== "done") {
      answerPanel.hidden = true;
      answerBody.replaceChildren();
      return;
    }
    answerPanel.hidden = false;
    const pieces = [
      element("h3", "tm-answer-title", t(`พิษรวม ${step.total}`, `Total poison ${step.total}`)),
      element(
        "p",
        "tm-answer-text",
        t(
          `attacks=${step.n} · duration=${step.duration} · ช่วงที่รวม ${step.merged.length} · total=${step.total}`,
          `attacks=${step.n} · duration=${step.duration} · ${step.merged.length} merged intervals · total=${step.total}`,
        ),
      ),
    ];
    const intervalList = element("div", "tm-answer-list");
    intervalList.setAttribute("aria-label", t("ช่วงที่พิษรวม", "Merged poison intervals"));
    intervalList.append(
      ...step.merged.map((interval) => {
        const chip = element("span", "tm-interval-chip");
        chip.append(
          element("strong", "", `[${interval.start}, ${interval.end})`),
          element("span", "", `= ${interval.end - interval.start}`),
        );
        return chip;
      }),
    );
    pieces.push(intervalList);

    const breakdown = element("div", "tm-breakdown");
    breakdown.setAttribute("aria-label", t("การเพิ่มแต่ละครั้ง", "Per-attack additions"));
    breakdown.append(
      ...step.records.map((record) => {
        const chip = element("span", `tm-breakdown-chip ${record.relation === "new" ? "is-new" : "is-overlap"}`);
        chip.append(
          element("strong", "", `#${record.index + 1}`),
          element("code", "", `+${record.added}`),
        );
        return chip;
      }),
    );
    pieces.push(breakdown);
    pieces.push(
      element("p", "tm-budget", t(`total ${step.total} · merged ${step.merged.length} · attacks ${step.n}`, `total ${step.total} · merged ${step.merged.length} · attacks ${step.n}`)),
      element("p", "tm-answer-note", t("ถ้าเริ่มเท่าจุดสิ้นสุดถือเป็นช่วงใหม่ และช่วงที่ทับซ้อนไม่ถูกนับซ้อน", "Starting exactly at the last end is a new interval; overlaps are not counted twice.")),
    );
    answerBody.replaceChildren(...pieces);
  }

  function legendItem(swatchClass, labelTh, labelEn) {
    const item = element("span", "tm-legend-item");
    item.append(element("span", `tm-legend-swatch ${swatchClass}`));
    item.append(document.createTextNode(t(labelTh, labelEn)));
    return item;
  }

  // The legend lives in the timeline panel's note area via a small static row.
  const timelineLegend = element("div", "tm-table-legend");
  timelineSection.append(timelineLegend);
  timelineLegend.replaceChildren(
    legendItem("is-segment", "ช่วงที่รวม", "merged interval"),
    legendItem("is-new", "การโจทย์ขั้นนี้", "current attack"),
    legendItem("", "ช่วงที่ยังไม่พิษ", "unpoisoned gap"),
  );
}