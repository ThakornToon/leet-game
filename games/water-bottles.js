import {
  DEFAULT_BOTTLES,
  DEFAULT_EXCHANGE,
  MAX_BOTTLES,
  MAX_EXCHANGE,
  MIN_BOTTLES,
  MIN_EXCHANGE,
  buildWaterBottlesSteps,
  randomizeWaterBottles,
} from "./water-bottles-core.js";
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

const AUTO_DELAY_MS = 900;

function statBox(label, value, accent = false) {
  const item = element("div", `obp-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "obp-stat-label", label), element("strong", "obp-stat-value", value));
  return item;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Water Bottles", "Water Bottles"),
    description: t(
      "ดื่มน้ำจากขวดเต็มทั้งหมดให้กลายเป็นขวดเปล่า แล้วนำขวดเปล่าทุกๆ numExchange ขวดมาแลกขวดเต็มใหม่ ทำซ้ำจนแลกเพิ่มไม่ได้",
      "Drink all full bottles to get empty ones, then exchange every numExchange empty bottles for a full one until no more exchanges are possible.",
    ),
  });

  let numBottles = DEFAULT_BOTTLES;
  let numExchange = DEFAULT_EXCHANGE;
  let steps = buildWaterBottlesSteps(numBottles, numExchange);
  let stepIndex = 0;
  let autoTimer = null;

  const statsRow = element("div", "obp-stats");

  const stepCard = element("section", "obp-step-card");
  const stepKicker = element("p", "obp-step-kicker", "");
  const stepTitle = element("h3", "obp-step-title", "");
  const stepBody = element("p", "obp-step-body", "");
  const stepMath = element("p", "obp-step-math", "");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath);

  const bottlesStage = element("div", "bsc-lanes");

  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("ลำดับการดื่มและแลก (คลิกเพื่อข้ามไปขั้นนั้น)", "Drink & exchange log (click to jump)"));
  const logList = element("div", "obp-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, stepCard, bottlesStage, logSection);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("แนวคิด", "Approach"),
    t("ดื่มให้หมดแล้วแลกซ้ำเป็นรอบๆ", "Drink and exchange in rounds"),
    t(
      "แต่ละรอบ: ดื่มขวดเต็มทั้งหมด (drunk += full, empty += full) จากนั้นแลกขวดเปล่า (newFull = floor(empty / numExchange)) จนกว่า empty < numExchange",
      "Each round: drink all full bottles (drunk += full, empty += full), then exchange floor(empty / numExchange) new full bottles until empty < numExchange.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("ลดจำนวนขวดแบบลอการิทึม", "Logarithmic rounds"),
    t("จำนวนขวดลดลงตามอัตราส่วน numExchange ต่อรอบ", "Bottles shrink by factor numExchange each round."),
    [
      [t("เวลา", "Time"), "O(log B)", t("B = จำนวนขวดเริ่มต้น", "B = initial numBottles")],
      [t("หน่วยความจำ", "Space"), "O(1)", t("ตัวแปร full, empty, drunk", "Constant counters")],
    ],
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าขนาด", "Size settings"),
    t("กำหนดขวดเริ่มต้นและอัตราแลก", "Set initial bottles and exchange rate"),
  );
  const bottlesField = labelledInput(t(`ขวดเต็ม (${MIN_BOTTLES}–${MAX_BOTTLES})`, `Bottles (${MIN_BOTTLES}–${MAX_BOTTLES})`), {
    type: "number",
    value: numBottles,
    min: MIN_BOTTLES,
    max: MAX_BOTTLES,
    step: 1,
  });
  const exchangeField = labelledInput(t(`อัตราแลก (${MIN_EXCHANGE}–${MAX_EXCHANGE})`, `Exchange (${MIN_EXCHANGE}–${MAX_EXCHANGE})`), {
    type: "number",
    value: numExchange,
    min: MIN_EXCHANGE,
    max: MAX_EXCHANGE,
    step: 1,
  });
  const applyButton = actionButton(t("ใช้ค่าและเริ่มใหม่", "Apply & restart"), applySettings, "button-outline");
  bottlesField.input.addEventListener("input", () => bottlesField.input.setCustomValidity(""));
  exchangeField.input.addEventListener("input", () => exchangeField.input.setCustomValidity(""));
  settings.append(bottlesField.label, exchangeField.label, applyButton);

  function applySettings() {
    const b = bottlesField.input.valueAsNumber;
    const e = exchangeField.input.valueAsNumber;
    bottlesField.input.setCustomValidity(
      Number.isInteger(b) && b >= MIN_BOTTLES && b <= MAX_BOTTLES
        ? ""
        : t(`ใส่ ${MIN_BOTTLES}–${MAX_BOTTLES}`, `Enter ${MIN_BOTTLES}–${MAX_BOTTLES}`),
    );
    exchangeField.input.setCustomValidity(
      Number.isInteger(e) && e >= MIN_EXCHANGE && e <= MAX_EXCHANGE
        ? ""
        : t(`ใส่ ${MIN_EXCHANGE}–${MAX_EXCHANGE}`, `Enter ${MIN_EXCHANGE}–${MAX_EXCHANGE}`),
    );
    if (!bottlesField.input.reportValidity() || !exchangeField.input.reportValidity()) return;
    stopAuto();
    numBottles = b;
    numExchange = e;
    rebuild();
  }

  function rebuild() {
    steps = buildWaterBottlesSteps(numBottles, numExchange);
    stepIndex = 0;
    bottlesField.input.value = String(numBottles);
    exchangeField.input.value = String(numExchange);
    clearFeedback(shell);
    render();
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
      return;
    }
    if (stepIndex >= steps.length - 1) stepIndex = 0;
    clearFeedback(shell);
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    autoButton.classList.add("is-active");
    autoTimer = window.setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      render();
      if (stepIndex >= steps.length - 1) stopAuto();
    }, AUTO_DELAY_MS);
    render();
  }

  function previousStep() {
    stopAuto();
    if (stepIndex <= 0) return;
    stepIndex -= 1;
    clearFeedback(shell);
    render();
  }

  function nextStep() {
    stopAuto();
    if (stepIndex >= steps.length - 1) return;
    stepIndex += 1;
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
    clearFeedback(shell);
    render();
  }

  function randomize() {
    stopAuto();
    const next = randomizeWaterBottles(25, MAX_EXCHANGE);
    numBottles = next.numBottles;
    numExchange = next.numExchange;
    rebuild();
  }

  function render() {
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;

    statsRow.replaceChildren(
      statBox(t("ขวดเต็ม", "Full"), String(step.full), step.full > 0),
      statBox(t("ขวดเปล่า", "Empty"), String(step.empty)),
      statBox(t("อัตราแลก", "Exchange rate"), `${numExchange} : 1`),
      statBox(t("ดื่มแล้วทั้งหมด", "Total drunk"), String(step.drunk), done),
    );

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Initial state");
      stepTitle.textContent = t(`มีน้ำเต็ม ${numBottles} ขวด (แลก 1 ขวดใหม่ใช้ ${numExchange} ขวดเปล่า)`, `${numBottles} full bottles (${numExchange} empty = 1 full)`);
      stepBody.textContent = t(
        `กด "ขั้นถัดไป" เพื่อดื่มน้ำทั้งหมดและนำขวดเปล่าไปแลก`,
        `Press "Next step" to drink and exchange bottles.`,
      );
      stepMath.textContent = `full = ${numBottles},  empty = 0,  drunk = 0`;
    } else if (step.kind === "drink") {
      stepKicker.textContent = t(`ขั้นที่ ${stepIndex} · ดื่มน้ำ`, `Step ${stepIndex} · Drink`);
      stepTitle.textContent = t(`ดื่ม ${step.delta} ขวด → รวมดื่มแล้ว ${step.drunk} ขวด`, `Drank ${step.delta} bottle(s) → total ${step.drunk}`);
      stepBody.textContent = step.empty >= numExchange
        ? t(`ตอนนี้มีขวดเปล่า ${step.empty} ขวด (≥ ${numExchange}) สามารถแลกขวดใหม่ได้!`, `Now you have ${step.empty} empty bottles (≥ ${numExchange}) — ready to exchange!`)
        : t(`มีขวดเปล่า ${step.empty} ขวด (< ${numExchange}) ไม่พอแลกเพิ่มแล้ว`, `${step.empty} empty bottles (< ${numExchange}) — cannot exchange anymore.`);
      stepMath.textContent = `drunk = ${step.drunk},  empty = ${step.empty},  full = 0`;
    } else if (step.kind === "exchange") {
      stepKicker.textContent = t(`ขั้นที่ ${stepIndex} · แลกขวด`, `Step ${stepIndex} · Exchange`);
      stepTitle.textContent = t(`แลก ${step.usedEmpty} ขวดเปล่า → ได้ขวดเต็ม ${step.delta} ขวด`, `Exchanged ${step.usedEmpty} empty → gained ${step.delta} full`);
      stepBody.textContent = t(
        `เหลือเศษขวดเปล่า ${step.empty} ขวด และได้ขวดเต็มมาดื่มต่ออีก ${step.full} ขวด`,
        `${step.empty} empty bottle(s) left over, and ${step.full} new full bottle(s) ready to drink.`,
      );
      stepMath.textContent = `newFull = floor(${step.usedEmpty + step.empty} / ${numExchange}) = ${step.delta},  remEmpty = ${step.empty}`;
    } else {
      stepKicker.textContent = t("สรุปผลลัพธ์", "Final result");
      stepTitle.textContent = t(`ดื่มได้ทั้งหมด ${step.drunk} ขวด`, `Total bottles drunk: ${step.drunk}`);
      stepBody.textContent = t(
        `เหลือขวดเปล่า ${step.empty} ขวด ซึ่งน้อยกว่าอัตราแลก (${numExchange}) แล้ว`,
        `${step.empty} empty bottle(s) remain, which is below the exchange rate (${numExchange}).`,
      );
      stepMath.textContent = `totalDrunk = ${step.drunk}`;
      showFeedback(shell, "success", t(`ดื่มได้ทั้งหมด ${step.drunk} ขวด`, `Total drunk: ${step.drunk}`));
    }

    const fullPanel = element("section", `bsc-lane${step.full > 0 ? " is-active-lane" : ""}`);
    fullPanel.append(
      element("h3", "bsc-lane-title", t(`ขวดเต็ม (${step.full})`, `Full bottles (${step.full})`)),
    );
    const fullGrid = element("div", "cp-seats");
    if (step.full === 0) {
      fullGrid.append(element("span", "bsc-empty", t("ไม่มีขวดเต็ม", "None")));
    } else {
      for (let i = 0; i < step.full; i += 1) {
        fullGrid.append(element("span", "cp-seat is-filled", "💧"));
      }
    }
    fullPanel.append(fullGrid);

    const emptyPanel = element("section", "bsc-lane");
    emptyPanel.append(
      element("h3", "bsc-lane-title", t(`ขวดเปล่า (${step.empty})`, `Empty bottles (${step.empty})`)),
    );
    const emptyGrid = element("div", "cp-seats");
    if (step.empty === 0) {
      emptyGrid.append(element("span", "bsc-empty", t("ไม่มีขวดเปล่า", "None")));
    } else {
      for (let i = 0; i < step.empty; i += 1) {
        emptyGrid.append(element("span", "cp-seat", "○"));
      }
    }
    emptyPanel.append(emptyGrid);

    bottlesStage.replaceChildren(fullPanel, emptyPanel);

    logList.replaceChildren(
      ...steps.map((s, idx) => {
        const btn = element("button", `obp-log-chip${idx === stepIndex ? " is-current" : ""}`);
        btn.type = "button";
        if (s.kind === "intro") btn.textContent = t("เริ่ม", "Start");
        else if (s.kind === "drink") btn.textContent = t(`ดื่ม ${s.delta}`, `Drink ${s.delta}`);
        else if (s.kind === "exchange") btn.textContent = t(`แลก +${s.delta}`, `Ex +${s.delta}`);
        else btn.textContent = t("สรุป", "Result");
        btn.addEventListener("click", () => {
          stopAuto();
          stepIndex = idx;
          clearFeedback(shell);
          render();
        });
        return btn;
      }),
    );

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = done;
    resultButton.disabled = done;

    setStatus(
      shell,
      done
        ? t(`ดื่มได้ทั้งหมด ${step.drunk} ขวด`, `Total drunk: ${step.drunk}`)
        : t(`ขั้นที่ ${stepIndex} / ${steps.length - 1} · ดื่มแล้ว ${step.drunk} ขวด`, `Step ${stepIndex} / ${steps.length - 1} · Drunk: ${step.drunk}`),
      done ? "success" : "",
    );
  }

  render();
}
