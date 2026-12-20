import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  labelledInput,
  randomInteger,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const MIN_STONES = 2;
const MAX_STONES = 10;
const DEFAULT_STONES = 6;
const MAX_WEIGHT = 20;
const AUTO_DELAY_MS = 1500;

function defaultStones() {
  return [2, 7, 4, 1, 8, 1];
}

function shuffle(values) {
  const copy = [...values];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapAt = randomInteger(0, index);
    [copy[index], copy[swapAt]] = [copy[swapAt], copy[index]];
  }
  return copy;
}

function randomStones() {
  const count = randomInteger(MIN_STONES, Math.min(MAX_STONES, 7));
  return shuffle(Array.from({ length: count }, () => randomInteger(1, MAX_WEIGHT)));
}

function sortDescending(values) {
  return [...values].sort((a, b) => b - a);
}

function parseStones(value) {
  const list = value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .map(Number);
  if (list.length < MIN_STONES || list.length > MAX_STONES) return null;
  if (list.some((number) => !Number.isInteger(number) || number <= 0 || number > MAX_WEIGHT)) return null;
  return list;
}

function buildSteps(values) {
  const steps = [];
  let current = sortDescending(values);
  steps.push({ kind: "start", stones: current, first: null, second: null, next: null, formula: "" });
  while (current.length > 1) {
    const [first, second, ...rest] = current;
    const difference = first - second;
    const next = sortDescending(difference > 0 ? [difference, ...rest] : rest);
    steps.push({ kind: "round", stones: current, first, second, next, formula: `${first} − ${second} = ${difference}` });
    current = next;
  }
  steps.push({ kind: "result", stones: current, first: null, second: null, next: null, formula: "" });
  return steps;
}

function finalWeight(values) {
  const steps = buildSteps(values);
  return steps[steps.length - 1].stones[0];
}

function treeNodes(steps, stepIndex) {
  if (stepIndex === 0) {
    return steps[0].stones.map((value, index) => ({ value, index, parent: null, depth: 0 }));
  }
  const nodes = [];
  const addChain = (values, parent, depth) => {
    values.forEach((value, index) => {
      const node = { value, index: nodes.length, parent, depth };
      nodes.push(node);
      addChain([value], node.index, depth + 1);
    });
  };
  addChain(steps[stepIndex].stones, null, 0);
  return nodes;
}

