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
  t as translate,
} from "./shared.js";
import {
  DEFAULT_PROBLEM,
  MAX_CITIES,
  MAX_FUEL,
  MAX_LOCATION,
  MIN_CITIES,
  MIN_FUEL,
  MIN_LOCATION,
  buildSteps,
  normalizeProblem,
  parseLocations,
  randomLocations,
  randomProblem,
} from "./count-all-possible-routes-core.js";

const AUTO_DELAY_MS = 800;
const THAI_CHAR = /[\u0E00-\u0E7F]/;

// Accept either argument order so translated pairs stay readable in either language.
function t(first, second) {
  const firstThai = THAI_CHAR.test(first);
  const secondThai = THAI_CHAR.test(second);
  if (firstThai && !secondThai) return translate(first, second);
  if (secondThai && !firstThai) return translate(second, first);
  return translate(first, second);
}

function stat(label, value) {
  const wrap = element("div", "stat-chip");
  wrap.append(element("span", "", label), element("strong", "", String(value)));
  return wrap;
}

function logLabel(step) {
  if (step.kind === "intro") return t("เริ่มต้น", "Start");
  if (step.kind === "row") return t(`น้ำมัน ${step.rowFuel}`, `Fuel ${step.rowFuel}`);
  return t("ผลลัพธ์", "Result");
}

function logAria(step, index, total) {
  const label = logLabel(step);
  return t(`Step ${index + 1} of ${total}: ${label}`, `ขั้นที่ ${index + 1} จาก ${total}: ${label}`);
}

