import {
  MAX_GRID_DIMENSION,
  MIN_GRID_DIMENSION,
  buildPerimeterSteps,
  randomizeIsland,
} from "./island-perimeter-core.js";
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

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("เส้นรอบเกาะ", "Island Perimeter"),
    description: t(
      "นับชายฝั่งทีละช่องดิน ดูด้านที่ติดน้ำหรือขอบแผนที่ และหักด้านที่ใช้ร่วมกัน",
      "Count the coastline one land cell at a time: include water-facing edges and subtract shared land edges.",
    ),
  });
  let maxRows = 6;
  let maxColumns = 6;
  let rows;
  let columns;
  let grid;
  let steps = [];
  let stepIndex = 0;

  const progress = element("p", "ip-progress");
  const stepPanel = element("section", "ip-step-panel");
  stepPanel.setAttribute("aria-live", "polite");
  const legend = element("div", "ip-legend");
  const gridView = element("div", "ip-grid");
  gridView.setAttribute("role", "group");
  const metrics = element("div", "ip-metrics");
  legend.append(
    legendItem("is-land", t("ช่องดิน", "Land")),
    legendItem("is-water", t("ช่องน้ำ", "Water")),
    legendItem("is-coast", t("ขอบชายฝั่ง นับ +1", "Coast edge counts +1")),
    legendItem("is-shared", t("ด้านที่ใช้ร่วมกัน ไม่นับ", "Shared side does not count")),
  );
  shell.board.append(progress, stepPanel, legend, gridView, metrics);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const restartButton = actionButton(t("เริ่มนับใหม่", "Restart walkthrough"), restart, "button-secondary");
  shell.actions.append(previousButton, nextButton, restartButton);

  sidePanel(
    shell.sidebar,
    t("สูตรคำนวณ", "Perimeter rule"),
    t("4 × จำนวนช่องดิน − 2 × ด้านที่ใช้ร่วมกัน", "4 × land cells − 2 × shared edges"),
    t(
      "เริ่มแต่ละช่องดินที่ 4 ด้าน แล้วลบ 2 สำหรับทุกคู่ช่องดินที่ติดกัน นับคู่ด้านบนและด้านซ้ายเมื่อถึงช่องปัจจุบัน เพื่อไม่หักซ้ำ",
      "Start each land cell at four sides. Subtract two for every shared edge, counting only neighbors above and to the left so each shared edge is handled once.",
    ),
  );
  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าตัวอย่างสุ่ม", "Random example settings"),
    t("ขนาดแผนที่สูงสุด", "Maximum map dimensions"),
  );
  const rowLimitField = labelledInput(
    t(`จำนวนแถวสูงสุด (${MIN_GRID_DIMENSION}–${MAX_GRID_DIMENSION})`, `Maximum rows (${MIN_GRID_DIMENSION}–${MAX_GRID_DIMENSION})`),
    { type: "number", value: maxRows, min: MIN_GRID_DIMENSION, max: MAX_GRID_DIMENSION, step: 1 },
  );
  const columnLimitField = labelledInput(
    t(`จำนวนคอลัมน์สูงสุด (${MIN_GRID_DIMENSION}–${MAX_GRID_DIMENSION})`, `Maximum columns (${MIN_GRID_DIMENSION}–${MAX_GRID_DIMENSION})`),
    { type: "number", value: maxColumns, min: MIN_GRID_DIMENSION, max: MAX_GRID_DIMENSION, step: 1 },
  );
  const hint = element(
    "p",
    "module-side-description setting-range",
    t(
      "สุ่มจำนวนแถวและคอลัมน์ตั้งแต่ 3 ถึงค่าสูงสุดที่กำหนด พร้อมสร้างเกาะที่เชื่อมต่อกัน",
      "Randomizes rows and columns from 3 up to each limit, then creates one connected island.",
    ),
  );
  const applyButton = actionButton(
    t("ใช้ค่าและสุ่มแผนที่", "Apply limits and randomize"),
    applyLimits,
    "button-outline",
  );
  settings.append(rowLimitField.label, columnLimitField.label, hint, applyButton);
  rowLimitField.input.addEventListener("input", () => rowLimitField.input.setCustomValidity(""));
  columnLimitField.input.addEventListener("input", () => columnLimitField.input.setCustomValidity(""));

  function legendItem(kind, label) {
    const item = element("span", "ip-legend-item");
    item.append(element("span", `ip-swatch ${kind}`, ""), element("span", "", label));
    return item;
  }

  function applyLimits() {
    const nextMaxRows = rowLimitField.input.valueAsNumber;
    const nextMaxColumns = columnLimitField.input.valueAsNumber;
    const validRows = Number.isInteger(nextMaxRows) &&
      nextMaxRows >= MIN_GRID_DIMENSION &&
      nextMaxRows <= MAX_GRID_DIMENSION;
    const validColumns = Number.isInteger(nextMaxColumns) &&
      nextMaxColumns >= MIN_GRID_DIMENSION &&
      nextMaxColumns <= MAX_GRID_DIMENSION;
    rowLimitField.input.setCustomValidity(validRows ? "" : t(
      `ใส่จำนวนแถว ${MIN_GRID_DIMENSION}–${MAX_GRID_DIMENSION}`,
      `Enter ${MIN_GRID_DIMENSION}–${MAX_GRID_DIMENSION} rows.`,
    ));
    columnLimitField.input.setCustomValidity(validColumns ? "" : t(
      `ใส่จำนวนคอลัมน์ ${MIN_GRID_DIMENSION}–${MAX_GRID_DIMENSION}`,
      `Enter ${MIN_GRID_DIMENSION}–${MAX_GRID_DIMENSION} columns.`,
    ));
    if (!rowLimitField.input.reportValidity() || !columnLimitField.input.reportValidity()) return;

    maxRows = nextMaxRows;
    maxColumns = nextMaxColumns;
    randomizeExample();
  }

  function randomizeExample() {
    const island = randomizeIsland({ maxRows, maxColumns });
    rows = island.rows;
    columns = island.columns;
    grid = island.grid;
    steps = buildPerimeterSteps(grid);
    stepIndex = 0;
    clearFeedback(shell);
    render();
    setStatus(shell, t(
      `สุ่มแผนที่ ${rows} × ${columns} มีช่องดิน ${steps[0].landCellCount} ช่อง`,
      `Randomized a ${rows} × ${columns} map with ${steps[0].landCellCount} land cells.`,
    ));
  }

  function restart() {
    stepIndex = 0;
    clearFeedback(shell);
    render();
    setStatus(shell, t("เริ่มนับเกาะเดิมใหม่", "Restarted the same island."));
  }

  function previousStep() {
    if (stepIndex === 0) return;
    stepIndex -= 1;
    clearFeedback(shell);
    render();
  }

  function nextStep() {
    if (stepIndex >= steps.length - 1) return;
    stepIndex += 1;
    const step = steps[stepIndex];
    render();
    if (step.kind === "done") {
      setStatus(shell, t(
        `เส้นรอบเกาะยาว ${step.perimeter} หน่วย`,
        `The island perimeter is ${step.perimeter} units.`,
      ), "success");
      showFeedback(shell, "success", t(
        `4 × ${step.landCellCount} − 2 × ${step.sharedEdgeCount} = ${step.perimeter}`,
        `4 × ${step.landCellCount} − 2 × ${step.sharedEdgeCount} = ${step.perimeter}`,
      ));
    } else {
      setStatus(shell, t(
        `นับช่องดินแล้ว ${step.processedLandCount} จาก ${step.landCellCount} ช่อง`,
        `Counted ${step.processedLandCount} of ${step.landCellCount} land cells.`,
      ));
    }
  }

  function renderStep(step) {
    if (step.kind === "intro") {
      progress.textContent = t(
        `แผนที่ ${rows} × ${columns} · ช่องดิน ${step.landCellCount}`,
        `Map ${rows} × ${columns} · ${step.landCellCount} land cells`,
      );
      stepPanel.replaceChildren(
        element("h3", "", t("เริ่มจาก 0", "Start at 0")),
        element("p", "", t(
          "ไล่ช่องดินทีละช่อง แต่ละช่องเริ่มที่ +4; ถ้าติดกับดินด้านบนหรือซ้าย ให้หักด้านที่ซ้ำ 2 ต่อคู่",
          "Scan land cells one at a time. Start each at +4; subtract 2 for each shared edge with land above or to the left.",
        )),
      );
      return;
    }
    if (step.kind === "done") {
      progress.textContent = t("นับครบแล้ว", "Counting complete");
      stepPanel.replaceChildren(
        element("h3", "", t("รวมขอบชายฝั่ง", "Total coastline")),
        element("p", "", t(
          `${step.totalSides} ด้านตั้งต้น − ${step.sharedEdgeCount} คู่ด้านที่ใช้ร่วมกัน × 2 = ${step.perimeter}`,
          `${step.totalSides} starting sides − ${step.sharedEdgeCount} shared edges × 2 = ${step.perimeter}`,
        )),
      );
      return;
    }

    const { row, column } = step.cell;
    progress.textContent = t(
      `ช่องดิน ${step.processedLandCount} จาก ${step.landCellCount}`,
      `Land cell ${step.processedLandCount} of ${step.landCellCount}`,
    );
    const sharedLocation = step.sharedSides.length === 0
      ? t("ไม่มีด้านที่ใช้ร่วมกับช่องก่อนหน้า", "No shared edge with an earlier cell.")
      : t(
        `ติดกับดินด้าน${step.sharedSides.map((side) => side === "above" ? "บน" : "ซ้าย").join("และ")}`,
        `Shares an edge with land ${step.sharedSides.join(" and ")}.`,
      );
    stepPanel.replaceChildren(
      element("h3", "", t(
        `ช่องดินแถว ${row + 1} คอลัมน์ ${column + 1}`,
        `Land cell at row ${row + 1}, column ${column + 1}`,
      )),
      element("p", "", t(
        `เริ่ม +4 · ${sharedLocation} · หัก ${step.sharedEdgesAdded} × 2 · เพิ่มสุทธิ ${step.perimeterDelta} · รวม ${step.perimeter}`,
        `Start +4 · ${sharedLocation} · subtract ${step.sharedEdgesAdded} × 2 · net +${step.perimeterDelta} · total ${step.perimeter}`,
      )),
    );
  }

  function renderGrid(step) {
    const processed = new Set(step.processedCells);
    const currentKey = step.cell ? `${step.cell.row}:${step.cell.column}` : null;
    gridView.style.setProperty("--ip-cols", String(columns));
    gridView.setAttribute("aria-label", t(
      `แผนที่เกาะ ${rows} แถว ${columns} คอลัมน์`,
      `Island map with ${rows} rows and ${columns} columns`,
    ));
    gridView.replaceChildren(...grid.flatMap((line, row) => line.map((value, column) => {
      const key = `${row}:${column}`;
      const isLand = value === 1;
      const cell = element(
        "div",
        `ip-cell ${isLand ? "is-land" : "is-water"}${processed.has(key) ? " is-processed" : ""}${key === currentKey ? " is-current" : ""}`,
      );
      cell.setAttribute("role", "img");
      cell.setAttribute("aria-label", t(
        `${isLand ? "ดิน" : "น้ำ"} แถว ${row + 1} คอลัมน์ ${column + 1}${key === currentKey ? " กำลังนับ" : ""}`,
        `${isLand ? "Land" : "Water"}, row ${row + 1}, column ${column + 1}${key === currentKey ? ", current cell" : ""}`,
      ));
      cell.setAttribute("aria-current", String(key === currentKey));
      cell.append(element("span", "ip-cell-mark", isLand ? "■" : "·"));
      if (isLand) {
        for (const [direction, rowOffset, columnOffset] of [
          ["top", -1, 0],
          ["right", 0, 1],
          ["bottom", 1, 0],
          ["left", 0, -1],
        ]) {
          const neighbor = grid[row + rowOffset]?.[column + columnOffset];
          const edge = element("span", `ip-edge ip-edge-${direction} ${neighbor === 1 ? "is-shared" : "is-coast"}`);
          edge.setAttribute("aria-hidden", "true");
          cell.append(edge);
        }
      }
      return cell;
    })));
  }

  function metric(label, value) {
    const item = element("div", "ip-metric");
    item.append(element("span", "", label), element("strong", "", String(value)));
    return item;
  }

  function render() {
    const step = steps[stepIndex];
    renderStep(step);
    renderGrid(step);
    metrics.replaceChildren(
      metric(t("ช่องดินที่นับแล้ว", "Land cells counted"), `${step.processedLandCount}/${step.landCellCount}`),
      metric(t("ด้านที่ใช้ร่วมกัน", "Shared edges"), step.sharedEdgeCount),
      metric(t("ชายฝั่งรวม", "Coastline so far"), step.perimeter),
    );
    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = stepIndex === steps.length - 1;
    nextButton.textContent = step.kind === "intro"
      ? t("เริ่มนับ", "Start counting")
      : step.kind === "done"
        ? t("นับครบแล้ว", "Complete")
        : t("นับช่องถัดไป", "Count next cell");
  }

  randomizeExample();
}
