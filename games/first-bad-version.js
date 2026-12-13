import {
  actionButton,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  labelledInput,
  randomInteger,
  renderSearchRange,
  setStatus,
  showFeedback,
  sidePanel,
  settingsPanel,
  t,
} from "./shared.js";

const MIN_VERSIONS = 20;
const MAX_VERSIONS = 120;
const INITIAL_VERSIONS = 40;
const AUTO_DELAY_MS = 1300;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("ค้นหาเวอร์ชันเสีย", "Find the first bad version"),
    description: t(
      "ดู binary search ทีละขั้น: เลือกเวอร์ชันกึ่งกลาง ตรวจว่าเสียหรือดี แล้วตัดช่วงครึ่งหนึ่งจนเหลือเวอร์ชันเดียว",
      "Watch binary search step by step: test the middle version, use good/bad to halve the range, until one version remains.",
    ),
  });

  let versionCount = INITIAL_VERSIONS;
  let firstBad = randomInteger(1, versionCount);
  let steps = buildSteps(versionCount, firstBad);
  let stepIndex = 0;
  let autoPlaying = false;
  let autoTimer = null;

  const stepCard = element("section", "fbv-step-card");
  const kicker = element("p", "fbv-kicker");
  const title = element("h3", "");
  const body = element("p", "fbv-body");
  const math = element("p", "fbv-math");
  stepCard.append(kicker, title, body, math);

  const stripCard = element("section", "fbv-strip-card");
  const stripHead = element("div", "fbv-strip-head");
  const stripTitle = element("p", "fbv-strip-title", t("เวอร์ชันทั้งหมด", "All versions"));
  const stripMeta = element("span", "fbv-strip-meta", "");
  stripHead.append(stripTitle, stripMeta);
  const strip = element("div", "fbv-versions");
  strip.setAttribute("role", "img");
  const legend = element("div", "fbv-legend");
  legend.append(
    legendChip("is-in-range", t("อยู่ในช่วง", "In range")),
    legendChip("is-tested", t("ถูกตรวจ", "Tested")),
    legendChip("is-answer", t("คำตอบ", "Answer")),
  );
  stripCard.append(stripHead, strip, legend);

  const rangeHost = element("div", "search-range-host");
  const log = element("ol", "fbv-log");
  log.setAttribute("aria-label", t("ลำดับขั้น", "Step log"));

  const nextButton = actionButton(t("ถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Play auto"), toggleAuto, "button-secondary");
  const randomizeButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomizeParameters, "button-secondary");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const actionsRow = element("div", "game-actions fbv-actions");
  actionsRow.append(nextButton, autoButton, randomizeButton, restartButton);
  shell.actions.remove();
  shell.board.append(stepCard, actionsRow, stripCard, rangeHost, log);

  const idea = sidePanel(
    shell.sidebar,
    t("หลักการ", "The idea"),
    t("คุณสมบัติแบบหมวดหมู่", "Monotonic property"),
    t(
      "เวอร์ชันที่ดีตามด้วยเวอร์ชันที่เสียเสมอ ถ้าเวอร์ชันกลางเสีย คำตอบอยู่ที่กลางหรือก่อนหน้า ถ้าเครง คำตอบอยู่หลัง",
      "Good versions are always followed by bad ones. If the middle is bad, the answer is at or before it; if it is good, the answer is after it.",
    ),
  );
  idea.append(
    element(
      "ol",
      "module-side-description",
      t(
        "1. กำหนดช่วง low–high ที่อาจมีคำตอบ · 2. เลือกกลาง = floor((low+high)/2) · 3. กลางดีเลื่อน low ขึ้น กลางเสียลด high ลง · 4. เหลือช่วงเดียวคือคำตอบ",
        "1. Keep a low–high range that still contains the answer · 2. Pick mid = floor((low+high)/2) · 3. A good mid moves low up; a bad mid moves high down · 4. One version left is the answer.",
      ),
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("ต้นทุนของการค้นหา", "Search cost"),
    t("ตรวจครึ่งช่วงแต่ครั้ง เทียบกับตรวจต่อเนื่อง"),
    [
      [t("Binary search", "Binary search"), t("O(log n)", "O(log n)"), t("ทดสอบครึ่งช่วงแต่ละครั้ง", "Halve the range each test")],
      [t("Linear scan", "Linear scan"), t("O(n)", "O(n)"), t("ตรวจตั้งแต่ 1 ไปจนถึงคำตอบ", "Check from 1 up to the answer")],
    ],
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าพารามิเตอร์", "Parameters"),
    t("จำนวนเวอร์ชันและจุดเสียหาย", "Version count and first bad version"),
  );
  const nField = labelledInput(t("จำนวนเวอร์ชัน n", "Number of versions n"), {
    type: "number",
    value: String(versionCount),
    min: MIN_VERSIONS,
    max: MAX_VERSIONS,
  });
  const badField = labelledInput(t("เวอร์ชันเสียแรก (ว่าง = สุ่ม)", "First bad version (blank = random)"), {
    type: "number",
    min: 1,
    max: MAX_VERSIONS,
    placeholder: t("เช่น 27", "e.g. 27"),
  });
  const settingsHint = element(
    "p",
    "module-side-description",
    t(
      `n ตั้งแต่ ${MIN_VERSIONS}–${MAX_VERSIONS} · firstBad ต้องอยู่ใน 1–n · เว้นว่างให้ระบบสุ่มตำแหน่ง`,
      `n from ${MIN_VERSIONS}–${MAX_VERSIONS} · firstBad within 1–n · leave blank to randomize`,
    ),
  );
  const applyButton = actionButton(
    t("ใช้พารามิเตอร์และเริ่มใหม่", "Apply parameters and start"),
    applyParameters,
    "button-primary",
  );
  const randomParamsButton = actionButton(
    t("สุ่มพารามิเตอร์", "Randomize parameters"),
    randomizeParameters,
    "button-secondary",
  );
  settings.append(nField.label, badField.label, settingsHint, applyButton, randomParamsButton);
  nField.input.addEventListener("input", () => nField.input.setCustomValidity(""));
  badField.input.addEventListener("input", () => badField.input.setCustomValidity(""));
  badField.input.max = String(versionCount);

  function render() {
    const step = steps[stepIndex];
    const copy = stepCopy(step);
    kicker.textContent = t(`ขั้น ${stepIndex + 1} / ${steps.length}`, `Step ${stepIndex + 1} / ${steps.length}`);
    title.textContent = copy.title;
    body.textContent = copy.body;
    math.textContent = copy.math;

    renderStrip(step);
    renderRange(step);
    renderLog();

    const limit = Math.ceil(Math.log2(versionCount));
    stripMeta.textContent = t(
      step.kind === "done"
        ? `n = ${versionCount} · สูงสุด ${limit} ครั้ง · คำตอบ = ${firstBad}`
        : `n = ${versionCount} · สูงสุด ${limit} ครั้ง · คำตอบ = ?`,
      step.kind === "done"
        ? `n = ${versionCount} · at most ${limit} tests · answer = ${firstBad}`
        : `n = ${versionCount} · at most ${limit} tests · answer = ?`,
    );

    nextButton.disabled = stepIndex === steps.length - 1;
    nextButton.textContent = stepIndex === steps.length - 1
      ? t("อยู่ที่ขั้นสุดท้าย", "At the last step")
      : t("ถัดไป", "Next step");
    autoButton.textContent = autoPlaying ? t("พัก", "Pause") : t("เล่นอัตโนมัติ", "Play auto");

    scrollToStep(step);
  }

  function renderStrip(step) {
    const revealed = step.kind === "done";
    const chips = [];
    for (let version = 1; version <= versionCount; version += 1) {
      const classes = ["fbv-version"];
      if (revealed) {
        classes.push(version >= firstBad ? "is-bad" : "is-good");
      } else if (version === step.mid) {
        classes.push("is-tested");
      } else if (version < step.lowAfter || version > step.highAfter) {
        classes.push("is-out-of-range");
      } else {
        classes.push("is-in-range");
        if (version === step.lowAfter) classes.push("is-low-bound");
        if (version === step.highAfter) classes.push("is-high-bound");
      }
      if (step.kind === "done" && version === firstBad) classes.push("is-answer");

      const chip = element("span", classes.join(" "), String(version));
      chip.dataset.version = String(version);
      chip.setAttribute(
        "aria-label",
        t(
          `เวอร์ชัน ${version}${step.kind === "done" && version === firstBad ? " เป็นคำตอบ" : ""}`,
          `Version ${version}${step.kind === "done" && version === firstBad ? " is the answer" : ""}`,
        ),
      );
      chips.push(chip);
    }
    strip.replaceChildren(...chips);
    strip.setAttribute("aria-label", t(`ทุกเวอร์ชัน 1–${versionCount}`, `Versions 1–${versionCount}`));
  }

  function renderRange(step) {
    renderSearchRange(rangeHost, { min: 1, max: versionCount, low: step.lowAfter, high: step.highAfter });
  }

  function renderLog() {
    const items = steps.slice(0, stepIndex + 1).map((step, index) => {
      const item = element("li", `fbv-log-item${index === stepIndex ? " is-current" : ""}`);
      let label;
      let detail;
      if (step.kind === "intro") {
        label = t("เริ่ม", "Start");
        detail = t(`ช่วง 1–${versionCount}`, `Range 1–${versionCount}`);
      } else if (step.kind === "done") {
        label = t(`คำตอบ ${firstBad}`, `Answer ${firstBad}`);
        detail = t(`${step.tests} ครั้ง`, `${step.tests} tests`);
      } else {
        label = t(`ตรวจ ${step.mid}`, `Test ${step.mid}`);
        detail = `${step.bad ? t("เสีย", "bad") : t("ดี", "good")} → ${step.lowAfter}–${step.highAfter}`;
      }
      item.append(
        element("span", "fbv-log-index", String(index + 1)),
        element("span", "fbv-log-text", label),
        element("span", "fbv-log-detail", detail),
      );
      return item;
    });
    log.replaceChildren(...items);
  }

  function scrollToStep(step) {
    const target = step.kind === "done" ? firstBad : step.mid;
    if (target === null) return;
    const chip = strip.querySelector(`[data-version="${target}"]`);
    if (!chip) return;
    const left = chip.offsetLeft - (strip.clientWidth - chip.offsetWidth) / 2;
    strip.scrollTo({ left: Math.max(0, left), behavior: "auto" });
  }

  function stepCopy(step) {
    const limit = Math.ceil(Math.log2(versionCount));
    if (step.kind === "intro") {
      return {
        title: t("เริ่มช่วงค้นหา", "Start the search range"),
        body: t(
          `มี ${versionCount} เวอร์ชัน ให้หาเวอร์ชันเสียรายแรก ช่วงเริ่มคือ 1–${versionCount} และยังไม่ตรวจเวอร์ชันไหน`,
          `There are ${versionCount} versions. Find the first bad one; the range starts at 1–${versionCount} and nothing has been tested.`,
        ),
        math: `n = ${versionCount}\nlow = 1 · high = ${versionCount}\nmid = —`,
      };
    }

    if (step.kind === "compare") {
      if (step.bad) {
        return {
          title: t(`ตรวจเวอร์ชัน ${step.mid}: เสีย`, `Test version ${step.mid}: bad`),
          body: t(
            `เวอร์ชัน ${step.mid} เสีย ดังนั้นคำตอบอยู่ที่หรือก่อนหน้า ตัดครึ่งบนออก ช่วงใหม่ ${step.lowAfter}–${step.highAfter}`,
            `Version ${step.mid} is bad, so the answer is at or before it. Discard the upper half; new range ${step.lowAfter}–${step.highAfter}.`,
          ),
          math: `low = ${step.low} · high = ${step.high}\nmid = floor((${step.low}+${step.high})/2) = ${step.mid}\n${step.mid} ≥ firstBad → high = ${step.highAfter}\nช่วงใหม่: ${step.lowAfter}–${step.highAfter}`,
        };
      }
      return {
        title: t(`ตรวจเวอร์ชัน ${step.mid}: ดี`, `Test version ${step.mid}: good`),
        body: t(
          `เวอร์ชัน ${step.mid} ยังดี ดังนั้นคำตอบอยู่หลัง ${step.mid} เลื่อน low ขึ้น ช่วงใหม่ ${step.lowAfter}–${step.highAfter}`,
          `Version ${step.mid} is still good, so the answer is after ${step.mid}. Move low up; new range ${step.lowAfter}–${step.highAfter}.`,
        ),
        math: `low = ${step.low} · high = ${step.high}\nmid = floor((${step.low}+${step.high})/2) = ${step.mid}\n${step.mid} < firstBad → low = ${step.lowAfter}\nช่วงใหม่: ${step.lowAfter}–${step.highAfter}`,
      };
    }

    return {
      title: t(`เหลือเวอร์ชันเดียว: ${firstBad}`, `One version left: ${firstBad}`),
      body: t(
        `ช่วง ${step.low}–${step.high} เหลือแค่ ${firstBad} นี่คือเวอร์ชันเสียแรก ใช้ ${step.tests} ครั้ง (ขั้นต่ำแบบ binary search คือ ${limit} ครั้ง)`,
        `The range ${step.low}–${step.high} is a single version, ${firstBad}. Found it in ${step.tests} tests (the binary-search limit is ${limit}).`,
      ),
      math: `low = high = ${firstBad}\nคำตอบ = ${firstBad}\nใช้ ${step.tests} ครั้ง`,
    };
  }

  function nextStep() {
    if (stepIndex >= steps.length - 1) return;
    stopAuto();
    stepIndex += 1;
    render();
    if (stepIndex === steps.length - 1) finishRun();
    else setStatus(shell, t(`ไปที่ขั้น ${stepIndex + 1} / ${steps.length}`, `Step ${stepIndex + 1} of ${steps.length}`));
  }

  function finishRun() {
    const step = steps[stepIndex];
    setStatus(
      shell,
      t(
        `พบเวอร์ชันเสียแรกคือ ${firstBad} หลังจาก ${step.tests} ครั้ง`,
        `The first bad version is ${firstBad}, found in ${step.tests} tests.`,
      ),
      "success",
    );
    showFeedback(
      shell,
      "success",
      t(
        `ดูครบทุกขั้นแล้ว คำตอบคือ ${firstBad} (ขั้นต่ำควรใช้ไม่เกิน ${Math.ceil(Math.log2(versionCount))} ครั้ง)`,
        `You walked every step; the answer is ${firstBad} (binary search should need at most ${Math.ceil(Math.log2(versionCount))} tests).`,
      ),
    );
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    clearFeedback(shell);
    render();
    setStatus(shell, t("เริ่มที่ขั้นแรก กดถัดไปเพื่อดูการเดิน", "Back at the first step. Press Next step to walk the search."));
  }

  function toggleAuto() {
    if (autoPlaying) {
      stopAuto();
      render();
      setStatus(
        shell,
        t(`พาการเล่นอัตโนมัติ ที่ขั้น ${stepIndex + 1} / ${steps.length}`, `Auto-play paused at step ${stepIndex + 1} of ${steps.length}.`),
      );
      return;
    }
    if (stepIndex >= steps.length - 1) stepIndex = 0;
    startAuto();
  }

  function startAuto() {
    stopAuto();
    autoPlaying = true;
    render();
    setStatus(shell, t("กำลังเล่นอัตโนมัติ... กดพักเพื่อหยุดชั่วคราว", "Auto-playing... Press Pause to stop."));
    autoTimer = setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        finishAuto();
        return;
      }
      stepIndex += 1;
      render();
      if (stepIndex === steps.length - 1) finishAuto();
      else setStatus(shell, t(`กำลังเล่นอัตโนมัติ: ขั้น ${stepIndex + 1} / ${steps.length}`, `Auto-play: step ${stepIndex + 1} of ${steps.length}`));
    }, AUTO_DELAY_MS);
  }

  function finishAuto() {
    stopAuto();
    render();
    finishRun();
  }

  function stopAuto() {
    autoPlaying = false;
    if (autoTimer !== null) clearInterval(autoTimer);
    autoTimer = null;
  }

  function startRound(nextCount, nextBad) {
    stopAuto();
    versionCount = nextCount;
    firstBad = nextBad;
    steps = buildSteps(nextCount, nextBad);
    stepIndex = 0;
    nField.input.value = String(nextCount);
    nField.input.setCustomValidity("");
    badField.input.max = String(nextCount);
    clearFeedback(shell);
    render();
  }

  function applyParameters() {
    const nextCount = Number(nField.input.value);
    if (!Number.isInteger(nextCount) || nextCount < MIN_VERSIONS || nextCount > MAX_VERSIONS) {
      nField.input.setCustomValidity(t(
        `ใส่จำนวนเต็มตั้งแต่ ${MIN_VERSIONS} ถึง ${MAX_VERSIONS}`,
        `Enter a whole number from ${MIN_VERSIONS} to ${MAX_VERSIONS}.`,
      ));
      nField.input.reportValidity();
      return;
    }
    nField.input.setCustomValidity("");

    const rawBad = badField.input.value.trim();
    let nextBad;
    if (rawBad === "") {
      nextBad = randomInteger(1, nextCount);
    } else {
      nextBad = Number(rawBad);
      if (!Number.isInteger(nextBad) || nextBad < 1 || nextBad > nextCount) {
        badField.input.setCustomValidity(t(
          `เวอร์ชันเสียแรกต้องอยู่ในช่วง 1–${nextCount}`,
          `The first bad version must be between 1 and ${nextCount}.`,
        ));
        badField.input.reportValidity();
        return;
      }
      badField.input.setCustomValidity("");
    }

    badField.input.max = String(nextCount);
    startRound(nextCount, nextBad);
    setStatus(
      shell,
      t(
        `เริ่มใหม่: n = ${nextCount} · เวอร์ชันเสียแรก ${rawBad === "" ? "ถูกสุ่ม" : nextBad}`,
        `New round: n = ${nextCount} · first bad version ${rawBad === "" ? "randomized" : nextBad}.`,
      ),
    );
  }

  function randomizeParameters() {
    const nextCount = randomInteger(MIN_VERSIONS, MAX_VERSIONS);
    const nextBad = randomInteger(1, nextCount);
    nField.input.value = String(nextCount);
    nField.input.setCustomValidity("");
    badField.input.value = "";
    badField.input.max = String(nextCount);
    badField.input.setCustomValidity("");
    startRound(nextCount, nextBad);
    setStatus(
      shell,
      t(
        `สุ่มพารามิเตอร์: n = ${nextCount} · ตำแหน่งเสียหายถูกซ่อน`,
        `Randomized parameters: n = ${nextCount} · first bad version hidden.`,
      ),
    );
  }

  startRound(versionCount, firstBad);
  setStatus(shell, t("กดถัดไปเพื่อดูขั้นแรก หรือเล่นอัตโนมัติ", "Press Next step to begin, or play auto."));
}

function legendChip(className, label) {
  return element("span", `fbv-legend-chip ${className}`, label);
}

function buildSteps(count, bad) {
  const steps = [{
    kind: "intro",
    low: 1,
    high: count,
    mid: null,
    bad: null,
    lowAfter: 1,
    highAfter: count,
    tests: 0,
  }];
  let low = 1;
  let high = count;
  let tests = 0;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    const isBad = mid >= bad;
    tests += 1;
    const nextLow = isBad ? low : mid + 1;
    const nextHigh = isBad ? mid : high;
    steps.push({
      kind: "compare",
      low,
      high,
      mid,
      bad: isBad,
      lowAfter: nextLow,
      highAfter: nextHigh,
      tests,
    });
    low = nextLow;
    high = nextHigh;
  }
  steps.push({ kind: "done", low, high, mid: low, bad: true, lowAfter: low, highAfter: high, tests });
  return steps;
}