function buildDistanceExamples(locations) {
  const pairs = [];
  for (let i = 0; i < locations.length; i += 1) {
    for (let j = i + 1; j < locations.length; j += 1) {
      pairs.push({
        a: i + 1,
        b: j + 1,
        cost: Math.abs(locations[i] - locations[j]),
      });
    }
  }
  if (!pairs.length) return "";
  const shown = pairs.length <= 4
    ? pairs
    : [
      ...pairs.slice().sort((x, y) => x.cost - y.cost).slice(0, 2),
      pairs.slice().sort((x, y) => y.cost - x.cost)[0],
    ];
  const unique = [];
  const seen = new Set();
  for (const pair of shown) {
    const key = `${pair.a}-${pair.b}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(t(
      `เมือง ${pair.a}↔${pair.b} ใช้ ${pair.cost}`,
      `city ${pair.a}↔${pair.b} costs ${pair.cost}`,
    ));
  }
  return unique.join(" · ");
}

function summarizeCell(cell, rowFuel) {
  const parts = [];
  if (cell.stop) parts.push(t("หยุดที่ปลายทาง (+1)", "stop at finish (+1)"));
  for (const incoming of cell.incoming) {
    parts.push(
      t(
        `ไปเมือง ${incoming.from} (เหลือ ${incoming.sourceFuel} → +${incoming.value})`,
        `to city ${incoming.from} (left ${incoming.sourceFuel} → +${incoming.value})`,
      ),
    );
  }
  if (!parts.length) {
    return rowFuel === 0
      ? t("น้ำมันหมดและไม่ใช่ปลายทาง → 0 เส้นทาง", "out of fuel and not the finish → 0 routes")
      : t(`น้ำมัน ${rowFuel} ไม่พอไปเมืองอื่น และไม่ใช่ปลายทาง → 0 เส้นทาง`, `${rowFuel} fuel cannot reach any other city and it is not the finish → 0 routes`);
  }
  return `${parts.join(" + ")} = ${cell.value} ${t("เส้นทาง", "routes")}`;
}

function unreachableNeighbors(step, cityIndex, rowFuel) {
  if (rowFuel <= 0) return [];
  const list = [];
  for (let next = 0; next < step.locations.length; next += 1) {
    if (next === cityIndex) continue;
    const cost = Math.abs(step.locations[cityIndex] - step.locations[next]);
    if (cost > rowFuel) {
      list.push({ city: next + 1, cost });
    }
  }
  return list;
}

function showResult(step) {
  const panel = element("section", "cr-result");
  panel.append(
    element("p", "section-label", t("ผลลัพธ์", "Result")),
    element("h3", "", t("จำนวนเส้นทางทั้งหมด", "Total possible routes")),
    element("div", "cr-result-value", String(step.answer)),
    element(
      "p",
      "cr-result-formula",
      t(
        `เริ่มเมือง ${step.start} → ปลายทางเมือง ${step.finish} (น้ำมัน ${step.fuel})`,
        `Start city ${step.start} → Finish city ${step.finish} (fuel ${step.fuel})`,
      ),
    ),
    element(
      "p",
      "module-side-description",
      t(
        "จำนวนนี้รวมเส้นทางที่ไปถึงปลายทางทุกเส้น รวมถึงเส้นที่หยุดก่อนน้ำมันหมดและเส้นที่ผ่านปลายทางซ้ำ",
        "This count includes every route that reaches the destination, including routes that stop early and routes that pass through it earlier.",
      ),
    ),
  );
  return panel;
}

function cityRoleTag(city, start, finish) {
  const isStart = city === start;
  const isFinish = city === finish;
  if (isStart && isFinish) return t("เริ่ม/ปลายทาง", "start/finish");
  if (isStart) return t("เริ่ม", "start");
  if (isFinish) return t("ปลายทาง", "finish");
  return "";
}

function renderProblemCard(problem) {
  const locationsBox = element("div", "cr-locations");
  problem.locations.forEach((value, index) => {
    const city = index + 1;
    const isStart = city === problem.start;
    const isFinish = city === problem.finish;
    const role = cityRoleTag(city, problem.start, problem.finish);
    const chipClass = [
      "cr-location-chip",
      isStart ? "is-start" : "",
      isFinish ? "is-finish" : "",
    ]
      .filter(Boolean)
      .join(" ");
    const label = role
      ? t(`เมือง ${city} (ตำแหน่ง ${value}) · ${role}`, `City ${city} (pos ${value}) · ${role}`)
      : t(`เมือง ${city} (ตำแหน่ง ${value})`, `City ${city} (pos ${value})`);
    locationsBox.append(element("span", chipClass, label));
  });
  problemCard.replaceChildren(
    element("p", "section-label", t("โจทย์", "Problem")),
    element(
      "p",
      "cr-problem-summary",
      t(
        `เมือง: ${problem.locations.length} · น้ำมัน: ${problem.fuel} · เมืองเริ่มต้น ${problem.start} → ปลายทาง ${problem.finish}`,
        `Cities: ${problem.locations.length} · Fuel: ${problem.fuel} · Start city ${problem.start} → Finish city ${problem.finish}`,
      ),
    ),
    locationsBox,
    element(
      "p",
      "module-side-description",
      t(
        "เลขเมืองเริ่มนับที่ 1 และคอลัมน์ในตารางเรียงตามลำดับเมือง ตำแหน่งต้องเป็นจำนวนเต็ม 1–20 และไม่ซ้ำกัน",
        "City numbers are 1-based and table columns follow city order. Locations must be distinct integers from 1 to 20.",
      ),
    ),
  );
}

let problemCard;
let tableWrap;
let stepCard;
let kicker;
let stepTitle;
let stepBody;
let stepDetails;
let stepMath;
let stats;
let receiptsTitle;
let receiptsList;
let resultPanel;
let logList;
let logCount;
let citiesField;
let locationsField;
let fuelField;
let startField;
let finishField;
let previousButton;
let nextButton;
let autoButton;
let resultButton;
let restartButton;
let randomButton;

let currentProblem = null;
let steps = [];
let stepIndex = 0;
let autoTimer = null;
let autoPlaying = false;
let resizeTimer = 0;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Count All Possible Routes", "Count All Possible Routes"),
    description: t(
      "ขับรถระหว่างเมืองที่อยู่บนเส้นทางเดียวด้วยน้ำมันจำกัด แล้วนับเส้นทางที่ไปถึงเมืองปลายทางทั้งหมด โดยสามารถผ่านปลายทางซ้ำและหยุดก่อนใช้น้ำมันหมดได้",
      "Drive between cities on a line with limited fuel and count every route that reaches the destination, including routes that pass through it earlier or stop before using all fuel.",
    ),
  });

  problemCard = element("section", "cr-problem");
  tableWrap = element("div", "cr-table-wrap");
  tableWrap.setAttribute("aria-label", t("DP table of routes by fuel and city", "ตาราง DP ของจำนวนเส้นทางตามน้ำมันและเมือง"));

  stepCard = element("section", "cr-step-card");
  kicker = element("p", "cr-kicker");
  stepTitle = element("h3", "cr-step-title");
  stepBody = element("p", "cr-step-body");
  stepDetails = element("ul", "cr-step-details");
  stepMath = element("p", "cr-step-math");
  stats = element("div", "cr-stats");
  stepCard.append(kicker, stepTitle, stepBody, stepDetails, stepMath, stats);

  const receiptsHead = element("div", "cr-receipts-head");
  receiptsTitle = element("p", "cr-receipts-title");
  receiptsHead.append(receiptsTitle);
  receiptsList = element("div", "cr-receipts");
  const receiptsPanel = element("section", "cr-receipts-panel");
  receiptsPanel.append(receiptsHead, receiptsList);

  resultPanel = element("section", "cr-result-wrap");
  resultPanel.hidden = true;

  const logHead = element("div", "cr-log-head");
  const logTitle = element("p", "cr-log-title", t("Step log", "ลำดับขั้น"));
  logCount = element("span", "cr-log-count");
  logHead.append(logTitle, logCount);
  logList = element("div", "cr-log");
  logList.setAttribute("role", "list");
  const logPanel = element("section", "cr-log-panel");
  logPanel.append(logHead, logList);

  shell.board.append(problemCard, stepCard, tableWrap, receiptsPanel, resultPanel, logPanel);

  previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), jumpToResult, "button-outline");
  restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  for (const [button, action] of [
    [previousButton, "previous"],
    [nextButton, "next"],
    [autoButton, "auto"],
    [resultButton, "result"],
    [restartButton, "restart"],
    [randomButton, "randomize"],
  ]) {
    button.dataset.action = action;
  }
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);
  shell.main.insertBefore(shell.actions, shell.board);

  sidePanel(
    shell.sidebar,
    t("วิธีคิด", "How it works"),
    t("ไล่จากน้ำมันน้อยไปมาก", "Build from least to most fuel"),
    t(
      "นับจำนวนเส้นทางจากแต่ละเมืองไปยังปลายทาง โดยเริ่มจากแถวที่เหลือน้ำมัน 0 แล้วค่อยเพิ่มทีละหน่วย ในแต่ละเมืองเลือกได้ 2 แบบ คือ หยุดที่นี่ (นับ 1 ถ้าเป็นปลายทาง) หรือขับไปเมืองอื่นที่น้ำมันพอ แล้วนำจำนวนเส้นทางจากแถวที่เหลือน้ำมันน้อยกว่ามาบวกกัน",
      "Count the routes from each city to the finish starting from 0 fuel left and moving upward. At each city you can either stop (counting 1 if it is the finish) or drive to another city within the remaining fuel and add the routes from that smaller fuel row.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ต้นทุน", "Cost"),
    t("ทำไมตารางนี้มีประสิทธิภาพ", "Why the table is efficient"),
    "",
    [
      [t("เติมตาราง", "Fill the table"), "O(fuel × cities²)", t("fuel คือน้ำมันที่เหลือ และ cities คือจำนวนเมือง", "fuel is the remaining fuel and cities is the number of cities.")],
      [t("พื้นที่", "Space"), "O(fuel × cities)", t("หนึ่งแถวต่อระดับน้ำมัน และหนึ่งคอลัมน์ต่อเมือง", "One row per fuel level and one column per city")],
    ],
  );

  sidePanel(
    shell.sidebar,
    t("ขีดจำกัดของเกม", "Game caps"),
    t("ขนาดย่อสำหรับฝึกดู", "Small walkthrough"),
    t(
      "เวอร์ชันนี้จำกัดสูงสุด 6 เมืองและน้ำมัน 6 หน่วย เพื่อให้ดูตารางและเข้าใจได้ง่าย (โจทย์เดิมอนุญาตค่าที่ใหญ่กว่านี้)",
      "This build uses at most 6 cities and 6 fuel so the table stays easy to read. The original problem allows larger inputs, so these are game caps, not the original constraints.",
    ),
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("Problem settings", "ตั้งค่าปัญหา"),
    t("Cities, fuel, start, finish", "เมือง น้ำมัน เริ่มต้น และปลายทาง"),
  );
  citiesField = labelledInput(t(`จำนวนเมือง (${MIN_CITIES}–${MAX_CITIES})`, `Cities (${MIN_CITIES}–${MAX_CITIES})`), {
    type: "number",
    value: String(DEFAULT_PROBLEM.locations.length),
    min: MIN_CITIES,
    max: MAX_CITIES,
    step: 1,
  });
  locationsField = labelledInput(
    t(`ตำแหน่ง (${MIN_LOCATION}–${MAX_LOCATION}, คั่นด้วย comma; เว้นว่าง = สุ่ม)`, `Locations (${MIN_LOCATION}–${MAX_LOCATION}, comma-separated; blank = random)`),
    { type: "text", value: "", placeholder: "1, 3, 4" },
  );
  fuelField = labelledInput(t(`น้ำมัน (${MIN_FUEL}–${MAX_FUEL})`, `Fuel (${MIN_FUEL}–${MAX_FUEL})`), {
    type: "number",
    value: String(DEFAULT_PROBLEM.fuel),
    min: MIN_FUEL,
    max: MAX_FUEL,
    step: 1,
  });
  startField = labelledInput(t(`เมืองเริ่มต้น (1–${MAX_CITIES})`, `Start city (1–${MAX_CITIES})`), {
    type: "number",
    value: String(DEFAULT_PROBLEM.start),
    min: 1,
    max: MAX_CITIES,
    step: 1,
  });
  finishField = labelledInput(t(`เมืองปลายทาง (1–${MAX_CITIES})`, `Finish city (1–${MAX_CITIES})`), {
    type: "number",
    value: String(DEFAULT_PROBLEM.finish),
    min: 1,
    max: MAX_CITIES,
    step: 1,
  });
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "Leave locations blank to generate random distinct positions. Start and finish are 1-based city numbers and may be the same. Apply builds a new problem; Restart keeps the current one.",
      "เว้นตำแหน่งว่างเพื่อให้สุ่มตำแหน่งที่ไม่ซ้ำกัน เริ่มต้นและปลายทางเป็นเลขเมือง 1-based และอาจซ้ำกันได้ Apply จะสร้างปัญหาใหม่ ส่วน Restart คงกระดานเดิม",
    ),
  );
  const applyButton = actionButton(
    t("ใช้ค่าตั้งค่าและสร้างปัญหาใหม่", "Apply settings and build a new problem"),
    applySettings,
    "button-outline",
  );
  settings.append(citiesField.label, locationsField.label, fuelField.label, startField.label, finishField.label, settingsHint, applyButton);

  for (const field of [citiesField, locationsField, fuelField, startField, finishField]) {
    field.input.addEventListener("input", () => field.input.setCustomValidity(""));
  }
  citiesField.input.addEventListener("input", () => {
    const value = Number(citiesField.input.value);
    if (Number.isInteger(value) && value >= MIN_CITIES && value <= MAX_CITIES) {
      startField.input.max = String(value);
      finishField.input.max = String(value);
    }
  });

  loadProblem(DEFAULT_PROBLEM, "");

  window.addEventListener("resize", () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (steps[stepIndex]?.kind === "done") scrollAnswerIntoView();
    }, 100);
  });

  function syncInputs(problem) {
    citiesField.input.value = String(problem.locations.length);
    locationsField.input.value = problem.locations.join(", ");
    fuelField.input.value = String(problem.fuel);
    startField.input.value = String(problem.start);
    finishField.input.value = String(problem.finish);
    startField.input.max = String(problem.locations.length);
    finishField.input.max = String(problem.locations.length);
    for (const field of [citiesField, locationsField, fuelField, startField, finishField]) {
      field.input.setCustomValidity("");
    }
  }

  function loadProblem(nextProblem, notice = "") {
    stopAuto();
    currentProblem = normalizeProblem(nextProblem);
    steps = buildSteps(currentProblem).steps;
    stepIndex = 0;
    syncInputs(currentProblem);
    clearFeedback(shell);
    resultPanel.hidden = true;
    resultPanel.replaceChildren();
    render();
    if (notice) setStatus(shell, notice, "success");
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    clearFeedback(shell);
    resultPanel.hidden = true;
    resultPanel.replaceChildren();
    render();
    setStatus(shell, t("Restarted the same problem.", "เริ่มใหม่บนปัญหาเดิม"));
  }

  function randomize() {
    stopAuto();
    loadProblem(randomProblem(), t("Created a new problem.", "สร้างปัญหาใหม่"));
  }

  function applySettings() {
    const nextCities = citiesField.input.valueAsNumber;
    const nextFuel = fuelField.input.valueAsNumber;
    const nextStart = startField.input.valueAsNumber;
    const nextFinish = finishField.input.valueAsNumber;
    const locationsText = locationsField.input.value.trim();

    let locations;
    let locationsValid = true;
    try {
      locations = locationsText === "" ? randomLocations(nextCities, Math.random) : parseLocations(locationsText, nextCities);
    } catch {
      locationsValid = false;
    }

    const citiesValid = Number.isInteger(nextCities) && nextCities >= MIN_CITIES && nextCities <= MAX_CITIES;
    const fuelValid = Number.isInteger(nextFuel) && nextFuel >= MIN_FUEL && nextFuel <= MAX_FUEL;
    const startValid = Number.isInteger(nextStart) && nextStart >= 1 && nextStart <= nextCities;
    const finishValid = Number.isInteger(nextFinish) && nextFinish >= 1 && nextFinish <= nextCities;

    citiesField.input.setCustomValidity(
      citiesValid ? "" : t(`Enter a whole number from ${MIN_CITIES} to ${MAX_CITIES}.`, `ใส่จำนวนเต็มตั้งแต่ ${MIN_CITIES} ถึง ${MAX_CITIES}`),
    );
    fuelField.input.setCustomValidity(
      fuelValid ? "" : t(`Enter a whole number from ${MIN_FUEL} to ${MAX_FUEL}.`, `ใส่จำนวนเต็มตั้งแต่ ${MIN_FUEL} ถึง ${MAX_FUEL}`),
    );
    startField.input.setCustomValidity(
      startValid ? "" : t(`Start city must be from 1 to ${nextCities}.`, `เมืองเริ่มต้นต้องอยู่ระหว่าง 1 ถึง ${nextCities}`),
    );
    finishField.input.setCustomValidity(
      finishValid ? "" : t(`Finish city must be from 1 to ${nextCities}.`, `เมืองปลายทางต้องอยู่ระหว่าง 1 ถึง ${nextCities}`),
    );
    locationsField.input.setCustomValidity(
      locationsValid ? "" : t("Locations must be distinct integers from 1 to 20 and match the city count.", "ตำแหน่งต้องเป็นจำนวนเต็มตั้งแต่ 1 ถึง 20 ไม่ซ้ำกัน และจำนวนเมืองต้องตรงกัน"),
    );

    if (!citiesValid || !fuelValid || !startValid || !finishValid || !locationsValid) {
      [citiesField.input, fuelField.input, startField.input, finishField.input, locationsField.input]
        .forEach((input) => input.reportValidity());
      setStatus(
        shell,
        t(
          "กรุณาแก้ไขค่าที่ไฮไลต์ให้ถูกต้อง กระดานปัจจุบันจะยังไม่เปลี่ยน",
          "Please fix the highlighted settings. The current board is unchanged.",
        ),
        "error",
      );
      return;
    }

    loadProblem(
      { locations, start: nextStart, finish: nextFinish, fuel: nextFuel },
      t("Applied the settings and built a new problem.", "ใช้ค่าตั้งค่าและสร้างปัญหาใหม่"),
    );
  }

  function go(index) {
    stopAuto();
    stepIndex = Math.max(0, Math.min(steps.length - 1, index));
    render();
  }

  function previousStep() {
    if (stepIndex > 0) go(stepIndex - 1);
  }

  function nextStep() {
    if (stepIndex < steps.length - 1) go(stepIndex + 1);
  }

  function jumpToResult() {
    if (stepIndex < steps.length - 1) go(steps.length - 1);
  }

  function toggleAuto() {
    if (stepIndex >= steps.length - 1) return;
    if (autoTimer !== null) {
      stopAuto();
      render();
      return;
    }
    autoPlaying = true;
    autoTimer = window.setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      if (stepIndex >= steps.length - 1) stopAuto();
      render();
    }, AUTO_DELAY_MS);
    render();
  }

  function stopAuto() {
    if (autoTimer !== null) {
      window.clearInterval(autoTimer);
      autoTimer = null;
    }
    autoPlaying = false;
  }

  function render() {
    const step = steps[stepIndex];
    const total = steps.length;
    const done = step.kind === "done";
    const currentRow = step.kind === "row" ? step.rowFuel : done ? step.fuel : -1;

    renderProblemCard(currentProblem);
    renderTable(step, currentRow, done);
    renderStepCard(step, done);
    renderReceipts(step, done);
    if (done) {
      resultPanel.replaceChildren(showResult(step));
      resultPanel.hidden = false;
    } else {
      resultPanel.replaceChildren();
      resultPanel.hidden = true;
    }
    renderLog(step, stepIndex, total);

    if (done) {
      setStatus(
        shell,
        t(`Answer: ${step.answer}`, `คำตอบ: ${step.answer}`),
        "success",
      );
      showFeedback(
        shell,
        "success",
        t(`All rows filled — answer ${step.answer}.`, `เติมครบทุกแถวแล้ว — คำตอบ ${step.answer}`),
      );
      scrollAnswerIntoView();
    } else {
      clearFeedback(shell);
      setStatus(shell, statusFor(step));
    }

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = done;
    resultButton.disabled = done;
    autoButton.disabled = done;
    autoButton.textContent = autoPlaying ? t("Stop auto", "หยุดอัตโนมัติ") : t("Auto play", "เล่นอัตโนมัติ");

    if (!done) tableWrap.scrollLeft = 0;
  }

  function statusFor(step) {
    if (step.kind === "intro") {
      return t(
        `Start: ${step.n} cities, ${step.fuel} fuel, city ${step.start} to city ${step.finish}.`,
        `เริ่มต้น: ${step.n} เมือง, น้ำมัน ${step.fuel}, จากเมือง ${step.start} ไปเมือง ${step.finish}`,
      );
    }
    if (step.kind === "row") {
      return t(`Fuel ${step.rowFuel} row computed.`, `คำนวณแถว น้ำมัน ${step.rowFuel} แล้ว`);
    }
    return t(`Answer: ${step.answer}`, `คำตอบ: ${step.answer}`);
  }

  function renderStepCard(step, done) {
    const total = steps.length;
    const bullets = [];

    if (step.kind === "intro") {
      kicker.textContent = t("เริ่มต้น", "Start");
      stepTitle.textContent = t("ทำความเข้าใจโจทย์และตาราง", "Read the board and the rules");
      stepBody.textContent = t(
        `มี ${step.n} เมืองที่ตำแหน่ง ${step.locations.join(", ")} เริ่มที่เมือง ${step.start} (ตำแหน่ง ${step.locations[step.start - 1]}) ด้วยน้ำมัน ${step.fuel} หน่วย และต้องการไปให้ถึงเมือง ${step.finish} (ตำแหน่ง ${step.locations[step.finish - 1]})`,
        `There are ${step.n} cities at positions ${step.locations.join(", ")}. You start at city ${step.start} (pos ${step.locations[step.start - 1]}) with ${step.fuel} fuel and want to reach city ${step.finish} (pos ${step.locations[step.finish - 1]}).`,
      );
      const distanceText = buildDistanceExamples(step.locations);
      if (distanceText) {
        bullets.push(t(
          `ค่าน้ำมันระหว่างเมืองเท่ากับระยะห่างของตำแหน่ง เช่น ${distanceText}`,
          `Fuel cost between two cities equals the distance between their positions, e.g. ${distanceText}.`,
        ));
      } else {
        bullets.push(t(
          "มีเพียง 1 เมือง จึงไม่มีการขับไปเมืองอื่น ทำได้แค่หยุดอยู่ที่เดิม",
          "There is only 1 city, so you cannot drive anywhere else—you can only stop where you are.",
        ));
      }
      bullets.push(t(
        "เมื่ออยู่ที่เมืองใดก็ตาม เลือกได้ 2 แบบ: หยุดทันที (นับ 1 เส้นถ้าเป็นเมืองปลายทาง) หรือขับไปเมืองอื่นที่ใช้น้ำมันไม่เกินที่เหลืออยู่ และขับผ่านเมืองปลายทางซ้ำได้",
        "At any city you have 2 choices: stop right away (counts as 1 route if it is the finish), or drive to any other city within your remaining fuel—revisiting the finish is allowed.",
      ));
      bullets.push(t(
        `ลำดับการเติมตาราง: เริ่มจากแถว "น้ำมัน 0" (ฐานที่ขยับต่อไม่ได้แล้ว) แล้วค่อยไล่ขึ้นทีละ 1 หน่วยจนถึงแถว "น้ำมัน ${step.fuel}" คำตอบสุดท้ายจะอยู่ที่ช่องเมือง ${step.start} ในแถวบนสุดของค่าเริ่มต้น`,
        `Fill order: start at row "Fuel 0" (the base case with no moves left), then move up one unit at a time to "Fuel ${step.fuel}". The final answer sits in city ${step.start} of row Fuel ${step.fuel}.`,
      ));
      stepMath.hidden = true;
      stepMath.textContent = "";
    } else if (step.kind === "row" && step.rowFuel === 0) {
      kicker.textContent = t(`แถว 0 จาก ${step.fuel} (แถวฐาน)`, `Row 0 of ${step.fuel} (Base row)`);
      stepTitle.textContent = t("น้ำมันเหลือ 0: ขับต่อไม่ได้แล้ว", "Fuel left 0: no more moves");
      stepBody.textContent = t(
        "นี่คือแถวเริ่มต้นของตาราง เมื่อน้ำมันเหลือ 0 หน่วยจะขับไปยังเมืองอื่นไม่ได้อีกต่อไป จึงต้องพิจารณาแค่การหยุดที่เมืองปัจจุบันเท่านั้น",
        "This is the base row of the table. With 0 fuel left, you cannot drive to any other city, so the only option is stopping where you are.",
      );
      bullets.push(t(
        `เมืองปลายทาง (เมือง ${step.finish}): หยุดที่นี่ได้พอดี จึงใส่ค่า 1`,
        `Finish city (City ${step.finish}): stopping here reaches the goal, so record 1.`,
      ));
      if (step.n > 1) {
        bullets.push(t(
          "เมืองอื่น ๆ ทั้งหมด: ไม่ใช่ปลายทางและขับต่อไม่ได้ จึงใส่ค่า 0",
          "All other cities: not the finish and cannot move further, so record 0.",
        ));
      }
      bullets.push(t(
        step.fuel > 0
          ? "ขั้นถัดไปเมื่อมีน้ำมันมากขึ้น จะดึงตัวเลขจากแถวนี้ไปบวกเป็นทางเลือกเมื่อขับมาถึงแถวน้ำมัน 0"
          : `เนื่องจากโจทย์ให้เริ่มต้นด้วยน้ำมัน 0 คำตอบจึงจบที่แถวนี้เลย (${step.row[step.start - 1]} เส้นทาง)`,
        step.fuel > 0
          ? "In later rows with more fuel, moves that end with 0 fuel left will pull their counts from this row."
          : `Because you start with 0 fuel, the final answer comes directly from this row (${step.row[step.start - 1]} routes).`,
      ));
      stepMath.hidden = false;
      stepMath.textContent = t(
        `จุดเริ่ม (เมือง ${step.start}) เมื่อเหลือน้ำมัน 0 → ${step.row[step.start - 1]} เส้นทาง`,
        `Start city (${step.start}) with 0 fuel left → ${step.row[step.start - 1]} routes`,
      );
    } else if (step.kind === "row") {
      kicker.textContent = t(`แถว ${step.rowFuel} จาก ${step.fuel}`, `Row ${step.rowFuel} of ${step.fuel}`);
      stepTitle.textContent = t(`น้ำมันเหลือ ${step.rowFuel}: คำนวณทุกเมืองทีละช่อง`, `Fuel left ${step.rowFuel}: fill every city`);
      stepBody.textContent = t(
        `ในแถวนี้เรามีน้ำมันเหลือ ${step.rowFuel} หน่วย สำหรับแต่ละเมืองให้เช็ก 2 อย่างแล้วบวกรวมกัน: (1) ถ้าเป็นเมืองปลายทางให้นับเพิ่ม 1 และ (2) ลองขับไปเมืองอื่นที่ห่างไม่เกิน ${step.rowFuel} หน่วย แล้วนำจำนวนเส้นทางจากแถวที่เหลือน้ำมันหลังเดินทางมาบวกเพิ่ม`,
        `With ${step.rowFuel} fuel left, each city adds together: (1) 1 route if it is the finish, and (2) the route counts from every other city within distance ${step.rowFuel}, looked up from the earlier row matching the fuel left after driving there.`,
      );
      const reachableCities = step.cells.filter((cell) => cell.incoming.length > 0).length;
      bullets.push(t(
        `ความสามารถในการเดินทาง: จากทั้งหมด ${step.n} เมือง มี ${reachableCities} เมืองที่มีน้ำมันพอขับไปเมืองอื่นได้อย่างน้อย 1 เมือง (ดูรายละเอียดการบวกของแต่ละเมืองด้านล่าง)`,
        `Reachability: out of ${step.n} cities, ${reachableCities} can afford to drive to at least one other city (see the per-city breakdown below).`,
      ));
      const finishCell = step.cells[step.finish - 1];
      const finishMoveSum = finishCell.value - (finishCell.stop ? 1 : 0);
      bullets.push(t(
        `เมืองปลายทาง (เมือง ${step.finish}): ได้ 1 จากการหยุดทันที + ${finishMoveSum} จากการขับไปเมืองอื่นต่อ รวมเป็น ${finishCell.value} เส้นทาง`,
        `Finish city (City ${step.finish}): 1 from stopping right away + ${finishMoveSum} from continuing to other cities = ${finishCell.value} routes.`,
      ));
      const startCell = step.cells[step.start - 1];
      bullets.push(t(
        `เมืองเริ่มต้น (เมือง ${step.start}): ${summarizeCell(startCell, step.rowFuel)}`,
        `Start city (City ${step.start}): ${summarizeCell(startCell, step.rowFuel)}`,
      ));
      stepMath.hidden = false;
      const rowsLeft = step.fuel - step.rowFuel;
      stepMath.textContent = rowsLeft > 0
        ? t(
          `ตอนนี้เมืองเริ่มต้น (${step.start}) มี ${step.row[step.start - 1]} เส้นทาง (ยังเหลืออีก ${rowsLeft} แถวจนถึงน้ำมัน ${step.fuel})`,
          `Start city (${step.start}) currently has ${step.row[step.start - 1]} routes (${rowsLeft} row${rowsLeft === 1 ? "" : "s"} left to reach fuel ${step.fuel})`,
        )
        : t(
          `ถึงแถวน้ำมันสูงสุดแล้ว (${step.fuel})! คำตอบที่เมืองเริ่มต้น (${step.start}) คือ ${step.row[step.start - 1]} เส้นทาง`,
          `Reached the target fuel row (${step.fuel})! Answer at start city (${step.start}) is ${step.row[step.start - 1]} routes`,
        );
    } else {
      const startCell = step.cells[step.start - 1];
      const minCost = Math.abs(step.locations[step.start - 1] - step.locations[step.finish - 1]);
      kicker.textContent = t("ผลลัพธ์", "Result");
      stepTitle.textContent = t(`คำตอบ: ${step.answer} เส้นทาง`, `Answer: ${step.answer} routes`);
      stepBody.textContent = t(
        `เติมตารางครบทุกแถวตั้งแต่เหลือน้ำมัน 0 จนถึง ${step.fuel} เรียบร้อยแล้ว คำตอบอยู่ที่ช่องสีเขียว (แถว "น้ำมัน ${step.fuel}" คอลัมน์ "เมือง ${step.start}")`,
        `Every row from fuel 0 up to ${step.fuel} is complete. The final answer is the green cell (row "Fuel ${step.fuel}", column "City ${step.start}").`,
      );
      bullets.push(t(
        `วิธีได้มาซึ่งคำตอบที่เมือง ${step.start}: ${summarizeCell(startCell, step.fuel)}`,
        `How city ${step.start} reaches this answer: ${summarizeCell(startCell, step.fuel)}`,
      ));
      if (step.answer === 0) {
        bullets.push(t(
          `ไม่มีเส้นทางเลย เพราะการเดินทางตรงจากเมือง ${step.start} ไปเมือง ${step.finish} ต้องใช้น้ำมันอย่างน้อย ${minCost} หน่วย แต่น้ำมันที่มีอยู่คือ ${step.fuel} หน่วย (ไม่พอไปถึง)`,
          `There are no valid routes because going directly from city ${step.start} to city ${step.finish} costs at least ${minCost} fuel, which is more than the available ${step.fuel} fuel.`,
        ));
      } else {
        bullets.push(t(
          `จำนวน ${step.answer} เส้นทางนี้รวมทั้งกรณีที่หยุดตั้งแต่ถึงเมือง ${step.finish} ครั้งแรก และกรณีที่ขับเลยหรือวนกลับมาผ่านเมือง ${step.finish} ซ้ำได้ตราบใดที่น้ำมันยังไม่หมด`,
          `These ${step.answer} routes include both stopping the first time you reach city ${step.finish} and continuing past or revisiting it while fuel remains.`,
        ));
      }
      stepMath.hidden = true;
      stepMath.textContent = "";
    }

    stepDetails.replaceChildren(...bullets.map((text) => element("li", "", text)));
    stepDetails.hidden = bullets.length === 0;

    stats.replaceChildren(
      stat(t("เมือง", "Cities"), String(step.n)),
      stat(t("น้ำมัน", "Fuel"), String(step.fuel)),
      stat(t("แถวปัจจุบัน", "Current row"), done ? t(`น้ำมัน ${step.fuel}`, `Fuel ${step.fuel}`) : step.kind === "row" ? t(`น้ำมัน ${step.rowFuel}`, `Fuel ${step.rowFuel}`) : "—"),
      stat(t("คำตอบ", "Answer"), done ? String(step.answer) : "—"),
      stat(t("ความคืบหน้า", "Progress"), `${stepIndex + 1} / ${total}`),
    );
  }

  function renderTable(step, currentRow, done) {
    const cities = step.n;
    const grid = element("div", "cr-table");
    grid.style.setProperty("--cr-cols", String(cities));
    grid.style.gridTemplateColumns = `102px repeat(${cities}, minmax(52px, 1fr))`;
    grid.style.minWidth = `${102 + cities * 52 + cities * 4}px`;
    grid.setAttribute("role", "grid");
    grid.setAttribute(
      "aria-label",
      t("ตาราง DP ของจำนวนเส้นทางตามน้ำมันและเมือง", "Table of routes by fuel and city"),
    );

    grid.append(element("div", "cr-corner", t("น้ำมัน \\ เมือง", "Fuel \\ City")));
    for (let city = 1; city <= cities; city += 1) {
      const role = cityRoleTag(city, step.start, step.finish);
      const head = element("div", "cr-col-head");
      if (city === step.start) head.classList.add("is-start");
      if (city === step.finish) head.classList.add("is-finish");
      head.append(element("span", "cr-col-city", t(`เมือง ${city}`, `City ${city}`)));
      if (role) head.append(element("small", "cr-col-role", role));
      grid.append(head);
    }

    for (let fuelLeft = 0; fuelLeft <= step.fuel; fuelLeft += 1) {
      const rowClasses = ["cr-row-head"];
      if (fuelLeft === 0) rowClasses.push("is-base");
      if (fuelLeft === currentRow) rowClasses.push("is-current");
      if (done && fuelLeft === step.fuel) rowClasses.push("is-last-row");
      grid.append(
        element(
          "div",
          rowClasses.join(" "),
          fuelLeft === 0 ? t("Fuel 0 (base)", "น้ำมัน 0 (ฐาน)") : t(`Fuel ${fuelLeft}`, `น้ำมัน ${fuelLeft}`),
        ),
      );

      for (let city = 0; city < cities; city += 1) {
        const value = step.table[fuelLeft][city];
        const cell = element("div", "cr-cell");
        cell.textContent = value === null ? "—" : String(value);
        const classes = ["cr-cell"];
        if (value === null) classes.push("is-pending");
        if (done && fuelLeft === step.fuel && city === step.start - 1) classes.push("is-answer");
        else if (!done && fuelLeft === currentRow) classes.push("is-current");
        else if (fuelLeft === 0) classes.push("is-base");
        else if (done || fuelLeft < currentRow) classes.push("is-computed");
        cell.classList.add(...classes);
        if (done && fuelLeft === step.fuel && city === step.start - 1) {
          cell.setAttribute("aria-label", t(`Answer: ${value}`, `คำตอบ: ${value}`));
        }
        grid.append(cell);
      }
    }

    tableWrap.replaceChildren(grid);
  }

  function renderReceipts(step, done) {
    if (step.kind === "intro") {
      receiptsTitle.textContent = t("รายละเอียดการคำนวณแต่ละเมือง", "Per-city breakdown");
      receiptsList.replaceChildren(
        element("p", "cr-empty", t("ยังไม่มีการคำนวณ กดขั้นถัดไปเพื่อเริ่มแถวที่เหลือน้ำมัน 0 (แถวฐาน)", "No row yet. Press Next step to start at Fuel 0 (base row).")),
      );
      return;
    }

    const rowFuel = done ? step.fuel : step.rowFuel;
    receiptsTitle.textContent = done
      ? t(`วิธีคำนวณแถวสุดท้าย (น้ำมันเหลือ ${rowFuel})`, `Final row breakdown (fuel left ${rowFuel})`)
      : t(`วิธีคำนวณแถวที่เหลือน้ำมัน ${rowFuel}`, `How each city is computed (fuel left ${rowFuel})`);

    receiptsList.replaceChildren();
    for (const cell of step.cells) {
      const card = element("div", `cr-receipt${done && cell.city === step.start ? " is-answer" : ""}`);
      const head = element("div", "cr-receipt-head");
      const role = cityRoleTag(cell.city, step.start, step.finish);
      const cityLabel = role
        ? t(`เมือง ${cell.city} (${role})`, `City ${cell.city} (${role})`)
        : t(`เมือง ${cell.city}`, `City ${cell.city}`);
      head.append(
        element("strong", "cr-receipt-city", cityLabel),
        element("span", "cr-receipt-total", t(`รวม ${cell.value} เส้นทาง`, `Total ${cell.value}`)),
      );
      card.append(head);

      const list = element("ul", "cr-receipt-list");
      if (cell.stop) {
        list.append(element(
          "li",
          "is-stop",
          t("หยุดที่นี่เลย (เป็นเมืองปลายทาง) → +1 เส้นทาง", "Stop right here (finish city) → +1 route"),
        ));
      }
      for (const incoming of cell.incoming) {
        const destPos = step.locations[incoming.from - 1];
        list.append(element(
          "li",
          "",
          t(
            `ขับไปเมือง ${incoming.from} (ตำแหน่ง ${destPos}, ห่าง ${incoming.distance}): น้ำมันเหลือ ${rowFuel} − ${incoming.distance} = ${incoming.sourceFuel} → ดูแถว "น้ำมัน ${incoming.sourceFuel}" เมือง ${incoming.from} ได้ +${incoming.value} เส้นทาง`,
            `Drive to city ${incoming.from} (pos ${destPos}, distance ${incoming.distance}): fuel left ${rowFuel} − ${incoming.distance} = ${incoming.sourceFuel} → check row "Fuel ${incoming.sourceFuel}", city ${incoming.from} for +${incoming.value} route${incoming.value === 1 ? "" : "s"}`,
          ),
        ));
      }
      if (!cell.stop && cell.incoming.length === 0) {
        list.append(element(
          "li",
          "is-muted",
          rowFuel === 0
            ? t("น้ำมันหมดแล้ว จึงขับต่อไม่ได้ และไม่ใช่เมืองปลายทาง → 0 เส้นทาง", "Out of fuel so no moves are possible, and this is not the finish → 0 routes")
            : t(`น้ำมัน ${rowFuel} ไม่พอขับไปเมืองอื่น และไม่ใช่เมืองปลายทาง → 0 เส้นทาง`, `${rowFuel} fuel cannot reach any other city, and this is not the finish → 0 routes`),
        ));
      }
      card.append(list);

      const blocked = unreachableNeighbors(step, cell.index, rowFuel);
      if (blocked.length > 0) {
        const text = blocked
          .map((item) => t(`เมือง ${item.city} (ต้องใช้ ${item.cost})`, `city ${item.city} (needs ${item.cost})`))
          .join(", ");
        card.append(element(
          "p",
          "cr-receipt-note",
          t(`ไปต่อไม่ได้เพราะน้ำมันไม่พอ: ${text}`, `Skipped (not enough fuel): ${text}`),
        ));
      }

      receiptsList.append(card);
    }
  }

  function renderLog(step, currentIndex, total) {
    logList.replaceChildren();
    steps.forEach((item, index) => {
      const row = element("button", `cr-log-row${index === currentIndex ? " is-current" : ""}`);
      row.type = "button";
      row.dataset.stepIndex = String(index);
      row.setAttribute("aria-label", logAria(item, index, total));
      row.append(
        element("span", "cr-log-index", String(index + 1)),
        element("span", "cr-log-label", logLabel(item)),
        element(
          "span",
          "cr-log-value",
          item.kind === "done"
            ? t(`Answer ${item.answer}`, `คำตอบ ${item.answer}`)
            : item.kind === "row"
              ? t(`Fuel ${item.rowFuel}`, `น้ำมัน ${item.rowFuel}`)
              : t("Start", "เริ่มต้น"),
        ),
      );
      row.addEventListener("click", () => go(index));
      logList.append(row);
    });
    logCount.textContent = `${Math.min(currentIndex + 1, total)} / ${total}`;
  }

  function scrollAnswerIntoView() {
    const answerCell = tableWrap.querySelector(".cr-cell.is-answer");
    if (!answerCell) return;
    const cellRect = answerCell.getBoundingClientRect();
    const wrapRect = tableWrap.getBoundingClientRect();
    if (cellRect.left < wrapRect.left + 8 || cellRect.right > wrapRect.right - 8) {
      tableWrap.scrollLeft = Math.max(0, cellRect.left - wrapRect.left - 8);
    }
  }
}