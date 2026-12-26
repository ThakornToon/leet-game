import {
  DEFAULT_MATRIX,
  LIMITS,
  buildSteps,
  randomMatrix,
} from "./largest-submatrix-with-rearrangements-core.js?v=3";
import {
  actionButton,
  answerPanel,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  gridDimensionsControl,
  randomInteger,
  setStatus,
  sidePanel,
  t,
} from "./shared.js";

const AUTO_DELAY_MS = 1000;

function legendChip(text, className) {
  return element("span", `lsr-legend-chip ${className}`, text);
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("สี่เหลี่ยมย่อยใหญ่หลังเรียงคอลัมน์", "Largest Submatrix With Rearrangements"),
    description: t(
      "สลับคอลัมน์เพื่อหาสี่เหลี่ยมช่อง 1 ที่มีพื้นที่มากที่สุด / Rearrange columns to maximize the area of an all-1 submatrix.",
    ),
  });

  let rows = LIMITS.defaultRows;
  let cols = LIMITS.defaultCols;
  let matrix = DEFAULT_MATRIX.map((rowValues) => [...rowValues]);
  let built = buildSteps(rows, cols, matrix);
  let stepIndex = 0;
  let autoTimer = null;
  let autoRunning = false;

  const topGrid = element("div", "lsr-top-grid");

  const matrixPanel = element("section", "lsr-panel lsr-matrix-panel");
  const matrixHead = element("div", "lsr-panel-head");
  const matrixLegend = element("div", "lsr-legend-chips");
  matrixLegend.append(
    legendChip(t("1 เปิด", "1 open"), "is-open"),
    legendChip(t("0 ปิด", "0 blocked"), "is-blocked"),
    legendChip(t("คอลัมน์แถวนี้", "row columns"), "is-row-best"),
    legendChip(t("สี่เหลี่ยมคำตอบ", "answer rectangle"), "is-best"),
    legendChip(t("แถว/คอลัมน์ที่ใช้", "rows/cols used"), "is-ext"),
  );
  matrixHead.append(
    element("h3", "", t("แมทริกซ์ / Matrix", "Binary matrix")),
    matrixLegend,
  );
  const matrixGrid = element("div", "lsr-matrix");
  const matrixNote = element("p", "lsr-matrix-note", "");
  matrixPanel.append(matrixHead, matrixGrid, matrixNote);

  const heightsPanel = element("section", "lsr-panel lsr-heights-panel");
  const heightsHead = element("div", "lsr-panel-head");
  const heightsBadge = element("span", "lsr-panel-badge", "");
  heightsHead.append(
    element("h3", "", t("ความสูง / Heights", "Heights")),
    heightsBadge,
    element("span", "lsr-legend", `0–${rows}`),
  );
  const heightsGrid = element("div", "lsr-heights");
  const heightsNote = element(
    "p",
    "lsr-panel-note",
    t("แต่ละแท่งคือจำนวน 1 ต่อเนื่องที่สิ้นสุดที่แถวปัจจุบัน", "Each bar is the run of consecutive 1s ending at the current row."),
  );
  heightsPanel.append(heightsHead, heightsGrid, heightsNote);

  topGrid.append(matrixPanel, heightsPanel);

  const sortedPanel = element("section", "lsr-panel lsr-sorted-panel");
  const sortedHead = element("div", "lsr-panel-head");
  const sortedBadge = element("span", "lsr-panel-badge", "");
  sortedHead.append(
    element("h3", "", t("เรียงความสูง / Sorted heights", "Sorted heights")),
    sortedBadge,
    element("span", "lsr-legend", "(k+1) × height"),
  );
  const sortedStrip = element("div", "lsr-sorted");
  const sortedNote = element(
    "p",
    "lsr-panel-note",
    t("แต่ละการ์ดคือพื้นที่เมื่อเลือก k+1 คอลัมน์ที่สูงสุด", "Each card is the area of the k+1 tallest columns."),
  );
  sortedPanel.append(sortedHead, sortedStrip, sortedNote);

  const stepCard = element("section", "lsr-step-card");
  const stepKicker = element("p", "lsr-step-kicker");
  const stepTitle = element("h3", "");
  const stepBody = element("p", "lsr-step-body");
  const stepMath = element("code", "lsr-step-math");
  const stepResult = element("div", "lsr-step-result");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath, stepResult);

  const stats = element("div", "lsr-stats");

  shell.board.append(topGrid, sortedPanel, stepCard, stats);

  const idea = sidePanel(
    shell.sidebar,
    t("วิธีทำ", "How it works"),
    t("ความสูงต่อเนื่อง + เรียงคอลัมน์", "Consecutive heights + column sort"),
    t(
      "อ่านทีละแถวจากบนลงล่าง: ความสูงของคอลัมน์คือจำนวน 1 ต่อเนื่องที่สิ้นสุดที่แถวานั้น เรียงจากมากไปน้อยแล้วคำนวณ (k+1) × height[k]",
      "Read row by row: each column's height is the run of consecutive 1s ending at that row. Sort descending and take (k+1) × height[k].",
    ),
  );
  idea.append(
    element(
      "ol",
      "lsr-side-list",
      element("li", "", t("อัปเดตความสูง: ถ้าเป็น 1 ให้เพิ่ม 1 ถ้าเป็น 0 ให้ตั้ง 0", "Update heights: +1 for 1, reset to 0 for 0.")),
      element("li", "", t("เรียงความสูงจากมากไปน้อย", "Sort the heights descending.")),
      element(
        "li",
        "",
        t("คำนวณ (k+1) × height[k] สำหรับทุก k และเก็บค่าสูงสุด", "Compute (k+1) × height[k] for every k and keep the maximum."),
      ),
    ),
  );

  comparePanel(
    shell.sidebar,
    t("เปรียบเทียบ", "Compare"),
    t("วิธีนี้กับตรวจทุกคู่แถว", "This vs. checking every row pair"),
    t(
      "วิธีนี้อ่านแต่ละแถวครั้งเดียวและเรียงคอลัมน์; การตรวจทุกคู่แถวใช้เวลาเพิ่มขึ้นเมื่อแถวมากขึ้น",
      "This approach scans each row once and sorts the columns; checking every row pair gets slower as the number of rows grows.",
    ),
    [
      [t("วิธีนี้", "This approach"), t("O(rows × cols log cols)"), t("อ่านแต่ละแถว + เรียงคอลัมน์")],
      [t("ตรวจทุกคู่แถว", "Every row pair"), t("O(rows² × cols)"), t("นับคอลัมน์ที่เป็น 1 ทุกแถว")],
    ],
  );

  const answer = answerPanel(shell, {
    title: t("พื้นที่สูงสุด", "Maximum area"),
    label: t(`พื้นที่สูงสุด (0–${rows * cols})`, `Maximum area (0–${rows * cols})`),
    placeholder: t("เช่น 12", "e.g. 12"),
    type: "number",
    min: 0,
    max: String(rows * cols),
    step: 1,
    validate: (raw) => {
      const value = Number(raw);
      if (raw.trim() === "" || !Number.isInteger(value) || value < 0 || value > rows * cols) {
        return {
          ok: false,
          message: t(`ใส่จำนวนเต็มตั้งแต่ 0 ถึง ${rows * cols}`, `Enter a whole number from 0 to ${rows * cols}.`),
        };
      }
      if (value === built.answer) {
        return {
          ok: true,
          message: t(`ถูกต้อง! พื้นที่สูงสุดคือ ${built.answer}`, `Correct! The largest area is ${built.answer}.`),
        };
      }
      return { ok: false, message: t("ยังไม่ใช่ผลลัพธ์ ลองใหม่", "Not the answer yet. Try again.") };
    },
  });
  const answerLabel = answer.panel.querySelector("label");

  const settings = gridDimensionsControl(shell.sidebar, {
    rows,
    cols,
    minRows: LIMITS.minRows,
    maxRows: LIMITS.maxRows,
    minCols: LIMITS.minCols,
    maxCols: LIMITS.maxCols,
    onApply: (nextRows, nextCols) => newBoard(nextRows, nextCols),
  });
  const settingsApply = settings.querySelector("button");
  settingsApply.addEventListener("click", () => {
    const inputs = settings.querySelectorAll('input[type="number"]');
    const nextRows = inputs[0]?.valueAsNumber;
    const nextCols = inputs[1]?.valueAsNumber;
    const valid =
      Number.isInteger(nextRows) &&
      nextRows >= LIMITS.minRows &&
      nextRows <= LIMITS.maxRows &&
      Number.isInteger(nextCols) &&
      nextCols >= LIMITS.minCols &&
      nextCols <= LIMITS.maxCols;
    if (!valid) {
      setStatus(
        shell,
        t(
          `กรอกจำนวนเต็มตั้งแต่ ${LIMITS.minRows}–${LIMITS.maxRows} สำหรับแถวและคอลัมน์`,
          `Enter whole numbers from ${LIMITS.minRows} to ${LIMITS.maxRows} for rows and columns.`,
        ),
        "error",
      );
    }
  });

  const previous = actionButton(t("ขั้นก่อนหน้า", "Previous step"), () => move(-1), "button-outline");
  const next = actionButton(t("ขั้นถัดไป", "Next step"), () => move(1), "button-primary");
  const auto = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const jump = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  const restart = actionButton(t("เริ่มใหม่", "Restart"), restartWalk, "button-outline");
  const randomize = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomizeBoard, "button-outline");
  shell.actions.append(previous, next, auto, jump, restart, randomize);

  function stat(label, value) {
    const wrap = element("div", "lsr-stat");
    wrap.append(element("span", "", label), element("strong", "", String(value)));
    return wrap;
  }

  function renderLegend(step) {
    matrixLegend.replaceChildren(
      legendChip(t("1 เปิด", "1 open"), "is-open"),
      legendChip(t("0 ปิด", "0 blocked"), "is-blocked"),
    );
    if (step.kind === "row") {
      matrixLegend.append(
        legendChip(t("แถวที่กำลังคิด", "current row"), "is-current-row"),
        legendChip(
          t(
            `สี่เหลี่ยมปัจจุบัน (แถว ${step.rowIndex - step.rowBestHeight + 2}–${step.rowIndex + 1})`,
            `current rectangle (rows ${step.rowIndex - step.rowBestHeight + 2}–${step.rowIndex + 1})`,
          ),
          "is-row-best",
        ),
      );
    } else if (step.kind === "done" && step.best.rowIndex !== null) {
      matrixLegend.append(
        legendChip(t("สี่เหลี่ยมคำตอบ", "answer rectangle"), "is-best"),
        legendChip(t("แถว/คอลัมน์ที่ใช้", "rows/cols used"), "is-ext"),
      );
    }
  }

  function bestRowStepFor(step) {
    if (step.kind !== "done" || step.best.rowIndex === null) return null;
    return (
      built.steps.find((candidate) => candidate.kind === "row" && candidate.rowIndex === step.best.rowIndex) ??
      null
    );
  }

  function renderMatrix(step) {
    const best = step.kind === "done" ? step.best : null;
    const hasBest = Boolean(best && best.rowIndex !== null);
    const currentRow = step.kind === "row" ? step.rowIndex : -1;
    const rectangleTop = step.kind === "row" ? step.rowIndex - step.rowBestHeight + 1 : -1;
    const rowBestColumns =
      step.kind === "row" ? step.indexed.slice(0, step.rowBestWidth).map((entry) => entry.column) : [];
    const bestRows =
      hasBest ? Array.from({ length: best.height }, (_, offset) => best.top + offset) : [];
    const bestColumns = hasBest ? best.columns : [];
    matrixGrid.style.setProperty("--lsr-cols", String(cols));
    const cells = [element("div", "lsr-matrix-corner")];
    for (let column = 0; column < cols; column += 1) {
      const headerClasses = ["lsr-matrix-header"];
      if (hasBest && bestColumns.includes(column)) headerClasses.push("is-best-col-head");
      cells.push(element("div", headerClasses.join(" "), `b${column + 1}`));
    }
    for (let row = 0; row < rows; row += 1) {
      const rowHeaderClasses = ["lsr-matrix-row-header"];
      if (row === currentRow) rowHeaderClasses.push("is-current-row-head");
      if (hasBest && bestRows.includes(row)) rowHeaderClasses.push("is-best-row-head");
      cells.push(element("div", rowHeaderClasses.join(" "), `r${row + 1}`));
      for (let column = 0; column < cols; column += 1) {
        const classes = ["lsr-matrix-cell", step.matrix[row][column] ? "is-one" : "is-zero"];
        if (row === currentRow) classes.push("is-current-row");
        if (hasBest) {
          const inBestRow = bestRows.includes(row);
          const inBestColumn = bestColumns.includes(column);
          if (inBestRow && inBestColumn) classes.push("is-best-cell");
          else if (inBestRow) classes.push("is-best-row-ext");
          else if (inBestColumn) classes.push("is-best-col-ext");
        }
        if (step.kind === "row" && row >= rectangleTop && row <= currentRow && rowBestColumns.includes(column)) classes.push("is-row-best-col");
        const cell = element("div", classes.join(" "), String(step.matrix[row][column]));
        cell.setAttribute("role", "img");
        let label = t(
          `แถว ${row + 1} คอลัมน์ ${column + 1}: ${step.matrix[row][column] === 1 ? "เปิด" : "ปิด"}`,
          `Row ${row + 1} column ${column + 1}: ${step.matrix[row][column] === 1 ? "open" : "blocked"}`,
        );
        if (hasBest && bestRows.includes(row) && bestColumns.includes(column)) {
          label += t(" · อยู่ในสี่เหลี่ยมคำตอบ", " · in answer rectangle");
        } else if (hasBest && (bestRows.includes(row) || bestColumns.includes(column))) {
          label += t(" · อยู่ในแถว/คอลัมน์ที่ใช้", " · in rows/cols used");
        } else if (step.kind === "row" && row >= rectangleTop && row <= currentRow && rowBestColumns.includes(column)) {
          label += t(` · เซลล์ในสี่เหลี่ยมปัจจุบัน (แถว ${row + 1})`, ` · cell in current rectangle (row ${row + 1})`);
        }
        cell.setAttribute("aria-label", label);
        cells.push(cell);
      }
    }
    matrixGrid.replaceChildren(...cells);
    if (step.kind === "intro") {
      matrixNote.textContent = t(
        `กำลังแสดงแมทริกซ์เริ่มต้น ${rows}×${cols}`,
        `Showing the initial ${rows}×${cols} matrix.`,
      );
      matrixNote.classList.remove("is-answer");
    } else if (step.kind === "row") {
      const columnText = rowBestColumns.map((entry) => entry + 1).join(", ");
      matrixNote.textContent = t(
        `แถว ${step.rowIndex + 1} (เหลือง): เซลล์ คอลัมน์ ${columnText} (ม่วง) เป็นสี่เหลี่ยมปัจจุบัน (ม่วงอยู่ในแถว ${rectangleTop + 1}–${step.rowIndex + 1}) — พื้นที่ ${step.rowBest} (กว้าง ${step.rowBestWidth} × สูง ${step.rowBestHeight})`,
        `Row ${step.rowIndex + 1} (yellow): cells in columns ${columnText} (purple) form the current rectangle (purple only in rows ${rectangleTop + 1}–${step.rowIndex + 1}) — best area ${step.rowBest} (width ${step.rowBestWidth} × height ${step.rowBestHeight}).`,
      );
      matrixNote.classList.remove("is-answer");
    } else if (hasBest) {
      const columnText = best.columns.map((entry) => entry + 1).join(", ");
      matrixNote.textContent = t(
        `สี่เหลี่ยมคำตอบ (ทอง): แถว ${best.top + 1}–${best.bottom + 1} × คอลัมน์ ${columnText} = ${best.area}`,
        `Answer rectangle (gold): rows ${best.top + 1}–${best.bottom + 1} × columns ${columnText} = ${best.area}`,
      );
      matrixNote.textContent += t(
        " · เส้นประ (เขียว) คือแถว/คอลัมน์ที่ใช้ทั้งหมด",
        " · Dashed outlines (green) show the full rows/columns used.",
      );
      matrixNote.classList.add("is-answer");
    } else {
      matrixNote.textContent = t(
        "ไม่มี 1 ในแมทริกซ์ · พื้นที่สูงสุด 0",
        "No 1s in the matrix · maximum area 0.",
      );
      matrixNote.classList.remove("is-answer");
    }
  }

  function renderHeights(step) {
    const bestRowStep = bestRowStepFor(step);
    const source = step.kind === "done" ? bestRowStep ?? step : step;
    const heights = source.kind === "intro" ? source.heights : (source.heightsAfter ?? source.heights);
    const rowBestColumns =
      source.kind === "row" ? source.indexed.slice(0, source.rowBestWidth).map((entry) => entry.column) : [];
    const hasBest = step.kind === "done" && step.best.rowIndex !== null;
    const bestColumns = hasBest ? step.best.columns : [];
    heightsGrid.style.setProperty("--lsr-cols", String(cols));
    if (step.kind === "intro") {
      heightsBadge.textContent = t("เริ่มต้น", "Start");
      heightsNote.textContent = t(
        "แต่ละแท่งคือจำนวน 1 ต่อเนื่องที่สิ้นสุดที่แถวปัจจุบัน",
        "Each bar is the run of consecutive 1s ending at the current row.",
      );
    } else if (step.kind === "row") {
      heightsBadge.textContent = t(
        `แถว ${step.rowIndex + 1} / ${rows}`,
        `Row ${step.rowIndex + 1} / ${rows}`,
      );
      heightsNote.textContent = t(
        "แต่ละแท่งคือจำนวน 1 ต่อเนื่องที่สิ้นสุดที่แถวปัจจุบัน",
        "Each bar is the run of consecutive 1s ending at the current row.",
      );
    } else if (hasBest) {
      heightsBadge.textContent = t("ความสูง", "Heights");
      heightsNote.textContent = t(
        "แสดงความสูงของสี่เหลี่ยมที่ดีที่สุด",
        "Shows the heights used by the best rectangle.",
      );
    } else {
      heightsBadge.textContent = t("ไม่มี 1", "No 1s");
      heightsNote.textContent = t("แมทริกซ์นี้ไม่มี 1", "This matrix has no 1s.");
    }
    heightsGrid.replaceChildren(
      ...Array.from({ length: cols }, (_, column) => {
        const height = heights[column] ?? 0;
        const fill = element("div", "lsr-bar-fill");
        fill.style.height = `${Math.min(rows, height) / rows * 100}%`;
        if (bestColumns.includes(column)) fill.classList.add("is-best-col");
        const bar = element("div", "lsr-bar-col");
        bar.setAttribute("role", "img");
        let aria = t(`b${column + 1}: ความสูง ${height} จาก ${rows}`, `b${column + 1}: height ${height} of ${rows}`);
        if (bestColumns.includes(column)) aria += t(" · คอลัมน์ในสี่เหลี่ยมคำตอบ", " · column in answer rectangle");
        else if (rowBestColumns.includes(column)) aria += t(` · คอลัมน์แดนหัวแถว ${source.rowIndex + 1}`, ` · row ${source.rowIndex + 1} best column`);
        bar.setAttribute("aria-label", aria);
        const track = element("div", "lsr-bar-track");
        track.append(fill);
        bar.append(
          track,
          element("span", "lsr-bar-label", `b${column + 1}`),
          element("span", "lsr-bar-value", String(height)),
        );
        return bar;
      }),
    );
  }

  function renderSorted(step) {
    const bestRowStep = bestRowStepFor(step);
    const source = step.kind === "done" ? bestRowStep ?? step : step;
    const candidates =
      step.kind === "intro"
        ? Array.from({ length: cols }, (_, rank) => ({
            rank,
            width: rank + 1,
            height: 0,
            area: 0,
            column: rank,
          }))
        : source.candidates;
    const hasBest = step.kind === "done" && step.best.rowIndex !== null;
    if (step.kind === "intro") {
      sortedBadge.textContent = t("เริ่มต้น", "Start");
      sortedNote.textContent = t(
        "ยังไม่มีแถวที่อัปเดต · การ์ดทั้งหมดเป็น 0",
        "No rows processed yet · all cards are 0.",
      );
    } else if (step.kind === "row") {
      sortedBadge.textContent = t("เรียงความสูง", "Sorted heights");
      sortedNote.textContent = t(
        "แต่ละการ์ดคือพื้นที่เมื่อเลือก k+1 คอลัมน์ที่สูงสุด",
        "Each card is the area of the k+1 tallest columns.",
      );
    } else if (hasBest) {
      sortedBadge.textContent = t("เรียงความสูง", "Sorted heights");
      sortedNote.textContent = t(
        "แต่ละการ์ดคือพื้นที่เมื่อเลือก k+1 คอลัมน์ที่สูงสุด",
        "Each card is the area of the k+1 tallest columns.",
      );
    } else {
      sortedBadge.textContent = t("ไม่มี 1", "No 1s");
      sortedNote.textContent = t("แมทริกซ์นี้ไม่มี 1", "This matrix has no 1s.");
    }
    sortedStrip.replaceChildren(
      ...candidates.map((candidate, rank) => {
        const classes = ["lsr-sorted-card"];
        if (candidate.height === 0) classes.push("is-zero");
        const card = element("div", classes.join(" "));
        card.append(
          element("span", "lsr-sorted-rank", `#${rank + 1}`),
          element("strong", "", String(candidate.height)),
          element("span", "lsr-sorted-math", `${candidate.width} × ${candidate.height} = ${candidate.area}`),
        );
        let ariaLabel = t(
          `ลำดับ ${rank + 1}: ความสูง ${candidate.height}, พื้นที่ ${candidate.area}`,
          `Rank ${rank + 1}: height ${candidate.height}, area ${candidate.area}`,
        );
        card.setAttribute("aria-label", ariaLabel);
        return card;
      }),
    );
  }

  function renderStepCard(step) {
    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น · Intro", "Start · Intro");
      stepTitle.textContent = t("ทบทวนวิธี / The idea", "The idea");
      stepBody.textContent = t(
        "สำหรับแต่ละแถวจะนับความสูงของ 1 ต่อเนื่องที่สิ้นสุดที่แถวนั้นในแต่ละคอลัมน์ (เริ่มใหม่ที่ 0) จากนั้นเรียงความสูงจากมากไปน้อยและคำนวณ (k+1) × height[k] ค่าที่มากที่สุดคือพื้นที่สี่เหลี่ยมหลังเรียงคอลัมน์",
        "For each row, count the consecutive 1s ending at that row in each column (reset to 0), sort the heights descending, and compute (k+1) × height[k]. The largest value is the all-1 rectangle area after rearranging columns.",
      );
      stepMath.textContent = t("heights = [0, 0, ...] · best = 0", "heights = [0, 0, ...] · best = 0");
      stepResult.replaceChildren();
      return;
    }

    if (step.kind === "row") {
      const before = step.heightsBefore.join(", ");
      const after = step.heightsAfter.join(", ");
      const sorted = step.sorted.join(", ");
      stepKicker.textContent = t(
        `แถว ${step.rowIndex + 1} / ${rows} · Row ${step.rowIndex + 1}`,
        `Row ${step.rowIndex + 1} / ${rows} · Row ${step.rowIndex + 1}`,
      );
      stepTitle.textContent = t("อัปเดตความสูงและเรียงคอลัมน์", "Update heights and sort columns");
      stepBody.textContent = t(
        `แถว ${step.rowIndex + 1} ทำให้ความสูงเป็น [${after}] (ก่อน [${before}]) แล้วเรียงเป็น [${sorted}] พื้นที่สูงสุดของแถวนี้คือ ${step.rowBest} (กว้าง ${step.rowBestWidth} × สูง ${step.rowBestHeight})`,
        `Row ${step.rowIndex + 1} makes heights [${after}] (before [${before}]) and sorts them to [${sorted}]. The best rectangle in this row is ${step.rowBest} (width ${step.rowBestWidth} × height ${step.rowBestHeight}).`,
      );
      if (step.isNewBest) stepBody.textContent += t(" นี่คือค่าสูงสุดใหม่", " This is a new overall best.");
      else stepBody.textContent += t(` ค่าสูงสุดโดยรวมยัง ${step.bestAfter.area}`, ` The overall best is still ${step.bestAfter.area}.`);
      stepMath.textContent = t(
        `before [${before}] → after [${after}]\nsorted [${sorted}]\nmax (k+1)×height = ${step.rowBest}\nbest = max(${step.bestBefore.area}, ${step.rowBest}) = ${step.bestAfter.area}`,
        `before [${before}] → after [${after}]\nsorted [${sorted}]\nmax (k+1)×height = ${step.rowBest}\nbest = max(${step.bestBefore.area}, ${step.rowBest}) = ${step.bestAfter.area}`,
      );
      stepResult.replaceChildren();
      return;
    }

    stepKicker.textContent = t("เสร็จสิ้น · Done", "Done");
    stepTitle.textContent = t(`คำตอบ: ${step.answer} / Answer: ${step.answer}`, `Answer: ${step.answer} / Maximum area: ${step.answer}`);
    if (step.best.rowIndex === null) {
      stepBody.textContent = t("ไม่มี 1 ในแมทริกซ์ ดังนั้นพื้นที่สูงสุดคือ 0", "The matrix has no 1s, so the largest area is 0.");
      stepMath.textContent = "answer = 0";
      stepResult.replaceChildren();
      return;
    }
    const { top, bottom, height, width, area, columns } = step.best;
    stepBody.textContent = t(
      `แถว ${top + 1}–${bottom + 1} (${height} แถว) และ ${width} คอลัมน์ ${columns.map((c) => c + 1).join(", ")} หลังเรียงคอลัมน์แล้วได้สี่เหลี่ยม ${height}×${width} = ${area}`,
      `Rows ${top + 1}–${bottom + 1} (${height} rows) and ${width} columns ${columns.map((c) => c + 1).join(", ")}; after rearranging, a ${height}×${width} rectangle = ${area}.`,
    );
    if (step.finalBestArea !== step.answer) {
      stepBody.textContent += t(
        ` แถวสุดท้ายดีที่สุด ${step.finalBestArea} แต่ค่าสูงสุดโดยรวมอยู่ที่แถว ${step.best.rowIndex + 1}`,
        ` The last row's best is ${step.finalBestArea}, while the overall best is on row ${step.best.rowIndex + 1}.`,
      );
    }
    stepBody.textContent += t(
      ` ที่แสดงคือสถานะของแถว ${step.best.rowIndex + 1} (แถวที่ให้คำตอบสูงสุด)`,
      ` The panels show row ${step.best.rowIndex + 1}, the row that produced the overall best.`,
    );
    stepMath.textContent = t(
      `best = rows ${top + 1}–${bottom + 1} × columns ${columns.map((c) => c + 1).join(", ")}\n${height} × ${width} = ${area}`,
      `best = rows ${top + 1}–${bottom + 1} × columns ${columns.map((c) => c + 1).join(", ")}\n${height} × ${width} = ${area}`,
    );
    stepResult.replaceChildren(
      element("p", "lsr-result-answer", t(`พื้นที่สูงสุด = ${step.answer}`, `Maximum area = ${step.answer}`)),
      element(
        "p",
        "lsr-result-detail",
        t(
          `แถว ${top + 1}–${bottom + 1} · คอลัมน์ ${columns.map((c) => c + 1).join(", ")}`,
          `Rows ${top + 1}–${bottom + 1} · columns ${columns.map((c) => c + 1).join(", ")}`,
        ),
      ),
    );
  }

  function renderStats(step) {
    const bestBefore = step.bestBefore?.area ?? 0;
    const bestAfter = step.kind === "done" ? (step.bestAfter?.area ?? step.answer) : (step.bestAfter?.area ?? 0);
    const hasBest = step.kind === "done" && step.best.rowIndex !== null;
    const rowLabel = step.kind === "row" ? `${step.rowIndex + 1} / ${rows}` : hasBest ? `${step.best.rowIndex + 1} / ${rows}` : "—";
    const rowLabelText = hasBest ? t("แถวที่ดีที่สุด", "Best row") : t("แถว", "Row");
    stats.replaceChildren(
      stat(t("ขั้น", "Step"), `${step.index + 1} / ${built.steps.length}`),
      stat(rowLabelText, rowLabel),
      stat(t("สูงสุดก่อน", "Best before"), bestBefore),
      stat(t("สูงสุดหลัง", "Best after"), bestAfter),
    );
  }

  function renderStatus(step) {
    if (step.kind === "intro") {
      setStatus(
        shell,
        t("เริ่มจากแถว 1 ... อ่านทีละแถวและอัปเดตความสูง", "Start at row 1 ... walk through each row and update heights."),
        "",
      );
    } else if (step.kind === "row") {
      setStatus(
        shell,
        t(
          `แถว ${step.rowIndex + 1}: ค่าสูงสุดของแถว ${step.rowBest} · ค่าสูงสุดโดยรวม ${step.bestAfter.area}`,
          `Row ${step.rowIndex + 1}: row best ${step.rowBest} · overall best ${step.bestAfter.area}.`,
        ),
        "",
      );
    } else {
      setStatus(
        shell,
        t(`คำตอบคือ ${step.answer} ...`, `The answer is ${step.answer} ...`),
        "done",
      );
    }
  }

  function updateButtons() {
    const last = built.steps.length - 1;
    previous.disabled = stepIndex === 0;
    next.disabled = stepIndex === last;
    jump.disabled = stepIndex === last;
    auto.disabled = stepIndex === last;
    auto.textContent = autoRunning ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
    auto.classList.toggle("is-active", autoRunning);
    auto.setAttribute("aria-pressed", String(autoRunning));
  }

  function render() {
    const step = built.steps[stepIndex];
    renderLegend(step);
    renderMatrix(step);
    renderHeights(step);
    renderSorted(step);
    renderStepCard(step);
    renderStats(step);
    renderStatus(step);
    updateButtons();
  }

  function updateAnswerLabel() {
    answerLabel.firstChild.nodeValue = t(
      `พื้นที่สูงสุด (0–${rows * cols})`,
      `Maximum area (0–${rows * cols})`,
    );
  }

  function syncSettings() {
    const inputs = settings.querySelectorAll('input[type="number"]');
    if (inputs[0]) inputs[0].value = String(rows);
    if (inputs[1]) inputs[1].value = String(cols);
  }

  function newBoard(nextRows, nextCols) {
    stopAuto();
    rows = nextRows;
    cols = nextCols;
    matrix = randomMatrix(rows, cols);
    built = buildSteps(rows, cols, matrix);
    stepIndex = 0;
    answer.reset();
    clearFeedback(shell);
    syncSettings();
    updateAnswerLabel();
    answer.input.max = String(rows * cols);
    render();
    setStatus(
      shell,
      t(
        `สร้างกระดานใหม่ ${rows}×${cols} ... เลือกขนาดแล้วกดขั้นถัดไป`,
        `Created a new ${rows}×${cols} board ... press Next step to begin.`,
      ),
      "success",
    );
  }

  function randomizeBoard() {
    newBoard(
      randomInteger(LIMITS.minRows, LIMITS.maxRows),
      randomInteger(LIMITS.minCols, LIMITS.maxCols),
    );
  }

  function restartWalk() {
    stopAuto();
    stepIndex = 0;
    answer.reset();
    clearFeedback(shell);
    render();
    setStatus(
      shell,
      t("เริ่มจากต้น ...", "Back to the start ..."),
      "",
    );
  }

  function showResult() {
    stopAuto();
    const last = built.steps.length - 1;
    if (stepIndex === last) return;
    if (!answer.isSolved()) answer.reset();
    clearFeedback(shell);
    stepIndex = last;
    render();
    setStatus(
      shell,
      t("อยู่ที่ผลลัพธ์ ...", "At the result ..."),
      "done",
    );
  }

  function move(delta) {
    stopAuto();
    const next = Math.max(0, Math.min(built.steps.length - 1, stepIndex + delta));
    if (next === stepIndex) return;
    if (delta < 0 && !answer.isSolved()) answer.reset();
    clearFeedback(shell);
    stepIndex = next;
    render();
  }

  function toggleAuto() {
    if (autoRunning) stopAuto();
    else startAuto();
  }

  function startAuto() {
    stopAuto();
    if (stepIndex >= built.steps.length - 1) return;
    autoRunning = true;
    updateButtons();
    tickAuto();
  }

  function tickAuto() {
    if (!autoRunning) return;
    if (stepIndex >= built.steps.length - 1) {
      stopAuto();
      return;
    }
    stepIndex += 1;
    render();
    if (stepIndex >= built.steps.length - 1) {
      stopAuto();
      return;
    }
    autoTimer = window.setTimeout(tickAuto, AUTO_DELAY_MS);
  }

  function stopAuto() {
    autoRunning = false;
    if (autoTimer) window.clearTimeout(autoTimer);
    autoTimer = null;
    updateButtons();
  }

  syncSettings();
  answer.input.max = String(rows * cols);
  render();
}