import {
  DEFAULT_SIZE,
  MAX_SIZE,
  MIN_SIZE,
  buildFlipImageSteps,
  countOnes,
  randomizeImage,
} from "./flipping-image-core.js";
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

const AUTO_DELAY_MS = 900;

const INITIAL_IMAGE = [
  [1, 1, 0, 0],
  [1, 0, 0, 1],
  [0, 1, 1, 1],
  [1, 0, 1, 0],
];

function statBox(label, value, accent = false) {
  const item = element("div", `obp-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "obp-stat-label", label), element("strong", "obp-stat-value", value));
  return item;
}

function formatRow(row) {
  return `[${row.join(", ")}]`;
}

function phaseLabel(kind) {
  if (kind === "intro") return t("เริ่มต้น", "Initial");
  if (kind === "flip") return t("กลับซ้าย-ขวา", "Flip");
  if (kind === "invert") return t("สลับบิต", "Invert");
  return t("เสร็จสิ้น", "Done");
}

function renderMatrixPanel(title, matrix, { activeRow, doneRows, phase, isOriginal }) {
  const panel = element("section", "fi-panel");
  const header = element("div", "fi-panel-header");
  header.append(element("h3", "fi-panel-title", title));

  const n = matrix.length;
  const grid = element("div", "fi-matrix");
  grid.style.setProperty("--fi-cols", String(n));

  matrix.forEach((row, r) => {
    const isRowActive = r === activeRow;
    const isRowDone = !isOriginal && (phase === "done" || r < doneRows);

    const rowLabel = element(
      "div",
      `fi-row-label${isRowActive ? " is-active" : ""}${isRowDone ? " is-done" : ""}`,
      `R${r}`,
    );
    grid.append(rowLabel);

    row.forEach((bit, c) => {
      const cell = element(
        "div",
        `fi-cell is-bit-${bit}${isRowActive ? ` is-row-active is-phase-${phase}` : ""}${isRowDone ? " is-row-done" : ""}`,
        String(bit),
      );
      cell.setAttribute(
        "aria-label",
        t(`แถว ${r} คอลัมน์ ${c} ค่า ${bit}`, `Row ${r} column ${c} value ${bit}`),
      );
      grid.append(cell);
    });
  });

  panel.append(header, grid);
  return panel;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Flipping an Image", "Flipping an Image"),
    description: t(
      "กลับด้านภาพขาว-ดำในแนวนอนทีละแถว (Reverse) แล้วสลับบิตทุกช่องจาก 0 เป็น 1 และ 1 เป็น 0 (Invert)",
      "Flip each row of the binary image horizontally (reverse), then invert every bit (0 ↔ 1) step by step.",
    ),
  });

  let size = DEFAULT_SIZE;
  let originalImage = INITIAL_IMAGE.map((row) => [...row]);
  let steps = buildFlipImageSteps(originalImage);
  let stepIndex = 0;
  let autoTimer = null;

  const statsRow = element("div", "obp-stats");

  const stepCard = element("section", "obp-step-card");
  const stepKicker = element("p", "obp-step-kicker", "");
  const stepTitle = element("h3", "obp-step-title", "");
  const stepBody = element("p", "obp-step-body", "");
  const stepMath = element("p", "obp-step-math", "");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath);

  const boardsRow = element("div", "fi-boards");

  const legend = element("div", "obp-legend");
  const addLegend = (swatchClass, label) => {
    const item = element("span", "obp-legend-item");
    item.append(element("span", `obp-legend-swatch ${swatchClass}`), element("span", "", label));
    legend.append(item);
  };
  addLegend("fi-swatch-0", t("บิต 0 (สว่าง)", "Bit 0 (light)"));
  addLegend("fi-swatch-1", t("บิต 1 (มืด)", "Bit 1 (dark)"));
  addLegend("fi-swatch-active", t("แถวที่กำลังแปลง", "Active row"));
  addLegend("fi-swatch-done", t("แถวที่เสร็จแล้ว", "Completed row"));

  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("ลำดับขั้นตอน (คลิกเพื่อข้ามไปขั้นนั้น)", "Step history (click to jump)"));
  const logList = element("div", "obp-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, stepCard, boardsRow, legend, logSection);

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
    t("กลับด้านแนวนอน + สลับบิต", "Reverse row + invert bits"),
    t(
      "แต่ละแถวทำ 2 ขั้น: 1) กลับลำดับจากซ้ายไปขวา (Reverse) 2) สลับค่า 0 ↔ 1 (1 - bit) หรือใช้ two pointers เทียบคู่ซ้าย-ขวาได้โดยตรง",
      "Each row goes through two phases: 1) reverse left-to-right, 2) invert each bit (1 - bit). You can also do both in-place with two pointers.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("ประมวลผลทีละแถวแบบ in-place", "In-place row-by-row pass"),
    t("แวะดูและแปลงทุกช่องในภาพขนาด n × n", "Visits and transforms every cell in the n × n matrix."),
    [
      [t("เวลา", "Time"), "O(n²)", t("ทุกช่องในเมทริกซ์ถูกแปลงคงที่", "Constant work per cell")],
      [t("หน่วยความจำ", "Space"), "O(1)", t("สลับและกลับบิตในแถวเดิมได้", "In-place swap and invert")],
    ],
  );

  gridDimensionsControl(shell.sidebar, {
    rows: size,
    minRows: MIN_SIZE,
    maxRows: MAX_SIZE,
    square: true,
    onApply(nextSize) {
      stopAuto();
      size = nextSize;
      originalImage = randomizeImage(size);
      rebuild();
    },
  });

  function rebuild() {
    steps = buildFlipImageSteps(originalImage);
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
    originalImage = randomizeImage(size);
    rebuild();
  }

  function render() {
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;
    const n = originalImage.length;
    const ones = countOnes(step.working);

    statsRow.replaceChildren(
      statBox(t("ขนาดภาพ", "Image size"), `${n} × ${n}`),
      statBox(t("แถวปัจจุบัน", "Active row"), step.row >= 0 ? `R${step.row}` : "-"),
      statBox(t("ขั้นตอน", "Phase"), phaseLabel(step.kind), step.kind === "flip" || step.kind === "invert"),
      statBox(t("จำนวนบิต 1", "1-bits"), `${ones} / ${n * n}`, done),
    );

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Initial state");
      stepTitle.textContent = t(`ภาพไบนารีขนาด ${n} × ${n} พร้อมแปลง`, `Binary image (${n} × ${n}) ready to transform`);
      stepBody.textContent = t(
        `กด "ขั้นถัดไป" เพื่อเริ่มกลับด้านและสลับบิตทีละแถว (ทั้งหมด ${n} แถว)`,
        `Press "Next step" to flip and invert each of the ${n} rows.`,
      );
      stepMath.textContent = t("กติกา: [ต้นฉบับ] → reverse() → [กลับซ้าย-ขวา] → 1 - bit → [ผลลัพธ์]", "Rule: [original] → reverse() → [flipped] → 1 - bit → [result]");
    } else if (step.kind === "flip") {
      stepKicker.textContent = t(`แถว R${step.row} · ขั้นที่ 1/2`, `Row R${step.row} · Phase 1/2`);
      stepTitle.textContent = t(`กลับด้านแนวนอนแถว R${step.row} (Reverse)`, `Flip row R${step.row} horizontally (Reverse)`);
      stepBody.textContent = t(
        "สลับตำแหน่งสมาชิกจากซ้ายไปขวาให้กลับด้านกัน",
        "Reverse the elements of the row from left to right.",
      );
      stepMath.textContent = `${formatRow(step.beforeRow)}  → reverse →  ${formatRow(step.flippedRow)}`;
    } else if (step.kind === "invert") {
      stepKicker.textContent = t(`แถว R${step.row} · ขั้นที่ 2/2`, `Row R${step.row} · Phase 2/2`);
      stepTitle.textContent = t(`สลับบิตแถว R${step.row} (0 ↔ 1)`, `Invert bits in row R${step.row} (0 ↔ 1)`);
      stepBody.textContent = t(
        "เปลี่ยนบิต 0 เป็น 1 และเปลี่ยนบิต 1 เป็น 0 ในทุกช่องของแถวนี้",
        "Replace every 0 with 1 and every 1 with 0 in this row.",
      );
      stepMath.textContent = `${formatRow(step.flippedRow)}  → invert (1 - bit) →  ${formatRow(step.afterRow)}`;
    } else {
      stepKicker.textContent = t("สรุปผลลัพธ์", "Final result");
      stepTitle.textContent = t("กลับด้านและสลับบิตครบทุกแถวแล้ว", "All rows flipped and inverted");
      stepBody.textContent = t(
        `ภาพขนาด ${n} × ${n} แปลงเสร็จสมบูรณ์ เหลือบิต 1 ทั้งหมด ${ones} ช่อง`,
        `All ${n} rows are complete. The resulting image has ${ones} 1-bit(s).`,
      );
      stepMath.textContent = step.working.map((row) => formatRow(row)).join("  |  ");
      showFeedback(
        shell,
        "success",
        t(`แปลงภาพขนาด ${n} × ${n} เสร็จสมบูรณ์`, `Flipped and inverted ${n} × ${n} image`),
      );
    }

    boardsRow.replaceChildren(
      renderMatrixPanel(t("ภาพต้นฉบับ (Original)", "Original image"), originalImage, {
        activeRow: step.row,
        doneRows: step.doneRows,
        phase: step.kind,
        isOriginal: true,
      }),
      renderMatrixPanel(t("ภาพที่กำลังแปลง (Working)", "Working image"), step.working, {
        activeRow: step.row,
        doneRows: step.doneRows,
        phase: step.kind,
        isOriginal: false,
      }),
    );

    logList.replaceChildren(
      ...steps.map((s, idx) => {
        const chip = element("button", `obp-log-chip${idx === stepIndex ? " is-current" : ""}`);
        chip.type = "button";
        if (s.kind === "intro") chip.textContent = t("เริ่ม", "Start");
        else if (s.kind === "flip") chip.textContent = `R${s.row}:${t("กลับ", "Flip")}`;
        else if (s.kind === "invert") chip.textContent = `R${s.row}:${t("สลับ", "Inv")}`;
        else chip.textContent = t("สรุป", "Done");
        chip.addEventListener("click", () => {
          stopAuto();
          stepIndex = idx;
          clearFeedback(shell);
          render();
        });
        return chip;
      }),
    );

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = done;
    resultButton.disabled = done;

    setStatus(
      shell,
      done
        ? t(`แปลงภาพขนาด ${n} × ${n} เสร็จสมบูรณ์`, `Completed ${n} × ${n} image flip & invert`)
        : step.row >= 0
          ? t(`ขั้นที่ ${stepIndex} / ${steps.length - 1} · แถว R${step.row} (${phaseLabel(step.kind)})`, `Step ${stepIndex} / ${steps.length - 1} · Row R${step.row} (${phaseLabel(step.kind)})`)
          : t(`พร้อมเริ่ม · ภาพขนาด ${n} × ${n}`, `Ready · ${n} × ${n} image`),
      done ? "success" : "",
    );
  }

  render();
}
