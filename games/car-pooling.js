import {
  DEFAULT_TRIPS,
  MAX_TRIPS,
  MIN_TRIPS,
  buildCarPoolingSteps,
  randomizeCarPooling,
} from "./car-pooling-core.js";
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
    title: t("Car Pooling", "Car Pooling"),
    description: t(
      "ติดตามจำนวนผู้โดยสารบนรถตามจุดจอดแต่ละป้าย (ขึ้น +, ลง -) แล้วตรวจว่ามีช่วงใดที่ผู้โดยสารเกินความจุรถหรือไม่",
      "Track passenger counts at each stop (pickup +, drop-off -) and check whether the bus ever exceeds capacity.",
    ),
  });

  let maxTrips = DEFAULT_TRIPS;
  let data = {
    trips: [
      [2, 1, 5],
      [3, 3, 7],
    ],
    capacity: 4,
  };
  let steps = buildCarPoolingSteps(data.trips, data.capacity);
  let stepIndex = 0;
  let autoTimer = null;

  const statsRow = element("div", "obp-stats");

  const stepCard = element("section", "obp-step-card");
  const stepKicker = element("p", "obp-step-kicker", "");
  const stepTitle = element("h3", "obp-step-title", "");
  const stepBody = element("p", "obp-step-body", "");
  const stepMath = element("p", "obp-step-math", "");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath);

  const busCard = element("section", "cp-bus-card");
  const tripsCard = element("section", "cp-trips-card");

  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("ลำดับจุดจอด (คลิกเพื่อข้ามไปขั้นนั้น)", "Stop timeline (click to jump)"));
  const logList = element("div", "obp-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, stepCard, busCard, tripsCard, logSection);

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
    t("Sweep Line / Difference Array", "Sweep line / difference map"),
    t(
      "บันทึกการเปลี่ยนแปลงจำนวนคน (+num ที่จุดขึ้น, -num ที่จุดลง) แล้วไล่รวมทีละป้ายจากน้อยไปมากเพื่อเช็คว่าเกิน capacity หรือไม่",
      "Record net passenger changes (+num at pickup, -num at drop-off), then sweep through stops in order to see if load exceeds capacity.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("เรียงเหตุการณ์ตามจุดจอด", "Sort stop events"),
    t("รวมค่าเปลี่ยนแปลงที่แต่ละจุดจอดตามลำดับ", "Accumulate net changes stop by stop."),
    [
      [t("เวลา", "Time"), "O(N log N)", t("N = จำนวนทริป", "N = number of trips")],
      [t("หน่วยความจำ", "Space"), "O(N)", t("เก็บค่าเปลี่ยนแปลงแต่ละป้าย", "Stop difference map")],
    ],
  );

  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนทริป", "Number of trips"),
    min: MIN_TRIPS,
    max: MAX_TRIPS,
    initial: maxTrips,
    onApply(nextCount) {
      stopAuto();
      maxTrips = nextCount;
      data = randomizeCarPooling(maxTrips);
      rebuild();
    },
  });

  function rebuild() {
    steps = buildCarPoolingSteps(data.trips, data.capacity);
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
    data = randomizeCarPooling(maxTrips);
    rebuild();
  }

  function render() {
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;

    statsRow.replaceChildren(
      statBox(t("ความจุรถ", "Capacity"), String(data.capacity)),
      statBox(t("จุดจอดปัจจุบัน", "Current stop"), step.stop !== null ? `#${step.stop}` : "-"),
      statBox(
        t("ผู้โดยสารบนรถ", "On board"),
        `${step.load} / ${data.capacity}`,
        step.load > 0 && !step.overloaded,
      ),
      statBox(t("สูงสุดที่พบ", "Peak load"), String(step.maxLoad), done && step.possible),
    );

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Initial state");
      stepTitle.textContent = t(`รถว่าง (ความจุ ${data.capacity} ที่นั่ง)`, `Bus empty (capacity ${data.capacity} seats)`);
      stepBody.textContent = t(
        `มีทั้งหมด ${data.trips.length} ทริป กด "ขั้นถัดไป" เพื่อเดินรถไปทีละจุดจอด`,
        `${data.trips.length} trips scheduled. Press "Next step" to visit each stop in order.`,
      );
      stepMath.textContent = data.trips.map(([num, from, to], i) => `T${i + 1}: ${num}คน [${from}→${to}]`).join("  |  ");
    } else if (step.kind === "stop") {
      const sign = step.delta >= 0 ? `+${step.delta}` : String(step.delta);
      stepKicker.textContent = t(`จุดจอด #${step.stop}`, `Stop #${step.stop}`);
      stepTitle.textContent = step.overloaded
        ? t(`ป้าย #${step.stop}: เปลี่ยนแปลง ${sign} → บนรถ ${step.load} คน (เกินความจุ!)`, `Stop #${step.stop}: ${sign} → ${step.load} on board (Overload!)`)
        : t(`ป้าย #${step.stop}: เปลี่ยนแปลง ${sign} → บนรถ ${step.load} / ${data.capacity} คน`, `Stop #${step.stop}: ${sign} → ${step.load} / ${data.capacity} on board`);
      stepBody.textContent = step.overloaded
        ? t(`ผู้โดยสาร ${step.load} คน เกินความจุ ${data.capacity} ที่นั่ง!`, `${step.load} passengers exceed capacity ${data.capacity}!`)
        : t(`จำนวนผู้โดยสารยังอยู่ในเกณฑ์ที่รับได้ (≤ ${data.capacity})`, `Load is within capacity (≤ ${data.capacity}).`);
      stepMath.textContent = `load = ${step.load - step.delta} + (${sign}) = ${step.load}   (capacity = ${data.capacity})`;
    } else {
      stepKicker.textContent = t("สรุปผลลัพธ์", "Final result");
      stepTitle.textContent = step.possible
        ? t("รับส่งครบทุกทริปได้สำเร็จ! (true)", "All trips possible! (true)")
        : t(`รับส่งไม่ไหว! สูงสุด ${step.maxLoad} > ความจุ ${data.capacity} (false)`, `Overloaded! Peak ${step.maxLoad} > capacity ${data.capacity} (false)`);
      stepBody.textContent = step.possible
        ? t(`ตลอดเส้นทางมีผู้โดยสารสูงสุด ${step.maxLoad} คน ไม่เกินความจุ ${data.capacity}`, `Peak load was ${step.maxLoad}, never exceeding ${data.capacity}.`)
        : t(`มีช่วงที่ผู้โดยสารขึ้นพร้อมกันถึง ${step.maxLoad} คน ซึ่งเกินที่นั่งที่มีอยู่`, `Peak load reached ${step.maxLoad}, exceeding ${data.capacity} seats.`);
      stepMath.textContent = `maxLoad = ${step.maxLoad} ${step.possible ? "≤" : ">"} capacity (${data.capacity})  →  ${step.possible}`;
      showFeedback(
        shell,
        step.possible ? "success" : "error",
        step.possible ? `true — peak ${step.maxLoad} ≤ ${data.capacity}` : `false — peak ${step.maxLoad} > ${data.capacity}`,
      );
    }

    // Visual bus seat meter
    const seatsWrap = element("div", "cp-seats");
    const totalBoxes = Math.max(data.capacity, step.load);
    for (let s = 0; s < totalBoxes; s += 1) {
      const isFilled = s < step.load;
      const isOverflow = s >= data.capacity && isFilled;
      const seat = element(
        "span",
        `cp-seat${isOverflow ? " is-overflow" : isFilled ? " is-filled" : ""}`,
        isOverflow ? "!" : isFilled ? "👤" : "·",
      );
      seatsWrap.append(seat);
    }
    busCard.replaceChildren(
      element("h3", "cp-section-title", t(`ที่นั่งบนรถ (${step.load} / ${data.capacity})`, `Bus seats (${step.load} / ${data.capacity})`)),
      seatsWrap,
    );

    // Visual trips list
    const tripsGrid = element("div", "cp-trips-grid");
    data.trips.forEach(([num, from, to], idx) => {
      const isActive = step.stop !== null && step.stop >= from && step.stop < to;
      const isDone = step.stop !== null && step.stop >= to;
      const row = element(
        "div",
        `cp-trip-chip${isActive ? " is-active" : ""}${isDone ? " is-done" : ""}`,
      );
      row.append(
        element("strong", "", `T${idx + 1}: ${num} ${t("คน", "pax")}`),
        element("span", "", `${from} → ${to}`),
      );
      tripsGrid.append(row);
    });
    tripsCard.replaceChildren(
      element("h3", "cp-section-title", t("รายการทริปทั้งหมด", "All trips")),
      tripsGrid,
    );

    logList.replaceChildren(
      ...steps.map((s, idx) => {
        const btn = element("button", `obp-log-chip${idx === stepIndex ? " is-current" : ""}`);
        btn.type = "button";
        if (s.kind === "intro") btn.textContent = t("เริ่ม", "Start");
        else if (s.kind === "stop") btn.textContent = `@${s.stop} (${s.delta >= 0 ? "+" : ""}${s.delta})`;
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
        ? step.possible
          ? t(`สำเร็จ (true) · สูงสุด ${step.maxLoad}/${data.capacity}`, `Possible (true) · Peak ${step.maxLoad}/${data.capacity}`)
          : t(`เกินความจุ (false) · สูงสุด ${step.maxLoad}/${data.capacity}`, `Overloaded (false) · Peak ${step.maxLoad}/${data.capacity}`)
        : t(`ขั้นที่ ${stepIndex} / ${steps.length - 1} · บนรถ ${step.load}/${data.capacity}`, `Step ${stepIndex} / ${steps.length - 1} · Load ${step.load}/${data.capacity}`),
      done ? (step.possible ? "success" : "error") : step.overloaded ? "error" : "",
    );
  }

  render();
}
