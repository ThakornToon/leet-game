import {
  actionButton,
  comparePanel,
  createGameShell,
  element,
  labelledInput,
  randomInteger,
  settingsPanel,
  sidePanel,
  t,
} from "./shared.js";
import { applyStickyActionBar } from "./sticky-actions.js";

const AUTO_DELAY_MS = 900;

let matrix = [
  [0, 1, 0],
  [1, 1, 1],
  [0, 1, 0],
];
let target = 0;
let randomLimits = { rows: 4, cols: 4, target: 5 };
let steps = [];
let stepIndex = 0;
let autoTimer = null;
let rootEl = null;
let currentShell = null;

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomMatrix(rows, cols) {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => randomInt(-2, 2)),
  );
}

function seenEntries(map) {
  return Array.from(map, ([key, value]) => [key, value]);
}

function buildSteps(grid, targetValue) {
  const rows = grid.length;
  const cols = grid[0].length;
  const prefix = grid.map(row => {
    const values = [0];
    for (const value of row) values.push(values[values.length - 1] + value);
    return values;
  });
  const result = [{
    kind: "intro",
    title: t("เริ่มจาก prefix ของแต่ละแถว", "Start with each row's prefix"),
    body: t("เพิ่ม 0 หน้าทุกแถว แล้วสะสมค่าจากซ้ายไปขวา เพื่อหาผลรวมช่วงคอลัมน์ได้ทันที", "Start each row with 0 and accumulate left to right to get any column range sum."),
    math: "prefix[r][j] = matrix[r-1][j-1] + prefix[r][j-1]",
    rowPrefix: prefix,
  }];
  let total = 0;
  const matches = [];
  for (let c1 = 1; c1 <= cols; c1++) {
    for (let c2 = c1; c2 <= cols; c2++) {
      const rowSums = prefix.map(row => row[c2] - row[c1 - 1]);
      const left = c1 - 1, right = c2 - 1;
      result.push({
        kind: "band", left, right, colSum: rowSums, rowPrefix: prefix,
        title: t(`เลือกคอลัมน์ ${c1}–${c2}`, `Choose columns ${c1}–${c2}`),
        body: t("ใช้ prefix ของแต่ละแถวลบกัน เพื่อหาผลรวมเฉพาะช่วงคอลัมน์นี้", "Subtract each row's prefixes to sum the selected columns."),
        math: `rowSums = [${rowSums.join(", ")}]`,
        bandCount: 0, total,
      });
      const seen = new Map([[0, 1]]);
      const indices = new Map([[0, [0]]]);
      let sum = 0, bandCount = 0;
      const running = [0];
      for (let r = 1; r <= rows; r++) {
        const before = sum;
        sum += rowSums[r - 1];
        running.push(sum);
        const need = sum - targetValue;
        const added = seen.get(need) ?? 0;
        const newMatches = (indices.get(need) ?? []).map(start => ({
          top: start, bottom: r - 1, left, right, sum: targetValue,
        }));
        matches.push(...newMatches);
        const seenBefore = seenEntries(seen);
        seen.set(sum, (seen.get(sum) ?? 0) + 1);
        indices.set(sum, [...(indices.get(sum) ?? []), r]);
        bandCount += added;
        total += added;
        result.push({
          kind: "column", left, right, row: r - 1, colSum: rowSums,
          rowPrefix: prefix, prefixBefore: before, prefixAfter: sum,
          prefixes: [...running], need, added, seenBefore, newMatches, bandCount, total,
          title: t(`อ่านแถว ${r}: อัปเดต sum แล้วค้นหาใน map`, `Read row ${r}: update sum and look in map`),
          body: t(`ผลรวมแถวนี้ในช่วงที่เลือกคือ ${rowSums[r - 1]} เพิ่มเข้า sum แล้วหา sum − target ใน map พบ ${added} ครั้ง จากนั้นบันทึก sum ปัจจุบัน`, `Add this row's selected sum ${rowSums[r - 1]} to sum. Look up sum − target: ${added} earlier prefixes match. Then record the current sum.`),
          math: `${before} + (${rowSums[r - 1]}) = ${sum} · ${sum} − ${targetValue} = ${need} · map[${need}] = ${added} · count + ${added}`,
        });
      }
    }
  }
  result.push({
    kind: "done", total, matches,
    title: t("นับครบทุกช่วงคอลัมน์", "All column ranges counted"),
    body: t(`พบสี่เหลี่ยมที่ผลรวมเท่ากับ ${targetValue} ทั้งหมด ${total} กรอบ`, `Found ${total} rectangles with sum ${targetValue}.`),
    math: `count = ${total}`,
  });
  return result;
}

