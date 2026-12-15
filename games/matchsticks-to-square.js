import {
  MAX_SIDE,
  MAX_STICKS,
  MIN_SIDE,
  MIN_STICKS,
  buildTrace,
  generateInstance,
  randomizeMatchsticks,
} from "./matchsticks-core.js?v=477";
import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  labelledInput,
  setStatus,
  settingsPanel,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const SIDE_COLORS = ["#c96f4a", "#4f7f9b", "#b08a3e", "#7a6a9e"];

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("จัดไม้ขีดให้เป็นสี่ด้านเท่า", "Matchsticks to Square"),
    description: t(
      "หารความยาวรวมทั้งหมดเป็น 4 ก่อน แล้ววางไม้ขีดที ๆ ลง 4 ด้าน ถ้าไม่เสร็จให้ถอดกลับและลองทางอื่น",
      "Divide the total length by four, then place matchsticks one at a time into four sides, backtracking when a path fails.",
    ),
  });

  let stickCount = 8;
  let sideLength = 24;
  let mode = "solvable";
  let lengths = [];
  let trace = null;
  let stepIndex = 0;
  let autoTimer = null;

  const progress = element("div", "ms-progress");
  const stepCard = element("section", "ms-step-card");
  stepCard.setAttribute("aria-live", "polite");
  const stepKicker = element("p", "ms-step-kicker");
  const stepTitle = element("h3", "ms-step-title");
  const stepText = element("p", "ms-step-text");
  const stepMath = element("p", "ms-step-math");
  stepCard.append(stepKicker, stepTitle, stepText, stepMath);

  const tracePanel = element("section", "ms-trace-panel");
  const traceHeading = element("h3", "ms-trace-heading");
  const traceList = element("ol", "ms-trace-stack");
  tracePanel.append(traceHeading, traceList);

  const sticksView = element("div", "ms-sticks");
  sticksView.setAttribute("aria-label", t("ความยาวไม้ขีดทั้งหมด", "All matchstick lengths"));
  const sidesView = element("div", "ms-sides");
  sidesView.setAttribute("role", "group");
  const metrics = element("div", "ms-metrics");

  shell.board.append(progress, stepCard, tracePanel, sticksView, sidesView, metrics);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-outline");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), jumpToResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-secondary");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomRound, "button-secondary");
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("วิธีคิด", "Approach"),
    t("สี่ด้านเท่า เริ่มจากผลรวมทั้งหมด", "Four equal sides start with the total"),
    t(
      "ผลรวมความยาวต้องหารด้วย 4 ลงตัว ค่าที่ได้คือความยาวด้านหนึ่ง จากนั้นใช้ backtracking (DFS): เรียงไม้ขีดจากยาวไปสั้นเป็นลำดับค้นหา ลองวางที่ด้านหนึ่งแล้วเดินต่อ ถ้าไม่ไปถึงจุดจบให้ถอดออกและลองด้านถัดไป — ลำดับนี้ไม่ใช่ greedy",
      "The total must divide by four; that quotient is the side length. Then use depth-first backtracking: sort longest first as a search order, try a side, recurse, and undo the stick to try the next side when the path fails. The order is a heuristic, not a greedy guarantee.",
    ),
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("จำนวนไม้ขีดกับความยาวด้าน", "Stick count and side length"),
  );
  const countField = labelledInput(
    t(`จำนวนไม้ขีด (${MIN_STICKS}–${MAX_STICKS})`, `Stick count (${MIN_STICKS}–${MAX_STICKS})`),
    { type: "number", value: stickCount, min: MIN_STICKS, max: MAX_STICKS, step: 1 },
  );
  const sideField = labelledInput(
    t(`ความยาวด้าน (${MIN_SIDE}–${MAX_SIDE})`, `Side length (${MIN_SIDE}–${MAX_SIDE})`),
    { type: "number", value: sideLength, min: MIN_SIDE, max: MAX_SIDE, step: 1 },
  );
  const modeLabel = element("label", "module-field", t("ลักษณะตัวอย่าง", "Example type"));
  const modeSelect = element("select", "module-input");
  const solvableOption = element("option", "", t("แก้ได้เสมอ", "Always solvable"));
  solvableOption.value = "solvable";
  const randomOption = element("option", "", t("อาจแก้ไม่ได้", "May be unsolvable"));
  randomOption.value = "unsolvable";
  modeSelect.append(solvableOption, randomOption);
  modeSelect.value = mode;
  modeLabel.append(modeSelect);
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t("เปลี่ยนค่าแล้วกดใช้ เพื่อสร้างตัวอย่างใหม่ที่สอดคล้องกับค่าที่เลือก", "Change the values and apply to generate a fresh example."),
  );
  const applyButton = actionButton(
    t("ใช้ค่าและสร้างใหม่", "Apply and build"),
    applySettings,
    "button-outline",
  );
  settings.append(countField.label, sideField.label, modeLabel, settingsHint, applyButton);
  countField.input.addEventListener("input", () => countField.input.setCustomValidity(""));
  sideField.input.addEventListener("input", () => sideField.input.setCustomValidity(""));

  newRound();

  function applySettings() {
    const nextCount = countField.input.valueAsNumber;
    const nextSide = sideField.input.valueAsNumber;
    const validCount = Number.isInteger(nextCount) && nextCount >= MIN_STICKS && nextCount <= MAX_STICKS;
    const validSide = Number.isInteger(nextSide) && nextSide >= MIN_SIDE && nextSide <= MAX_SIDE;
    countField.input.setCustomValidity(
      validCount ? "" : t(`ใส่จำนวนไม้ขีด ${MIN_STICKS}–${MAX_STICKS}`, `Enter a stick count from ${MIN_STICKS} to ${MAX_STICKS}.`),
    );
    sideField.input.setCustomValidity(
      validSide ? "" : t(`ใส่ความยาวด้าน ${MIN_SIDE}–${MAX_SIDE}`, `Enter a side length from ${MIN_SIDE} to ${MAX_SIDE}.`),
    );
    if (!countField.input.reportValidity() || !sideField.input.reportValidity()) return;
    stickCount = nextCount;
    sideLength = nextSide;
    mode = modeSelect.value === "unsolvable" ? "unsolvable" : "solvable";
    newRound();
  }

  function newRound(preset = null) {
    stopAuto();
    const generated = preset ?? generateInstance({ stickCount, sideLength, mode });
    if (preset) {
      stickCount = preset.stickCount;
      sideLength = preset.sideLength;
      mode = preset.mode;
      countField.input.value = String(stickCount);
      sideField.input.value = String(sideLength);
      modeSelect.value = mode;
    }
    lengths = generated.lengths;
    trace = buildTrace(lengths);
    stepIndex = 0;
    clearFeedback(shell);
    render();
    const summary = trace.solvable
      ? t(
          `ตัวอย่างใหม่: ${lengths.length} ไม้ขีด แต่ละด้าน ${trace.target} หน่วย`,
          `New example: ${lengths.length} matchsticks, side ${trace.target} units.`,
        )
      : trace.truncated
        ? t("ตัวอย่างใหม่: การค้นหานี้ยาวเกินขีดจำนัด ยังไม่พบวิธีในขอบเขตที่ค้นหา", "New example: the search exceeded the display limit; no arrangement was found within the searched scope.")
        : trace.reason === "sum"
          ? t(`ตัวอย่างใหม่: ผลรวม ${trace.total} ไม่หารด้วย 4`, `New example: the total ${trace.total} is not divisible by 4.`)
          : t(`ตัวอย่างใหม่: ${lengths.length} ไม้ขีด ไม่มีวิธีจัดให้สี่ด้านเท่า`, `New example: ${lengths.length} matchsticks cannot form four equal sides.`);
    setStatus(shell, summary);
  }

  function randomRound() {
    newRound(randomizeMatchsticks({ mode: "mixed" }));
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    clearFeedback(shell);
    render();
    setStatus(shell, t("เริ่มจากต้นทางอีกครั้ง", "Back to the beginning."));
  }

  function nextStep() {
    if (!trace || stepIndex >= trace.steps.length - 1) return;
    stepIndex += 1;
    clearFeedback(shell);
    render();
    if (stepIndex === trace.steps.length - 1) revealFinalStep();
    else setStatus(shell, statusFor(trace.steps[stepIndex]));
  }

  function revealFinalStep() {
    const step = trace.steps[stepIndex];
    if (step.kind === "done") {
      setStatus(shell, t("จัดสำเร็จ สี่ด้านเท่ากัน", "Solved: four equal sides"), "success");
      showFeedback(shell, "success", t(`ทุกด้าน ${trace.target} หน่วย`, `Every side is ${trace.target} units.`));
    } else if (step.kind === "impossible") {
      setStatus(shell, t("ตัวอย่างนี้ไม่มีวิธีจัดให้สี่ด้านเท่า", "This example has no four-equal-side arrangement"), "error");
      showFeedback(shell, "error", reasonMessage(step));
    } else if (step.kind === "truncated") {
      setStatus(shell, t("การค้นหานี้ยาวเกินขีดจำนัด ยังไม่พบวิธีจัดในขอบเขตที่ค้นหา", "This search exceeds the display limit; no arrangement was found within the searched scope."), "error");
      showFeedback(shell, "error", t("เพิ่มความยาวด้านหรือลดจำนวนไม้ขีด แล้วลองใหม่ จะช่วยให้การค้นหารู้จักจบเร็วขึ้น", "A smaller stick count or a smaller side length makes the search finish sooner."));
    }
  }

  function jumpToResult() {
    if (!trace || stepIndex >= trace.steps.length - 1) return;
    stopAuto();
    stepIndex = trace.steps.length - 1;
    clearFeedback(shell);
    render();
    revealFinalStep();
  }

  function previousStep() {
    if (stepIndex === 0) return;
    stepIndex -= 1;
    clearFeedback(shell);
    render();
    setStatus(shell, statusFor(trace.steps[stepIndex]));
  }

  function toggleAuto() {
    if (autoTimer) {
      stopAuto();
      return;
    }
    if (stepIndex === trace.steps.length - 1) stepIndex = 0;
    autoTimer = window.setInterval(() => {
      if (stepIndex >= trace.steps.length - 1) {
        stopAuto();
        return;
      }
      nextStep();
    }, 1400);
    autoButton.textContent = t("หยุดการเล่น", "Stop auto play");
  }

  function stopAuto() {
    if (autoTimer) window.clearInterval(autoTimer);
    autoTimer = null;
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
  }

  function statusFor(step) {
    if (step.kind === "place") return t(`วางไม้ขีด ${step.stick} หน่วยที่ด้าน ${step.sideIndex + 1}`, `Placed a ${step.stick}-unit stick on side ${step.sideIndex + 1}`);
    if (step.kind === "backtrack") return t(`ถอดไม้ขีด ${step.stick} หน่วยออกจากด้าน ${step.sideIndex + 1}`, `Removed a ${step.stick}-unit stick from side ${step.sideIndex + 1}`);
    if (step.kind === "deadEnd") return t(`ไม่มีด้านไหนรับไม้ขีด ${step.stick} หน่วย`, `No side can accept the ${step.stick}-unit stick`);
    if (step.kind === "sorted") return t("เรียงไม้ขีดจากยาวไปสั้นแล้ว", "Sticks are sorted longest first");
    return t(`ขั้น ${stepIndex + 1} จาก ${trace.steps.length}`, `Step ${stepIndex + 1} of ${trace.steps.length}`);
  }

  function reasonMessage(step) {
    if (step.reason === "sum") return t(`ผลรวม ${step.total} ไม่หารด้วย 4 ลงตัว`, `The total ${step.total} is not divisible by 4.`);
    if (step.reason === "tooLong") return t(`มีไม้ขีดยาว ${step.longest} แต่ด้านต้อง ${step.target}`, `A stick is ${step.longest} units but a side is only ${step.target}.`);
    return t("ลองทุกเส้นทางแล้วไม่พบการจัดที่ใช้ได้", "Every path was tried and no arrangement works.");
  }

  function render() {
    if (!trace) return;
    const step = trace.steps[stepIndex];
    const copy = stepCopy(step);
    stepKicker.textContent = t(`ขั้น ${stepIndex + 1} จาก ${trace.steps.length}`, `Step ${stepIndex + 1} of ${trace.steps.length}`);
    stepTitle.textContent = copy.title;
    stepText.textContent = copy.text;
    stepMath.textContent = copy.math ?? "";
    stepMath.hidden = !copy.math;
    renderTrace(step);

    progress.replaceChildren();
    const label = element("span", "", t(`ขั้น ${stepIndex + 1} / ${trace.steps.length}`, `Step ${stepIndex + 1} / ${trace.steps.length}`));
    const track = element("div", "ms-progress-track");
    const fill = element("span", "ms-progress-fill");
    const ratio = trace.steps.length <= 1 ? 1 : stepIndex / (trace.steps.length - 1);
    fill.style.width = `${Math.round(ratio * 100)}%`;
    track.append(fill);
    progress.append(label, track);

    renderSticks(step);
    renderSides(step);
    renderMetrics(step);

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = stepIndex === trace.steps.length - 1;
    nextButton.textContent = stepIndex === trace.steps.length - 1
      ? t("เสร็จสิ้น", "Done")
      : step.kind === "intro"
        ? t("เริ่ม", "Start")
        : t("ขั้นถัดไป", "Next step");
    resultButton.disabled = stepIndex === trace.steps.length - 1;
  }

  function stepCopy(step) {
    if (step.kind === "intro") {
      const target = step.target === null ? t("ไม่เท่า", "not whole") : String(step.target);
      return {
        title: t("เริ่มจากผลรวมทั้งหมด", "Start with the total"),
        text: step.target === null
          ? t(`รวม ${lengths.join(" + ")} = ${step.total} หน่วย แต่ ${step.total} ไม่หารด้วย 4 ลงตัว`, `The lengths add up to ${step.total}, which is not divisible by 4.`)
          : t(`รวม ${lengths.join(" + ")} = ${step.total} หน่วย ถ้าสี่ด้านเท่า แต่ละด้านต้อง ${step.total} ÷ 4 = ${target} หน่วย`, `The lengths add up to ${step.total}; each side must be ${step.total} ÷ 4 = ${target} units.`),
        math: step.target === null
          ? `${lengths.join(" + ")} = ${step.total} · ${step.total} ÷ 4 = ${(step.total / 4).toFixed(2)} (เศษ)`
          : `${lengths.join(" + ")} = ${step.total} · ${step.total} ÷ 4 = ${target}`,
      };
    }
    if (step.kind === "sorted") {
      return {
        title: t("เรียงจากยาวไปสั้น", "Sort longest first"),
        text: t(`เรียงเป็น ${step.ordered.join(", ")} เป็นลำดับค้นหาโดยวางไม้ขีดยาวก่อน เพราะไม้ขีดยาวที่เกินความด้านจะใส่ไหนไม่ได้`, `Use ${step.ordered.join(", ")} as the search order and place the longest first; a stick longer than a side cannot fit anywhere.`),
        math: `desc: ${step.ordered.join(" → ")}`,
      };
    }
    if (step.kind === "place") {
      return {
        title: t(`วางไม้ขีด ${step.stick} หน่วยที่ด้าน ${step.sideIndex + 1}`, `Place the ${step.stick}-unit stick on side ${step.sideIndex + 1}`),
        text: t(`${sideName(step.sideIndex)} มี ${step.before} หน่วย วาง ${step.stick} แล้วเหลือ ${step.remaining} จากเป้าหมาย ${trace.target} หน่วย`, `${sideName(step.sideIndex)} had ${step.before} units; adding ${step.stick} leaves ${step.remaining} of the ${trace.target} target.`),
        math: `${step.before} + ${step.stick} = ${step.before + step.stick} / ${trace.target}`,
      };
    }
    if (step.kind === "backtrack") {
      return {
        title: t(`ถอดไม้ขีด ${step.stick} หน่วยออกจาก${sideName(step.sideIndex)}`, `Remove the ${step.stick}-unit stick from ${sideName(step.sideIndex)}`),
        text: t("เส้นทางนี้ไม่ไปถึงจุดจบ จึงคืนไม้ขีดนี้และลองตำแหน่งถัดไป", "This path did not finish, so put the stick back and try the next option."),
        math: `${sideName(step.sideIndex)}: ${step.sides[step.sideIndex]} / ${trace.target}`,
      };
    }
    if (step.kind === "deadEnd") {
      return {
        title: t(`ไม่มีด้านไหนรับไม้ขีด ${step.stick} หน่วย`, `No side can take the ${step.stick}-unit stick`),
        text: t(`ทุกด้านเหลือความจุน้อยกว่า ${step.stick} หน่วย ต้องถอดไม้ขีดก่อนหน้าออกก่อน`, `Every side has less than ${step.stick} units free, so the previous stick must be removed first.`),
        math: `need ${step.stick} · free ${step.sides.map((value) => Math.max(0, trace.target - value)).join(", ")}`,
      };
    }
    if (step.kind === "done") {
      return {
        title: t("จัดสำเร็จ สี่ด้านเท่ากัน", "Solved: all four sides match"),
        text: t(`แต่ละด้านได้ ${trace.target} หน่วยพอดี: ${step.groups.map((group) => group.join(" + ")).join(" | ")}`, `Each side reaches ${trace.target}: ${step.groups.map((group) => group.join(" + ")).join(" | ")}`),
        math: `แต่ละด้าน ${trace.target} · รวม ${trace.total}`,
      };
    }
    if (step.kind === "impossible") {
      if (step.reason === "tooLong") {
        return {
          title: t("ไม่เป็นไปได้: มีไม้ขีดยาวกว่าด้าน", "Impossible: a stick is longer than a side"),
          text: t(`ไม้ขีดยาว ${step.longest} หน่วย แต่ด้านต้อง ${step.target} หน่วย ไม่มีด้านไหนรับไม้ขีดตัวนี้ได้`, `A stick is ${step.longest} units long but a side is only ${step.target}, so no side can hold it.`),
          math: `longest ${step.longest} > side ${step.target}`,
        };
      }
      if (step.reason === "search") {
        return {
          title: t("ไม่พบวิธีจัด", "No arrangement found"),
          text: t("ลองทุกเส้นทางที่เป็นไปได้แล้ว ไม่มีวิธีจัดให้สี่ด้านเท่า", "Every path was tried and no arrangement makes four equal sides."),
          math: `target ${trace.target}`,
        };
      }
      return {
        title: t("ไม่เป็นไปได้: ผลรวมไม่หารด้วย 4", "Impossible: the total is not divisible by 4"),
        text: t(`ผลรวม ${step.total} หน่วยไม่หารด้วย 4 ลงตัว ทำให้สี่ด้านเท่าเป็นจำนวนเต็มไม่ได้`, `The total ${step.total} does not divide by four, so four equal integer sides are impossible.`),
        math: `${step.total} ÷ 4 = ${(step.total / 4).toFixed(2)} (เศษ)`,
      };
    }
    return {
      title: t("การค้นหาค่อนข้างยาว", "The search is long"),
      text: t("ตัวอย่างนี้ต้องไล่ความเป็นไปได้มากกว่าที่หน้าจอแสดง จึงแสดงส่วนต้นของการค้นหา และไม่พบวิธีจัดในขอบเขตที่ค้นหา", "This case needs a wider search, so the view shows the beginning and finds no arrangement within the searched scope."),
      math: "search limit reached",
    };
  }

  function sideName(index) {
    return t(`ด้าน ${index + 1}`, `side ${index + 1}`);
  }

  function renderSticks(step) {
    const ordered = trace.ordered;
    const max = Math.max(...ordered, 1);
    const assignments = step.assignments ?? new Array(ordered.length).fill(-1);
    const currentIndex = step.kind === "place" || step.kind === "backtrack" ? step.stickIndex : -1;
    sticksView.replaceChildren(...ordered.map((value, index) => {
      const side = assignments[index];
      const stick = element("div", `ms-stick${side >= 0 ? ` is-assigned-${side}` : ""}${index === currentIndex ? " is-current" : ""}`);
      stick.style.setProperty("--ms-pct", `${Math.max(6, (value / max) * 100)}%`);
      const track = element("span", "ms-stick-track");
      track.append(element("span", "ms-stick-fill"));
      const label = element("span", "ms-stick-value", String(value));
      stick.append(track, label);
      stick.setAttribute("aria-label", t(
        `ไม้ขีด ${index + 1} ความยาว ${value}${side >= 0 ? ` ที่ด้าน ${side + 1}` : " ที่ยังไม่ได้ใช้"}${index === currentIndex ? " กำลังดำเนินการ" : ""}`,
        `Stick ${index + 1} length ${value}${side >= 0 ? ` on side ${side + 1}` : " unused"}${index === currentIndex ? ", current step" : ""}`,
      ));
      return stick;
    }));
  }

  function renderSides(step) {
    const target = trace.target ?? 0;
    const groups = step.groups ?? [[], [], [], []];
    const sides = step.sides ?? [0, 0, 0, 0];
    const active = step.kind === "place" || step.kind === "backtrack" ? step.sideIndex : -1;
    sidesView.replaceChildren(...groups.map((group, sideIndex) => {
      const fill = sides[sideIndex] ?? 0;
      const remaining = Math.max(0, target - fill);
      const side = element("div", `ms-side${sideIndex === active ? " is-active" : ""}`);
      side.style.setProperty("--ms-accent", SIDE_COLORS[sideIndex]);
      side.style.setProperty("--ms-soft", `${SIDE_COLORS[sideIndex]}33`);
      const head = element("div", "ms-side-head");
      head.append(
        element("span", "", sideName(sideIndex)),
        element("strong", "", trace.target === null ? "—" : `${fill}/${trace.target}`),
      );
      const track = element("div", "ms-side-track");
      const fillBar = element("span", "ms-side-fill");
      fillBar.style.width = `${trace.target ? (fill / trace.target) * 100 : 0}%`;
      track.append(fillBar);
      const meta = element("p", "ms-side-meta", trace.target === null
        ? t("ยังไม่มีความยาวด้าน", "no side length yet")
        : t(`เหลือ ${remaining} หน่วย`, `${remaining} units left`));
      const sticks = element("div", "ms-side-sticks");
      if (group.length === 0) sticks.append(element("span", "ms-side-empty", t("ว่าง", "empty")));
      else group.forEach((value) => sticks.append(element("span", "ms-chip", String(value))));
      side.append(head, track, meta, sticks);
      side.setAttribute("aria-label", t(
        `ด้าน ${sideIndex + 1} ใช้ ${fill} จาก ${trace.target === null ? "?" : trace.target} หน่วย มี ${group.length} ไม้ขีด`,
        `Side ${sideIndex + 1} has ${fill} of ${trace.target === null ? "?" : trace.target} units with ${group.length} sticks.`,
      ));
      return side;
    }));
  }

  function renderMetrics(step) {
    const assignments = step.assignments ?? new Array(trace.ordered.length).fill(-1);
    const placed = assignments.filter((side) => side >= 0).length;
    const current = step.kind === "place" || step.kind === "backtrack" ? step.stick : null;
    const currentSide = step.kind === "place" || step.kind === "backtrack" ? step.sideIndex + 1 : null;
    metrics.replaceChildren(
      metric(t("ผลรวมทั้งหมด", "Total"), String(trace.total)),
      metric(t("ความยาวด้าน", "Side length"), trace.target === null ? t("ไม่มี (เศษ)", "none (fraction)") : String(trace.target)),
      metric(t("ไม้ขีดที่วางแล้ว", "Sticks placed"), `${placed}/${trace.ordered.length}`),
      metric(t("กำลังดำเนินการ", "Current"), current === null ? "—" : `${current}${currentSide ? ` · ด้าน ${currentSide}` : ""}`),
    );
  }

  function metric(label, value) {
    const item = element("div", "ms-metric");
    item.append(element("span", "", label), element("strong", "", value));
    return item;
  }

  function renderTrace(step) {
    const showsStack = ["place", "backtrack", "deadEnd", "done", "truncated"].includes(step.kind);
    tracePanel.hidden = !showsStack;
    if (!showsStack) {
      traceList.replaceChildren();
      return;
    }
    const stack = step.stack ?? [];
    traceHeading.textContent = t(`เส้นทางเรียกซ้ำ ${stack.length} ไม้ขีด`, `Recursion stack (${stack.length} sticks)`);
    if (stack.length === 0) {
      traceList.replaceChildren(element("li", "ms-trace-empty", t("ยังไม่มีไม้ขีดที่วางอยู่ในเส้นทาง", "No sticks on the recursion path yet.")));
      return;
    }
    traceList.replaceChildren(
      ...stack.map((frame, index) => {
        const item = element("li", `ms-trace-frame${index === stack.length - 1 ? " is-active" : ""}`);
        item.append(element("code", "", `ไม้ขีด ${frame.stickIndex + 1} (${frame.stick}) → ด้าน ${frame.sideIndex + 1}`));
        return item;
      }),
    );
  }
}