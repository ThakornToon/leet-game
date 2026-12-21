import {
  actionButton,
  createGameShell,
  element,
  labelledInput,
  randomSize,
  randomSizeLimitControl,
  setStatus,
  settingsPanel,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("ปีนบันได", "Climb the stairs"),
    description: t(
      "ขึ้นบันได n ขั้น โดยแต่ละครั้งก้าวได้ 1 หรือ 2 ขั้น แล้วหาว่ามีเส้นทางทั้งหมดกี่แบบ",
      "Climb n stairs, taking one or two steps each time. How many different ways can you reach the top?",
    ),
  });
  let steps = 6;
  let maxSteps = 45;
  let position = 0;
  let path = [];
  let waysWork = [];
  const target = element("p", "target-label", "");
  const stairView = element("div", "stair-view");
  const pathLabel = element("p", "stair-path");
  const waysTitle = element("p", "target-label", t("ตารางทดจำนวนวิธี", "Ways worksheet"));
  const waysBoard = element("div", "stair-ways-board");
  shell.board.append(target, stairView, pathLabel, waysTitle, waysBoard);

  const oneStep = actionButton(t("ก้าว 1 ขั้น", "Step 1"), () => takeStep(1), "button-outline");
  const twoSteps = actionButton(t("ก้าว 2 ขั้น", "Step 2"), () => takeStep(2), "button-outline");
  const undo = actionButton(t("ย้อนหนึ่งก้าว", "Undo one step"), undoStep, "button-secondary");
  shell.actions.append(oneStep, twoSteps, undo);
  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนขั้นสูงสุด", "Maximum number of steps"),
    min: 6,
    max: 45,
    onApply: (value) => {
      maxSteps = value;
      newPuzzle();
    },
  });

  const side = sidePanel(
    shell.sidebar,
    t("ส่งคำตอบ", "Submit your answer"),
    t("มีกี่วิธีขึ้นถึงยอด?", "How many ways reach the top?"),
    t("นับทุกลำดับการก้าวที่รวมกันได้เท่ากับจำนวนขั้นทั้งหมด", "Count every sequence of one- and two-step moves that reaches the top."),
  );
  const answerField = labelledInput(t("จำนวนวิธีทั้งหมด", "Total number of ways"), { type: "number", min: 1, value: "" });
  const check = actionButton(t("ตรวจจำนวนวิธี", "Check count"), checkAnswer, "button-primary");
  side.append(answerField.label, check);
  const guide = element("section", "module-guide");
  guide.append(
    element("p", "section-label", t("ลองจำลอง", "Try a path")),
    element("h3", "", t("ก้าวทีละ 1 หรือ 2", "Take one or two steps")),
    element("p", "", t("ปุ่มก้าวจะแสดงเส้นทางหนึ่งแบบ ใช้ย้อนหนึ่งก้าวเพื่อทดลองเส้นทางอื่น", "The step buttons show one path. Undo a step to try a different route.")),
    element("p", "", t("คำนวณแยกได้: จำนวนวิธีถึงขั้น i = วิธีถึง i−1 + วิธีถึง i−2 แตะขั้นใดก็ได้เมื่อค่าที่ต้องใช้อยู่แล้ว", "Work it out separately: ways to step i = ways to i−1 + ways to i−2. Tap any step once its required values are available.")),
  );
  shell.sidebar.append(guide);
  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าขั้นบันได", "Stair settings"),
    t("กำหนดจำนวนขั้น", "Choose the number of steps"),
  );
  const stairCountField = labelledInput(t("จำนวนขั้น (1–45)", "Number of steps (1–45)"), {
    type: "number",
    value: steps,
    min: 1,
    max: 45,
  });
  const startButton = actionButton(t("เริ่มโจทย์นี้", "Start this challenge"), () => {
    const nextSteps = Number(stairCountField.input.value);
    if (!Number.isInteger(nextSteps) || nextSteps < 1 || nextSteps > 45) {
      stairCountField.input.setCustomValidity(t("เลือกจำนวนขั้นตั้งแต่ 1 ถึง 45", "Choose a step count from 1 to 45."));
      stairCountField.input.reportValidity();
      return;
    }
    stairCountField.input.setCustomValidity("");
    startRound(nextSteps);
  });
  const randomizeButton = actionButton(
    t("สุ่มจำนวนขั้นและเริ่ม", "Randomize steps & start"),
    newPuzzle,
    "button-secondary",
  );
  stairCountField.input.addEventListener("input", () => stairCountField.input.setCustomValidity(""));
  settings.append(
    stairCountField.label,
    element(
      "p",
      "module-side-description",
      t("Constraints ของโจทย์: 1 ≤ n ≤ 45", "Problem constraint: 1 ≤ n ≤ 45"),
    ),
    startButton,
    randomizeButton,
  );

  function render() {
    target.replaceChildren(
      element("span", "", t("จำนวนขั้น", "Number of steps")),
      element("strong", "", String(steps)),
      element("span", "", t(` · อยู่ที่ขั้น ${position}`, ` · at step ${position}`)),
    );
    stairView.replaceChildren(
      ...Array.from({ length: steps + 1 }, (_, step) => {
        const marker = element("span", `stair-step${step === position ? " is-current" : ""}${step === steps ? " is-finish" : ""}`, String(step));
        marker.setAttribute("aria-label", t(
          step === steps ? `ขั้นที่ ${step}, ยอดบันได` : `ขั้นที่ ${step}`,
          step === steps ? `Step ${step}, top of the stairs` : `Step ${step}`,
        ));
        return marker;
      }),
    );
    pathLabel.textContent = path.length
      ? t(`เส้นทางนี้: ${path.join(" → ")} → ${position}`, `Path: ${path.join(" → ")} → ${position}`)
      : t("เส้นทางเริ่มต้น: 0", "Starting point: 0");
    waysBoard.replaceChildren(...Array.from({ length: steps + 1 }, (_, step) => {
      const value = waysWork[step];
      return actionButton(`${step}: ${value ?? "·"}`, () => fillWays(step), "stair-way-cell");
    }));
    oneStep.disabled = position + 1 > steps;
    twoSteps.disabled = position + 2 > steps;
    undo.disabled = path.length === 0;
  }

  function fillWays(step) {
    if (waysWork[step] !== null && waysWork[step] !== undefined) {
      for (let i = step; i < waysWork.length; i += 1) waysWork[i] = null;
      render();
      return;
    }
    if (step === 0) waysWork[step] = 1;
    else if (step === 1) waysWork[step] = 1;
    else {
      if (waysWork[step - 1] == null || waysWork[step - 2] == null) {
        setStatus(shell, t(`คำนวณขั้น ${step - 1} และ ${step - 2} ก่อน`, `Calculate steps ${step - 1} and ${step - 2} first.`), "error");
        return;
      }
      waysWork[step] = waysWork[step - 1] + waysWork[step - 2];
    }
    setStatus(shell, t(`จำนวนวิธีถึงขั้น ${step} = ${waysWork[step]}`, `Ways to step ${step} = ${waysWork[step]}`));
    render();
  }

  function takeStep(distance) {
    if (position + distance > steps) return;
    position += distance;
    path = [...path, distance];
    setStatus(shell, position === steps ? t("ถึงยอดแล้ว! ลองส่งจำนวนวิธีทั้งหมด", "You reached the top! Now submit the total number of ways.") : t(`ก้าวถึงขั้น ${position} แล้ว`, `Reached step ${position}.`));
    render();
  }

  function undoStep() {
    const distance = path.pop();
    if (distance === undefined) return;
    position -= distance;
    setStatus(shell, t("ย้อนกลับแล้ว ลองเลือกก้าวแบบอื่น", "Step undone. Try a different move."));
    render();
  }

  function countWays() {
    let previous = 1;
    let current = 1;
    for (let step = 2; step <= steps; step += 1) {
      [previous, current] = [current, previous + current];
    }
    return current;
  }

  function checkAnswer() {
    const answer = Number(answerField.input.value);
    if (!Number.isInteger(answer) || answer < 1) {
      answerField.input.setCustomValidity(t("ใส่จำนวนเต็มตั้งแต่ 1 ขึ้นไป", "Enter a whole number greater than or equal to 1."));
      answerField.input.reportValidity();
      return;
    }
    answerField.input.setCustomValidity("");
    if (answer === countWays()) {
      setStatus(shell, t(`ถูกต้อง มีทั้งหมด ${answer} วิธี`, `Correct! There are ${answer} possible ways.`), "success");
      showFeedback(shell, "success", t("นับจำนวนวิธีได้ถูกต้องแล้ว", "You counted the possible ways correctly."));
    } else {
      setStatus(shell, t(`คำตอบที่ส่งคือ ${answer} วิธี ลองนับเส้นทางทั้งหมดอีกครั้ง`, `You submitted ${answer}. Count all possible paths again.`), "error");
      showFeedback(shell, "error", t("ยังไม่ตรงกับจำนวนวิธีที่เป็นไปได้", "That does not match the number of possible paths."));
    }
  }

  function newPuzzle() {
    const nextSteps = randomSize(6, maxSteps);
    stairCountField.input.value = String(nextSteps);
    startRound(nextSteps);
  }

  function startRound(nextSteps) {
    steps = nextSteps;
    position = 0;
    path = [];
    waysWork = Array(steps + 1).fill(null);
    answerField.input.value = "";
    answerField.input.setCustomValidity("");
    setStatus(shell, t("เลือกก้าว 1 หรือ 2 ขั้นเพื่อทดลองเส้นทาง", "Choose a one- or two-step move to try a path."));
    shell.feedback.hidden = true;
    render();
  }

  answerField.input.addEventListener("input", () => answerField.input.setCustomValidity(""));
  setStatus(shell, t("เลือกก้าว 1 หรือ 2 ขั้นเพื่อทดลองเส้นทาง", "Choose a one- or two-step move to try a path."));
  render();
}
