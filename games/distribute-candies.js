import {
  DEFAULT_CANDIES,
  DEFAULT_PEOPLE,
  MAX_CANDIES,
  MAX_PEOPLE,
  MIN_CANDIES,
  MIN_PEOPLE,
  buildDistributeCandiesSteps,
  randomizeDistributeParams,
} from "./distribute-candies-core.js";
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

const AUTO_DELAY_MS = 750;

function statBox(label, value, accent = false) {
  const item = element("div", `obp-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "obp-stat-label", label), element("strong", "obp-stat-value", value));
  return item;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Distribute Candies to People", "Distribute Candies to People"),
    description: t(
      "แจกขนมวนให้ทุกคนตามลำดับ โดยรอบแรกแจก 1 เม็ด และเพิ่มทีละ 1 เม็ดในแต่ละครั้ง จนกว่าขนมจะหมด",
      "Distribute candies round-robin, starting with 1 candy and increasing by 1 each turn until candies run out.",
    ),
  });

  let candies = DEFAULT_CANDIES;
  let numPeople = DEFAULT_PEOPLE;
  let steps = buildDistributeCandiesSteps(candies, numPeople);
  let stepIndex = 0;
  let autoTimer = null;

  const statsRow = element("div", "obp-stats");

  const stepCard = element("section", "obp-step-card");
  const stepKicker = element("p", "obp-step-kicker", "");
  const stepTitle = element("h3", "obp-step-title", "");
  const stepBody = element("p", "obp-step-body", "");
  const stepMath = element("p", "obp-step-math", "");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath);

  const poolWrap = element("div", "dc-pool-wrap");
  const peopleGrid = element("div", "dc-people");

  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("ลำดับการแจก (คลิกเพื่อข้ามไปขั้นนั้น)", "Turn history (click to jump)"));
  const logList = element("div", "obp-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, stepCard, poolWrap, peopleGrid, logSection);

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
    t("แจกวนรอบพร้อมเพิ่มจำนวนทีละ 1", "Round-robin with +1 increment"),
    t(
      "ในแต่ละครั้งจะแจก min(give, remaining) ให้คนที่ turn % num_people จากนั้นลด remaining และเพิ่ม give ขึ้น 1",
      "Each turn gives min(give, remaining) to person (turn % num_people), subtracts from remaining, and increments give.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("จำลองการแจกทีละครั้ง", "Turn-by-turn simulation"),
    t("จำนวนรอบเติบโตตามรากที่สองของจำนวนขนม", "Number of turns grows as √candies."),
    [
      [t("เวลา", "Time"), "O(√C)", t("C = จำนวนขนมทั้งหมด", "C = total candies")],
      [t("หน่วยความจำ", "Space"), "O(N)", t("N = จำนวนคน", "N = number of people")],
    ],
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าขนาด", "Size settings"),
    t("กำหนดจำนวนขนมและจำนวนคน", "Set candies and people"),
  );
  const candiesField = labelledInput(t(`ขนม (${MIN_CANDIES}–${MAX_CANDIES})`, `Candies (${MIN_CANDIES}–${MAX_CANDIES})`), {
    type: "number",
    value: candies,
    min: MIN_CANDIES,
    max: MAX_CANDIES,
    step: 1,
  });
  const peopleField = labelledInput(t(`จำนวนคน (${MIN_PEOPLE}–${MAX_PEOPLE})`, `People (${MIN_PEOPLE}–${MAX_PEOPLE})`), {
    type: "number",
    value: numPeople,
    min: MIN_PEOPLE,
    max: MAX_PEOPLE,
    step: 1,
  });
  const applyButton = actionButton(t("ใช้ค่าและเริ่มใหม่", "Apply & restart"), applySettings, "button-outline");
  candiesField.input.addEventListener("input", () => candiesField.input.setCustomValidity(""));
  peopleField.input.addEventListener("input", () => peopleField.input.setCustomValidity(""));
  settings.append(candiesField.label, peopleField.label, applyButton);

  function applySettings() {
    const c = candiesField.input.valueAsNumber;
    const p = peopleField.input.valueAsNumber;
    candiesField.input.setCustomValidity(
      Number.isInteger(c) && c >= MIN_CANDIES && c <= MAX_CANDIES
        ? ""
        : t(`ใส่ ${MIN_CANDIES}–${MAX_CANDIES}`, `Enter ${MIN_CANDIES}–${MAX_CANDIES}`),
    );
    peopleField.input.setCustomValidity(
      Number.isInteger(p) && p >= MIN_PEOPLE && p <= MAX_PEOPLE
        ? ""
        : t(`ใส่ ${MIN_PEOPLE}–${MAX_PEOPLE}`, `Enter ${MIN_PEOPLE}–${MAX_PEOPLE}`),
    );
    if (!candiesField.input.reportValidity() || !peopleField.input.reportValidity()) return;
    stopAuto();
    candies = c;
    numPeople = p;
    rebuild();
  }

  function rebuild() {
    steps = buildDistributeCandiesSteps(candies, numPeople);
    stepIndex = 0;
    candiesField.input.value = String(candies);
    peopleField.input.value = String(numPeople);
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
    const next = randomizeDistributeParams(36, numPeople);
    candies = next.candies;
    numPeople = next.people;
    rebuild();
  }

  function render() {
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;
    const distributed = candies - step.remaining;

    statsRow.replaceChildren(
      statBox(t("ขนมทั้งหมด", "Total candies"), String(candies)),
      statBox(t("ขนมที่เหลือ", "Remaining"), String(step.remaining), step.remaining === 0),
      statBox(t("แจกครั้งถัดไป", "Next give"), done ? "-" : String(step.nextGive)),
      statBox(t("ผู้รับล่าสุด", "Last recipient"), step.person >= 0 ? `P${step.person}` : "-"),
    );

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Initial state");
      stepTitle.textContent = t(`มีขนม ${candies} เม็ด แจกให้ ${numPeople} คน`, `${candies} candies for ${numPeople} people`);
      stepBody.textContent = t(
        `กด "ขั้นถัดไป" เพื่อเริ่มแจก 1 เม็ดให้คนแรก (P0)`,
        `Press "Next step" to give 1 candy to P0.`,
      );
      stepMath.textContent = `counts = [${step.counts.join(", ")}]`;
    } else if (step.kind === "give") {
      stepKicker.textContent = t(`ครั้งที่ ${stepIndex}`, `Turn ${stepIndex}`);
      stepTitle.textContent = step.given < step.wanted
        ? t(`แจกขนมที่เหลือทั้งหมด ${step.given} เม็ดให้ P${step.person}`, `Give remaining ${step.given} candies to P${step.person}`)
        : t(`แจก ${step.given} เม็ดให้ P${step.person}`, `Give ${step.given} candies to P${step.person}`);
      stepBody.textContent = t(
        `เหลือขนมอีก ${step.remaining} เม็ด (รอบถัดไปต้องการ ${step.nextGive} เม็ด)`,
        `${step.remaining} candies remaining (next turn wants ${step.nextGive}).`,
      );
      stepMath.textContent = `give = min(${step.wanted}, ${step.remaining + step.given}) = ${step.given}  |  [${step.counts.join(", ")}]`;
    } else {
      stepKicker.textContent = t("สรุปผลลัพธ์", "Final result");
      stepTitle.textContent = t("แจกขนมหมดเรียบร้อย!", "All candies distributed!");
      stepBody.textContent = t(
        `ผลลัพธ์สุดท้าย: [${step.counts.join(", ")}]`,
        `Final distribution: [${step.counts.join(", ")}]`,
      );
      stepMath.textContent = `result = [${step.counts.join(", ")}]`;
      showFeedback(shell, "success", `[${step.counts.join(", ")}]`);
    }

    const pct = candies > 0 ? Math.round((distributed / candies) * 100) : 100;
    const barTrack = element("div", "dc-pool-track");
    const barFill = element("div", "dc-pool-fill");
    barFill.style.width = `${pct}%`;
    barTrack.append(barFill);
    poolWrap.replaceChildren(
      element("div", "dc-pool-label", t(`แจกไปแล้ว ${distributed} / ${candies} เม็ด (${pct}%)`, `Distributed ${distributed} / ${candies} (${pct}%)`)),
      barTrack,
    );

    const maxCount = Math.max(1, ...step.counts);
    peopleGrid.replaceChildren(
      ...step.counts.map((count, idx) => {
        const isCurrent = step.kind === "give" && step.person === idx;
        const card = element("div", `dc-person${isCurrent ? " is-current" : ""}`);
        const top = element("div", "dc-person-top");
        top.append(element("strong", "", `P${idx}`));
        if (isCurrent) top.append(element("span", "dc-delta", `+${step.given}`));
        const val = element("div", "dc-person-val", String(count));
        const meter = element("div", "dc-person-meter");
        const fill = element("div", "dc-person-meter-fill");
        fill.style.width = `${Math.round((count / maxCount) * 100)}%`;
        meter.append(fill);
        card.append(top, val, meter);
        return card;
      }),
    );

    logList.replaceChildren(
      ...steps.map((s, idx) => {
        const btn = element("button", `obp-log-chip${idx === stepIndex ? " is-current" : ""}`);
        btn.type = "button";
        if (s.kind === "intro") btn.textContent = t("เริ่ม", "Start");
        else if (s.kind === "give") btn.textContent = `P${s.person}:+${s.given}`;
        else btn.textContent = t("สรุป", "Done");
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
        ? t(`แจกครบแล้ว: [${step.counts.join(", ")}]`, `Complete: [${step.counts.join(", ")}]`)
        : t(`ขั้นที่ ${stepIndex} / ${steps.length - 1} · เหลือ ${step.remaining} เม็ด`, `Step ${stepIndex} / ${steps.length - 1} · ${step.remaining} left`),
      done ? "success" : "",
    );
  }

  render();
}