function paintMatrix(matrixEl, step) {
  const rows = matrix.length;
  const cols = matrix[0].length;
  const matchCells = new Set();

  const addMatchCells = (matches) => {
    for (const match of matches) {
      for (let r = match.top; r <= match.bottom; r++) {
        for (let c = match.left; c <= match.right; c++) matchCells.add(`${r},${c}`);
      }
    }
  };

  if (step.kind === "column") addMatchCells(step.newMatches);
  if (step.kind === "done") addMatchCells(step.matches);

  const fragment = document.createDocumentFragment();

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = element("div", "sw-cell", String(matrix[r][c]));
      cell.title = t(`แถว ${r}, คอลัมน์ ${c}`, `row ${r}, col ${c}`);

      if (step.kind !== "intro" && step.kind !== "done") {
        const inBand = c >= step.left && c <= step.right;
        if (!inBand) cell.classList.add("is-dim");
        if (inBand) cell.classList.add("is-in-band");
        if (step.kind === "column" && r === step.row && inBand) cell.classList.add("is-current-col");
      }

      if (matchCells.has(`${r},${c}`)) cell.classList.add("is-match-cell");
      fragment.append(cell);
    }
  }

  matrixEl.replaceChildren(fragment);
}

function renderColSum(shell, step) {
  shell.colSumEl.replaceChildren();

  if (step.kind === "intro") {
    step.rowPrefix.forEach((values, r) => {
      shell.colSumEl.append(element("div", "sw-prefix", `prefix[${r + 1}] = [${values.join(", ")}]`));
    });
    return;
  }
  if (step.kind === "done") {
    shell.colSumEl.append(
      element(
        "div",
        "sw-empty",
        step.kind === "done"
          ? t("นับครบทุกแถบแล้ว", "All row bands counted")
          : t("ยังไม่เลือกแถบ", "No row band selected yet"),
      ),
    );
    return;
  }

  step.colSum.forEach((value, c) => {
    const chip = element("div", "sw-col");
    chip.append(element("small", "", `r${c + 1}`), element("strong", "", String(value)));
    if (step.kind === "band") {
      const row = step.rowPrefix[c];
      chip.append(element("small", "", `${row[step.right + 1]} − ${row[step.left]} = ${value}`));
    }
    if (step.kind === "column" && step.row === c) chip.classList.add("is-current");
    shell.colSumEl.append(chip);
  });
}

function renderScan(shell, step) {
  shell.prefixEl.replaceChildren();
  shell.seenEl.replaceChildren();
  shell.matchesEl.replaceChildren();

  if (step.kind === "intro") {
    shell.prefixEl.append(element("span", "sw-empty", t("รอเริ่มนับ", "Waiting to start")));
    shell.seenEl.append(element("span", "sw-empty", t("ยังไม่มี map", "No map yet")));
    shell.decisionEl.textContent = t(
      "กดขั้นถัดไปเพื่อเลือกแถบแรก",
      "Press Next step to choose the first row band.",
    );
    shell.matchesEl.append(element("span", "sw-empty", t("ยังไม่พบกรอบ", "No rectangles yet")));
    return;
  }

  if (step.kind === "band") {
    shell.prefixEl.append(element("span", "sw-empty", t("เริ่มจาก prefix = 0", "Start at prefix = 0")));
    shell.seenEl.append(element("span", "sw-empty", t("seen = {0: 1}", "seen = {0: 1}")));
    shell.decisionEl.textContent = t(
      "เตรียมอ่านแถวทีละแถว",
      "Ready to read rows one by one.",
    );
    shell.matchesEl.append(element("span", "sw-empty", t("เริ่มค้นหาในแถบนี้", "Starting this band")));
    return;
  }

  if (step.kind === "column") {
    step.prefixes.forEach((value, index) => {
      const chip = element("span", "sw-prefix", String(value));
      if (index === step.prefixes.length - 1) chip.classList.add("is-current");
      shell.prefixEl.append(chip);
    });

    for (const [key, count] of step.seenBefore) {
      const chip = element("span", "sw-seen-chip", `${key}: ${count}`);
      if (key === step.need) chip.classList.add("is-need");
      shell.seenEl.append(chip);
    }

    shell.decisionEl.textContent = t(
      `${step.prefixAfter} − ${target} = ${step.need} → seen[${step.need}] = ${step.added} → +${step.added}`,
      `${step.prefixAfter} − ${target} = ${step.need} → seen[${step.need}] = ${step.added} → +${step.added}`,
    );

    if (step.newMatches.length === 0) {
      shell.matchesEl.append(element("span", "sw-empty", t("ไม่มีกรอบใหม่ในแถวนี้", "No new rectangles in this row")));
    } else {
      for (const match of step.newMatches) {
        shell.matchesEl.append(
          element("span", "sw-match-chip", `[${match.left}..${match.right}] = ${match.sum}`),
        );
      }
    }
    return;
  }

  shell.prefixEl.append(element("span", "sw-empty", t("เสร็จสิ้นการนับ", "Counting finished")));
  shell.seenEl.append(element("span", "sw-empty", t("สรุปผลลัพธ์", "Final result")));

  if (step.matches.length === 0) {
    shell.matchesEl.append(element("span", "sw-empty", t("ไม่มีกรอบที่ตรง", "No matching rectangles")));
  } else {
    const preview = step.matches.slice(0, 24);
    for (const match of preview) {
      shell.matchesEl.append(
        element("span", "sw-match-chip", `r${match.top}–${match.bottom} c${match.left}–${match.right}`),
      );
    }
    if (step.matches.length > preview.length) {
      shell.matchesEl.append(element("span", "sw-match-chip", `+${step.matches.length - preview.length}`));
    }
  }
}

