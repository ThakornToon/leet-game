import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  gridDimensionsControl,
  labelledInput,
  randomInteger,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const MIN_SIZE = 2;
const MAX_SIZE = 20;
const MAX_BUILDING = 20;

function mountSkyline(root) {
  const shell = createGameShell(root, {
    title: t("เพิ่มความสูงตึกโดยคง skyline", "Max Increase to Keep City Skyline"),
    description: t(
      "เพิ่มความสูงของแต่ละตึกได้โดยไม่เปลี่ยนเส้นขอบฟ้าที่มองเห็นจากทั้งสี่ทิศ คำตอบคือผลรวมความสูงที่เพิ่มได้มากที่สุด",
      "Raise each building's height without changing the skyline seen from any of the four sides. The answer is the largest total increase possible.",
    ),
  });

  let n = 4;
  let grid;
  let maxRow = [];
  let maxCol = [];
  let total = 0;
  let stepIndex = 0;

  const board = element("div", "skyline-grid");
  board.setAttribute("role", "img");
  board.setAttribute("aria-label", t("แผนที่ความสูงของตึก", "Building height map"));

  const limits = element("p", "module-side-description");
  const progress = element("p", "module-side-description");
  const cityView = element("div", "skyline-city-view");
  const north = element("div", "skyline-profile skyline-north");
  const west = element("div", "skyline-profile skyline-west");
  const east = element("div", "skyline-profile skyline-east");
  const south = element("div", "skyline-profile skyline-south");
  cityView.append(north, west, board, east, south);

  const totalField = labelledInput(t("ความสูงที่เพิ่มได้รวม", "Total possible increase"), {
    type: "number",
    min: 0,
    step: 1,
  });

  shell.board.append(totalField.label, limits, cityView, progress);

  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const clearButton = actionButton(t("ล้างการคำนวณ", "Clear steps"), clearWork, "button-outline");
  const checkButton = actionButton(t("ตรวจผลรวม", "Check total"), check, "button-primary");
  const newCityButton = actionButton(t("สร้างเมืองใหม่", "New city"), reset, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  shell.actions.append(nextButton, autoButton, clearButton, checkButton, newCityButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("คง skyline เดิม", "Preserve the skyline"),
    t("ขีดจำนวนที่แต่ละแถว/คอลัมน์กำหนด", "Row and column maxima"),
    t(
      "แต่ละตึกสามารถเพิ่มได้เท่ากับ ค่าสูงสุดของแถว − ค่าสูงสุดของคอลัมน์ − ความสูงปัจจุบัน แล้วนำทุกช่องมารวมกัน",
      "Each building can grow up to min(row maximum, column maximum); the answer is the sum of those increases.",
    ),
  );

  gridDimensionsControl(shell.sidebar, {
    rows: n,
    cols: n,
    minRows: MIN_SIZE,
    minCols: MIN_SIZE,
    maxRows: MAX_SIZE,
    maxCols: MAX_SIZE,
    square: true,
    onApply: (size) => {
      n = size;
      reset();
    },
  });

  totalField.input.addEventListener("input", () => totalField.input.setCustomValidity(""));

  function cellIncrease(r, c) {
    return Math.min(maxRow[r], maxCol[c]) - grid[r][c];
  }

  function increaseSoFar() {
    let sum = 0;
    for (let r = 0; r < n; r += 1) {
      for (let c = 0; c < n; c += 1) {
        if (r * n + c < stepIndex) sum += cellIncrease(r, c);
      }
    }
    return sum;
  }

  function buildGrid() {
    grid = Array.from({ length: n }, () =>
      Array.from({ length: n }, () => randomInteger(1, MAX_BUILDING)),
    );
    maxRow = grid.map((row) => Math.max(...row));
    maxCol = Array.from({ length: n }, (_, c) => Math.max(...grid.map((row) => row[c])));
    total = grid.reduce(
      (sum, row, r) => sum + row.reduce((rowTotal, value, c) => rowTotal + cellIncrease(r, c), 0),
      0,
    );
  }

  function stopAuto() {
    if (autoTimer) window.clearInterval(autoTimer);
    autoTimer = null;
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
  }

  let autoTimer = null;

  function nextStep() {
    if (stepIndex >= n * n) return;
    const r = Math.floor(stepIndex / n);
    const c = stepIndex % n;
    stepIndex += 1;
    clearFeedback(shell);
    setStatus(
      shell,
      t(
        `แถว ${r + 1} คอลัมน์ ${c + 1}: ${grid[r][c]} → ${grid[r][c] + cellIncrease(r, c)} (เพิ่ม ${cellIncrease(r, c)})`,
        `Row ${r + 1} column ${c + 1}: ${grid[r][c]} → ${grid[r][c] + cellIncrease(r, c)} (+${cellIncrease(r, c)})`,
      ),
    );
    render();
  }

  function toggleAuto() {
    if (autoTimer) {
      stopAuto();
      return;
    }
    if (stepIndex >= n * n) stepIndex = 0;
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    autoTimer = window.setInterval(() => {
      if (stepIndex >= n * n) {
        stopAuto();
        return;
      }
      nextStep();
    }, 650);
    render();
  }

  function clearWork() {
    stepIndex = 0;
    stopAuto();
    clearFeedback(shell);
    setStatus(shell, t("ล้างการคำนวณแล้ว คำนวณทีละช่องได้อีกครั้ง", "Steps cleared. Calculate the cells again."));
    render();
  }

  function reset() {
    buildGrid();
    stepIndex = 0;
    stopAuto();
    clearFeedback(shell);
    setStatus(shell, t("เริ่มจากเมืองใหม่ คลิกขั้นถัดไปเพื่อคำนวณทีละช่อง", "New city. Press Next step to calculate one cell at a time."));
    render();
  }

  function randomize() {
    stopAuto();
    n = randomInteger(3, Math.min(8, MAX_SIZE));
    buildGrid();
    stepIndex = 0;
    clearFeedback(shell);
    setStatus(
      shell,
      t(`สุ่มเมืองใหม่ n = ${n} คำนวณทีละช่องได้`, `Random city generated, n = ${n}. Calculate one cell at a time.`),
    );
    render();
  }

  function check() {
    const value = Number(totalField.input.value);
    if (!Number.isFinite(value)) {
      setStatus(shell, t("กรอกผลรวมเป็นตัวเลขก่อน", "Enter the total increase as a number first."), "error");
      return;
    }
    if (value === total) {
      setStatus(shell, t(`ถูกต้อง! เพิ่มได้ทั้งหมด ${total} หน่วย`, `Correct! Maximum total increase is ${total}.`), "success");
      showFeedback(shell, "success", t(`เพิ่มได้ ${total} หน่วย`, `Increase by ${total} units`));
    } else {
      setStatus(shell, t(`ผลรวมเพิ่มที่เป็นไปได้คือ ${total} หน่วย`, `The maximum total increase is ${total}.`), "error");
      showFeedback(shell, "error", t(`คำตอบคือ ${total}`, `The answer is ${total}`));
    }
  }

  function render() {
    board.style.setProperty("--skyline-cols", n);
    board.replaceChildren(
      ...Array.from({ length: n * n }, (_, index) => {
        const r = Math.floor(index / n);
        const c = index % n;
        const gain = cellIncrease(r, c);
        const cell = element("div", "skyline-cell");
        cell.textContent = String(grid[r][c]);
        cell.classList.toggle("is-done", index < stepIndex);
        cell.classList.toggle("is-current", index === stepIndex && stepIndex < n * n);
        cell.style.setProperty("--cell-gain", String(Math.min(1, gain / MAX_BUILDING)));
        cell.style.setProperty("--cell-cap", String(Math.min(1, Math.min(maxRow[r], maxCol[c]) / MAX_BUILDING)));
        cell.setAttribute(
          "aria-label",
          t(
            `แถว ${r + 1} คอลัมน์ ${c + 1} ความสูง ${grid[r][c]} เพิ่มได้ ${gain}`,
            `Row ${r + 1} column ${c + 1}, height ${grid[r][c]}, increase ${gain}`,
          ),
        );
        if (index < stepIndex) {
          cell.title = t(`ทำแล้ว: ${grid[r][c]} → ${grid[r][c] + gain}`, `Done: ${grid[r][c]} → ${grid[r][c] + gain}`);
        }
        return cell;
      }),
    );

    renderProfile(north, maxCol, t("เหนือ · ค่าสูงสุดแต่ละคอลัมน์", "North · column skyline"));
    renderProfile(south, [...maxCol].reverse(), t("ใต้", "South"));
    renderProfile(west, maxRow, t("ตะวันตก · ค่าสูงสุดแต่ละแถว", "West · row skyline"));
    renderProfile(east, [...maxRow].reverse(), t("ตะวันออก", "East"));

    limits.textContent = t(
      `n = ${n} · ค่าสูงสุดของแต่ละแถว: ${maxRow.join(", ")} · ค่าสูงสุดของแต่ละคอลัมน์: ${maxCol.join(", ")}`,
      `n = ${n} · row maxima: ${maxRow.join(", ")} · column maxima: ${maxCol.join(", ")}`,
    );

    progress.textContent = stepIndex === n * n
      ? t(
          `คำนวณครบทุกช่องแล้ว ผลรวมเพิ่มที่เป็นไปได้คือ ${total}`,
          `All cells calculated. Total possible increase: ${total}`,
        )
      : t(
          `คำนวณแล้ว ${stepIndex}/${n * n} ช่อง · เพิ่มที่คำนวณแล้ว ${increaseSoFar()} (สูงสุด ${total})`,
          `Calculated ${stepIndex}/${n * n} cells · increase so far ${increaseSoFar()} (max ${total})`,
        );

    const finished = stepIndex === n * n;
    nextButton.disabled = finished;
    clearButton.disabled = stepIndex === 0;
    checkButton.disabled = false;
    randomButton.disabled = false;
    newCityButton.disabled = false;
  }

  function renderProfile(host, values, label) {
    host.replaceChildren(element("strong", "skyline-profile-label", label));
    const bars = element("div", "skyline-profile-bars");
    values.forEach((height) => {
      const bar = element("span", "skyline-profile-bar");
      const isSide = host.classList.contains("skyline-west") || host.classList.contains("skyline-east");
      if (isSide) {
        bar.style.width = `${Math.max(12, height / MAX_BUILDING * 100)}%`;
        bar.style.height = "18px";
      } else {
        bar.style.height = `${Math.max(12, height / MAX_BUILDING * 76)}px`;
      }
      bar.title = String(height);
      bar.append(element("small", "", String(height)));
      bars.append(bar);
    });
    host.append(bars);
  }

  reset();
}

export function mount(root) {
  mountSkyline(root);
}
