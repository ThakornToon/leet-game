import {
  DEFAULT_INS,
  DIRS,
  MAX_INS,
  MIN_INS,
  buildRobotBoundedSteps,
  randomizeRobotInstructions,
} from "./robot-bounded-core.js";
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

const AUTO_DELAY_MS = 750;

function statBox(label, value, accent = false) {
  const item = element("div", `obp-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "obp-stat-label", label), element("strong", "obp-stat-value", value));
  return item;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Robot Bounded In Circle", "Robot Bounded In Circle"),
    description: t(
      "หุ่นยนต์เริ่มที่ (0, 0) หันหน้าขึ้นทิศเหนือ (↑) ทำตามชุดคำสั่ง G/L/R ครบ 1 รอบ แล้วตรวจว่าจะวนอยู่ในวงจำกัดหรือไม่",
      "The robot starts at (0, 0) facing North (↑). Execute G/L/R instructions once and check if it stays bounded in a circle.",
    ),
  });

  let insLen = DEFAULT_INS;
  let instructions = "GGLLGG";
  let steps = buildRobotBoundedSteps(instructions);
  let stepIndex = 0;
  let autoTimer = null;

  const statsRow = element("div", "obp-stats");

  const stepCard = element("section", "obp-step-card");
  const stepKicker = element("p", "obp-step-kicker", "");
  const stepTitle = element("h3", "obp-step-title", "");
  const stepBody = element("p", "obp-step-body", "");
  const stepMath = element("p", "obp-step-math", "");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath);

  const gridWrap = element("div", "obp-stage");
  const grid = element("div", "obp-grid");
  gridWrap.append(grid);

  const cmdStrip = element("div", "number-tiles");

  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("ลำดับคำสั่ง (คลิกเพื่อข้ามไปขั้นนั้น)", "Instruction history (click to jump)"));
  const logList = element("div", "obp-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, stepCard, gridWrap, cmdStrip, logSection);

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
    t("เงื่อนไขหลังจบ 1 รอบ", "Condition after 1 pass"),
    t(
      "หากจบ 1 รอบแล้วหุ่นยนต์กลับมาที่ (0, 0) หรือทิศทางเปลี่ยนไปจากทิศเหนือ (dir ≠ 0) หุ่นยนต์จะวนกลับมาที่เดิมได้ภายในไม่เกิน 4 รอบ",
      "If after 1 pass the robot is back at (0, 0) or facing a non-North direction (dir ≠ 0), it is guaranteed to return within 4 cycles.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("จำลองคำสั่ง 1 รอบ", "Single-pass simulation"),
    t("ติดตามเฉพาะพิกัด (x, y) และทิศทาง dir", "Tracks only coordinates (x, y) and facing direction."),
    [
      [t("เวลา", "Time"), "O(N)", t("N = ความยาวคำสั่ง", "N = instruction length")],
      [t("หน่วยความจำ", "Space"), "O(1)", t("เก็บ x, y, dir", "Constant variables x, y, dir")],
    ],
  );

  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนคำสั่ง", "Instruction count"),
    min: MIN_INS,
    max: MAX_INS,
    initial: insLen,
    onApply(nextLen) {
      stopAuto();
      insLen = nextLen;
      instructions = randomizeRobotInstructions(insLen);
      rebuild();
    },
  });

  function rebuild() {
    steps = buildRobotBoundedSteps(instructions);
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
    instructions = randomizeRobotInstructions(insLen);
    rebuild();
  }

  function render() {
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;
    const dirInfo = DIRS[step.dir];

    statsRow.replaceChildren(
      statBox(t("คำสั่ง", "Command"), `${Math.max(0, step.cmdIndex + 1)} / ${instructions.length}`),
      statBox(t("พิกัด (x, y)", "Position"), `(${step.x}, ${step.y})`),
      statBox(t("ทิศทาง", "Facing"), `${dirInfo.arrow} ${t(dirInfo.nameTh, dirInfo.nameEn)}`),
      statBox(
        t("สถานะวงรอบ", "Bounded"),
        done ? (step.bounded ? "true" : "false") : t("กำลังเดิน", "Moving"),
        done && step.bounded,
      ),
    );

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Initial state");
      stepTitle.textContent = t("หุ่นยนต์อยู่ที่ (0, 0) หันหน้าไปทิศเหนือ (↑)", "Robot starts at (0, 0) facing North (↑)");
      stepBody.textContent = t(
        `มีคำสั่ง "${instructions}" กด "ขั้นถัดไป" เพื่อดูการเดินและหมุนตัวทีละคำสั่ง`,
        `Queued "${instructions}". Press "Next step" to trace each move and turn.`,
      );
      stepMath.textContent = t("เงื่อนไขวงจำกัด: (x === 0 && y === 0) || (dir !== 0)", "Bounded condition: (x === 0 && y === 0) || (dir !== 0)");
    } else if (step.kind === "cmd") {
      stepKicker.textContent = t(`คำสั่งที่ ${step.cmdIndex + 1} / ${instructions.length}`, `Command ${step.cmdIndex + 1} / ${instructions.length}`);
      if (step.cmd === "G") {
        stepTitle.textContent = t(`G: เดินหน้า 1 ช่อง → (${step.x}, ${step.y})`, `G: Go forward → (${step.x}, ${step.y})`);
        stepBody.textContent = t(`เดินตามทิศ ${dirInfo.arrow} ไปยังตำแหน่ง (${step.x}, ${step.y})`, `Moved 1 unit in direction ${dirInfo.arrow}.`);
      } else if (step.cmd === "L") {
        stepTitle.textContent = t(`L: หมุนซ้าย 90° → ${dirInfo.arrow}`, `L: Turn left 90° → ${dirInfo.arrow}`);
        stepBody.textContent = t(`หุ่นยนต์อยู่จุดเดิม (${step.x}, ${step.y}) แต่หันไปทิศ ${t(dirInfo.nameTh, dirInfo.nameEn)}`, `Stays at (${step.x}, ${step.y}), now facing ${t(dirInfo.nameTh, dirInfo.nameEn)}.`);
      } else {
        stepTitle.textContent = t(`R: หมุนขวา 90° → ${dirInfo.arrow}`, `R: Turn right 90° → ${dirInfo.arrow}`);
        stepBody.textContent = t(`หุ่นยนต์อยู่จุดเดิม (${step.x}, ${step.y}) แต่หันไปทิศ ${t(dirInfo.nameTh, dirInfo.nameEn)}`, `Stays at (${step.x}, ${step.y}), now facing ${t(dirInfo.nameTh, dirInfo.nameEn)}.`);
      }
      stepMath.textContent = `pos = (${step.x}, ${step.y})  |  dir = ${step.dir} (${dirInfo.arrow})`;
    } else {
      stepKicker.textContent = t("สรุปผลลัพธ์", "Final result");
      stepTitle.textContent = step.bounded
        ? t("วนอยู่ในวงจำกัด (true)", "Bounded in a circle (true)")
        : t("เดินหลุดออกนอกวงเรื่อยๆ (false)", "Moves away forever (false)");
      stepBody.textContent = step.x === 0 && step.y === 0
        ? t("จบ 1 รอบแล้วกลับมาที่จุดเริ่มต้น (0, 0) พอดี", "Returned directly to (0, 0) after 1 cycle.")
        : step.dir !== 0
          ? t(`แม้ไม่ได้อยู่ที่ (0, 0) แต่ทิศทางเปลี่ยนเป็น ${dirInfo.arrow} จึงจะวนกลับมาที่เดิมได้`, `Not at (0, 0), but direction changed to ${dirInfo.arrow}, so it will loop back.`)
          : t(`จบที่ (${step.x}, ${step.y}) และยังหันทิศเหนือ (↑) เหมือนเดิม จึงขยับออกไปเรื่อยๆ ทุกรอบ`, `Ended at (${step.x}, ${step.y}) still facing North (↑), so it drifts away every cycle.`);
      stepMath.textContent = `(${step.x}, ${step.y}), dir=${step.dir} (${dirInfo.arrow})  →  ${step.bounded}`;
      showFeedback(
        shell,
        step.bounded ? "success" : "error",
        step.bounded ? `true — (${step.x}, ${step.y}) ${dirInfo.arrow}` : `false — (${step.x}, ${step.y}) ${dirInfo.arrow}`,
      );
    }

    const fullTrail = steps[steps.length - 1].trail;
    const xs = fullTrail.map((p) => p[0]);
    const ys = fullTrail.map((p) => p[1]);
    const minX = Math.min(-1, ...xs);
    const maxX = Math.max(1, ...xs);
    const minY = Math.min(-1, ...ys);
    const maxY = Math.max(1, ...ys);
    const cols = maxX - minX + 1;
    const visitedSet = new Set(step.trail.map(([x, y]) => `${x},${y}`));

    grid.style.setProperty("--obp-cols", String(cols));
    grid.replaceChildren();
    for (let y = maxY; y >= minY; y -= 1) {
      for (let x = minX; x <= maxX; x += 1) {
        const isCurrent = x === step.x && y === step.y;
        const isOrigin = x === 0 && y === 0;
        const isVisited = visitedSet.has(`${x},${y}`);
        const cell = element(
          "div",
          `obp-cell${isOrigin ? " is-start" : ""}${isVisited ? " is-active" : ""}`,
        );
        cell.append(
          element("span", "obp-cell-coord", `${x},${y}`),
          element("strong", "obp-cell-val", isCurrent ? dirInfo.arrow : isOrigin ? "O" : isVisited ? "·" : ""),
        );
        grid.append(cell);
      }
    }

    cmdStrip.replaceChildren(
      ...[...instructions].map((c, idx) =>
        element(
          "span",
          `choice-tile${step.kind === "cmd" && idx === step.cmdIndex ? " is-selected" : ""}${idx <= step.cmdIndex && (step.kind !== "cmd" || idx < step.cmdIndex) ? " is-matched" : ""}`,
          c,
        ),
      ),
    );

    logList.replaceChildren(
      ...steps.map((s, idx) => {
        const btn = element("button", `obp-log-chip${idx === stepIndex ? " is-current" : ""}`);
        btn.type = "button";
        if (s.kind === "intro") btn.textContent = t("เริ่ม", "Start");
        else if (s.kind === "cmd") btn.textContent = `${s.cmdIndex + 1}:${s.cmd}`;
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
        ? step.bounded
          ? t(`วนในวงจำกัด (true)`, `Bounded in circle (true)`)
          : t(`หลุดออกนอกวง (false)`, `Unbounded (false)`)
        : t(`ขั้นที่ ${stepIndex} / ${steps.length - 1} · (${step.x}, ${step.y}) ${dirInfo.arrow}`, `Step ${stepIndex} / ${steps.length - 1} · (${step.x}, ${step.y}) ${dirInfo.arrow}`),
      done ? (step.bounded ? "success" : "error") : "",
    );
  }

  render();
}
