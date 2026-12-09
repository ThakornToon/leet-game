import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  randomInteger,
  randomSize,
  randomSizeLimitControl,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("จำลองอุกกาบาตชนกัน", "Simulate asteroid collisions"),
    description: t(
      "อุกกาบาตบวกเคลื่อนไปทางขวา อุกกาบาตลบเคลื่อนไปทางซ้าย เมื่อชนกัน ขนาดที่เล็กกว่าจะสลาย",
      "Positive asteroids move right and negative ones move left. When they collide, the smaller asteroid is destroyed.",
    ),
  });
  let asteroids = [5, 10, -5];
  let maxAsteroids = 100;
  let nextIndex = 0;
  let survivors = [];
  let trace = [];
  let history = [];
  let finished = false;
  const incoming = element("div", "asteroid-lane");
  const survivorLane = element("div", "asteroid-survivors");
  const traceList = element("ol", "collision-log");
  const answerField = element("input", "module-input asteroid-answer");
  answerField.type = "text";
  answerField.placeholder = t("เช่น 5, 10", "e.g. 5, 10");
  answerField.setAttribute("aria-label", t("ลำดับอุกกาบาตที่เหลือ", "Surviving asteroids in order"));
  const answerLabel = element("label", "module-field", t("อุกกาบาตที่เหลือ (คั่นด้วยจุลภาค)", "Survivors (comma-separated)"));
  answerLabel.append(answerField);
  const checkButton = actionButton(t("ตรวจคำตอบ", "Check answer"), checkAnswer, "button-primary");
  const panel = sidePanel(
    shell.sidebar,
    t("ทำนายผล", "Predict the outcome"),
    t("ใครจะรอด?", "Who survives?"),
    t(
      "ส่งลำดับอุกกาบาตที่เหลือหลังชนกันทั้งหมด ใช้เครื่องหมายลบกับอุกกาบาตที่ไปทางซ้าย",
      "Submit the surviving asteroids in order. Use a minus sign for asteroids moving left.",
    ),
  );
  panel.append(answerLabel, checkButton);
  const rules = element("section", "module-guide");
  rules.append(
    element("p", "section-label", t("ทิศทาง", "Directions")),
    element("h3", "", t("ชนกันเมื่อวิ่งสวนทาง", "Collisions happen head-on")),
    element("p", "", t("ตัวที่เคลื่อนไปทางขวาชนตัวที่เคลื่อนไปทางซ้ายซึ่งอยู่ถัดไป", "A right-moving asteroid can collide with the next left-moving asteroid.")),
  );
  shell.sidebar.append(rules);
  shell.board.append(
    element("p", "lane-label", t("กำลังเข้าสู่เส้นทาง", "Incoming asteroids")),
    incoming,
    element("p", "lane-label", t("ตัวที่ยังเหลือ", "Survivors")),
    survivorLane,
    traceList,
  );
  shell.actions.append(
    actionButton(t("ประมวลผลตัวถัดไป", "Process next asteroid"), processNext, "button-primary"),
    actionButton(t("ย้อนหนึ่งขั้น", "Undo one step"), undoStep, "button-secondary"),
    actionButton(t("สุ่มอุกกาบาตชุดใหม่", "Randomize asteroid set"), newPuzzle, "button-outline"),
  );
  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนดาวเคราะห์น้อยสูงสุด", "Maximum number of asteroids"),
    min: 6,
    max: 100,
    onApply: (value) => {
      maxAsteroids = value;
      newPuzzle();
    },
  });

  function render() {
    incoming.replaceChildren(
      ...asteroids.map((value, index) => {
        const token = element(
          "span",
          `asteroid-token${index === nextIndex ? " is-incoming" : ""}${index < nextIndex ? " is-processed" : ""}`,
          `${value > 0 ? "→" : "←"} ${Math.abs(value)}`,
        );
        token.setAttribute("aria-label", t(`${value > 0 ? "ขวา" : "ซ้าย"} ขนาด ${Math.abs(value)}`, `${value > 0 ? "Right" : "Left"}, size ${Math.abs(value)}`));
        return token;
      }),
    );
    survivorLane.replaceChildren(
      ...(survivors.length
        ? survivors.map((value) => element("span", "asteroid-token is-processed", `${value > 0 ? "→" : "←"} ${Math.abs(value)}`))
        : [element("span", "lane-empty", t("ยังไม่มีผู้รอด", "No survivors yet"))]),
    );
    traceList.replaceChildren(
      ...(trace.length ? trace.map((message) => element("li", "", message)) : [element("li", "trace-empty", t("ผลการชนจะแสดงตรงนี้", "Collision results will appear here."))]),
    );
    shell.actions.children[0].disabled = finished;
    shell.actions.children[1].disabled = history.length === 0;
  }

  function simulate(values) {
    const stack = [];
    for (const current of values) {
      let destroyed = false;
      while (stack.length > 0 && stack[stack.length - 1] > 0 && current < 0) {
        const previous = stack[stack.length - 1];
        if (Math.abs(previous) < Math.abs(current)) {
          stack.pop();
          continue;
        }
        if (Math.abs(previous) === Math.abs(current)) stack.pop();
        destroyed = true;
        break;
      }
      if (!destroyed) stack.push(current);
    }
    return stack;
  }

  function processNext() {
    if (finished || nextIndex >= asteroids.length) return;
    history.push({ nextIndex, survivors: [...survivors], trace: [...trace], finished });
    const current = asteroids[nextIndex];
    nextIndex += 1;
    const nextSurvivors = [...survivors];
    let destroyed = false;
    const events = [];
    while (
      nextSurvivors.length > 0 &&
      nextSurvivors[nextSurvivors.length - 1] > 0 &&
      current < 0
    ) {
      const previous = nextSurvivors[nextSurvivors.length - 1];
      if (Math.abs(previous) < Math.abs(current)) {
        nextSurvivors.pop();
        events.push(t(`${previous} สลายเมื่อชน ${current}`, `${previous} is destroyed by ${current}.`));
        continue;
      }
      if (Math.abs(previous) === Math.abs(current)) {
        nextSurvivors.pop();
        events.push(t(`${previous} และ ${current} สลายพร้อมกัน`, `${previous} and ${current} destroy each other.`));
      } else {
        events.push(t(`${current} สลายเมื่อชน ${previous}`, `${current} is destroyed by ${previous}.`));
      }
      destroyed = true;
      break;
    }
    if (!destroyed) {
      nextSurvivors.push(current);
      if (events.length === 0) events.push(t(`${current} เคลื่อนต่อโดยไม่ชน`, `${current} continues without a collision.`));
    }
    survivors = nextSurvivors;
    trace = [...trace, ...events];
    finished = nextIndex >= asteroids.length;
    setStatus(
      shell,
      finished
        ? t(`จำลองครบแล้ว เหลือ ${survivors.length} ตัว`, `Simulation complete. ${survivors.length} asteroid(s) remain.`)
        : t(`ประมวลผลตัวที่ ${nextIndex} จาก ${asteroids.length} แล้ว`, `Processed asteroid ${nextIndex} of ${asteroids.length}.`),
      finished ? "success" : "",
    );
    render();
  }

  function undoStep() {
    const previous = history.pop();
    if (!previous) return;
    nextIndex = previous.nextIndex;
    survivors = previous.survivors;
    trace = previous.trace;
    finished = previous.finished;
    setStatus(shell, t("ย้อนกลับหนึ่งจังหวะแล้ว", "Undid one step."));
    render();
  }

  function checkAnswer() {
    const value = answerField.value.trim();
    if (value && !/^-?\d+(?:\s*,\s*-?\d+)*$/.test(value)) {
      answerField.setCustomValidity(t("ใส่จำนวนเต็มคั่นด้วยจุลภาค เช่น 5, -3, 8", "Enter integers separated by commas, e.g. 5, -3, 8."));
      answerField.reportValidity();
      return;
    }
    answerField.setCustomValidity("");
    const answer = value ? value.split(",").map((part) => Number(part.trim())) : [];
    const expected = simulate(asteroids);
    if (answer.length === expected.length && answer.every((item, index) => item === expected[index])) {
      setStatus(shell, t(`ถูกต้อง! อุกกาบาตที่เหลือคือ ${expected.join(", ") || "ไม่มี"}`, `Correct! The survivors are ${expected.join(", ") || "none"}.`), "success");
      showFeedback(shell, "success", t("ลำดับผู้รอดและทิศทางถูกต้อง", "The survivor order and directions are correct."));
    } else {
      setStatus(shell, t("ผลลัพธ์ยังไม่ตรง ลองจำลองการชนจากซ้ายไปขวาอีกครั้ง", "The result does not match. Simulate collisions from left to right again."), "error");
      showFeedback(shell, "error", t("ตรวจทั้งขนาด ทิศทาง และลำดับของตัวที่เหลือ", "Check the sizes, directions, and order of the survivors."));
    }
  }

  function newPuzzle() {
    const length = randomSize(6, maxAsteroids);
    asteroids = Array.from({ length }, () => {
      const size = randomInteger(1, 1000);
      return Math.random() < 0.5 ? size : -size;
    });
    nextIndex = 0;
    survivors = [];
    trace = [];
    history = [];
    finished = false;
    answerField.value = "";
    answerField.setCustomValidity("");
    clearFeedback(shell);
    setStatus(shell, t("กดประมวลผลตัวถัดไปเพื่อจำลองการเคลื่อนที่", "Process the next asteroid to continue the simulation."));
    render();
  }

  answerField.addEventListener("input", () => answerField.setCustomValidity(""));
  setStatus(shell, t("จำลองอุกกาบาตทีละตัว แล้วดูว่าใครเหลือรอด", "Process each asteroid and see who survives."));
  render();
}