function renderStats(shell, step) {
  if (step.kind === "intro") {
    shell.statBandValue.textContent = "—";
    shell.statTotalValue.textContent = "0";
  } else if (step.kind === "done") {
    shell.statBandValue.textContent = String(step.total);
    shell.statTotalValue.textContent = String(step.total);
  } else {
    shell.statBandValue.textContent = String(step.bandCount);
    shell.statTotalValue.textContent = String(step.total);
  }
  shell.statStepValue.textContent = `${stepIndex + 1}/${steps.length}`;
}

function renderStep(shell) {
  const step = steps[stepIndex];
  const progress = steps.length > 1 ? (stepIndex / (steps.length - 1)) * 100 : 0;

  shell.progressFill.style.width = `${progress}%`;
  shell.kicker.textContent = t(
    `ขั้นที่ ${stepIndex + 1} จาก ${steps.length}`,
    `Step ${stepIndex + 1} of ${steps.length}`,
  );
  shell.title.textContent = step.title;
  shell.body.textContent = step.body;
  shell.math.textContent = step.math;

  paintMatrix(shell.matrixEl, step);
  renderColSum(shell, step);
  renderScan(shell, step);
  renderStats(shell, step);

  if (step.kind === "intro") {
    shell.status.textContent = t(
      "กดขั้นถัดไปเพื่อเริ่มดูการนับ",
      "Press Next step to start counting.",
    );
  } else if (step.kind === "band") {
    shell.status.textContent = t(
      `เลือกคอลัมน์แล้ว กดขั้นถัดไปเพื่ออ่านแถวแรก`,
      `Column range selected. Press Next step to read the first row.`,
    );
  } else if (step.kind === "column") {
    shell.status.textContent = t(
      `กำลังอ่านแถว ${step.row + 1} ของช่วงคอลัมน์ ${step.left + 1}–${step.right + 1}`,
      `Reading row ${step.row + 1} for columns ${step.left + 1}–${step.right + 1}.`,
    );
  } else {
    shell.status.textContent = t(
      `เสร็จสิ้น: นับได้ ${step.total} กรอบ`,
      `Finished: found ${step.total} rectangles.`,
    );
  }

  if (step.kind === "done") {
    shell.feedback.hidden = false;
    shell.feedback.dataset.kind = "success";
    shell.feedback.textContent = t(
      `นับได้ ${step.total} กรอบที่ผลรวมเท่า ${target}`,
      `Found ${step.total} submatrices with sum ${target}.`,
    );
  } else {
    shell.feedback.hidden = true;
    delete shell.feedback.dataset.kind;
  }

  shell.prevBtn.disabled = stepIndex === 0;
  shell.nextBtn.disabled = stepIndex === steps.length - 1;
  shell.resultBtn.disabled = stepIndex === steps.length - 1;
  shell.autoBtn.disabled = stepIndex === steps.length - 1;
  shell.autoBtn.textContent = autoTimer ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
}

