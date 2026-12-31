import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  setStatus,
  settingsPanel,
  sidePanel,
  t,
} from "./shared.js?v=230";
import { applyStickyActionBar } from "./sticky-actions.js?v=16";
import {
  DEFAULT_PROBLEM,
  LIMITS,
  buildSteps,
  generateProblem,
  ringIndexOf,
} from "./cyclic-grid-core.js?v=1";

const AUTO_DELAY_MS = 900;

function para(th, en) {
  return element("p", "", t(th, en));
}

function chip(values, cells, options = {}) {
  const { highlight = -1, badgeLabel = "" } = options;
  const wrap = element("div", "cg-chips");
  values.forEach((value, index) => {
    const item = element("div", "cg-chip");
    if (index === highlight) item.classList.add("is-highlight");
    const indexLabel = element("span", "cg-chip-index", `i=${index}`);
    const valueLabel = element("span", "cg-chip-value", String(value));
    const positionLabel = element("span", "cg-chip-pos", `(${cells[index].r + 1}, ${cells[index].c + 1})`);
    item.append(indexLabel, valueLabel, positionLabel);
    if (badgeLabel && index === highlight) {
      item.append(element("span", "cg-chip-badge", badgeLabel));
    }
    wrap.append(item);
  });
  return wrap;
}

function ringList(rings, options = {}) {
  const { answerCell = null } = options;
  const list = element("ol", "cg-ring-list");
  rings.forEach((ring) => {
    const item = element("li", "cg-ring-item");
    if (answerCell && answerCell.ringIndex === ring.index) item.classList.add("is-answer-ring");
    const dot = element("span", `cg-ring-dot is-ring-${ring.index}`);
    const copy = element("div", "cg-ring-copy");
    copy.append(
      element("strong", "", t(`วงที่ ${ring.number}`, `Ring ${ring.number}`)),
      element(
        "span",
        "",
        t(
          `${ring.width}×${ring.height} · n = ${ring.length} · shift = ${ring.shift}`,
          `${ring.width}×${ring.height} · n = ${ring.length} · shift = ${ring.shift}`,
        ),
      ),
    );
    item.append(dot, copy);
    list.append(item);
  });
  return list;
}

