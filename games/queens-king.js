import {
  BOARD_SIZE,
  DEFAULT_QUEENS,
  KING_DIRS,
  MAX_QUEENS,
  MIN_QUEENS,
  buildQueensKingSteps,
  randomizeQueensAndKing,
} from "./queens-king-core.js";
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

const AUTO_DELAY_MS = 800;

function statBox(label, value, accent = false) {
  const item = element("div", `obp-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "obp-stat-label", label), element("strong", "obp-stat-value", value));
  return item;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Queens That Can Attack the King", "Queens That Can Attack the King"),
    description: t(
      "สแกน 8 ทิศทางออกจากราชา (♔): ควีนตัวแรก (♛) ที่พบในแต่ละทิศจะสามารถโจมตีราชาได้และบังควีนตัวที่อยู่ด้านหลัง",
      "Cast rays in 8 directions from the King (♔): the first Queen (♛) hit in each direction can attack the King.",
    ),
  });

  let queenCount = DEFAULT_QUEENS;
  let data = {
    king: [3, 3],
    queens: [
      [0, 3],
      [3, 0],
      [4, 4],
      [5, 5],
      [1, 5],
    ],
  };
  let steps = buildQueensKingSteps(data.queens, data.king);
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
  const logTitle = element("p", "obp-log-title", t("ลำดับ 8 ทิศทาง (คลิกเพื่อข้ามไปขั้นนั้น)", "8-direction scan log (click to jump)"));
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
    t("มองย้อนกลับจากราชา 8 ทิศ", "8-ray search from the King"),
    t(
      "แทนที่จะเช็คควีนทุกตัว ให้เดินออกจากตำแหน่งราชาใน 8 ทิศ แล้วหยุดทันทีที่เจอควีนตัวแรกในทิศนั้น",
      "Instead of checking every queen, walk outward from the King in 8 directions and stop at the first queen found per ray.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("สแกนกระดานขนาดคงที่ 8×8", "Fixed 8×8 ray scan"),
    t("เดินแต่ละทิศได้ไม่เกิน 7 ช่อง", "At most 7 steps in each of the 8 directions."),
    [
      [t("เวลา", "Time"), "O(1)", t("กระดานขนาด 8 × 8 คงที่", "Fixed 8 × 8 chessboard")],
      [t("หน่วยความจำ", "Space"), "O(Q)", t("เซตเก็บตำแหน่งควีน", "Queen lookup set")],
    ],
  );

  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนควีน", "Number of queens"),
    min: MIN_QUEENS,
    max: MAX_QUEENS,
    initial: queenCount,
    onApply(nextCount) {
      stopAuto();
      queenCount = nextCount;
      data = randomizeQueensAndKing(queenCount);
      rebuild();
    },
  });

  function rebuild() {
    steps = buildQueensKingSteps(data.queens, data.king);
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
    data = randomizeQueensAndKing(queenCount);
    rebuild();
  }

  function render() {
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;
    const dir = step.dirIdx >= 0 ? KING_DIRS[step.dirIdx] : null;

    statsRow.replaceChildren(
      statBox(t("ราชา (♔)", "King (♔)"), `(${data.king[0]}, ${data.king[1]})`),
      statBox(t("จำนวนควีน", "Queens"), String(data.queens.length)),
      statBox(t("ทิศที่สแกน", "Direction"), dir ? dir.arrow : "-"),
      statBox(t("โจมตีได้", "Attacking"), String(step.attackers.length), done || step.attackers.length > 0),
    );

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Initial state");
      stepTitle.textContent = t(`ราชาอยู่ที่ (${data.king[0]}, ${data.king[1]}) มีควีนทั้งหมด ${data.queens.length} ตัว`, `King at (${data.king[0]}, ${data.king[1]}), ${data.queens.length} Queens on board`);
      stepBody.textContent = t(
        `กด "ขั้นถัดไป" เพื่อสแกนทั้ง 8 ทิศทางรอบตัวราชา`,
        `Press "Next step" to scan all 8 directions from the King.`,
      );
      stepMath.textContent = `king = [${data.king[0]}, ${data.king[1]}]`;
    } else if (step.kind === "ray") {
      stepKicker.textContent = t(`ทิศที่ ${step.dirIdx + 1} / 8`, `Direction ${step.dirIdx + 1} / 8`);
      stepTitle.textContent = step.hit
        ? t(`ทิศ ${dir.arrow}: พบควีนที่ (${step.hit[0]}, ${step.hit[1]}) → โจมตีได้!`, `Ray ${dir.arrow}: Queen at (${step.hit[0]}, ${step.hit[1]}) can attack!`)
        : t(`ทิศ ${dir.arrow}: ไม่พบควีนในทิศทางนี้`, `Ray ${dir.arrow}: no Queen along this ray`);
      stepBody.textContent = step.hit
        ? t("บันทึกควีนตัวแรกที่พบแล้วหยุดเดินในทิศนี้ (บังตัวด้านหลัง)", "Recorded first Queen hit and stopped this ray.")
        : t("เดินจนสุดขอบกระดานโดยไม่เจอควีน", "Reached board edge with no Queen found.");
      stepMath.textContent = `attackers = [${step.attackers.map(([r, c]) => `[${r},${c}]`).join(", ")}]`;
    } else {
      stepKicker.textContent = t("สรุปผลลัพธ์", "Final result");
      stepTitle.textContent = t(`พบควีนที่โจมตีราชาได้ทั้งหมด ${step.attackers.length} ตัว`, `Total attacking Queens: ${step.attackers.length}`);
      stepBody.textContent = step.attackers.length > 0
        ? t(`พิกัด: ${step.attackers.map(([r, c]) => `[${r},${c}]`).join(", ")}`, `Coordinates: ${step.attackers.map(([r, c]) => `[${r},${c}]`).join(", ")}`)
        : t("ไม่มีควีนตัวใดโจมตีราชาได้", "No Queens can attack the King.");
      stepMath.textContent = `result = [${step.attackers.map(([r, c]) => `[${r},${c}]`).join(", ")}]`;
      showFeedback(shell, "success", t(`โจมตีได้ ${step.attackers.length} ตัว`, `${step.attackers.length} attacking Queen(s)`));
    }

    const queenSet = new Set(data.queens.map(([r, c]) => `${r},${c}`));
    const raySet = new Set(step.rayCells);
    chessGrid.replaceChildren();
    for (let r = 0; r < BOARD_SIZE; r += 1) {
      for (let c = 0; c < BOARD_SIZE; c += 1) {
        const key = `${r},${c}`;
        const isKing = r === data.king[0] && c === data.king[1];
        const isQueen = queenSet.has(key);
        const isDark = (r + c) % 2 === 1;
        const isRay = raySet.has(key);
        const isAttacker = step.attackerSet.has(key);
        const symbol = isKing ? "♔" : isQueen ? "♛" : "";
        chessGrid.append(
          element(
            "div",
            `rk-cell ${isDark ? "is-dark" : "is-light"}${isKing ? " is-rook" : ""}${isRay ? " is-ray" : ""}${isAttacker ? " is-captured" : ""}`,
            symbol,
          ),
        );
      }
    }

    logList.replaceChildren(
      ...steps.map((s, idx) => {
        const btn = element("button", `obp-log-chip${idx === stepIndex ? " is-current" : ""}`);
        btn.type = "button";
        if (s.kind === "intro") btn.textContent = t("เริ่ม", "Start");
        else if (s.kind === "ray") btn.textContent = `${KING_DIRS[s.dirIdx].arrow} ${s.hit ? "♛" : "·"}`;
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
        ? t(`พบควีนโจมตีได้ ${step.attackers.length} ตัว`, `${step.attackers.length} attacking Queen(s)`)
        : t(`ขั้นที่ ${stepIndex} / ${steps.length - 1} · พบ ${step.attackers.length} ตัว`, `Step ${stepIndex} / ${steps.length - 1} · Found: ${step.attackers.length}`),
      done ? "success" : "",
    );
  }

  render();
}