function buildShell(root) {
  const shell = createGameShell(root, {
    title: t("Number of Submatrices That Sum to Target", "Number of Submatrices That Sum to Target"),
    description: t(
      "สร้าง prefix ของแต่ละแถว เลือกคู่คอลัมน์ แล้วสะสมผลรวมลงมาทีละแถวเพื่อค้นหาใน map",
      "Build row prefixes, choose a column pair, then accumulate row sums and look up the needed prefix in the map.",
    ),
  });
  root.classList.add("sw-app");

  const board = shell.board;
  const topGrid = element("div", "sw-top-grid");

  const problemCard = element("section", "sw-card");
  const problemHead = element("div", "sw-card-head");
  problemHead.append(
    element("p", "section-label", t("ข้อมูลโจทย์", "Problem")),
    element("h3", "", t("เมทริกซ์และเป้าหมาย", "Matrix and target")),
  );
  const metaRow = element("div", "sw-meta-row");
  metaRow.append(
    element("span", "sw-chip", `${matrix.length} × ${matrix[0].length}`),
    element("span", "sw-chip sw-chip-target", `target = ${target}`),
  );
  const matrixWrap = element("div", "sw-matrix-wrap");
  const matrixEl = element("div", "sw-matrix");
  matrixEl.style.setProperty("--cols", String(matrix[0].length));
  matrixWrap.append(matrixEl);
  const matrixCaption = element(
    "p",
    "sw-caption",
    t("แต่ละช่องคือค่าในเมทริกซ์", "Each cell is a value in the matrix"),
  );
  const legend = element("div", "sw-legend");
  const legendBand = element("span");
  legendBand.append(element("span", "sw-dot is-band"), document.createTextNode(t("ช่วงที่เลือก", "Selected columns")));
  const legendCurrent = element("span");
  legendCurrent.append(element("span", "sw-dot is-current"), document.createTextNode(t("แถวปัจจุบัน", "Current row")));
  const legendMatch = element("span");
  legendMatch.append(element("span", "sw-dot is-match"), document.createTextNode(t("ช่องในกรอบที่ตรงเป้า", "Cell in a matching rectangle")));
  legend.replaceChildren(legendBand, legendCurrent, legendMatch);
  problemCard.append(problemHead, metaRow, matrixWrap, matrixCaption, legend);

  const narrationCard = element("section", "sw-card sw-narration-card");
  const progress = element("div", "sw-progress");
  const progressFill = element("span");
  progress.append(progressFill);
  const kicker = element("p", "sw-kicker");
  const stepTitle = element("h3");
  const body = element("p", "sw-step-body");
  const math = element("p", "sw-math");
  narrationCard.append(progress, kicker, stepTitle, body, math);
  topGrid.append(problemCard, narrationCard);

  const bottomGrid = element("div", "sw-bottom-grid");

  const compressCard = element("section", "sw-card");
  const compressHead = element("div", "sw-card-head");
  compressHead.append(
    element("p", "section-label", t("ขั้นที่ 1", "Step 1")),
    element("h3", "", t("prefix และผลรวมช่วงคอลัมน์", "Row prefixes and column range sums")),
  );
  const compressFormula = element(
    "p",
    "sw-math",
    t("rowSum[r] = prefix[r][c2] − prefix[r][c1−1]", "rowSum[r] = prefix[r][c2] − prefix[r][c1−1]"),
  );
  const colSumEl = element("div", "sw-colsum");
  const compressNote = element(
    "p",
    "sw-caption",
    t("ผลรวมของแต่ละแถวในช่วงคอลัมน์ที่เลือก", "Each row’s sum within the selected columns"),
  );
  compressCard.append(compressHead, compressFormula, colSumEl, compressNote);

  const scanCard = element("section", "sw-card");
  const scanHead = element("div", "sw-card-head");
  scanHead.append(
    element("p", "section-label", t("ขั้นที่ 2", "Step 2")),
    element("h3", "", t("สะสม sum และค้นหาใน map", "Accumulate sum and look up in map")),
  );
  const prefixLabel = element("p", "sw-sublabel", t("sum สะสมแต่ละแถว", "sum สะสมแต่ละแถว"));
  const prefixEl = element("div", "sw-prefix-row");
  const seenLabel = element("p", "sw-sublabel", t("map ก่อนอัปเดต", "map before update"));
  const seenEl = element("div", "sw-seen");
  const decisionEl = element("p", "sw-decision");
  const matchesLabel = element("p", "sw-sublabel", t("กรอบที่พบในขั้นนี้", "Rectangles found in this step"));
  const matchesEl = element("div", "sw-match-list");
  scanCard.append(
    scanHead,
    prefixLabel,
    prefixEl,
    seenLabel,
    seenEl,
    decisionEl,
    matchesLabel,
    matchesEl,
  );

  bottomGrid.append(compressCard, scanCard);
  board.append(topGrid, bottomGrid);

  const stats = element("div", "sw-stats");
  const statBand = element("div", "sw-stat");
  const statTotal = element("div", "sw-stat");
  const statStep = element("div", "sw-stat");
  const statBandValue = element("strong", "", "—");
  const statTotalValue = element("strong", "", "0");
  const statStepValue = element("strong", "", "1/1");
  statBand.append(element("span", "", t("ในแถบนี้", "In this band")), statBandValue);
  statTotal.append(element("span", "", t("ทั้งหมด", "Total")), statTotalValue);
  statStep.append(element("span", "", t("ขั้นปัจจุบัน", "Current step")), statStepValue);
  stats.append(statBand, statTotal, statStep);
  board.append(stats);

  const approach = sidePanel(
    shell.sidebar,
    t("วิธีแก้", "Approach"),
    t("สามขั้นหลัก", "Three main steps"),
    t(
      "สร้าง prefix รายแถว เลือก c1 และ c2 แล้วไล่แถวเพื่อสะสม sum และค้นหา sum − target ใน map",
      "Build row prefixes, choose c1 and c2, then scan rows to accumulate sum and look up sum − target in the map.",
    ),
  );
  const list = element("ol");
  list.append(
    element("li", "", t("สร้าง prefix จากซ้ายไปขวาของแต่ละแถว", "Build each row’s prefix from left to right")),
    element("li", "", t("เลือก c1 และ c2 แล้วลบ prefix เพื่อหาผลรวมแต่ละแถว", "Choose c1 and c2 and subtract prefixes for each row")),
    element("li", "", t("ใช้ sum สะสมแต่ละแถว + map นับ subarray ที่ผลรวม = target", "Use sum สะสมแต่ละแถวs + a map to count subarrays with sum = target")),
  );
  approach.append(list);

  const why = sidePanel(
    shell.sidebar,
    t("เหตุผล", "Why it works"),
    t("ทุกสี่เหลี่ยมถูกนับหนึ่งครั้ง", "Every rectangle is counted once"),
    t(
      "แต่ละกรอบมีขอบซ้ายและขวาชุดเดียว เมื่อเลือกขอบแล้ว ผลต่างของ sum สะสมสองตำแหน่งคือผลรวมของกรอบ",
      "Each rectangle has one left and right edge. The difference between two running sums gives its sum.",
    ),
  );
  why.append(
    element(
      "p",
      "sw-math",
      t("sum − previousSum = target → previousSum = sum − target", "sum − previousSum = target → previousSum = sum − target"),
    ),
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่า", "Settings"),
    t("ขนาดและเป้าหมาย", "Size and target"),
  );

  function settingField(labelText, min, max, value) {
    const field = labelledInput(labelText, { type: "number", value, min, max, step: 1 });
    return field;
  }

  const rowsField = settingField(t("เพดานจำนวนแถว", "Maximum rows"), 2, 4, randomLimits.rows);
  const colsField = settingField(t("เพดานจำนวนคอลัมน์", "Maximum columns"), 2, 4, randomLimits.cols);
  const targetField = settingField(t("เพดานค่าสัมบูรณ์ของ target", "Maximum absolute target"), 0, 1000, randomLimits.target);
  const hint = element(
    "p",
    "module-side-description setting-range",
    t(
      "สุ่มจำนวนแถวและคอลัมน์ตั้งแต่ 2 ถึงเพดาน และ target ตั้งแต่ −เพดานถึง +เพดาน",
      "Randomize rows and columns from 2 to their limits, and target from −limit to +limit.",
    ),
  );
  const applySettingsBtn = actionButton(
    t("ใช้เพดานและสุ่มใหม่", "Apply limits and randomize"),
    () => applySettings(shell),
    "button-outline",
  );
  settings.append(rowsField.label, colsField.label, targetField.label, hint, applySettingsBtn);

  const complexity = comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("ทำไมเร็วขึ้น", "Why it is faster"),
    t(
      "วิธีนี้ลดการคำนวณผลซ้ำโดยเปลี่ยน 2D เป็นหลายชุด 1D",
      "This approach avoids repeated sums by turning the 2D problem into several 1D counts.",
    ),
    [
      [t("brute force", "brute force"), t("O(m²n² · area)", "O(m²n² · area)"), t("ลูปทุกสี่เหลี่ยมแล้วคำนวณผลรวม", "Loop every rectangle and sum it")],
      [t("วิธีนี้", "this approach"), t("O(n²m)", "O(n²m)"), t("วนคู่คอลัมน์แล้วไล่แถว", "Loop column pairs and scan rows")],
      [t("พื้นที่", "space"), t("O(mn)", "O(mn)"), t("prefix รายแถวและ map ขนาด O(m)", "Row prefixes and a map of size O(m)")],
    ],
  );

  const prevBtn = actionButton(t("ขั้นก่อนหน้า", "Previous step"), () => {
    stopAuto();
    goTo(stepIndex - 1);
  }, "button-outline");
  const nextBtn = actionButton(t("ขั้นถัดไป", "Next step"), () => {
    stopAuto();
    goTo(stepIndex + 1);
  }, "button-primary");
  const autoBtn = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultBtn = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), () => {
    stopAuto();
    goTo(steps.length - 1);
  }, "button-outline");
  const restartBtn = actionButton(t("เริ่มใหม่", "Restart"), () => {
    stopAuto();
    stepIndex = 0;
    render();
  }, "button-outline");
  const randomBtn = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), () => {
    stopAuto();
    randomize();
  }, "button-outline");

  shell.actions.append(prevBtn, nextBtn, autoBtn, resultBtn, restartBtn, randomBtn);

  return {
    ...shell,
    matrixEl,
    colSumEl,
    prefixEl,
    seenEl,
    decisionEl,
    matchesEl,
    progressFill,
    kicker,
    title: stepTitle,
    body,
    math,
    statBandValue,
    statTotalValue,
    statStepValue,
    prevBtn,
    nextBtn,
    autoBtn,
    resultBtn,
    restartBtn,
    randomBtn,
    rowsInput: rowsField.input,
    colsInput: colsField.input,
    targetInput: targetField.input,
    applySettingsBtn,
  };
}