function legendItem(label, className) {
  const item = element("div", "cg-legend-item");
  item.append(element("span", `cg-key-swatch ${className}`));
  item.append(element("span", "", label));
  return item;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Cyclically Rotating a Grid", "Cyclically Rotating a Grid"),
    description: t(
      "เมทริกซ์ขนาด m×n (ทั้งสองอันเลขคู่) ถูกแบ่งเป็นวงซ้อนกัน แต่ละวงหมุน k ตำแหน่งในทิศตรงข้ามเข็มนาฬิกา เกมนี้แสดงการดึงวง เลื่อนค่า และเขียนค่ากล้างทีละวง เพื่อคืนเมทริกซ์หลังหมุน k",
      "An m×n matrix with even dimensions is split into concentric rings. Each ring rotates k positions counterclockwise. This game shows ring extraction, the value shift, and writing the result back one ring at a time to return the matrix after k rotations.",
    ),
  });

  document.body.classList.add("game-1914");

  let problem = { ...DEFAULT_PROBLEM, grid: DEFAULT_PROBLEM.grid.map((row) => [...row]) };
  let built = buildSteps(problem);
  let stepIndex = 0;
  let autoTimer = null;
  let autoPlaying = false;
  let maxRows = LIMITS.maxRows;
  let maxCols = LIMITS.maxCols;
  let maxK = LIMITS.maxK;

  const layout = element("div", "cg-layout");
  const gridPanel = element("section", "cg-panel cg-grid-panel");
  const gridHead = element("div", "cg-grid-head");
  const gridTitle = element("h3", "cg-grid-title", t("เมทริกซ์", "Matrix"));
  const gridHint = element("p", "cg-grid-hint", "");
  const legend = element("div", "cg-legend");
  const gridScroll = element("div", "cg-grid-scroll");
  const grid = element("div", "cg-grid");
  gridScroll.append(grid);
  gridHead.append(gridTitle, gridHint);
  gridPanel.append(gridHead, legend, gridScroll);

  const lanePanel = element("section", "cg-panel cg-lane-panel");
  const laneHead = element("div", "cg-lane-head");
  const laneTitle = element("h3", "cg-lane-title", "");
  const laneMeta = element("p", "cg-lane-meta", "");
  const laneBody = element("div", "cg-lane-body");
  laneHead.append(laneTitle, laneMeta);
  lanePanel.append(laneHead, laneBody);

  const stepCard = element("section", "cg-panel cg-step-card");
  const stepKicker = element("p", "cg-kicker", "");
  const stepTitle = element("h3", "cg-step-title", "");
  const stepBody = element("div", "cg-step-body", "");
  const stepMath = element("div", "cg-step-math", "");
  const stepIdeas = element("ol", "cg-ideas", "");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath, stepIdeas);

  layout.append(gridPanel);
  gridPanel.append(lanePanel);
  shell.board.append(layout);

  const legendItems = element("div", "cg-ring-legend");
  legend.appendChild(legendItems);
  const legendKey = element("div", "cg-legend-key");
  legendKey.append(
    legendItem(t("วงปัจจุบัน", "Current ring"), "is-key-current"),
    legendItem(t("วงที่ทำเสร็จ", "Done ring"), "is-key-done"),
  );
  legend.append(legendKey);

  const howPanel = sidePanel(
    shell.sidebar,
    t("วิธีคิด", "How it works"),
    t("หมุนทีละวง ไม่ใช่ทั้งเมทริกซ์", "Rotate ring by ring, not the whole matrix"),
    t(
      "วงแต่ละวงมีความยาวต่างกัน ค่าในตำแหน่ง j ของวงไปอยู่ตำแหน่ง (j − shift + n) mod n หลังหมุน แล้วเขียนค่ากลับช่องเดิม ใช้ k mod ความยาววงเป็น shift จริง",
      "Each ring has a different length. A value at position j moves to (j − shift + n) mod n, then is written back to the same cell. The real shift is k mod the ring length.",
    ),
  );
  howPanel.append(stepCard);

  const compactQuery = window.matchMedia("(max-width: 1100px)");
  function placeStepCard() {
    if (compactQuery.matches) gridPanel.appendChild(stepCard);
    else howPanel.appendChild(stepCard);
  }
  placeStepCard();
  window.addEventListener("resize", placeStepCard);
  compactQuery.addEventListener("change", placeStepCard);

  const settings = settingsPanel(shell.sidebar, t("ตั้งค่าการสุ่ม", "Randomization"), t("ขอบเขตโจทย์", "Problem bounds"));
  const rowsField = element("label", "module-field");
  rowsField.append(
    element("span", "", t("แถวสูงสุด (เลขคู่ 2–6)", "Maximum rows (even, 2–6)")),
    (() => {
      const input = element("input", "module-input");
      input.type = "number";
      input.min = "2";
      input.max = "6";
      input.step = "2";
      input.value = String(maxRows);
      input.dataset.cgField = "rows";
      return input;
    })(),
  );
  const colsField = element("label", "module-field");
  colsField.append(
    element("span", "", t("คอลัมน์สูงสุด (เลขคู่ 2–6)", "Maximum columns (even, 2–6)")),
    (() => {
      const input = element("input", "module-input");
      input.type = "number";
      input.min = "2";
      input.max = "6";
      input.step = "2";
      input.value = String(maxCols);
      input.dataset.cgField = "cols";
      return input;
    })(),
  );
  const kField = element("label", "module-field");
  kField.append(
    element("span", "", t("k สูงสุด (0–8)", "Maximum k (0–8)")),
    (() => {
      const input = element("input", "module-input");
      input.type = "number";
      input.min = "0";
      input.max = "8";
      input.step = "1";
      input.value = String(maxK);
      input.dataset.cgField = "k";
      return input;
    })(),
  );
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "ค่าเหลือเป็นขอบเขตบนของการสุ่ม และแถว/คอลัมน์ต้องเป็นเลขคู่ โจทย์จริงอาจเล็กกว่าค่าสูงสุด กดใช้ค่าเพื่อสร้างโจทย์ใหม่",
      "These are upper bounds for the random problem; rows and columns must be even. The actual problem may be smaller than the maximum. Press apply to create a new problem.",
    ),
  );
  const applyButton = actionButton(
    t("ใช้ค่าและสุ่มใหม่", "Apply and randomize"),
    () => {
      const inputs = [rowsField.querySelector("input"), colsField.querySelector("input"), kField.querySelector("input")];
      const ranges = [
        [LIMITS.minRows, LIMITS.maxRows],
        [LIMITS.minCols, LIMITS.maxCols],
        [LIMITS.minK, LIMITS.maxK],
      ];
      let valid = true;
      inputs.forEach((input, index) => {
        const [min, max] = ranges[index];
        const value = input.valueAsNumber;
        const ok =
          Number.isInteger(value) && value >= min && value <= max &&
          (index < 2 ? value % 2 === 0 : true);
        input.setCustomValidity(
          ok
            ? ""
            : t(
                index < 2
                  ? `ใส่เลขคู่ตั้งแต่ ${min} ถึง ${max}`
                  : `ใส่จำนวนเต็มตั้งแต่ ${min} ถึง ${max}`,
                index < 2
                  ? `Enter an even whole number from ${min} to ${max}.`
                  : `Enter a whole number from ${min} to ${max}.`,
              ),
        );
        if (!ok) valid = false;
      });
      if (!valid) {
        setStatus(
          shell,
          t(
            "ตั้งค่าไม่ถูกต้อง: แถว/คอลัมน์ต้องเป็นเลขคู่ 2–6 และ k ต้องเป็น 0–8",
            "Invalid settings: rows/columns must be even numbers from 2 to 6, and k must be 0–8.",
          ),
          "error",
        );
        return;
      }
      if (!inputs.every((input) => input.reportValidity())) return;
      maxRows = inputs[0].valueAsNumber;
      maxCols = inputs[1].valueAsNumber;
      maxK = inputs[2].valueAsNumber;
      randomize();
      setStatus(
        shell,
        t(
          `ตั้งค่าใหม่และสร้างโจทย์ ${built.rows}×${built.cols} · k = ${built.k}`,
          `Settings applied: new problem ${built.rows}×${built.cols} · k = ${built.k}`,
        ),
        "success",
      );
    },
    "button-outline",
  );
  settings.append(rowsField, colsField, kField, settingsHint, applyButton);

  const previousButton = actionButton(
    t("ขั้นก่อนหน้า", "Previous step"),
    () => {
      stopAuto();
      goTo(stepIndex - 1);
    },
    "button-outline",
  );
  const nextButton = actionButton(
    t("ขั้นถัดไป", "Next step"),
    () => {
      stopAuto();
      goTo(stepIndex + 1);
    },
    "button-primary",
  );
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const jumpButton = actionButton(
    t("ไปที่ผลลัพธ์", "Jump to result"),
    () => {
      stopAuto();
      showFinalMatrix();
    },
    "button-outline",
  );
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), () => {
    stopAuto();
    restart();
  }, "button-outline");
  const randomButton = actionButton(
    t("สุ่มพารามิเตอร์", "Randomize parameters"),
    () => randomize(),
    "button-outline",
  );
  previousButton.dataset.action = "previous";
  nextButton.dataset.action = "next";
  autoButton.dataset.action = "auto";
  jumpButton.dataset.action = "result";
  restartButton.dataset.action = "restart";
  randomButton.dataset.action = "randomize";
  shell.actions.append(previousButton, nextButton, autoButton, jumpButton, restartButton, randomButton);
  applyStickyActionBar(root, 1914);

  function showFinalMatrix() {
    stopAuto();
    const finalStep = built.steps[built.steps.length - 1];
    const finalGrid = finalStep.grid;
    const overlay = element("div", "cg-final-overlay");
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    const panel = element("div", "cg-final-panel");
    const head = element("div", "cg-final-head");
    head.append(
      element("h2", "", t("เมทริกซ์หลังหมุน", "Final matrix")),
      element("span", "cg-final-k", t(`k = ${built.k}`, `k = ${built.k}`)),
    );
    const gridEl = element("div", "cg-final-grid");
    gridEl.style.setProperty("--cols", String(built.cols));
    gridEl.append(element("div", "cg-final-corner"));
    for (let c = 0; c < built.cols; c++) gridEl.append(element("div", "cg-final-col", `C${c + 1}`));
    for (let r = 0; r < built.rows; r++) {
      gridEl.append(element("div", "cg-final-row", `R${r + 1}`));
      for (let c = 0; c < built.cols; c++) {
        gridEl.append(element("div", "cg-final-cell", String(finalGrid[r][c])));
      }
    }
    const note = element(
      "p",
      "cg-final-note",
      t("เมทริกซ์นี้คือผลลัพธ์หลังหมุนครบทุกวง", "This is the matrix after every ring has been rotated."),
    );
    const close = actionButton(t("ปิด", "Close"), () => closeFinal(), "button-primary");
    panel.append(head, gridEl, note, close);
    overlay.append(panel);
    document.body.append(overlay);

    function closeFinal() {
      overlay.remove();
      document.removeEventListener("keydown", onEsc);
    }
    function onEsc(event) {
      if (event.key === "Escape") closeFinal();
    }
    document.addEventListener("keydown", onEsc);
    overlay.addEventListener("click", (event) => {
      if (event.target === overlay) closeFinal();
    });
    close.focus();
  }

  function goTo(index) {
    stepIndex = Math.max(0, Math.min(built.steps.length - 1, index));
    render();
  }

  function restart() {
    stepIndex = 0;
    clearFeedback(shell);
    render();
  }

  function randomize() {
    stopAuto();
    problem = generateProblem({ maxRows, maxCols, maxK });
    built = buildSteps(problem);
    stepIndex = 0;
    clearFeedback(shell);
    render();
    setStatus(
      shell,
      t(
        `สร้างโจทย์ใหม่ ${built.rows}×${built.cols} · k = ${built.k}`,
        `New problem ${built.rows}×${built.cols} · k = ${built.k}`,
      ),
      "info",
    );
  }

  function stopAuto() {
    if (autoTimer) clearInterval(autoTimer);
    autoTimer = null;
    autoPlaying = false;
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
    delete autoButton.dataset.active;
  }

  function toggleAuto() {
    if (autoTimer) {
      stopAuto();
      render();
      return;
    }
    if (stepIndex === built.steps.length - 1) {
      stepIndex = 0;
      render();
    }
    autoPlaying = true;
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    autoButton.dataset.active = "true";
    autoTimer = setInterval(() => {
      if (stepIndex >= built.steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      render();
      if (stepIndex === built.steps.length - 1) {
        stopAuto();
        render();
        return;
      }
    }, AUTO_DELAY_MS);
    render();
  }

  function ringStates(step) {
    if (step.type === "intro") return { current: -1, doneThrough: -1 };
    if (step.type === "apply" || step.type === "done") {
      return { current: -1, doneThrough: step.type === "done" ? built.ringCount - 1 : step.ring.index };
    }
    return { current: step.ring.index, doneThrough: step.ring.index - 1 };
  }

  function renderGrid(step) {
    const { rows, cols } = built;
    const { current, doneThrough } = ringStates(step);
    const fragment = document.createDocumentFragment();
    fragment.append(element("div", "cg-corner", "×"));

    for (let col = 0; col < cols; col += 1) {
      fragment.append(element("div", "cg-col-head", `C${col + 1}`));
    }

    for (let row = 0; row < rows; row += 1) {
      fragment.append(element("div", "cg-row-head", `R${row + 1}`));
      for (let col = 0; col < cols; col += 1) {
        const ring = ringIndexOf(rows, cols, row, col);
        let classes = "cg-cell";
        if (ring <= doneThrough) classes += " is-done-ring";
        else if (ring === current) classes += " is-current-ring";
        else classes += " is-future-ring";
        classes += ` is-ring-${ring}`;
        const value = step.grid[row][col];
        const cell = element("div", classes, String(value));
        cell.setAttribute("role", "img");
        cell.setAttribute(
          "aria-label",
          t(
            `แถว ${row + 1} คอลัมน์ ${col + 1} ค่า ${value} วงที่ ${ring + 1}`,
            `Row ${row + 1}, column ${col + 1}, value ${value}, ring ${ring + 1}`,
          ),
        );
        fragment.append(cell);
      }
    }

    grid.style.setProperty("--cg-cols", String(cols));
    grid.style.setProperty("--cg-rows", String(rows));
    grid.replaceChildren(fragment);

    legendItems.replaceChildren(
      ...built.rings.map((ring) => {
        const item = element("div", "cg-ring-legend-item");
        if (ring.index === current) item.classList.add("is-current");
        if (ring.index <= doneThrough) item.classList.add("is-done");
        item.append(
          element("span", `cg-ring-dot is-ring-${ring.index}`),
          element(
            "span",
            "",
            t(
              `วงที่ ${ring.number} · ${ring.width}×${ring.height} · n = ${ring.length} · shift = ${ring.shift}`,
              `Ring ${ring.number} · ${ring.width}×${ring.height} · n = ${ring.length} · shift = ${ring.shift}`,
            ),
          ),
        );
        return item;
      }),
    );
  }

  function renderLane(step) {
    const { rows, cols } = built;
    if (step.type === "intro") {
      laneTitle.textContent = t("วงในเมทริกซ์", "Rings in the matrix");
      laneMeta.textContent = t(
        `${built.ringCount} วง · k = ${built.k} · แต่ละวงหมุนแยกกัน`,
        `${built.ringCount} rings · k = ${built.k} · each ring rotates independently`,
      );
      laneBody.replaceChildren(ringList(built.rings));
      return;
    }

    if (step.type === "done") {
      laneTitle.textContent = t("สรุปวงและเมทริกซ์หลังหมุน", "Ring summary and final matrix");
      laneMeta.textContent = t(
        `k = ${built.k} · เมทริกซ์หลังหมุน k = ${built.k}`,
        `k = ${built.k} · matrix after k = ${built.k} rotations`,
      );
      const summary = element("div", "cg-lane-summary");
      summary.append(ringList(built.rings));
      summary.append(
        element(
          "p",
          "cg-lane-note",
          t("เมทริกซ์สุดท้ายอยู่ในกระดาน; กด 'ไปที่ผลลัพธ์' เพื่อดูแบบ plain", "The final matrix is in the grid; use 'Jump to result' to view it plainly."),
        ),
      );
      laneBody.replaceChildren(summary);
      return;
    }

    const ring = step.ring;
    if (step.type === "extract") {
      laneTitle.textContent = t(`วงที่ ${ring.number}: รายการ`, `Ring ${ring.number}: sequence`);
      laneMeta.textContent = t(
        `n = ${ring.length} · shift = ${ring.shift} · k = ${built.k}`,
        `n = ${ring.length} · shift = ${ring.shift} · k = ${built.k}`,
      );
      laneBody.replaceChildren(
        chip(ring.values, ring.cells, { highlight: -1 }),
        element(
          "p",
          "cg-lane-note",
          t(
            "อ่านจากมุมบนซ้ายของวงไปทางขวา ลง ล่าง แล้วขึ้นฝั่งซ้าย ดัชนี 0 ถึง n−1 · lane แสดงรายละเอียดของวง ไม่ใช่ค่ากระดาน",
            "Read from the ring's top-left corner right, down, left, then up the left side. Indices run from 0 to n−1. The lane shows the ring's details, not the board values.",
          ),
        ),
      );
      return;
    }

    if (step.type === "rotate") {
      laneTitle.textContent = t(`วงที่ ${ring.number}: ก่อนและหลัง`, `Ring ${ring.number}: before and after`);
      laneMeta.textContent = t(
        ring.shift === 0
          ? "shift = 0 · ค่าทุกตัวอยู่ตำแหน่งเดิม"
          : `shift = ${ring.shift} · เลื่อนค่า ${ring.shift} ตำแหน่ง`,
        ring.shift === 0
          ? "shift = 0 · every value stays in place"
          : `shift = ${ring.shift} · shift by ${ring.shift} positions`,
      );
      const columns = element("div", "cg-lane-columns");
      const beforeColumn = element("div", "cg-lane-column");
      beforeColumn.append(element("p", "cg-lane-caption", t("ก่อน", "Before")));
      beforeColumn.append(
        chip(ring.values, ring.cells, {
          highlight: ring.shift,
          badge: "old",
          badgeLabel: t("ค่าเก่า", "old value"),
        }),
      );
      const afterColumn = element("div", "cg-lane-column");
      afterColumn.append(element("p", "cg-lane-caption", t("หลัง", "After")));
      afterColumn.append(
        chip(ring.rotated, ring.cells, {
          highlight: 0,
          badge: "new",
          badgeLabel: t("ค่าใหม่", "new value"),
        }),
      );
      columns.append(beforeColumn, afterColumn);
      laneBody.replaceChildren(
        columns,
        element(
          "p",
          "cg-lane-note",
          ring.shift === 0
            ? t("เพราะ shift = 0 ลำดับก่อนและหลังเหมือนกัน · lane แสดงลำดับของวง ไม่ใช่ค่ากระดาน", "Because shift is 0, the before and after sequences are identical. The lane shows the ring sequence, not the board values.")
            : t(`ค่าที่ตำแหน่ง ${ring.shift} ของวงเก้าไปอยู่ตำแหน่ง 0 ของวงใหม่ · lane แสดงลำดับของวง ไม่ใช่ค่ากระดาน`, `The value at position ${ring.shift} of the old ring lands at position 0 of the new ring. The lane shows the ring sequence, not the board values.`),
        ),
      );
      return;
    }

    laneTitle.textContent = t(`วงที่ ${ring.number}: เขียนค่าแล้ว`, `Ring ${ring.number}: applied`);
    laneMeta.textContent = t(
      `อัปเดต ${step.updated} ช่อง · k = ${built.k}`,
      `${step.updated} cells updated · k = ${built.k}`,
    );
    laneBody.replaceChildren(
      chip(ring.rotated, ring.cells, { highlight: -1 }),
      element(
        "p",
        "cg-lane-note",
        t(
          "ค่าใหม่ถูกเขียนลงช่องเดิมในลำดับเดียวกัน วงอื่นไม่เปลี่ยน",
          "The new values are written back to the same cells in the same order; other rings are unchanged.",
        ),
      ),
    );
  }

  function renderStepCard(step) {
    stepCard.dataset.kind = step.type;
    const label = stepLabel(step);
    stepKicker.textContent = t(
      `ขั้น ${stepIndex + 1} / ${built.totalSteps} · ${label.th}`,
      `Step ${stepIndex + 1} / ${built.totalSteps} · ${label.en}`,
    );

    if (step.type === "intro") {
      stepTitle.textContent = t("ทำความเข้าใจการหมุนวง", "Understand the ring rotation");
      const ringShapeTh = built.ringCount === 1
        ? "วงที่ 1 เป็นทั้งวงนอกและวงสุดท้าย"
        : `วงที่ 1 เป็นขอบนอก วงที่ ${built.ringCount} เป็นวงสุดท้ายใกล้กลาง`;
      const ringShapeEn = built.ringCount === 1
        ? "Ring 1 is the only ring and the innermost ring."
        : `Ring 1 is the outer border and ring ${built.ringCount} is the innermost ring.`;
      stepBody.replaceChildren(
        para(
          `เมทริกซ์ ${built.rows}×${built.cols} แบ่งเป็น ${built.ringCount} วงซ้อนกัน ${ringShapeTh} แต่ละวงมี shift ของตนเอง (k mod ความยาววง) และเลื่อนแยกกัน ไม่ได้เลื่อนทั้งเมทริกซ์`,
          `An ${built.rows}×${built.cols} matrix has ${built.ringCount} concentric rings. ${ringShapeEn} Each ring has its own shift (k mod the ring length) and rotates independently; the whole matrix does not rotate.`,
        ),
        para(
          `อ่านแต่ละวงตามเข็มนาฬิกาจากมุมบนซ้าย (ขวา ลง ล่าง ขึ้นฝั่งซ้าย) แล้วเลื่อนค่าตาม shift ของวง ในตัวอย่างนี้ วง 1 มี shift = ${built.rings[0].shift} ดังนั้นค่าที่ตำแหน่ง shift ของวง 1 ไปอยู่ตำแหน่ง 0 — รายละเอียดอยู่ที่ขั้นถัดไป`,
          `Read each ring clockwise from its top-left corner (right, down, left, up), then shift values by each ring's shift. In this example ring 1 has shift = ${built.rings[0].shift}, so the value at position shift moves to position 0; the detail comes in the next step.`,
        ),
      );
      stepMath.textContent = "";
      stepIdeas.replaceChildren();
      return;
    }

    if (step.type === "done") {
      stepTitle.textContent = t(`เสร็จสิ้น: เมทริกซ์หลังหมุน k = ${built.k}`, `Done: matrix after k = ${built.k} rotations`);
      const leadTh = built.ringCount === 1
        ? `หมุนเสร็จสิ้นวงที่ 1 แล้ว เมทริกซ์หลังหมุน k = ${built.k} คือผลลัพธ์สุดท้าย`
        : `หมุนครบทั้ง ${built.ringCount} วงแล้ว เมทริกซ์หลังหมุน k = ${built.k} คือผลลัพธ์สุดท้าย`;
      const leadEn = built.ringCount === 1
        ? `The single ring has been rotated. The matrix after k = ${built.k} rotations is the final result.`
        : `All ${built.ringCount} rings have been rotated. The matrix after k = ${built.k} rotations is the final result.`;
      const secondParaTh = built.ringCount === 1
        ? (built.rings[0].shift === 0
            ? `วงเดียวนี้มี shift = ${built.k} mod ${built.rings[0].length} = 0 จึงไม่เปลี่ยน`
            : `วงเดียวนี้มี shift = ${built.k} mod ${built.rings[0].length} = ${built.rings[0].shift} จึงเลื่อนค่า`)
        : "แต่ละวงมี shift ของตนเอง เพราะ k ถูกหารด้วยความยาววงที่ต่างกัน k เป็นค่าเริ่มต้นก่อน mod";
      const secondParaEn = built.ringCount === 1
        ? (built.rings[0].shift === 0
            ? `The single ring has shift = ${built.k} mod ${built.rings[0].length} = 0, so it does not change.`
            : `The single ring has shift = ${built.k} mod ${built.rings[0].length} = ${built.rings[0].shift}, so it rotates.`)
        : "Each ring has its own shift because k is reduced modulo different ring lengths; k is the starting value before the modulo.";
      stepBody.replaceChildren(
        para(leadTh, leadEn),
        para(secondParaTh, secondParaEn),
      );
      stepMath.textContent = [
        `k = ${built.k}`,
        ...built.rings.map(
          (ring) =>
            t(
              `วง ${ring.number}: n = ${ring.length} · shift = ${ring.shift}`,
              `Ring ${ring.number}: n = ${ring.length} · shift = ${ring.shift}`,
            ),
        ),
        "คืนเมทริกซ์หลังหมุน (grid สุดท้าย)",
      ].join("\n");
      stepIdeas.replaceChildren(
        element("li", "", t("เมทริกซ์หลังหมุนคือ grid สุดท้าย", "The final matrix is the last grid.")),
        element("li", "", t("แต่ละวงมี shift ต่างกันได้ตามความยาววง", "Rings can have different shifts based on their lengths.")),
        element("li", "", t("กดเริ่มใหม่เพื่อลองชุดเดิม หรือสุ่มเพื่อสร้างชุดใหม่", "Press Restart to reuse this board or Randomize for a new one.")),
      );
      return;
    }

    const ring = step.ring;
    if (step.type === "extract") {
      stepTitle.textContent = t(`วงที่ ${ring.number}: รายการตามเข็มนาฬิกา`, `Ring ${ring.number}: clockwise sequence`);
      stepBody.replaceChildren(
        para(
          `วงที่ ${ring.number} มีขนาด ${ring.width}×${ring.height} (แถว ${ring.top + 1}–${ring.bottom + 1}, คอลัมน์ ${ring.left + 1}–${ring.right + 1}) ความยาว n = ${ring.length} ช่อง เริ่มจาก (${ring.top + 1}, ${ring.left + 1}) แล้วไปทางขวา ลง ล่าง แล้วขึ้นฝั่งซ้าย`,
          `Ring ${ring.number} is ${ring.width}×${ring.height} (rows ${ring.top + 1}–${ring.bottom + 1}, columns ${ring.left + 1}–${ring.right + 1}) with n = ${ring.length} cells. Start at (${ring.top + 1}, ${ring.left + 1}) and go right, down, left, then up the left side.`,
        ),
        para(
          ring.shift === 0
            ? `shift = k mod n = ${built.k} mod ${ring.length} = 0 เพราะ k หาร n ลงตัว วงนี้จึงไม่เปลี่ยน`
            : `shift = k mod n = ${built.k} mod ${ring.length} = ${ring.shift}`,
          ring.shift === 0
            ? `shift = k mod n = ${built.k} mod ${ring.length} = 0 because k divides n, so this ring does not change.`
            : `shift = k mod n = ${built.k} mod ${ring.length} = ${ring.shift}`,
        ),
      );
      stepMath.textContent = t(
        `n = 2×${ring.width} + 2×${ring.height} − 4 = ${ring.length}\nshift = ${built.k} mod ${ring.length} = ${ring.shift}`,
        `n = 2×${ring.width} + 2×${ring.height} − 4 = ${ring.length}\nshift = ${built.k} mod ${ring.length} = ${ring.shift}`,
      );
      stepIdeas.replaceChildren(
        element("li", "", t("เริ่มจากมุมบนซ้ายของวง", "Start at the ring's top-left corner.")),
        element("li", "", t("ทิศทาง: ขวา ลง ล่าง ขึ้นฝั่งซ้าย", "Move right, down, left, then up the left side.")),
        element("li", "", t("ถ้า shift = 0 ค่าทุกตัวอยู่ในตำแหน่งเดิม", "If shift is 0, every value stays in place.")),
      );
      return;
    }

    if (step.type === "rotate") {
      stepTitle.textContent = t(`วงที่ ${ring.number}: เลื่อนค่า ${ring.shift} ตำแหน่ง`, `Ring ${ring.number}: shift ${ring.shift} position(s)`);
      stepBody.replaceChildren(
        para(
          ring.shift === 0
            ? `shift = 0 ทุกค่าอยู่ตำแหน่งเดิม วงนี้ไม่เปลี่ยน`
            : `ค่าในวงเลื่อน ${ring.shift} ตำแหน่ง ตัวอย่าง ค่าที่ตำแหน่ง ${ring.shift} คือ ${ring.values[ring.shift]} ไปอยู่ตำแหน่ง 0 ดังนั้นช่อง (${ring.top + 1}, ${ring.left + 1}) จะได้ ${ring.values[ring.shift]}`,
          ring.shift === 0
            ? "shift = 0, so every value stays in place. This ring does not change."
            : `Each value in the ring shifts ${ring.shift} positions. For example, the value at position ${ring.shift} is ${ring.values[ring.shift]} and moves to position 0, so the first cell (${ring.top + 1}, ${ring.left + 1}) receives ${ring.values[ring.shift]}.`,
        ),
        para(
          "ยังไม่เขียนกลับกระดานในขั้นนี้ ค่าจึงยังเป็นค่าเดิมบนกระดาน",
          "This step does not write back to the grid yet, so the board still shows the old values.",
        ),
      );
      stepMath.textContent = t(
        ring.shift === 0
          ? "new[i] = old[i]\nshift = 0 · ไม่มีการเลื่อน"
          : `new[0] = old[${ring.shift}] = ${ring.values[ring.shift]}\nค่าที่ตำแหน่ง ${ring.shift} → ตำแหน่ง 0`,
        ring.shift === 0
          ? "new[i] = old[i]\nshift = 0 · no movement"
          : `new[0] = old[${ring.shift}] = ${ring.values[ring.shift]}\nvalue at position ${ring.shift} → position 0`,
      );
      stepIdeas.replaceChildren(
        ring.shift === 0
          ? element("li", "", t("shift = 0 ทุกค่าอยู่ตำแหน่งเดิม", "shift = 0, every value stays in place."))
          : element("li", "", t(`ตำแหน่ง 0 ของวงใหม่ได้ค่าจากตำแหน่ง ${ring.shift} ของวงเก่า`, `Position 0 of the new ring gets the value from position ${ring.shift}.`)),
        element("li", "", t("ค่าอื่นเลื่อนด้วยจำนวนเดิม", "The other values shift by the same amount.")),
        element("li", "", t("ยังไม่เขียนลงกระดานในขั้นนี้", "The grid is not written in this step.")),
      );
      return;
    }

    stepTitle.textContent = t(`วงที่ ${ring.number}: เขียนค่าใหม่กลับช่อง`, `Ring ${ring.number}: write the new values back`);
    stepBody.replaceChildren(
      para(
        `นำลำดับใหม่ไปเขียนลงช่องเดิมตามลำดับเข็มนาฬิกา ช่องแรก (${ring.top + 1}, ${ring.left + 1}) ได้ ${ring.rotated[0]} และช่องสุดท้าย (${ring.bottom + 1}, ${ring.left + 1}) ได้ ${ring.rotated[ring.length - 1]}`,
        `Write the new sequence back to the same cells in clockwise order. The first cell (${ring.top + 1}, ${ring.left + 1}) receives ${ring.rotated[0]} and the last cell (${ring.bottom + 1}, ${ring.left + 1}) receives ${ring.rotated[ring.length - 1]}.`,
      ),
      para(
        step.updated === 0
          ? "เพราะ shift = 0 ทุกช่องค่าเดิม จึงยืนยันว่าวงไม่เปลี่ยน"
          : ring.number === 1
            ? `อัปเดต ${step.updated} ช่อง วงอื่นไม่เปลี่ยน กระดานมีค่าใหม่ของวง 1 แล้ว`
            : `อัปเดต ${step.updated} ช่อง วงอื่นไม่เปลี่ยน กระดานมีค่าใหม่ของวง 1..${ring.number}`,
        step.updated === 0
          ? "Because shift is 0, every cell keeps its old value, confirming that this ring does not change."
          : ring.number === 1
            ? `${step.updated} cells are updated; other rings are unchanged, so the board now includes ring 1.`
            : `${step.updated} cells are updated; other rings are unchanged, so the board now includes rings 1..${ring.number}.`,
      ),
    );
    stepMath.textContent = t(
      `เขียน new[i] ลง cells[i] สำหรับ i = 0..${ring.length - 1}\nช่องที่อัปเดต = ${step.updated}`,
      `Write new[i] to cells[i] for i = 0..${ring.length - 1}\ncells updated = ${step.updated}`,
    );
    stepIdeas.replaceChildren(
      element("li", "", t("ตำแหน่งช่องไม่เปลี่ยน ค่าในแต่ละช่องเท่านั้นที่เปลี่ยน", "The cells stay; only their values change.")),
      element("li", "", t("วงถัดไปเริ่มในขั้นถัดไป", "The next ring starts in the next step.")),
      element("li", "", t("เมทริกซ์สรุปจะแสดงเมื่อถึงขั้นสุดท้าย", "The final matrix appears at the last step.")),
    );
  }

  function stepLabel(step) {
    if (step.type === "intro") return { th: "คำแนะนำ", en: "Introduction" };
    if (step.type === "done") return { th: "สรุป", en: "Summary" };
    const action = step.type === "extract" ? "ดึงวง" : step.type === "rotate" ? "หมุน" : "เขียนค่า";
    const actionEn = step.type === "extract" ? "extract" : step.type === "rotate" ? "rotate" : "apply";
    return { th: `วงที่ ${step.ring.number} · ${action}`, en: `Ring ${step.ring.number} · ${actionEn}` };
  }

  function render() {
    const step = built.steps[stepIndex];
    renderGrid(step);
    renderLane(step);
    renderStepCard(step);
    gridHint.textContent =
      step.type === "done"
        ? t("สีเขียวคือวงที่ทำเสร็จ · เมทริกซ์คือผลลัพธ์หลังหมุน", "Green rings are done; the matrix is the final result.")
        : t("สีของช่องบอกวงที่สังกัด · เส้นประทองแสดงวงที่กำลังทำงาน", "Cell color shows the ring; the outline marks the active ring.");

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = stepIndex === built.steps.length - 1;
    jumpButton.disabled = false;
    autoButton.textContent = autoPlaying ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
    if (autoTimer) autoButton.dataset.active = "true";
    else delete autoButton.dataset.active;

    if (step.type === "intro") {
      setStatus(
        shell,
        t(
          `กดขั้นถัดไปเพื่อเริ่มดึงวงที่ 1 · k = ${built.k} · ทั้งหมด ${built.ringCount} วง`,
          `Press Next step to start extracting ring 1 · k = ${built.k} · ${built.ringCount} rings total`,
        ),
        "info",
      );
    } else if (step.type === "done") {
      setStatus(
        shell,
        t(
          `เสร็จสิ้น · เมทริกซ์หลังหมุน k = ${built.k}`,
          `Done · matrix after k = ${built.k} rotations`,
        ),
        "success",
      );
    } else if (step.type === "extract") {
      setStatus(
        shell,
        t(
          `วงที่ ${step.ring.number}/${built.ringCount} · n = ${step.ring.length} · shift = ${step.ring.shift}`,
          `Ring ${step.ring.number}/${built.ringCount} · n = ${step.ring.length} · shift = ${step.ring.shift}`,
        ),
        "info",
      );
    } else if (step.type === "rotate") {
      setStatus(
        shell,
        t(
          `วงที่ ${step.ring.number} · เลื่อน ${step.ring.shift} ตำแหน่ง (shift = k mod n)`,
          `Ring ${step.ring.number} · shifted by ${step.ring.shift} position(s) (shift = k mod n)`,
        ),
        "info",
      );
    } else {
      setStatus(
        shell,
        t(
          `วงที่ ${step.ring.number} · เขียนค่าใหม่ลง ${step.updated} ช่อง`,
          `Ring ${step.ring.number} · wrote ${step.updated} new cell(s)`,
        ),
        "info",
      );
    }
  }

  render();
}