function drawMergePair(steps, stepIndex, host) {
  host.replaceChildren();
  if (stepIndex === 0) {
    host.append(
      element(
        "p",
        "ls-pair-hint",
        t(
          "เริ่มผสมรอบแรกเพื่อดูว่าหินสองก้อนนี้ถูกจับคู่กันอย่างไร",
          "Run the first round to see which two stones pair up.",
        ),
      ),
    );
    return;
  }
  const step = steps[stepIndex];
  if (step.kind === "result") {
    const final = element("div", "ls-pair-final");
    final.append(element("span", "ls-pair-final-label", t("หินสุดท้ายที่เหลือ", "Last stone left")));
    final.append(element("strong", "ls-pair-final-value", String(step.stones[0])));
    host.append(final);
    return;
  }

  const pair = element("div", "ls-pair");
  const left = element("div", "ls-pair-node");
  left.append(element("span", "ls-pair-node-label", t("หินตัวแรก (หนักที่สุด)", "First stone (heaviest)")));
  left.append(element("strong", "ls-pair-node-value", String(step.first)));

  const middle = element("div", "ls-pair-mid");
  if (step.first === step.second) {
    middle.append(element("span", "ls-pair-op", t("เท่ากัน → สลายทั้งคู่", "Equal → both disappear")));
  } else {
    middle.append(element("span", "ls-pair-op", `${step.first} − ${step.second}`));
    middle.append(element("span", "ls-pair-result", String(step.first - step.second)));
  }

  const right = element("div", "ls-pair-node");
  right.append(element("span", "ls-pair-node-label", t("หินตัวที่สอง", "Second stone (second heaviest)")));
  right.append(element("strong", "ls-pair-node-value", String(step.second)));

  const outcome = element("div", "ls-pair-outcome");
  if (step.first === step.second) {
    outcome.append(
      element("span", "ls-pair-outcome-label", t("ผลลัพธ์ (ไม่มีหินใหม่)", "Result (no new stone)")),
      element("strong", "ls-pair-outcome-value is-empty", t("—", "—")),
    );
  } else {
    outcome.append(
      element("span", "ls-pair-outcome-label", t("หินใหม่ที่นำกลับเข้ากอง", "New stone returned to the pile")),
      element("strong", "ls-pair-outcome-value", String(step.first - step.second)),
    );
  }

  pair.append(left, middle, right, outcome);
  host.append(pair);
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Last Stone Weight — ผสมหินทีละรอบ", "Last Stone Weight — merge two stones each round"),
    description: t(
      "ทุกครั้งหยิบหินหนักสุดสองก้อนมาผสม ถ้าไม่เท่ากันก็เหลือผลต่าง (ถ้าเท่ากันทั้งคู่ก็สลาย) ดูขั้นทีละครั้งแล้วตอบว่าหินตัวสุดท้ายมีน้ำหนักเท่าไร",
      "Each round take the two heaviest stones. If they differ, the difference survives; if they are equal, both vanish. Advance one round at a time and report the last stone's weight.",
    ),
  });

  let stones = defaultStones();
  let steps = buildSteps(stones);
  let stepIndex = 0;
  let autoTimer = null;

  const board = element("div", "ls-board");
  const inputLabel = labelledInput(
    t("น้ำหนักหินเริ่มต้น (จำนวนเต็มบ่อยากกว่า 0 คั่นด้วยจุลภาค)", "Starting weights (whole numbers > 0, comma separated)"),
    { value: stones.join(", "), placeholder: "2, 7, 4, 1, 8, 1" },
  );
  
  const inputHint = element(
    "p",
    "ls-input-hint",
    t(
      `ใช้ได้ ${MIN_STONES}–${MAX_STONES} ก้อน ค่าน้ำหนัก 1–${MAX_WEIGHT}`,
      `${MIN_STONES}–${MAX_STONES} stones, each weight 1–${MAX_WEIGHT}.`,
    ),
  );
  inputHint.id = "ls-input-hint";
  board.append(inputLabel.label, inputHint);

  const statusLine = element("p", "ls-status");
  board.append(statusLine);

  const stage = element("section", "ls-stage");
  const laneLabel = element("p", "ls-lane-label", t("หินบนกระดาน (เรียงจากหนักที่สุด)", "Stones on the board (heaviest first)"));
  const stonesRow = element("div", "ls-stones");
  const legend = element("div", "ls-legend");
  legend.append(
    element("span", "ls-legend-item", t("กำลังผสมสองก้อนนี้", "The two stones about to merge")),
    element("span", "ls-legend-item", t("หินที่เหลือหลังผสม", "Stones left after the merge")),
  );
  stage.append(laneLabel, stonesRow, legend);
  board.append(stage);

  const stepCard = element("section", "ls-step");
  const stepKicker = element("p", "ls-step-kicker");
  const stepTitle = element("h3", "ls-step-title");
  const stepBody = element("p", "ls-step-body");
  const stepMath = element("p", "ls-step-math");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath);
  board.append(stepCard);

  const pairBox = element("section", "ls-pair-box");
  const treeLabel = element("p", "ls-lane-label", t("คู่ที่ผสมในรอบนี้", "The pair in this round"));
  const pairHost = element("div", "ls-pair-host");
  pairBox.append(treeLabel, pairHost);
  board.append(pairBox);

  const historyTitle = element("p", "ls-lane-label", t("ทุกขั้น (คลิกเพื่อกลับไปดูขั้นนั้น)", "Every step (click to jump back)"));
  const historyList = element("div", "ls-history");

  const details = element("details", "ls-details");
  details.append(
    element("summary", "", t("ดูคำตอบโดยสั้น ๆ (โอเวอร์วิว)", "See the short answer (overview)")),
    element("div", "ls-details-body"),
  );
  board.append(details);

  shell.board.append(board, statusLine);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), () => move(-1), "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), () => move(1), "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("วิธีทำ", "How it works"),
    t("หยิบสองก้อนที่หนักที่สุดแล้วลบกันออก", "Take the two heaviest and subtract"),
    t(
      "ทุกรอบเรียงหินจากน้ำหนักมากไปน้อย หยิบสองก้อนแรกมาผสม ถ้าไม่เท่ากันจะได้ a − b = c นำค่านี้ไปใส่กลับในกอง ถ้าเท่ากันได้ 0 จึงไม่มีหินใหม่ ทำซ้ำจนเหลือหินตัวเดียวหรือไม่เหลือเลย",
      "Each round sort heaviest first and take the first two. If they differ, a − b = c goes back into the heap; if they are equal the difference is 0, so nothing new is added. Repeat until one stone or none remains.",
    ),
  );

  const guide = element("section", "module-guide");
  guide.append(
    element("p", "section-label", t("กฎสามข้อ", "Three rules")),
    element("h3", "", t("เรียงจากหนักที่สุดก่อน", "Sort heaviest first")),
    element(
      "p",
      "",
      t("หินที่จะผสมคือสองก้อนที่หนักที่สุดเสมอ ไม่ใช่ก้อนที่อยู่ข้างหน้า", "The pair to merge is always the two heaviest stones, not the first two on screen."),
    ),
    element("h3", "", t("ถ้าไม่เท่ากันเหลือผลต่าง", "If they differ, the difference survives")),
    element(
      "p",
      "",
      t("เช่น 9 กับ 4 ได้ 5 แล้วนำ 5 ไปใส่กองใหม่", "e.g. 9 and 4 give 5, which goes back into the pile."),
    ),
    element("h3", "", t("ถ้าเท่ากันทั้งคู่ก็สลาย", "If they are equal, both disappear")),
    element("p", "", t("เช่น 5 กับ 5 ให้ 0 จึงไม่มีหินใหม่", "e.g. 5 and 5 give 0, so no new stone is added.")),
  );
  shell.sidebar.append(guide);

  const settings = element("section", "module-settings");
  settings.append(
    element("p", "section-label", t("ตั้งค่าการสุ่ม", "Randomization")),
    element("h2", "", t("จำนวนหินเริ่มต้น", "Starting stones")),
  );
  const countField = labelledInput(t(`จำนวนหิน (${MIN_STONES}–${MAX_STONES})`, `Number of stones (${MIN_STONES}–${MAX_STONES})`), {
    type: "number",
    value: DEFAULT_STONES,
    min: MIN_STONES,
    max: MAX_STONES,
    step: 1,
  });
  const applyButton = actionButton(t("ใช้ค่าและสุ่มหินใหม่", "Apply and randomize stones"), () => {
    const count = countField.input.valueAsNumber;
    const valid = Number.isInteger(count) && count >= MIN_STONES && count <= MAX_STONES;
    countField.input.setCustomValidity(
      valid
        ? ""
        : t(`ใส่จำนวนเต็ม ${MIN_STONES}–${MAX_STONES}`, `Enter a whole number from ${MIN_STONES} to ${MAX_STONES}.`),
    );
    if (!countField.input.reportValidity()) return;
    stones = randomStones();
    inputLabel.input.value = stones.join(", ");
    resetWalk();
  }, "button-outline");
  const randomHint = element(
    "p",
    "module-side-description setting-range",
    t(`น้ำหนักแต่ละก้อนสุ่ม 1–${MAX_WEIGHT}`, `Each stone is randomized from 1 to ${MAX_WEIGHT}.`),
  );
  settings.append(countField.label, randomHint, applyButton);
  shell.sidebar.append(settings);

  inputLabel.input.addEventListener("input", () => {
    inputLabel.input.setCustomValidity("");
    const parsed = parseStones(inputLabel.input.value);
    if (!parsed) {
      inputLabel.input.setAttribute("aria-invalid", "true");
      setStatus(
        shell,
        t(
          `ใส่จำนวนเต็ม ${MIN_STONES}–${MAX_STONES} ก้อน ค่าน้ำหนัก 1–${MAX_WEIGHT} คั่นด้วยจุลภาค (ยังแสดง ${stones.join(", ")})`,
          `Enter ${MIN_STONES}–${MAX_STONES} whole numbers, each 1–${MAX_WEIGHT}, comma separated. Showing the last valid pile: ${stones.join(", ")}.`,
        ),
        "error",
      );
      return;
    }
    inputLabel.input.removeAttribute("aria-invalid");
    stones = parsed;
    resetWalk();
  });

  render();
  setStatus(shell, t("เริ่มจากขั้นแรกกด \"ขั้นถัดไป\" ได้เลย", 'Start with "Next step" to walk through the first round.'));

  function resetWalk() {
    stopAuto();
    steps = buildSteps(stones);
    stepIndex = 0;
    clearFeedback(shell);
    render();
    setStatus(
      shell,
      t(`เตรียม ${stones.length} ก้อนเรียบร้อย กด "ขั้นถัดไป" เพื่อเริ่มผสม`, `Prepared ${stones.length} stones. Press "Next step" to start merging.`),
    );
  }

  function move(delta) {
    stopAuto();
    const next = Math.max(0, Math.min(steps.length, stepIndex + delta));
    if (next === stepIndex) return;
    stepIndex = next;
    clearFeedback(shell);
    render();
    setStatus(shell, t(`ขั้น ${stepIndex} / ${steps.length}`, `Step ${stepIndex} / ${steps.length}`), "");
  }

  function showResult() {
    stopAuto();
    stepIndex = steps.length - 1;
    clearFeedback(shell);
    render();
    setStatus(
      shell,
      t(`ขั้นสุดท้าย: น้ำหนักหินที่เหลือ ${steps[steps.length - 1].stones[0]}`, `Final step: remaining stone weight ${steps[steps.length - 1].stones[0]}`),
      "success",
    );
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
  }

  function stopAuto() {
    if (autoTimer !== null) {
      window.clearInterval(autoTimer);
      autoTimer = null;
    }
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
    autoButton.classList.remove("is-active");
  }

  function randomize() {
    stopAuto();
    stones = randomStones();
    inputLabel.input.value = stones.join(", ");
    resetWalk();
  }

  function restart() {
    inputLabel.input.value = stones.join(", ");
    resetWalk();
  }

  function render() {
    const step = steps[stepIndex];
    const isResult = step.kind === "result";
    const activeRound = step.kind === "round" ? step : null;

    stonesRow.replaceChildren(
      ...step.stones.map((value, index) => {
        let state = "";
        if (activeRound) {
          if (index === 0) state = " is-active is-first";
          else if (index === 1) state = " is-active is-second";
          else state = " is-pending";
        } else if (isResult) {
          state = value > 0 ? " is-result" : " is-empty";
        }
        const chip = element("span", `ls-stone${state}`, String(value));
        chip.setAttribute(
          "aria-label",
          t(`หินลำดับ ${index + 1} น้ำหนัก ${value}`, `Stone ${index + 1}, weight ${value}`),
        );
        return chip;
      }),
    );

    if (activeRound) {
      stepKicker.textContent = t(`รอบที่ ${stepIndex}`, `Round ${stepIndex}`);
      stepTitle.textContent = t(
        `ผสม ${activeRound.first} กับ ${activeRound.second}`,
        `Merge ${activeRound.first} with ${activeRound.second}`,
      );
      stepBody.textContent =
        activeRound.first === activeRound.second
          ? t("เท่ากัน จึงสลายทั้งสองก้อน ไม่มีหินใหม่", "They are equal, so both disappear and nothing new is added.")
          : t(
              `หนักกว่าลบออก ${activeRound.second} ก็เหลือ ${activeRound.first} − ${activeRound.second} แล้วนำกลับเข้ากอง`,
              `The heavier minus the lighter gives ${activeRound.first} − ${activeRound.second}, which goes back in.`,
            );
      stepMath.textContent = t(
        `${activeRound.formula} → เหลือ ${activeRound.next.join(", ") || "—"}`,
        `${activeRound.formula} → left: ${activeRound.next.join(", ") || "—"}`,
      );
      showFeedback(
        shell,
        "success",
        t(`รอบนี้เหลือหิน ${activeRound.next.length} ก้อน`, `After this round there are ${activeRound.next.length} stone(s).`),
      );
    } else if (step.kind === "start") {
      stepKicker.textContent = t("เริ่มต้น", "Start");
      stepTitle.textContent = t(`กองเริ่มต้น ${stones.length} ก้อน`, `Starting pile of ${stones.length} stones`);
      stepBody.textContent = t(
        "เรียงหินจากน้ำหนักมากไปน้อย แล้วเริ่มผสมจากสองก้อนที่หนักที่สุด",
        "Sort the stones heaviest first, then begin with the two heaviest.",
      );
      stepMath.textContent = stones.join(", ");
      clearFeedback(shell);
    } else {
      stepKicker.textContent = t("สรุปผลลัพธ์", "Final result");
      stepTitle.textContent = t(
        step.stones[0] > 0 ? `หินตัวสุดท้ายมีน้ำหนัก ${step.stones[0]}` : "ไม่เหลือหินใดๆ",
        step.stones[0] > 0 ? `The last stone weighs ${step.stones[0]}` : "No stone remains",
      );
      stepBody.textContent = t(
        "ผสานไปทุกรอบจนเหลือหินตัวเดียว (หรือไม่เหลือเลย) ค่าที่ได้คือคำตอบของปัญหา",
        "Every round has been merged until one stone (or none) remains — that value is the answer.",
      );
      stepMath.textContent = `last stone weight = ${step.stones[0]}`;
      showFeedback(shell, "success", t(`คำตอบคือ ${step.stones[0]}`, `The answer is ${step.stones[0]}.`));
    }

    drawMergePair(steps, stepIndex, pairHost);

    historyList.replaceChildren(
      ...steps.map((item, index) => {
        const button = element("button", `ls-history-chip${index === stepIndex ? " is-current" : ""}`);
        button.type = "button";
        button.textContent =
          item.kind === "start"
            ? t("เริ่ม", "Start")
            : item.kind === "result"
              ? t("สรุป", "Result")
              : `${item.first}−${item.second}`;
        button.setAttribute(
          "aria-label",
          item.kind === "start"
            ? t("ขั้นเริ่มต้น", "Start step")
            : item.kind === "result"
              ? t("ขั้นสรุปผล", "Result step")
              : t(`รอบที่ ${index}: ${item.first} ลบ ${item.second}`, `Round ${index}: ${item.first} minus ${item.second}`),
        );
        button.addEventListener("click", () => {
          stopAuto();
          stepIndex = index;
          clearFeedback(shell);
          render();
        });
        return button;
      }),
    );

    const summaryParts = steps.map((item) => {
      if (item.kind === "start") return stones.join(", ");
      if (item.kind === "round") return `${item.first} − ${item.second} = ${item.first - item.second}`;
      return `${item.stones[0]}`;
    });
    details.lastElementChild.replaceChildren(
      element(
        "p",
        "ls-details-text",
        t(`เริ่มจาก ${stones.join(", ")} → ${summaryParts.slice(1).join(" → ")}`, `${stones.join(", ")} → ${summaryParts.slice(1).join(" → ")}`),
      ),
      element(
        "p",
        "ls-details-text",
        t(`คำตอบ: หินตัวสุดท้ายมีน้ำหนัก ${finalWeight(stones)}`, `Answer: the last stone weighs ${finalWeight(stones)}.`),
      ),
    );

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = stepIndex === steps.length - 1;
    resultButton.disabled = stepIndex === steps.length - 1;

    setStatus(
      shell,
      isResult
        ? t(`ขั้นสุดท้าย: น้ำหนักหินที่เหลือ ${step.stones[0]}`, `Final step: remaining stone weight ${step.stones[0]}`)
        : t(`ขั้น ${stepIndex} / ${steps.length}`, `Step ${stepIndex} / ${steps.length}`),
      isResult ? "success" : "",
    );
  }
}
