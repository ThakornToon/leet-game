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

  const formatCard = element("section", "cp-format-card");
  const formatHead = element("div", "cp-format-head");
  formatHead.append(
    element("span", "cp-format-kicker", t("ข้อมูลเข้า", "Input")),
    element("h3", "", t("แต่ละทริปเป็น array ความยาว 3", "Each trip is a length-3 array")),
  );
  const formatCode = element("code", "cp-format-code", "trips[i] = [numPassengers_i, from_i, to_i]");
  const formatGrid = element("div", "cp-format-grid");
  const formatItems = [
    {
      index: "[0]",
      name: "numPassengers",
      value: "2",
      desc: t("จำนวนผู้โดยสารในทริป i (คน)", "passengers on trip i"),
      cls: "is-num",
    },
    {
      index: "[1]",
      name: "from",
      value: "1",
      desc: t("จุดขึ้นรถ เป็น km จากจุดเริ่มต้นทางตะวันออก", "pickup location in km east of the start"),
      cls: "is-from",
    },
    {
      index: "[2]",
      name: "to",
      value: "5",
      desc: t("จุดลงรถ เป็น km และต้องมากกว่า from", "dropoff location in km; must be greater than from"),
      cls: "is-to",
    },
  ];
  formatItems.forEach((item) => {
    const box = element("div", `cp-format-item ${item.cls}`);
    box.append(
      element("span", "cp-format-index", item.index),
      element("strong", "", item.name),
      element("span", "cp-format-value", item.value),
      element("span", "cp-format-desc", item.desc),
    );
    formatGrid.append(box);
  });
  const formatSample = element("div", "cp-format-sample");
  formatSample.append(
    element("span", "cp-format-sample-label", t("ตัวอย่าง", "Example")),
    element("code", "", "[2, 1, 5]"),
    element("span", "cp-format-sample-text",
      t("= 2 คน · ขึ้น km 1 · ลง km 5", "= 2 passengers · pickup km 1 · dropoff km 5")),
  );
  const formatNote = element("p", "cp-format-note",
    t("i คือลำดับทริป · from < to · รถขับไปทางตะวันออกเท่านั้น · ที่ป้ายเดียวกัน ลงก่อนขึ้น",
      "i is the trip index · from < to · the car only goes east · drop off before picking up at the same stop"));
  formatCard.append(formatHead, formatCode, formatGrid, formatSample, formatNote);

  shell.board.append(formatCard, statsRow, stepCard, busCard, tripsCard, logSection);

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
      "แต่ละทริปเป็น [numPassengers, from, to] — จำนวนคน, km ที่ขึ้น, km ที่ลง บันทึกการเปลี่ยนแปลง (+num ที่จุดขึ้น, -num ที่จุดลง) แล้วไล่รวมทีละป้ายจากน้อยไปมากเพื่อเช็คว่าเกิน capacity หรือไม่",
      "Each trip is [numPassengers, from, to] — passengers, pickup km, dropoff km. Record net changes (+num at pickup, -num at drop-off), then sweep through stops in order to see if load exceeds capacity.",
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
      stepMath.textContent = data.trips
        .map(([num, from, to], i) => `T${i + 1} [${num}, ${from}, ${to}] = ${num} ${t("คน", "pax")} · ${t("ขึ้น", "pickup")} km ${from} · ${t("ลง", "dropoff")} km ${to}`)
        .join("   |   ");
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

    // Visual trips list as a labeled table: each row is one [num, from, to] trip
    const tripsHead = element("div", "cp-trips-head");
    tripsHead.append(
      element("h3", "cp-section-title", t("รายการทริปทั้งหมด", "All trips")),
      element("span", "cp-format-pill", t("trips[i] = [คน, km ขึ้น, km ลง]", "trips[i] = [pax, pickup km, dropoff km]")),
    );

    const tripsTable = element("table", "cp-trips-table");
    const thead = element("thead");
    const headRow = element("tr");
    const thTrip = element("th", "", t("ทริป", "Trip"));
    const thNum = element("th");
    thNum.append(
      document.createTextNode("numPassengers"),
      element("span", "cp-th-sub", t("(คนในทริป)", "(passengers on trip)")),
    );
    const thFrom = element("th");
    thFrom.append(
      document.createTextNode("from"),
      element("span", "cp-th-sub", t("(จุดขึ้น, km)", "(pickup, km)")),
    );
    const thTo = element("th");
    thTo.append(
      document.createTextNode("to"),
      element("span", "cp-th-sub", t("(จุดลง, km)", "(dropoff, km)")),
    );
    headRow.append(thTrip, thNum, thFrom, thTo);
    thead.append(headRow);

    const tbody = element("tbody");
    data.trips.forEach(([num, from, to], idx) => {
      const isActive = step.stop !== null && step.stop >= from && step.stop < to;
      const isDone = step.stop !== null && step.stop >= to;
      const tr = element(
        "tr",
        `cp-trip-row${isActive ? " is-active" : ""}${isDone ? " is-done" : ""}`,
      );
      tr.append(
        element("td", "cp-trip-id", `T${idx + 1}`),
        element("td", "cp-trip-num", `${num} ${t("คน", "pax")}`),
        element("td", "cp-trip-from", `km ${from}`),
        element("td", "cp-trip-to", `km ${to}`),
      );
      tbody.append(tr);
    });
    tripsTable.append(thead, tbody);

    const tableScroll = element("div", "cp-table-scroll");
    tableScroll.append(tripsTable);

    const tripHint = element(
      "p",
      "cp-trip-hint",
      t("from < to เสมอ · รถขับไปทางตะวันออกเท่านั้น · ที่ป้ายเดียวกัน ลงก่อนขึ้น",
        "from < to always · the car only goes east · drop off before picking up at the same stop"),
    );

    tripsCard.replaceChildren(tripsHead, tableScroll, tripHint);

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
