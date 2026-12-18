import {
  BOARD_SIZE,
  DEFAULT_PIECES,
  MAX_PIECES,
  MIN_PIECES,
  ROOK_DIRS,
  buildRookCaptureSteps,
  randomizeRookBoard,
} from "./rook-captures-core.js";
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

const AUTO_DELAY_MS = 950;

function statBox(label, value, accent = false) {
  const item = element("div", `obp-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "obp-stat-label", label), element("strong", "obp-stat-value", value));
  return item;
}

function pieceSymbol(ch) {
  if (ch === "R") return "♖";
  if (ch === "B") return "♗";
  if (ch === "p") return "♟";
  return "";
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Available Captures for Rook", "Available Captures for Rook"),
    description: t(
      "ยิงเส้นทางจากเรือขาว (♖) ออกไปทั้ง 4 ทิศ (↑ → ↓ ←): ถ้าเจอเบี้ยดำ (♟) จะกินได้ +1 แล้วหยุด ถ้าเจอบิชอปขาว (♗) จะถูกขวาง",
      "Cast rays from the white Rook (♖) in 4 directions (↑ → ↓ ←): capture the first black Pawn (♟) or stop if blocked by a white Bishop (♗).",
    ),
  });

  let pieceCount = DEFAULT_PIECES;
  let board = randomizeRookBoard(pieceCount);
  let steps = buildRookCaptureSteps(board);
  let stepIndex = 0;
  let autoTimer = null;

  const statsRow = element("div", "obp-stats");

  const stepCard = element("section", "obp-step-card");
  const stepKicker = element("p", "obp-step-kicker", "");
  const stepTitle = element("h3", "obp-step-title", "");
  const stepBody = element("p", "obp-step-body", "");
  const stepMath = element("p", "obp-step-math", "");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath);

  const boardWrap = element("div", "oc-matrix-wrap");
  const chessGrid = element("div", "rk-board");
  boardWrap.append(chessGrid);

  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("ลำดับทิศทาง (คลิกเพื่อข้ามไปขั้นนั้น)", "Direction scan log (click to jump)"));
  const logList = element("div", "obp-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, stepCard, boardWrap, logSection);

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
    t("ยิงรังสี 4 ทิศจากตำแหน่งเรือ", "4-directional ray cast from Rook"),
    t(
      "ค้นหาตำแหน่งเรือ (R) แล้วเดินทีละช่องใน 4 ทิศ หยุดทันทีเมื่อเจอ 'p' (+1), 'B' (ถูกขวาง) หรือสุดขอบกระดาน",
      "Locate the Rook (R) and step along ↑, →, ↓, ← until hitting 'p' (+1 capture), 'B' (blocked), or the board edge.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("สแกนกระดานขนาดคงที่ 8×8", "Constant 8×8 board scan"),
    t("เดินแต่ละทิศได้ไม่เกิน 7 ช่อง", "At most 7 steps per direction."),
    [
      [t("เวลา", "Time"), "O(1)", t("กระดานขนาด 8 × 8 คงที่", "Fixed 8 × 8 chessboard")],
      [t("หน่วยความจำ", "Space"), "O(1)", t("ตัวแปรตำแหน่งและตัวนับ", "Constant variables")],
    ],
  );

  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนหมากบนกระดาน", "Pieces on board"),
    min: MIN_PIECES,
    max: MAX_PIECES,
    initial: pieceCount,
    onApply(nextCount) {
      stopAuto();
      pieceCount = nextCount;
      board = randomizeRookBoard(pieceCount);
      rebuild();
    },
  });

  function rebuild() {
    steps = buildRookCaptureSteps(board);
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
    board = randomizeRookBoard(pieceCount);
    rebuild();
  }

  function render() {
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;
    const [rr, rc] = step.rook;
    const dir = step.dirIdx >= 0 ? ROOK_DIRS[step.dirIdx] : null;

    statsRow.replaceChildren(
      statBox(t("ตำแหน่งเรือ (R)", "Rook (R)"), `(${rr}, ${rc})`),
      statBox(t("ทิศที่สแกน", "Direction"), dir ? `${dir.arrow} ${t(dir.nameTh, dir.nameEn)}` : "-"),
      statBox(
        t("ผลลัพธ์ทิศนี้", "Ray outcome"),
        step.kind === "ray"
          ? step.outcome === "capture"
            ? t("กินเบี้ย! +1", "Capture! +1")
            : step.outcome === "blocked"
              ? t("ติดบิชอป", "Blocked")
              : t("สุดขอบ", "Edge")
          : "-",
      ),
      statBox(t("เบี้ยที่กินได้", "Captures"), String(step.captures), done || step.captures > 0),
    );

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Initial state");
      stepTitle.textContent = t(`เรือขาว (♖) อยู่ที่ (${rr}, ${rc})`, `White Rook (♖) at (${rr}, ${rc})`);
      stepBody.textContent = t(
        `กด "ขั้นถัดไป" เพื่อสแกนทั้ง 4 ทิศทาง (↑ → ↓ ←) ทีละทิศ`,
        `Press "Next step" to cast rays in all 4 directions.`,
      );
      stepMath.textContent = `rook = (${rr}, ${rc}),  captures = 0`;
    } else if (step.kind === "ray") {
      stepKicker.textContent = t(`ทิศที่ ${step.dirIdx + 1} / 4`, `Direction ${step.dirIdx + 1} / 4`);
      if (step.outcome === "capture") {
        stepTitle.textContent = t(`ทิศ ${dir.arrow}: พบเบี้ยดำ (♟) ที่ (${step.hitCoord[0]}, ${step.hitCoord[1]}) → กินได้!`, `Ray ${dir.arrow}: hit black Pawn (♟) at (${step.hitCoord[0]}, ${step.hitCoord[1]}) → Capture!`);
        stepBody.textContent = t(`นับเพิ่ม +1 (รวม ${step.captures} ตัว) แล้วหยุดเดินในทิศนี้`, `Count +1 (total ${step.captures}) and stop this ray.`);
      } else if (step.outcome === "blocked") {
        stepTitle.textContent = t(`ทิศ ${dir.arrow}: ถูกบิชอปขาว (♗) ขวางที่ (${step.hitCoord[0]}, ${step.hitCoord[1]})`, `Ray ${dir.arrow}: blocked by Bishop (♗) at (${step.hitCoord[0]}, ${step.hitCoord[1]})`);
        stepBody.textContent = t("หมากฝ่ายเดียวกันขวางทางอยู่ จึงเดินต่อไม่ได้", "Friendly piece blocks the path.");
      } else {
        stepTitle.textContent = t(`ทิศ ${dir.arrow}: เดินจนสุดขอบกระดาน`, `Ray ${dir.arrow}: reached board edge`);
        stepBody.textContent = t("ไม่พบหมากใดๆ ในทิศทางนี้", "No pieces encountered along this ray.");
      }
      stepMath.textContent = `rayLength = ${step.rayCells.length},  captures = ${step.captures}`;
    } else {
      stepKicker.textContent = t("สรุปผลลัพธ์", "Final result");
      stepTitle.textContent = t(`เรือสามารถกินเบี้ยดำได้ทั้งหมด ${step.captures} ตัว`, `Total available captures: ${step.captures}`);
      stepBody.textContent = t(
        `ตรวจสอบครบทั้ง 4 ทิศทางเรียบร้อยแล้ว`,
        `All 4 cardinal directions scanned.`,
      );
      stepMath.textContent = `captures = ${step.captures}`;
      showFeedback(shell, "success", t(`กินเบี้ยได้ทั้งหมด ${step.captures} ตัว`, `Available captures: ${step.captures}`));
    }

    const raySet = new Set(step.rayCells);
    chessGrid.replaceChildren();
    for (let r = 0; r < BOARD_SIZE; r += 1) {
      for (let c = 0; c < BOARD_SIZE; c += 1) {
        const key = `${r},${c}`;
        const piece = board[r][c];
        const isDark = (r + c) % 2 === 1;
        const isRook = piece === "R";
        const isRay = raySet.has(key);
        const isCaptured = step.captured.has(key);
        const cell = element(
          "div",
          `rk-cell ${isDark ? "is-dark" : "is-light"}${isRook ? " is-rook" : ""}${isRay ? " is-ray" : ""}${isCaptured ? " is-captured" : ""}`,
          pieceSymbol(piece),
        );
        cell.setAttribute("aria-label", `(${r},${c}) ${piece}`);
        chessGrid.append(cell);
      }
    }

    logList.replaceChildren(
      ...steps.map((s, idx) => {
        const btn = element("button", `obp-log-chip${idx === stepIndex ? " is-current" : ""}`);
        btn.type = "button";
        if (s.kind === "intro") btn.textContent = t("เริ่ม", "Start");
        else if (s.kind === "ray") {
          const d = ROOK_DIRS[s.dirIdx];
          btn.textContent = `${d.arrow} ${s.outcome === "capture" ? "✓" : s.outcome === "blocked" ? "✕" : "·"}`;
        } else btn.textContent = t("สรุป", "Result");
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
        ? t(`กินเบี้ยได้ ${step.captures} ตัว`, `Captures: ${step.captures}`)
        : t(`ขั้นที่ ${stepIndex} / ${steps.length - 1} · กินได้แล้ว ${step.captures}`, `Step ${stepIndex} / ${steps.length - 1} · Captures: ${step.captures}`),
      done ? "success" : "",
    );
  }

  render();
}
