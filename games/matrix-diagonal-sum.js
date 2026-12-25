import {
  DEFAULT_MATRIX,
  MAX_N,
  MAX_VALUE,
  MIN_N,
  buildDiagonalLog,
  buildMatrixDiagonalSumSteps,
  randomMatrixSize,
} from "./matrix-diagonal-sum-core.js?v=2";
import {
  actionButton,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  gridDimensionsControl,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const AUTO_DELAY_MS = 700;

function stat(label, value, accent = false) {
  const item = element("div", `mds-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "", label), element("strong", "", String(value)));
  return item;
}

function legendItem(className, label) {
  const item = element("span");
  item.append(element("span", `mds-swatch ${className}`));
  item.append(document.createTextNode(label));
  return item;
}

function roleLabel(role) {
  if (role === "primary") return t("หลัก", "primary");
  if (role === "secondary") return t("รอง", "secondary");
  return t("ช่องกลาง", "center");
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("ผลรวมเส้นทแยงมุม", "Matrix Diagonal Sum"),
    description: t(
      "บวกค่าทั้งสองแนวทแยงของเมทริกซ์ เริ่มจากแถวบนสุดแล้วลงมาทีละแถว ช่องกลางที่อยู่บนทั้งสองแนวจะถูกนับแค่ครั้งเดียว",
      "Add the numbers on both diagonals of a matrix, scanning from the top row downward. A center cell that lies on both diagonals is counted only once.",
    ),
  });

  let n = 3;
  let matrix = DEFAULT_MATRIX.map((row) => row.slice());
  let steps = buildMatrixDiagonalSumSteps(matrix);
  let stepIndex = 0;
  let autoTimer = null;
  let autoRunning = false;

  const instance = element("p", "mds-instance", "");

  const matrixPanel = element("section", "mds-panel");
  const matrixHead = element("div", "mds-panel-head");
  const matrixTitle = element("h3", "mds-panel-title", t("เมทริกซ์", "Matrix"));
  const matrixBadge = element("span", "mds-badge", "");
  matrixHead.append(matrixTitle, matrixBadge);

  const legend = element("div", "mds-legend");
  legend.append(
    legendItem("is-primary", t("แนวทแยงหลัก", "primary diagonal")),
    legendItem("is-secondary", t("แนวทแยงรอง", "secondary diagonal")),
    legendItem("is-center", t("ช่องกลาง", "center cell")),
    legendItem("is-current", t("แถวที่กำลังทำ", "active row")),
    legendItem("is-off-diagonal", t("ไม่ใช่แนวทแยง", "not on a diagonal")),
  );

  const grid = element("div", "mds-grid");
  grid.setAttribute("role", "grid");
  const gridScroll = element("div", "mds-grid-scroll");
  gridScroll.append(grid);
  matrixPanel.append(matrixHead, legend, gridScroll);

  const stepCard = element("section", "mds-step-card");
  const kicker = element("p", "mds-kicker", "");
  const title = element("h3", "mds-title", "");
  const body = element("p", "mds-body", "");
  const math = element("p", "mds-math", "");
  const stats = element("div", "mds-stats", "");
  stepCard.append(kicker, title, body, math, stats);

  const logPanel = element("section", "mds-panel");
  const logHead = element("div", "mds-panel-head");
  const logTitle = element("h3", "mds-panel-title", t("ลำดับการบวก", "Addition order"));
  const logBadge = element("span", "mds-badge", "");
  logHead.append(logTitle, logBadge);

  const logHint = element(
    "p",
    "mds-panel-note",
    t(
      "แต่ละแถวคือช่องที่ถูกบวกตามลำดับ; คลิกแถวเพื่อกระโดดไปขั้นนั้น",
      "Each row is one diagonal addition in order; click a row to jump to that step.",
    ),
  );
  const logScroll = element("div", "mds-log-scroll");
  const logBody = element("div", "mds-log");
  logScroll.append(logBody);
  logPanel.append(logHead, logHint, logScroll);

  const donePanel = element("section", "mds-done");
  const doneBody = element("div", "mds-done-body");
  donePanel.append(doneBody);
  donePanel.hidden = true;

  shell.board.append(instance, matrixPanel, stepCard, logPanel, donePanel);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), jumpToResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  previousButton.dataset.action = "previous";
  nextButton.dataset.action = "next";
  autoButton.dataset.action = "auto";
  resultButton.dataset.action = "result";
  restartButton.dataset.action = "restart";
  randomButton.dataset.action = "randomize";
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("วิธีแก้", "Approach"),
    t("บวกแนวทแยงทีละแถว", "Add the diagonals row by row"),
    t(
      "แนวทแยงหลักคือ (i,i) และแนวทแยงรองคือ (i,n−1−i) สแกนจาก i=0 ถึง n−1 แล้วบวกค่าในแต่ละแถว ถ้า i เท่ากับ n−1−i ช่องนั้นอยู่บนทั้งสองแนวให้นับครั้งเดียว",
      "The main diagonal is (i,i) and the secondary diagonal is (i,n−1−i). Scan i from 0 to n−1 and add each row's cells; when i equals n−1−i the same cell lies on both diagonals, so count it once.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ต้นทุน", "Cost"),
    t("ทำไมวิธีนี้ใช้", "Why this works"),
    "",
    [
      [t("สแกนแต่ละแถว", "Scan each row"), "O(n)", t("ตรวจช่องบนแนวทแยง 2n−1 หรือ 2n ช่อง", "inspects 2n−1 or 2n diagonal cells")],
      [t("พื้นที่เพิ่ม", "Extra space"), "O(1)", t("ใช้ผลรวมสะสมเท่านั้น", "only running totals")],
      [t("เมทริกซ์ที่ให้มา", "Input matrix"), "O(n²)", t("เก็บเมทริกซ์ n×n", "stores the n×n matrix")],
    ],
  );

  gridDimensionsControl(shell.sidebar, {
    rows: n,
    cols: n,
    minRows: MIN_N,
    maxRows: MAX_N,
    square: true,
    onApply(size) {
      stopAuto();
      n = size;
      matrix = randomMatrixSize(n, MAX_VALUE).matrix;
      rebuild();
    },
  });

  rebuild();

  function rebuild() {
    steps = buildMatrixDiagonalSumSteps(matrix);
    stepIndex = 0;
    stopAuto();
    render();
  }

  function defaultStatus() {
    const entries = buildDiagonalLog(matrix);
    return t(
      `${n}×${n} · ${n * n} ช่อง · ${entries.length} ช่องบนแนวทแยง · กดขั้นถัดไป`,
      `${n}×${n} · ${n * n} cells · ${entries.length} diagonal cells · press Next step`,
    );
  }

  function statusFor(step) {
    if (step.kind === "intro") return defaultStatus();
    if (step.kind === "row") {
      return t(
        `ขั้น ${step.i + 1} / ${step.n} · แถว ${step.i}: หลัก ${step.primary} + รอง ${step.secondary}${step.isCenter ? " (ช่องกลางนับครั้งเดียว)" : ""} = ${step.total}`,
        `Step ${step.i + 1} / ${step.n} · row ${step.i}: primary ${step.primary} + secondary ${step.secondary}${step.isCenter ? " (center counted once)" : ""} = ${step.total}`,
      );
    }
    return t(`ขั้น ${stepIndex + 1} / ${steps.length}`, `Step ${stepIndex + 1} / ${steps.length}`);
  }

  function stepCopy(step) {
    if (step.kind === "intro") {
      return {
        kicker: t("เริ่มต้น", "Start"),
        title: t(`เมทริกซ์ ${step.n}×${step.n} — สองแนวทแยง`, `${step.n}×${step.n} matrix — two diagonals`),
        body: t(
          "แนวทแยงหลักคือช่อง (i,i) และแนวทแยงรองคือ (i,n−1−i) เริ่มจากแถวบนสุดแล้วลงมาทีละแถว ทุกแถวจะอ่านค่าหลักก่อนแล้วค่ารอง ถ้าเป็นช่องเดียวกัน (ช่องกลาง) จะนับแค่ครั้งเดียว",
          "The main diagonal is (i,i) and the secondary diagonal is (i,n−1−i). Start at the top row and move down; each row reads the primary cell first, then the secondary. If they are the same cell (the center), count it once.",
        ),
        math: "หลัก = Σ M[i][i] · รอง = Σ M[i][n−1−i] · center once",
      };
    }

    if (step.kind === "row") {
      const overlap = step.isCenter
        ? t(
            `แถว ${step.i} เป็นช่องกลาง (i,i) = ${step.primary} จึงนับแค่ครั้งเดียว`,
            `Row ${step.i} is the center cell (i,i) = ${step.primary}, so it is counted once.`,
          )
        : t(
            `แถว ${step.i} มีหลัก M[${step.i}][${step.i}] = ${step.primary} และรอง M[${step.i}][${step.n - 1 - step.i}] = ${step.secondary}`,
            `Row ${step.i} has primary M[${step.i}][${step.i}] = ${step.primary} and secondary M[${step.i}][${step.n - 1 - step.i}] = ${step.secondary}.`,
          );

      return {
        kicker: t(`ขั้น ${step.i + 1} จาก ${step.n}`, `Step ${step.i + 1} of ${step.n}`),
        title: step.isCenter
          ? t(`ช่องกลาง: บวก ${step.primary} ครั้งเดียว`, `Center cell: add ${step.primary} once`)
          : t(`แถว ${step.i}: ${step.primary} + ${step.secondary}`, `Row ${step.i}: ${step.primary} + ${step.secondary}`),
        body: t(`${overlap} ยอดรวมเปลี่ยนจาก ${step.totalBefore} เป็น ${step.total}`, `${overlap} The running total changes from ${step.totalBefore} to ${step.total}.`),
        math: step.isCenter
          ? `row ${step.i}: ${step.totalBefore} + ${step.primary} = ${step.total}`
          : `row ${step.i}: ${step.totalBefore} + ${step.primary} + ${step.secondary} = ${step.total}`,
      };
    }

    const hasCenter = step.centerIndex >= 0;
    return {
      kicker: t("สรุปผล", "Result"),
      title: t("ได้ผลรวมทั้งหมด", "Total found"),
      body: t(
        `แนวทแยงหลักรวม ${step.primarySum} และแนวทแยงรองรวม ${step.secondarySum}${hasCenter ? ` โดยมีช่องกลาง ${step.centerValue} ที่ถูกนับสองครั้งจึงหักออก` : ""} ผลรวมสุดท้ายคือ ${step.total}`,
        `The primary diagonal sums to ${step.primarySum} and the secondary to ${step.secondarySum}${hasCenter ? `, with a center value of ${step.centerValue} counted twice and subtracted once` : ""}. The final total is ${step.total}.`,
      ),
      math: `${step.primarySum} + ${step.secondarySum}${hasCenter ? ` − ${step.centerValue}` : ""} = ${step.total}`,
    };
  }

  function renderMatrix(step) {
    const isDone = step.kind === "done";
    const currentRow = step.kind === "row" ? step.i : -1;
    grid.style.setProperty("--mds-cols", String(step.n));
    grid.style.minWidth = `${34 + step.n * 44 + (step.n - 1) * 4}px`;
    grid.replaceChildren();

    const corner = element("div", "mds-corner", "i\\j");
    corner.setAttribute("aria-label", t("แถวและคอลัมน์", "rows and columns"));
    grid.append(corner);

    for (let c = 0; c < step.n; c += 1) {
      const head = element("div", "mds-head", `C${c}`);
      head.setAttribute("aria-label", t(`คอลัมน์ ${c}`, `column ${c}`));
      grid.append(head);
    }

    for (let r = 0; r < step.n; r += 1) {
      const rowLabel = element("div", "mds-row-label", `R${r}`);
      rowLabel.setAttribute("aria-label", t(`แถว ${r}`, `row ${r}`));
      grid.append(rowLabel);

      for (let c = 0; c < step.n; c += 1) {
        const value = step.matrix[r][c];
        const isPrimary = r === c;
        const isSecondary = r + c === step.n - 1;
        const isCenter = isPrimary && isSecondary;
        const classes = ["mds-cell"];

        if (isCenter) classes.push("is-center");
        else if (isPrimary) classes.push("is-primary");
        else if (isSecondary) classes.push("is-secondary");

        if (isDone) {
          classes.push("is-added");
          if (!isPrimary && !isSecondary) classes.push("is-off-diagonal");
        } else if (r < currentRow) {
          classes.push("is-added");
        } else if (r === currentRow) {
          classes.push("is-current");
        } else {
          classes.push("is-upcoming");
        }

        const roleText = isCenter
          ? t("ช่องกลาง", "center cell")
          : isPrimary
            ? t("แนวทแยงหลัก", "primary diagonal")
            : isSecondary
              ? t("แนวทแยงรอง", "secondary diagonal")
              : t("ไม่ใช่แนวทแยง", "not on a diagonal");
        const cell = element("div", classes.join(" "), String(value));
        cell.setAttribute("role", "gridcell");
        cell.setAttribute(
          "aria-label",
          t(`แถว ${r} คอลัมน์ ${c} ค่า ${value} · ${roleText}`, `row ${r}, column ${c}, value ${value} · ${roleText}`),
        );
        grid.append(cell);
      }
    }
  }

  function renderLog(entries, step) {
    logBody.replaceChildren();

    if (entries.length === 0) {
      logBody.append(element("p", "mds-log-empty", t("ยังไม่มีช่องที่ถูกบวก", "No diagonal cells added yet.")));
      return;
    }

    const head = element("div", "mds-log-head");
    for (const [th, en] of [
      ["#", "#"],
      ["ค่า", "value"],
      ["แถว", "row"],
      ["คอลัมน์", "col"],
      ["บทบาท", "role"],
      ["ยอดรวม", "total"],
    ]) {
      head.append(element("span", "mds-log-cell", t(th, en)));
    }
    logBody.append(head);

    for (const entry of entries) {
      const row = element("button", "mds-log-row");
      row.type = "button";
      row.dataset.index = String(entry.index);
      if (entry.row === step.i || (step.kind === "done" && entry.index === entries.length - 1)) {
        row.classList.add("is-current");
      }
      if (entry.isCenter) row.classList.add("is-center-row");

      const values = [
        String(entry.index + 1),
        String(entry.value),
        String(entry.row),
        String(entry.col),
        roleLabel(entry.role),
        String(entry.cumulative),
      ];
      values.forEach((value) => row.append(element("span", "mds-log-cell", value)));
      row.setAttribute(
        "aria-label",
        t(
          `ช่องที่ ${entry.index + 1}: แถว ${entry.row} คอลัมน์ ${entry.col} ค่า ${entry.value} · ${roleLabel(entry.role)} · ยอดรวม ${entry.cumulative}`,
          `entry ${entry.index + 1}: row ${entry.row}, column ${entry.col}, value ${entry.value}, ${roleLabel(entry.role)}, cumulative ${entry.cumulative}`,
        ),
      );
      row.addEventListener("click", () => jumpToRow(entry.row));
      logBody.append(row);
    }
  }

  function renderDone(step, isDone) {
    if (!isDone) {
      donePanel.hidden = true;
      doneBody.replaceChildren();
      return;
    }

    donePanel.hidden = false;
    const hasCenter = step.centerIndex >= 0;
    const rows = [
      { label: t("แนวทแยงหลัก", "Primary diagonal"), value: String(step.primarySum), total: false },
      { label: t("แนวทแยงรอง", "Secondary diagonal"), value: String(step.secondarySum), total: false },
    ];
    if (hasCenter) {
      rows.push({
        label: t("ช่องกลางที่นับซ้ำ (หักออก)", "Center counted twice (subtract)"),
        value: `−${step.centerValue}`,
        total: false,
      });
    }
    rows.push({ label: t("ผลรวมทั้งหมด", "Total"), value: String(step.total), total: true });

    const answer = element("div", "mds-done-answer");
    answer.append(element("span", "", t("ผลรวม", "Total")), element("strong", "", String(step.total)));

    doneBody.replaceChildren(
      element("h3", "mds-done-title", t("สรุปผลรวม", "Total summary")),
      element(
        "p",
        "mds-done-formula",
        `${step.primarySum} + ${step.secondarySum}${hasCenter ? ` − ${step.centerValue}` : ""} = ${step.total}`,
      ),
      ...rows.map((row) => {
        const line = element("div", `mds-done-row${row.total ? " is-total" : ""}`);
        line.append(element("span", "", row.label), element("strong", "", row.value));
        return line;
      }),
      element(
        "p",
        "mds-done-note",
        hasCenter
          ? t(
              `ช่องกลาง (${step.centerIndex},${step.centerIndex}) = ${step.centerValue} อยู่บนทั้งสองแนว จึงถูกนับสองครั้งในผลรวมของแต่ละแนว แล้วหักออกหนึ่งครั้ง`,
              `The center (${step.centerIndex},${step.centerIndex}) = ${step.centerValue} lies on both diagonals, so it is counted twice in the two diagonal sums and subtracted once.`,
            )
          : t("เมทริกซ์ขนาดคู่ไม่มีช่องกลาง ดังนั้นไม่ต้องหักออก", "An even-sized matrix has no center cell, so nothing is subtracted."),
      ),
      answer,
    );
  }

  function render() {
    const step = steps[stepIndex];
    const isDone = stepIndex === steps.length - 1;
    const entries = buildDiagonalLog(matrix);
    const visibleEntries =
      step.kind === "intro" ? [] : step.kind === "done" ? entries : entries.filter((entry) => entry.row <= step.i);

    instance.textContent = t(
      `${step.n}×${step.n} · ${step.n * step.n} ช่อง · ${entries.length} ช่องบนแนวทแยง`,
      `${step.n}×${step.n} · ${step.n * step.n} cells · ${entries.length} diagonal cells`,
    );
    matrixBadge.textContent = `${step.n}×${step.n}`;
    logBadge.textContent = t(`${entries.length} ช่อง`, `${entries.length} cells`);

    const copy = stepCopy(step);
    kicker.textContent = copy.kicker;
    title.textContent = copy.title;
    body.textContent = copy.body;
    math.textContent = copy.math;
    math.hidden = !copy.math;

    stats.replaceChildren(
      stat(t("แนวทแยงหลัก", "Primary diagonal"), step.primarySum),
      stat(t("แนวทแยงรอง", "Secondary diagonal"), step.secondarySum),
      stat(t("ผลรวมทั้งหมด", "Total"), step.total, true),
      stat(t("ความคืบหน้า", "Progress"), `${stepIndex + 1} / ${steps.length}`),
    );

    renderMatrix(step);
    renderLog(visibleEntries, step);
    renderDone(step, isDone);

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = isDone;
    resultButton.disabled = isDone;
    autoButton.disabled = isDone;
    nextButton.textContent = t("ขั้นถัดไป", "Next step");
    autoButton.textContent = autoRunning ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");

    if (isDone) {
      setStatus(shell, t(`เสร็จสิ้น · ผลรวม ${step.total}`, `Done · total ${step.total}`), "success");
      showFeedback(shell, "success", t(`ผลรวมทั้งหมด ${step.total}`, `Total ${step.total}`));
    } else {
      setStatus(shell, statusFor(step), "");
      clearFeedback(shell);
    }
  }

  function nextStep() {
    if (stepIndex >= steps.length - 1) return;
    stopAuto();
    stepIndex += 1;
    render();
  }

  function previousStep() {
    if (stepIndex === 0) return;
    stopAuto();
    stepIndex -= 1;
    render();
  }

  function jumpToResult() {
    if (stepIndex >= steps.length - 1) return;
    stopAuto();
    stepIndex = steps.length - 1;
    render();
  }

  function jumpToRow(row) {
    stopAuto();
    stepIndex = row + 1;
    render();
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    render();
  }

  function randomize() {
    stopAuto();
    matrix = randomMatrixSize(n, MAX_VALUE).matrix;
    rebuild();
  }

  function toggleAuto() {
    if (autoTimer !== null) {
      stopAuto();
      return;
    }
    if (stepIndex >= steps.length - 1) return;

    autoRunning = true;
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
  }

  function stopAuto() {
    if (autoTimer !== null) window.clearInterval(autoTimer);
    autoTimer = null;
    autoRunning = false;
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
    autoButton.classList.remove("is-active");
  }
}