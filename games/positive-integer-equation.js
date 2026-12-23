import {
  actionButton,
  answerPanel,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  labelledInput,
  setStatus,
  settingsPanel,
  sidePanel,
  showFeedback,
  t,
} from "./shared.js";
import {
  DEFAULT_TARGET,
  MAX_TARGET_CAP,
  MIN_TARGET,
  buildEquationSteps,
  evaluateAnswer,
  formatPairs,
  randomizeTarget,
} from "./positive-integer-equation-core.js";

const AUTO_DELAY_MS = 950;

function statChip(label, value, modifier = "") {
  const node = element("span", `stat-chip${modifier ? ` ${modifier}` : ""}`);
  node.append(element("span", "", label));
  if (value !== undefined && value !== null) node.append(element("strong", "", String(value)));
  return node;
}

function legendDot(className, label) {
  const item = element("span", "eqf-legend-item");
  item.append(element("span", `eqf-legend-dot ${className}`), element("span", "", label));
  return item;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("หาเลขคู่ที่ทำให้ f(x, y) = z", "Find Positive Integer Solution for a Given Equation"),
    description: t(
      "f(x, y) = x × y และ z เป็นเป้าหมาย เริ่มที่ (1, z) แล้วเดินทีละก้าว: เท่ากับเก็บคู่ น้อยกว่าเพิ่ม x มากกว่าลด y จนไม่มีพื้นที่ค้นหา",
      "With f(x, y) = x × y and target z, start at (1, z) and step through: equal records a pair, smaller increases x, larger decreases y, until no candidates remain.",
    ),
  });

  let maxTarget = 18;
  let plan = buildEquationSteps(DEFAULT_TARGET);
  let stepIndex = 0;
  let autoPlaying = false;
  let autoTimer = null;

  const formulaCard = element("section", "eqf-card");
  const formulaHead = element("div", "eqf-card-head");
  const formulaTitle = element("p", "eqf-card-title", t("ฟังก์ชันและเป้าหมาย", "Function and target"));
  const formulaMeta = element("span", "eqf-card-meta", "");
  formulaHead.append(formulaTitle, formulaMeta);
  const formulaBody = element("p", "eqf-card-copy", "");
  const formulaChips = element("div", "eqf-chip-row");
  formulaCard.append(formulaHead, formulaBody, formulaChips);

  const stage = element("section", "eqf-stage");
  const axes = element("div", "eqf-axes");

  const xAxis = element("div", "eqf-axis");
  const xAxisHead = element("div", "eqf-axis-head");
  const xAxisName = element("span", "eqf-axis-name", "x");
  const xAxisNote = element("span", "eqf-axis-note", "");
  xAxisHead.append(xAxisName, xAxisNote);
  const xChips = element("div", "eqf-chips");
  xAxis.append(xAxisHead, xChips);

  const yAxis = element("div", "eqf-axis");
  const yAxisHead = element("div", "eqf-axis-head");
  const yAxisName = element("span", "eqf-axis-name", "y");
  const yAxisNote = element("span", "eqf-axis-note", "");
  yAxisHead.append(yAxisName, yAxisNote);
  const yChips = element("div", "eqf-chips");
  yAxis.append(yAxisHead, yChips);

  axes.append(xAxis, yAxis);

  const legend = element("div", "eqf-legend");
  legend.append(
    legendDot("is-current", t("กำลังเทียบ", "comparing")),
    legendDot("is-done", t("ตัดออกแล้ว", "eliminated")),
    legendDot("is-pending", t("รอค่า", "pending")),
    legendDot("is-next", t("ถัดไป", "next")),
  );

  const compare = element("div", "eqf-compare");
  const eqMain = element("div", "eqf-main");
  const eqExpr = element("span", "eqf-expr", "");
  const eqValue = element("strong", "eqf-value", "");
  const eqTarget = element("span", "eqf-target", "");
  eqMain.append(eqExpr, eqValue, eqTarget);
  const eqVerdict = element("div", "eqf-verdict", "");
  const eqMove = element("div", "eqf-move", "");
  compare.append(eqMain, eqVerdict, eqMove);

  const solutionsRow = element("div", "eqf-solutions");
  const solutionsTitle = element("p", "eqf-solutions-title", t("คู่คำตอบที่พบ", "Pairs found"));
  const solutionsChips = element("div", "eqf-chip-row");
  solutionsRow.append(solutionsTitle, solutionsChips);

  stage.append(axes, legend, compare, solutionsRow);

  const stepCard = element("section", "eqf-step-card");
  const stepKicker = element("p", "eqf-kicker", "");
  const stepTitle = element("h3", "", "");
  const stepBody = element("p", "eqf-body", "");
  const stepMath = element("p", "eqf-math", "");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath);

  const statsRow = element("div", "eqf-stats");
  const log = element("div", "eqf-log");
  log.setAttribute("aria-label", t("ลำดับขั้นล่าสุด", "Recent steps"));

  shell.board.append(formulaCard, stage, stepCard, statsRow, log);

  const approachPanel = sidePanel(
    shell.sidebar,
    t("หลักการ", "The idea"),
    t("เดินสองตัวชี้จาก (1, z)", "Two pointers from (1, z)"),
    t(
      "f(x, y) = x × y เพิ่มขึ้นเมื่อ x หรือ y เพิ่มขึ้น เริ่มที่ x=1, y=z ถ้าค่าน้อยกว่า z ต้องเพิ่ม x ถ้ามากกว่า z ต้องลด y ถ้าเท่ากับเก็บคู่แล้วขยับทั้งสอง",
      "f(x, y) = x × y grows with x and y. Start at x=1, y=z: too small means increase x, too large means decrease y, equal records a pair and moves both.",
    ),
  );

  const approachList = element("ol", "eqf-steps");
  const approachItems = [
    t("เริ่มที่ x=1, y=z", "Start at x=1, y=z"),
    t("เทียบ f(x, y) กับ z", "Compare f(x, y) with z"),
    t("เท่ากับเก็บคู่แล้วขยับทั้งสอง · น้อยกว่าเลี้ยง x · มากกว่าถอย y", "Equal: record and move both · smaller: advance x · larger: retreat y"),
    t("เมื่อ x > z หรือ y < 1 แล้วสรุปคู่ที่เก็บไว้ทั้งหมด", "Stop when x > z or y < 1, then report every recorded pair"),
  ];
  for (const item of approachItems) approachList.append(element("li", "", item));
  approachPanel.append(approachList);

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("ต้นทุนของการค้นหา", "Search cost"),
    t("สองตัวชี้เลื่อนไปทางเดียวในแต่ละก้าว", "Each step moves one pointer in one direction."),
    [
      [t("สองตัวชี้ (เกมนี้)", "Two pointers (this game)"), t("O(z)", "O(z)"), t("แต่ละก้าวตัด x หรือ y หนึ่งค่า", "Each step discards one x or y value")],
      [t("สแกนทุกคู่", "Brute force scan"), t("O(z²)", "O(z²)"), t("ง่ายแต์ช้าเมื่อ z ใหญ่", "Simple but slower as z grows")],
      [t("ค้นหาแบบลำดับสอง x ล่ะ y", "Binary search y per x"), t("O(z log z)", "O(z log z)"), t("ใช้ฟังก์ชันเพิ่มขึ้นในการค้นหา y", "Uses monotonicity to binary-search y for each x")],
    ],
  );

  const answer = answerPanel(shell, {
    title: t("ตรวจคำตอบ", "Check answer"),
    label: t("คู่คำตอบ (เช่น 1,12 · 2,6)", "Answer pairs (e.g. 1,12 · 2,6)"),
    placeholder: "1,12 · 2,6",
    validate(value) {
      const result = evaluateAnswer(value, plan.answer);
      if (result.ok) {
        return { ok: true, message: t(`ถูกต้อง! พบ ${plan.count} คู่`, `Correct! Found ${plan.count} pairs.`) };
      }
      if (result.reason === "empty") {
        return { ok: false, message: t("ใส่คู่คำตอบก่อนตรวจ", "Enter your pairs before checking.") };
      }
      if (result.reason === "odd") {
        return { ok: false, message: t("ตัวเลขต้องมาเป็นคู่ (x, y)", "Numbers must come in pairs (x, y).") };
      }
      return {
        ok: false,
        message: t(
          "ยังไม่ตรงกับคู่คำตอบทั้งหมด ลองเช็กจำนวนคู่และค่า (x, y) อีกครั้ง",
          "Not matching all pairs yet. Check the number of pairs and each (x, y) again.",
        ),
      };
    },
  });

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("เพดานค่า z", "Target ceiling"),
  );
  const targetField = labelledInput(
    t(`ค่า z สูงสุด (${MIN_TARGET}–${MAX_TARGET_CAP})`, `Maximum z (${MIN_TARGET}–${MAX_TARGET_CAP})`),
    { type: "number", value: maxTarget, min: MIN_TARGET, max: MAX_TARGET_CAP, step: 1 },
  );
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "ค่าที่เลือกคือขอบเขตบนของการสุ่ม z ค่าใหม่จะอยู่ระหว่าง 6 ถึงค่าที่เลือก",
      "The value is the upper bound for z; the new target is random between 6 and this value.",
    ),
  );
  const applySettingsButton = actionButton(
    t("ใช้ค่าและสุ่มใหม่", "Apply and randomize"),
    applySettings,
    "button-outline",
  );
  settings.append(targetField.label, settingsHint, applySettingsButton);
  targetField.input.addEventListener("input", () => targetField.input.setCustomValidity(""));

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  function applySettings() {
    stopAuto();
    const value = targetField.input.valueAsNumber;
    const valid = Number.isInteger(value) && value >= MIN_TARGET && value <= MAX_TARGET_CAP;
    targetField.input.setCustomValidity(
      valid
        ? ""
        : t(
            `ใส่จำนวนเต็มตั้งแต่ ${MIN_TARGET} ถึง ${MAX_TARGET_CAP}`,
            `Enter a whole number from ${MIN_TARGET} to ${MAX_TARGET_CAP}.`,
          ),
    );
    if (!valid) {
      targetField.input.reportValidity();
      setStatus(
        shell,
        t(
          `ค่าไม่ถูกต้อง ใช้ z สูงสุดระหว่าง ${MIN_TARGET}–${MAX_TARGET_CAP}`,
          `Invalid value. Maximum z must be between ${MIN_TARGET} and ${MAX_TARGET_CAP}.`,
        ),
        "error",
      );
      return;
    }
    maxTarget = value;
    stopAuto();
    plan = buildEquationSteps(randomizeTarget(maxTarget));
    stepIndex = 0;
    answer.reset();
    render();
  }

  function newBoard(target) {
    stopAuto();
    plan = buildEquationSteps(target);
    stepIndex = 0;
    answer.reset();
    render();
  }

  function stopAuto() {
    if (autoTimer !== null) {
      window.clearInterval(autoTimer);
      autoTimer = null;
    }
    autoPlaying = false;
  }

  function syncAutoLabel() {
    autoButton.textContent = autoPlaying ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
    autoButton.classList.toggle("is-active", autoPlaying);
  }

  function nextStep() {
    stopAuto();
    if (stepIndex >= plan.steps.length - 1) return;
    stepIndex += 1;
    render();
  }

  function previousStep() {
    stopAuto();
    if (stepIndex === 0) return;
    stepIndex -= 1;
    answer.reset();
    clearFeedback(shell);
    render();
  }

  function showResult() {
    stopAuto();
    stepIndex = plan.steps.length - 1;
    answer.reset();
    render();
    const done = plan.steps[plan.steps.length - 1];
    showFeedback(
      shell,
      "success",
      t(`พบ ${done.count} คู่ของ (x, y) ที่ f(x, y) = ${done.target}`, `Found ${done.count} pairs with f(x, y) = ${done.target}.`),
    );
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    answer.reset();
    render();
  }

  function randomize() {
    stopAuto();
    newBoard(randomizeTarget(maxTarget));
  }

  function toggleAuto() {
    if (autoPlaying) {
      stopAuto();
      render();
      return;
    }
    if (stepIndex >= plan.steps.length - 1) {
      stepIndex = 0;
      answer.reset();
    }
    autoPlaying = true;
    syncAutoLabel();
    autoTimer = window.setInterval(() => {
      if (stepIndex >= plan.steps.length - 1) {
        stopAuto();
        render();
        finishRun();
        return;
      }
      stepIndex += 1;
      render();
      if (stepIndex === plan.steps.length - 1) {
        stopAuto();
        render();
        finishRun();
      }
    }, AUTO_DELAY_MS);
    render();
  }

  function finishRun() {
    const done = plan.steps[plan.steps.length - 1];
    setStatus(
      shell,
      t(
        `เสร็จสิ้น: พบ ${done.count} คู่ของ (x, y) ที่ f(x, y) = ${done.target}`,
        `Done: found ${done.count} pairs with f(x, y) = ${done.target}.`,
      ),
      "success",
    );
    showFeedback(
      shell,
      "success",
      t(`เจอ ${done.count} คู่หลัง ${plan.iterations} ก้าว`, `Found ${done.count} pairs in ${plan.iterations} steps.`),
    );
  }

  function render() {
    const step = plan.steps[stepIndex];
    const isDone = step.kind === "done";

    renderFormula();
    renderAxes(step);
    renderCompare(step);
    renderSolutions(step);
    renderStepCard(step);
    renderStats(step);
    renderLog(step);

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = isDone;
    resultButton.disabled = isDone;
    syncAutoLabel();

    setStatus(
      shell,
      isDone
        ? t(`พบ ${plan.count} คู่ของ (x, y) ที่ f(x, y) = ${plan.target}`, `Found ${plan.count} pairs with f(x, y) = ${plan.target}.`)
        : step.kind === "intro"
          ? t(`เริ่มที่ (1, ${plan.target}) · กด "ขั้นถัดไป" เพื่อเทียบค่า`, `Start at (1, ${plan.target}). Press "Next step" to compare.`)
          : t(`ขั้นที่ ${stepIndex} / ${plan.steps.length - 1} · f(${step.x}, ${step.y}) = ${step.value}`, `Step ${stepIndex} / ${plan.steps.length - 1} · f(${step.x}, ${step.y}) = ${step.value}`),
      isDone ? "success" : "",
    );
  }

  function renderFormula() {
    formulaMeta.textContent = t("f(x, y) = x × y", "f(x, y) = x × y");
    formulaBody.textContent = t(
      "x และ y เป็นจำนวนเต็มบวก เป้าหมายคือ z ทุกคู่ที่คูณกันได้ z คือคำตอบ",
      "x and y are positive integers; every pair whose product is z is a solution.",
    );
    formulaChips.replaceChildren(
      statChip(t("z", "z"), plan.target),
      statChip(t("f(x, y)", "f(x, y)"), "x × y"),
      statChip(t("x, y", "x, y"), "≥ 1"),
    );
  }

  function renderAxis(container, current, total, isX, step) {
    const chips = [];
    for (let value = 1; value <= total; value += 1) {
      let classes = "eqf-chip";
      if (value === current) classes += " is-current";
      else if (isX ? value < current : value > current) classes += " is-done";
      else classes += " is-pending";
      if (step.kind === "iterate" && value !== current) {
        const nextValue = isX ? step.nextX : step.nextY;
        if (value === nextValue) classes += " is-next";
      }
      const chip = element("span", classes, String(value));
      chip.setAttribute("aria-label", t(`ค่า ${value}`, `value ${value}`));
      chips.push(chip);
    }
    container.replaceChildren(...chips);
  }

  function renderAxes(step) {
    renderAxis(xChips, step.x, plan.target, true, step);
    renderAxis(yChips, step.y, plan.target, false, step);
    xAxisNote.textContent =
      step.kind === "done"
        ? t("ครบทุกค่าที่เป็นไปได้", "all values checked")
        : t(`เหลือ ${Math.max(0, plan.target - step.x + 1)} ค่า x`, `${Math.max(0, plan.target - step.x + 1)} x values left`);
    yAxisNote.textContent =
      step.kind === "done"
        ? t("ครบทุกค่าที่เป็นไปได้", "all values checked")
        : t(`เหลือ ${Math.max(0, step.y)} ค่า y`, `${Math.max(0, step.y)} y values left`);
  }

  function renderCompare(step) {
    compare.classList.toggle("is-intro", step.kind === "intro");
    if (step.kind === "intro") {
      eqExpr.textContent = "f(x, y) = x × y";
      eqValue.textContent = t(`เป้าหมาย z = ${plan.target}`, `Target z = ${plan.target}`);
      eqTarget.textContent = "";
      eqVerdict.className = "eqf-verdict is-idle";
      eqVerdict.textContent = t(
        `เริ่มค้นหาที่ x = 1 และ y = ${plan.target}`,
        `Start with x = 1 and y = ${plan.target}`,
      );
      eqMove.textContent = t("ขั้นถัดไป: คำนวณ x × y แล้วเทียบกับ z", "Next: calculate x × y and compare it with z");
      return;
    }

    if (step.kind === "done") {
      eqExpr.textContent = t("สรุปผล", "Result");
      eqValue.textContent = String(plan.count);
      eqTarget.textContent = t("คู่คำตอบ", "pairs");
      eqVerdict.className = "eqf-verdict is-answer";
      eqVerdict.textContent = t(
        `พบ ${plan.count} คู่ · z = ${plan.target}`,
        `Found ${plan.count} pairs · z = ${plan.target}`,
      );
      eqMove.textContent = t(`ใช้ ${plan.iterations} ก้าว`, `Took ${plan.iterations} steps`);
      return;
    }

    const symbol = step.verdict === "equal" ? "=" : step.verdict === "less" ? "<" : ">";
    eqExpr.textContent = `${step.x} × ${step.y} =`;
    eqValue.textContent = String(step.value);
    eqTarget.textContent = `${symbol} ${plan.target} (z)`;
    eqVerdict.className = `eqf-verdict is-${step.verdict}`;
    if (step.verdict === "equal") {
      eqVerdict.textContent = t(
        `เท่ากับ z · เก็บคู่ (${step.x}, ${step.y})`,
        `Equal to z · record (${step.x}, ${step.y})`,
      );
      eqMove.textContent = t(
        `ขยับทั้งสอง: (${step.nextX}, ${step.nextY})`,
        `Move both: (${step.nextX}, ${step.nextY})`,
      );
    } else if (step.verdict === "less") {
      eqVerdict.textContent = t(
        `ผลคูณน้อยกว่าเป้าหมาย · เพิ่ม x เป็น ${step.nextX}`,
        `Less than z · advance x to ${step.nextX}`,
      );
      eqMove.textContent = t(
        `x ${step.x} → ${step.nextX} · y ${step.y} คงเดิม`,
        `x ${step.x} → ${step.nextX} · y stays ${step.y}`,
      );
    } else {
      eqVerdict.textContent = t(
        `ผลคูณมากกว่าเป้าหมาย · ลด y เป็น ${step.nextY}`,
        `Greater than z · retreat y to ${step.nextY}`,
      );
      eqMove.textContent = t(
        `x ${step.x} คงเดิม · y ${step.y} → ${step.nextY}`,
        `x stays ${step.x} · y ${step.y} → ${step.nextY}`,
      );
    }
  }

  function renderSolutions(step) {
    if (step.solutions.length === 0) {
      solutionsChips.replaceChildren(element("span", "eqf-chip is-empty", t("ยังไม่มีคู่", "No pairs yet")));
      return;
    }
    solutionsChips.replaceChildren(
      ...step.solutions.map(
        (pair) => element("span", "eqf-chip is-answer", `✓ (${pair[0]}, ${pair[1]})`),
      ),
    );
  }

  function renderStepCard(step) {
    if (step.kind === "intro") {
      stepKicker.textContent = t(
        `ขั้นที่ 1 / ${plan.steps.length} · เริ่มต้น`,
        `Step 1 / ${plan.steps.length} · Start`,
      );
      stepTitle.textContent = t(
        `z = ${plan.target} · f(x, y) = x × y`,
        `z = ${plan.target} · f(x, y) = x × y`,
      );
      stepBody.textContent = t(
        "x และ y เป็นจำนวนเต็มบวก เริ่มที่ (1, z) ซึ่งผลคูณเป็น z เสมอ แต่การเดินสองตัวชี้ยังต้องตรวจคู่ที่เป็นไปได้ทั้งหมด",
        "x and y are positive integers; we start at (1, z), whose product is z, and the two-pointer walk still has to visit every reachable candidate.",
      );
      stepMath.textContent = t(
        `z = ${plan.target}\nเริ่ม: x = 1, y = ${plan.target}\nพื้นที่ค้นหา: x 1–${plan.target}, y 1–${plan.target}`,
        `z = ${plan.target}\nstart: x = 1, y = ${plan.target}\nsearch space: x 1–${plan.target}, y 1–${plan.target}`,
      );
      return;
    }

    if (step.kind === "iterate") {
      const symbol = step.verdict === "equal" ? "=" : step.verdict === "less" ? "<" : ">";
      stepKicker.textContent = t(
        `ขั้นที่ ${stepIndex + 1} / ${plan.steps.length} · เทียบและเลื่อน`,
        `Step ${stepIndex + 1} / ${plan.steps.length} · compare and move`,
      );
      stepTitle.textContent = t(
        `f(${step.x}, ${step.y}) = ${step.value} ${symbol} z`,
        `f(${step.x}, ${step.y}) = ${step.value} ${symbol} z`,
      );
      if (step.verdict === "equal") {
        stepBody.textContent = t(
          `ค่าเท่ากับ z เก็บคู่ (${step.x}, ${step.y}) แล้วขยับทั้งสองมือไป (${step.nextX}, ${step.nextY}) เพื่อหาคู่ถัดไป`,
          `The value equals z, so record (${step.x}, ${step.y}) and move both pointers to (${step.nextX}, ${step.nextY}) for the next pair.`,
        );
      } else if (step.verdict === "less") {
        stepBody.textContent = t(
          `ผลคูณยังน้อยกว่าเป้าหมาย เพิ่ม x เป็น ${step.nextX} โดยคง y ไว้ที่ ${step.y} เพื่อให้ผลคูณเพิ่มขึ้น`,
          `The value is below z, so y is too small for this x; advance x to ${step.nextX} and keep y at ${step.y}.`,
        );
      } else {
        stepBody.textContent = t(
          `ผลคูณมากกว่าเป้าหมาย ลด y เป็น ${step.nextY} โดยคง x ไว้ที่ ${step.x} เพื่อให้ผลคูณลดลง`,
          `The value is above z, so y is too large for this x; retreat y to ${step.nextY} and keep x at ${step.x}.`,
        );
      }
      stepMath.textContent = t(
        `f(${step.x}, ${step.y}) = ${step.x} × ${step.y} = ${step.value}\n${symbol} z = ${plan.target}\nไป (${step.nextX}, ${step.nextY})\nเก็บแล้ว ${step.count} คู่`,
        `f(${step.x}, ${step.y}) = ${step.x} × ${step.y} = ${step.value}\n${symbol} z = ${plan.target}\nnext (${step.nextX}, ${step.nextY})\npairs so far: ${step.count}`,
      );
      return;
    }

    stepKicker.textContent = t(
      `ขั้นที่ ${plan.steps.length} / ${plan.steps.length} · สรุปผล`,
      `Step ${plan.steps.length} / ${plan.steps.length} · Result`,
    );
    stepTitle.textContent = t(`พบ ${plan.count} คู่ของ (x, y)`, `Found ${plan.count} pairs`);
    stepBody.textContent = t(
      `ทุกคู่ที่คูณกันได้ ${plan.target} ถูกเก็บแล้ว: ${formatPairs(plan.answer)} ไม่มีพื้นที่ค้นหาเหลือ`,
      `Every pair multiplying to ${plan.target} is recorded: ${formatPairs(plan.answer)}. No candidates remain.`,
    );
    stepMath.textContent = t(
      `คำตอบ (${plan.count} คู่):\n${formatPairs(plan.answer)}\nก้าว: ${plan.iterations}`,
      `Answer (${plan.count} pairs):\n${formatPairs(plan.answer)}\nsteps: ${plan.iterations}`,
    );
  }

  function renderStats(step) {
    statsRow.replaceChildren(
      statChip(t("ขั้น", "Step"), `${stepIndex + 1} / ${plan.steps.length}`),
      statChip(t("x", "x"), step.x),
      statChip(t("y", "y"), step.y),
      statChip(t("f(x, y)", "f(x, y)"), step.value === null ? "—" : step.value),
      statChip(t("z", "z"), plan.target),
      statChip(t("ที่เก็บ", "pairs found"), step.count),
    );
  }

  function renderLog(step) {
    const items = [];
    for (let index = 0; index <= stepIndex; index += 1) {
      const entry = plan.steps[index];
      const row = element("div", `eqf-log-item${index === stepIndex ? " is-current" : ""}`);
      row.append(element("span", "eqf-log-index", String(index + 1)));
      let message;
      if (entry.kind === "intro") {
        message = t(`เริ่ม: (1, ${entry.target})`, `start: (1, ${entry.target})`);
      } else if (entry.kind === "iterate") {
        const symbol = entry.verdict === "equal" ? "=" : entry.verdict === "less" ? "<" : ">";
        const action =
          entry.action === "both"
            ? t("เก็บ + ขยับทั้งสอง", "record + move both")
            : entry.action === "x"
              ? t(`x→${entry.nextX}`, `x→${entry.nextX}`)
              : t(`y→${entry.nextY}`, `y→${entry.nextY}`);
        message = `f(${entry.x}, ${entry.y}) = ${entry.value} ${symbol} ${entry.target} · ${action}`;
        if (entry.action === "both") message = `✓ ${message}`;
      } else {
        message = t(`สรุป: ${entry.count} คู่`, `done: ${entry.count} pairs`);
      }
      row.append(element("span", "", message));
      items.push(row);
    }
    log.replaceChildren(...items);
    log.scrollTop = log.scrollHeight;
  }

  render();
}