function stopAuto() {
  if (autoTimer) {
    clearInterval(autoTimer);
    autoTimer = null;
  }
}

function goTo(index) {
  stepIndex = Math.max(0, Math.min(steps.length - 1, index));
  render();
}

function advance() {
  if (stepIndex < steps.length - 1) {
    stepIndex++;
  }
  if (stepIndex === steps.length - 1) stopAuto();
  render();
}

function toggleAuto() {
  if (autoTimer) {
    stopAuto();
    render();
    return;
  }

  if (stepIndex >= steps.length - 1) return;

  autoTimer = setInterval(() => {
    advance();
    if (stepIndex >= steps.length - 1) stopAuto();
  }, AUTO_DELAY_MS);

  render();
}

function randomize() {
  const rows = randomInt(2, randomLimits.rows);
  const cols = randomInt(2, randomLimits.cols);
  matrix = randomMatrix(rows, cols);
  target = randomInt(-randomLimits.target, randomLimits.target);
  steps = buildSteps(matrix, target);
  stepIndex = 0;
  refreshShell();
}

function applySettings(shell) {
  const rows = Number(shell.rowsInput.value);
  const cols = Number(shell.colsInput.value);
  const nextTarget = Number(shell.targetInput.value);

  if (!Number.isInteger(rows) || rows < 2 || rows > 4) {
    shell.status.textContent = t("แถวต้องเป็นจำนวนเต็ม 2–4", "Rows must be a whole number from 2 to 4.");
    return;
  }
  if (!Number.isInteger(cols) || cols < 2 || cols > 4) {
    shell.status.textContent = t("คอลัมน์ต้องเป็นจำนวนเต็ม 2–4", "Columns must be a whole number from 2 to 4.");
    return;
  }
  if (!Number.isInteger(nextTarget) || nextTarget < 0 || nextTarget > 1000 || shell.targetInput.value === "") {
    shell.status.textContent = t("เพดาน target ต้องเป็นจำนวนเต็ม 0–1000", "Target limit must be an integer from 0 to 1000.");
    return;
  }

  stopAuto();

  randomLimits = { rows, cols, target: nextTarget };
  randomize();
}

function render() {
  renderStep(currentShell);
}

function refreshShell() {
  const wasMounted = Boolean(currentShell);
  currentShell = buildShell(rootEl);
  if (wasMounted) applyStickyActionBar(rootEl, 1074);
  render();
}

export function mount(root) {
  stopAuto();
  currentShell = null;
  stepIndex = 0;
  rootEl = root;
  steps = buildSteps(matrix, target);
  refreshShell();
}
