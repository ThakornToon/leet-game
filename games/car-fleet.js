import {
  DEFAULT_CARS,
  MAX_CARS,
  MIN_CARS,
  buildCarFleetSteps,
  randomizeCarFleet,
} from "./car-fleet-core.js";
import {
  actionButton,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  randomSizeLimitControl,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const AUTO_DELAY_MS = 850;

function statBox(label, value, accent = false) {
  const item = element("div", `obp-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "obp-stat-label", label), element("strong", "obp-stat-value", value));
  return item;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Car Fleet", "Car Fleet"),
    description: t(
      "เรียงรถจากคันที่ใกล้เส้นชัย target มากที่สุด แล้วคำนวณเวลาถึงเส้นชัย: ถ้ารถคันหลังถึงช้ากว่าคันหน้า จะเกิดเป็นขบวนใหม่",
      "Sort cars from closest to target and compute arrival times: if a car arrives slower than the fleet ahead, it forms a new fleet.",
    ),
  });

  let carCount = DEFAULT_CARS;
  let data = { target: 12, position: [10, 8, 0, 5, 3], speed: [2, 4, 1, 1, 3] };
  let steps = buildCarFleetSteps(data.target, data.position, data.speed);
  let stepIndex = 0;
  let autoTimer = null;

  const statsRow = element("div", "obp-stats");

  const stepCard = element("section", "obp-step-card");
  const stepKicker = element("p", "obp-step-kicker", "");
  const stepTitle = element("h3", "obp-step-title", "");
  const stepBody = element("p", "obp-step-body", "");
  const stepMath = element("p", "obp-step-math", "");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath);

  const roadCard = element("section", "cta-card");

  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("ลำดับรถ (คลิกเพื่อข้ามไปขั้นนั้น)", "Car inspection order (click to jump)"));
  const logList = element("div", "obp-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, stepCard, roadCard, logSection);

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
    t("เรียงจากใกล้เส้นชัย + Monotonic Time", "Sort by position + monotonic time"),
    t(
      "เพราะรถแซงกันไม่ได้ รถคันที่อยู่ข้างหน้าจะกำหนดเวลาเร็วสุดของขบวน หากคันหลังมีเวลาถึง > leadTime จะตามไม่ทันและเป็นขบวนใหม่",
      "Cars cannot pass each other. If a trailing car has arrival time > leadTime, it cannot catch up and starts a new fleet.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("เรียงตำแหน่งและสแกน 1 รอบ", "Sort & single scan"),
    t("เรียงตำแหน่งรถจากมากไปน้อยก่อนคำนวณเวลา", "Sort cars descending by start position."),
    [
      [t("เวลา", "Time"), "O(N log N)", t("N = จำนวนรถ", "N = number of cars")],
      [t("หน่วยความจำ", "Space"), "O(N)", t("จัดเก็บคู่ตำแหน่ง-ความเร็ว", "Sorted car list")],
    ],
  );

  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนรถ", "Number of cars"),
    min: MIN_CARS,
    max: MAX_CARS,
    initial: carCount,
    onApply(nextCount) {
      stopAuto();
      carCount = nextCount;
      data = randomizeCarFleet(carCount);
      rebuild();
    },
  });

  function rebuild() {
    steps = buildCarFleetSteps(data.target, data.position, data.speed);
    stepIndex = 0;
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
    data = randomizeCarFleet(carCount);
    rebuild();
  }

  function render() {
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;

    statsRow.replaceChildren(
      statBox(t("เส้นชัย (target)", "Target"), String(data.target)),
      statBox(t("ตรวจแล้ว", "Checked"), `${step.decisions.length} / ${step.cars.length}`),
      statBox(t("เวลาขบวนหน้า", "Lead time"), step.leadTime > 0 ? step.leadTime.toFixed(2) : "-"),
      statBox(t("จำนวนขบวน", "Fleets"), String(step.fleets), done || step.fleets > 0),
    );

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Initial state");
      stepTitle.textContent = t(`เรียงรถ ${step.cars.length} คันจากใกล้เส้นชัย (${data.target}) มากที่สุด`, `Sorted ${step.cars.length} cars closest to target (${data.target})`);
      stepBody.textContent = t(
        `กด "ขั้นถัดไป" เพื่อตรวจเวลาถึงเส้นชัยของรถทีละคัน`,
        `Press "Next step" to check each car's arrival time.`,
      );
      stepMath.textContent = `time = (target - pos) / speed`;
    } else if (step.kind === "car") {
      const c = step.car;
      stepKicker.textContent = t(`รถคันที่ ${step.carIdx + 1} / ${step.cars.length}`, `Car ${step.carIdx + 1} / ${step.cars.length}`);
      stepTitle.textContent = step.formedNew
        ? t(`pos=${c.pos}, speed=${c.spd} → time=${c.time.toFixed(2)} > leadTime → ขบวนใหม่ #${step.fleets}`, `pos=${c.pos}, speed=${c.spd} → time=${c.time.toFixed(2)} > leadTime → New fleet #${step.fleets}`)
        : t(`pos=${c.pos}, speed=${c.spd} → time=${c.time.toFixed(2)} ≤ leadTime → รวมขบวน #${step.fleets}`, `pos=${c.pos}, speed=${c.spd} → time=${c.time.toFixed(2)} ≤ leadTime → Merges into #${step.fleets}`);
      stepBody.textContent = step.formedNew
        ? t("ถึงช้ากว่าขบวนข้างหน้า จึงตามไม่ทันและเป็นหัวขบวนใหม่", "Arrives later than the fleet ahead, so it forms a new fleet.")
        : t("ถึงเร็วกว่าหรือพร้อมขบวนหน้า จึงไล่ทันและรวมเป็นขบวนเดียวกัน", "Catches up to the fleet ahead and merges.");
      stepMath.textContent = `(${data.target} - ${c.pos}) / ${c.spd} = ${c.time.toFixed(2)}   |   fleets = ${step.fleets}`;
    } else {
      stepKicker.textContent = t("สรุปผลลัพธ์", "Final result");
      stepTitle.textContent = t(`ถึงเส้นชัยทั้งหมด ${step.fleets} ขบวน`, `Total car fleets: ${step.fleets}`);
      stepBody.textContent = t(
        `ตรวจครบทั้ง ${step.cars.length} คันแล้ว`,
        `All ${step.cars.length} cars checked.`,
      );
      stepMath.textContent = `carFleets = ${step.fleets}`;
      showFeedback(shell, "success", t(`จำนวนขบวนรถทั้งหมด: ${step.fleets}`, `Car fleets: ${step.fleets}`));
    }

    const list = element("div", "awt-list");
    step.cars.forEach((c, idx) => {
      const dec = step.decisions[idx];
      const isCurrent = step.kind === "car" && step.carIdx === idx;
      const row = element("div", `awt-row${isCurrent ? " is-current" : ""}${dec && !isCurrent ? " is-done" : ""}`);
      row.append(
        element("strong", "", `pos=${c.pos}, v=${c.spd}`),
        element("span", "", `t = ${c.time.toFixed(2)}`),
        element(
          "span",
          "awt-wait",
          dec
            ? dec.formedNew
              ? t(`ขบวนใหม่ #${dec.fleetNum}`, `New #${dec.fleetNum}`)
              : t(`รวม #${dec.fleetNum}`, `Merge #${dec.fleetNum}`)
            : t("รอตรวจ", "pending"),
        ),
      );
      list.append(row);
    });
    roadCard.replaceChildren(
      element("h3", "cp-section-title", t("รถเรียงตามระยะใกล้เส้นชัย", "Cars sorted by position")),
      list,
    );

    logList.replaceChildren(
      ...steps.map((s, idx) => {
        const btn = element("button", `obp-log-chip${idx === stepIndex ? " is-current" : ""}`);
        btn.type = "button";
        if (s.kind === "intro") btn.textContent = t("เริ่ม", "Start");
        else if (s.kind === "car") btn.textContent = `p=${s.car.pos}(${s.formedNew ? "New" : "Merge"})`;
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
        ? t(`จำนวนขบวนทั้งหมด ${step.fleets} ขบวน`, `Total fleets: ${step.fleets}`)
        : t(`ขั้นที่ ${stepIndex} / ${steps.length - 1} · ขบวนปัจจุบัน ${step.fleets}`, `Step ${stepIndex} / ${steps.length - 1} · Fleets: ${step.fleets}`),
      done ? "success" : "",
    );
  }

  render();
}
