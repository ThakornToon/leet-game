import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  randomInteger,
  setStatus,
  showFeedback,
  settingsPanel,
  sidePanel,
  t,
} from "./shared.js";
import { buildDiceRollSteps } from "./dice-rolls-target-sum-core.js";

const MIN_DICE = 2;
const MAX_DICE = 6;
const MIN_FACES = 2;
const MAX_FACES = 8;
const MAX_TARGET = 48;
const AUTO_DELAY = 420;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Number of Dice Rolls With Target Sum", "Number of Dice Rolls With Target Sum"),
    description: t(
      "ทอยลูกเต๋า n ลูก หน้า 1 ถึง f แล้วนับลำดับที่ผลรวมเป็น target โดยเติมตาราง DP ทีละลูกและทีละผลรวม",
      "Roll n dice with faces 1–f and count the ordered outcomes that sum to the target, filling a DP table one die and one sum at a time.",
    ),
  });

  let params = { dice: 3, faces: 6, target: 8 };
  let built = null;
  let index = 0;
  let timer = null;

  const metrics = element("div", "dice-metrics");
  const trackerLabel = element("p", "dice-tracker-label");
  const tracker = element("div", "dice-tracker");
  const tableWrap = element("div", "dice-table-wrap");
  const table = element("div", "dice-table");
  table.setAttribute("role", "grid");
  table.setAttribute("aria-label", t("ตาราง dp[ลูกเต๋า][ผลรวม]", "dp[dice][sum] table"));

  const bottom = element("div", "dice-bottom");
  const equationCard = element("section", "dice-card");
  const equationTitle = element("h3", "dice-card-title");
  const equationLine = element("div", "dice-equation-line");
  const equationNote = element("p", "dice-note");
  equationCard.append(equationTitle, equationLine, equationNote);

  const facesCard = element("section", "dice-card");
  const facesTitle = element("h3", "dice-card-title");
  const facesGrid = element("div", "dice-faces");
  facesCard.append(facesTitle, facesGrid);

  const answerLine = element("div", "dice-answer");
  answerLine.hidden = true;

  bottom.append(equationCard, facesCard);
  shell.board.append(metrics, trackerLabel, tracker, tableWrap, bottom, answerLine);
  tableWrap.append(table);

  const previous = actionButton(
    t("ขั้นก่อนหน้า", "Previous step"),
    () => move(-1),
    "button-outline",
  );
  const next = actionButton(
    t("ขั้นถัดไป", "Next step"),
    () => move(1),
    "button-primary",
  );
  const auto = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const result = actionButton(
    t("ไปที่ผลลัพธ์", "Jump to result"),
    jumpToResult,
    "button-outline",
  );
  const restart = actionButton(
    t("เริ่มใหม่", "Restart"),
    () => {
      stopAuto();
      index = 0;
      render();
    },
    "button-outline",
  );
  const random = actionButton(
    t("สุ่มพารามิเตอร์", "Randomize parameters"),
    randomize,
    "button-outline",
  );
  shell.actions.append(previous, next, auto, result, restart, random);
  previous.dataset.action = "previous";
  next.dataset.action = "next";
  auto.dataset.action = "auto";
  result.dataset.action = "result";
  restart.dataset.action = "restart";
  random.dataset.action = "randomize";

  const rulesPanel = sidePanel(
    shell.sidebar,
    t("กติกาและแนวคิด", "Rules and idea"),
    t("นับลำดับของลูกเต๋า", "Count ordered dice outcomes"),
    "",
  );
  const rulesDescription = element("p", "module-side-description");
  rulesPanel.append(rulesDescription);

  const formulaPanel = sidePanel(
    shell.sidebar,
    t("สูตรทีละขั้น", "Step-by-step formula"),
    t("dp[d][s] จาก dp[d-1][s-x]", "dp[d][s] from dp[d-1][s-x]"),
    t(
      "dp[0][0] = 1 และ dp[0][s] = 0 สำหรับ s > 0; dp[d][s] = ผลรวมของ dp[d-1][s-x] เมื่อ x = 1 ถึง min(f, s); คำตอบคือ dp[n][T]",
      "dp[0][0] = 1 and dp[0][s] = 0 for s > 0; dp[d][s] = sum of dp[d-1][s-x] for x = 1 to min(f, s); the answer is dp[n][T].",
    ),
  );
  formulaPanel.append(element("p", "module-side-description", t(
    "เวลา O(n·T·f) · พื้นที่ O(n·T)",
    "Time O(n·T·f) · Space O(n·T)",
  )));

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าเกม", "Game settings"),
    t("ลูกเต๋า หน้า และเป้าหมาย", "Dice, faces, and target"),
  );
  const diceField = numberField("n", t("จำนวนลูกเต๋า", "Number of dice"), params.dice, MIN_DICE, MAX_DICE);
  const facesField = numberField("f", t("หน้าต่อลูกเต๋า", "Faces per die"), params.faces, MIN_FACES, MAX_FACES);
  const targetField = numberField(
    "T",
    t("ผลรวมเป้าหมาย", "Target sum"),
    params.target,
    params.dice,
    Math.min(params.dice * params.faces, MAX_TARGET),
  );
  const settingMessage = element("p", "module-side-description setting-range");
  const applyButton = actionButton(
    t("ใช้ค่าและเริ่มใหม่", "Apply and restart"),
    applySettings,
    "button-outline",
  );
  applyButton.dataset.action = "apply";
  settings.append(diceField.label, facesField.label, targetField.label, settingMessage, applyButton);

  [diceField.input, facesField.input, targetField.input].forEach((input) => {
    input.addEventListener("input", () => {
      settingMessage.textContent = "";
    });
  });
  diceField.input.addEventListener("input", updateTargetBounds);
  facesField.input.addEventListener("input", updateTargetBounds);

  syncFields();
  reset();

  window.addEventListener("resize", () => {
    table.style.gridTemplateColumns = gridColumns();
  });

  function numberField(name, labelText, value, min, max) {
    const label = element("label", "module-field");
    label.append(element("span", "module-field-label", `${name} · ${labelText}`));
    const input = element("input");
    input.type = "number";
    input.min = String(min);
    input.max = String(max);
    input.step = "1";
    input.value = String(value);
    label.append(input);
    return { label, input };
  }

  function metric(label, value) {
    const item = element("div", "dice-metric");
    item.append(element("span", "", label), element("strong", "", value));
    return item;
  }

  function gridColumns() {
    const compact = window.matchMedia("(max-width: 760px)").matches;
    const labelWidth = compact ? 56 : 72;
    const minCell = compact ? 24 : 30;
    return `${labelWidth}px repeat(${built.target + 1}, minmax(${minCell}px, 1fr))`;
  }

  function syncFields() {
    diceField.input.value = String(params.dice);
    facesField.input.value = String(params.faces);
    targetField.input.value = String(params.target);
    targetField.input.min = String(params.dice);
    targetField.input.max = String(Math.min(params.dice * params.faces, MAX_TARGET));
  }

  function updateTargetBounds() {
    const dice = Number(diceField.input.value);
    const faces = Number(facesField.input.value);
    const min = Number.isInteger(dice) && dice >= 1 ? dice : 1;
    const max = Number.isInteger(dice) && Number.isInteger(faces) && dice >= 1 && faces >= 1
      ? Math.min(dice * faces, MAX_TARGET)
      : MAX_TARGET;
    targetField.input.min = String(min);
    targetField.input.max = String(max);
  }

  function applySettings() {
    const dice = Number(diceField.input.value);
    const faces = Number(facesField.input.value);
    const target = Number(targetField.input.value);
    const maxTarget = Math.min(dice * faces, MAX_TARGET);
    const valid = Number.isInteger(dice) && dice >= MIN_DICE && dice <= MAX_DICE
      && Number.isInteger(faces) && faces >= MIN_FACES && faces <= MAX_FACES
      && Number.isInteger(target) && target >= dice && target <= maxTarget;

    if (!valid) {
      const message = t(
        "ค่าไม่ถูกต้อง เลือก n ตั้งแต่ 2–6, f ตั้งแต่ 2–8 และ T ระหว่าง n ถึง n·f (ไม่เกิน 48)",
        "Invalid values: n must be 2–6, f must be 2–8, and T must be between n and n·f (at most 48).",
      );
      settingMessage.textContent = message;
      setStatus(shell, message, "error");
      return;
    }

    settingMessage.textContent = "";
    params = { dice, faces, target };
    reset();
  }

  function randomize() {
    stopAuto();
    const dice = randomInteger(MIN_DICE, MAX_DICE);
    const faces = randomInteger(MIN_FACES, MAX_FACES);
    const target = randomInteger(dice, Math.min(dice * faces, MAX_TARGET));
    params = { dice, faces, target };
    reset();
  }

  function reset() {
    stopAuto();
    built = buildDiceRollSteps(params);
    index = 0;
    updateRulesText();
    syncFields();
    render();
  }

  function updateRulesText() {
    rulesDescription.textContent = t(
      `มี ${params.dice} ลูกเต๋า แต่ละลูกออกหน้า 1–${params.faces} ได้เท่ากัน โจทย์ถามจำนวนลำดับที่ผลรวมเป็น ${params.target} ลำดับที่ต่างกันถือเป็นวิธีต่างกัน dp[d][s] คือจำนวนวิธีที่ใช้ d ลูกให้ผลรวม s`,
      `There are ${params.dice} dice, each showing 1–${params.faces} with equal chance. Count the ordered outcomes that sum to ${params.target}; different orders are different ways. dp[d][s] counts the ways to get sum s with d dice.`,
    );
  }

  function move(delta) {
    const nextIndex = Math.max(0, Math.min(built.steps.length - 1, index + delta));
    if (nextIndex === index) return;
    index = nextIndex;
    render();
  }

  function jumpToResult() {
    index = built.steps.length - 1;
    render();
  }

  function toggleAuto() {
    if (timer) {
      stopAuto();
      return;
    }
    if (index >= built.steps.length - 1) index = 0;
    auto.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    timer = setInterval(() => {
      if (index >= built.steps.length - 1) {
        stopAuto();
        return;
      }
      move(1);
    }, AUTO_DELAY);
  }

  function stopAuto() {
    if (timer) clearInterval(timer);
    timer = null;
    auto.textContent = t("เล่นอัตโนมัติ", "Auto play");
  }

  function render() {
    const step = built.steps[index];
    const isFinal = index === built.steps.length - 1;

    previous.disabled = index === 0;
    next.disabled = isFinal;
    result.disabled = isFinal;

    metrics.replaceChildren(
      metric(t("ลูกเต๋า", "Dice"), String(built.dice)),
      metric(t("หน้าต่อลูก", "Faces"), String(built.faces)),
      metric(t("เป้าหมาย", "Target"), String(built.target)),
      metric(t("ขั้น", "Step"), `${index + 1} / ${built.steps.length}`),
      metric(
        isFinal ? t("คำตอบ", "Answer") : t("ค่าปัจจุบัน", "Current value"),
        isFinal ? String(built.answer) : String(step.value),
      ),
    );

    trackerLabel.textContent = step.kind === "base"
      ? t("เริ่มจากลูกเต๋า 0 ลูก · dp[0][0] = 1", "Start with 0 dice · dp[0][0] = 1")
      : t(
        `กำลังคำนวณลูกเต๋าลูกที่ ${step.dice} · ผลรวม ${step.sum}`,
        `Processing die ${step.dice} · sum ${step.sum}`,
      );

    tracker.replaceChildren();
    for (let die = 1; die <= built.dice; die += 1) {
      const chip = element("span", "dice-chip", String(die));
      chip.setAttribute("aria-label", t(`ลูกเต๋าลูกที่ ${die}`, `Die ${die}`));
      if (die < step.dice) chip.classList.add("is-done");
      else if (die === step.dice && step.kind === "cell") chip.classList.add("is-current");
      tracker.append(chip);
    }

    table.style.gridTemplateColumns = gridColumns();
    table.replaceChildren();

    const corner = element("div", "dice-corner");
    corner.textContent = t("ลูก \\ รวม", "dice \\ sum");
    corner.setAttribute("aria-label", t("มุมตาราง: ลูกเต๋ากับผลรวม", "Table corner: dice and sum"));
    table.append(corner);

    for (let sum = 0; sum <= built.target; sum += 1) {
      const head = element("div", "dice-sum-head", String(sum));
      head.setAttribute("role", "columnheader");
      head.setAttribute("aria-label", t(`ผลรวม ${sum}`, `sum ${sum}`));
      table.append(head);
    }

    for (let die = 0; die <= built.dice; die += 1) {
      const rowHead = element("div", "dice-row-head", die === 0 ? t("0 ลูก", "0 dice") : String(die));
      rowHead.setAttribute("role", "rowheader");
      rowHead.setAttribute("aria-label", t(`ลูกเต๋า ${die}`, `${die} dice`));
      table.append(rowHead);

      for (let sum = 0; sum <= built.target; sum += 1) {
        const cell = element("div", "dice-cell");
        cell.setAttribute("role", "gridcell");

        const isCurrent = die === step.dice && sum === step.sum;
        const isComplete = die === 0 || die < step.dice || (die === step.dice && sum <= step.sum);
        const contributing = step.kind === "cell"
          && die === step.dice - 1
          && step.contributions.some((contribution) => contribution.fromSum === sum);
        const value = isComplete ? (die === step.dice ? step.row : built.rows[die])[sum] : null;
        const valueText = value === null || value === undefined
          ? t("ยังไม่คำนวณ", "not calculated")
          : String(value);

        cell.setAttribute(
          "aria-label",
          t(`ลูกเต๋า ${die} ผลรวม ${sum}: ${valueText}`, `dice ${die}, sum ${sum}: ${valueText}`),
        );

        if (!isComplete) {
          cell.classList.add("is-pending");
          cell.textContent = "—";
        } else {
          cell.textContent = valueText;
          if (isCurrent) cell.classList.add("is-current");
          else if (contributing) cell.classList.add("is-contributing");
          else cell.classList.add("is-computed");

          if (isFinal && die === built.dice && sum === built.target) {
            cell.classList.add("is-answer");
          }
        }

        table.append(cell);
      }
    }

    equationTitle.textContent = step.kind === "base"
      ? t("ฐานของตาราง", "Base case")
      : t(
        `ขั้น ${index + 1} · dp[${step.dice}][${step.sum}]`,
        `Step ${index + 1} · dp[${step.dice}][${step.sum}]`,
      );

    equationLine.replaceChildren();
    equationNote.replaceChildren();

    if (step.kind === "base") {
      equationLine.append(element("code", "dice-equation", "dp[0][0] = 1"));
      equationNote.append(element("span", "", t(
        "ลูกเต๋า 0 ลูกสามารถรวมเป็น 0 ได้ครึ่งเดียว คือไม่เลือกลูกเต๋าใด ๆ",
        "With 0 dice, the only sum is 0, achieved by choosing no dice.",
      )));
    } else if (step.sum === 0) {
      equationLine.append(element("code", "dice-equation", `dp[${step.dice}][0] = 0`));
      equationNote.append(element("span", "", t(
        "ลูกเต๋าแต่ละลูกมีหน้าอย่างน้อย 1 จึงไม่สามารถรวมเป็น 0 ได้",
        "Every die shows at least 1, so dice cannot sum to 0.",
      )));
    } else {
      equationLine.append(element("code", "dice-equation", `dp[${step.dice}][${step.sum}] =`));
      step.contributions.forEach((contribution, position) => {
        if (position > 0) equationLine.append(element("span", "dice-operator", "+"));
        equationLine.append(element(
          "code",
          "dice-term",
          `dp[${step.dice - 1}][${contribution.fromSum}] = ${contribution.value}`,
        ));
      });
      equationLine.append(element("span", "dice-operator", "="));
      equationLine.append(element("strong", "dice-result", String(step.value)));

      const maxFace = Math.min(built.faces, step.sum);
      let note = t(
        `ลูกเต๋าลูกล่าสุดต้องออกหน้า x = 1–${maxFace} และลูกก่อนหน้าต้องรวมเป็น s − x นำ dp[d−1][s−x] ของทุก x มารวมกัน`,
        `The last die shows x from 1 to ${maxFace}, and the previous dice must sum to s − x. Add dp[d−1][s−x] for every x.`,
      );
      if (built.faces > step.sum) {
        note += t(
          ` หน้า ${step.sum + 1}–${built.faces} ไม่ใช้เพราะผลรวมเกิน`,
          ` Faces ${step.sum + 1}–${built.faces} are unused because they exceed the sum.`,
        );
      }
      if (isFinal) {
        note += t(
          " นี่คือจุดสิ้นสุด: dp[n][T] คือคำตอบที่โจทย์ถาม",
          " This is the endpoint: dp[n][T] is the answer.",
        );
      }
      equationNote.append(element("span", "", note));
    }

    facesTitle.textContent = step.kind === "base"
      ? t("หน้าของลูกเต๋า", "Die faces")
      : t(`หน้าล่าสุดสำหรับผลรวม ${step.sum}`, `Last faces for sum ${step.sum}`);

    facesGrid.replaceChildren();
    for (let face = 1; face <= built.faces; face += 1) {
      const fromSum = step.sum - face;
      const valid = step.kind === "cell" && step.sum > 0 && fromSum >= 0;
      const previousValue = valid ? step.previous?.[fromSum] ?? 0 : null;
      const chip = element("div", `dice-face${valid ? " is-used" : " is-unused"}`);
      chip.append(element("span", "", `x = ${face}`));
      chip.append(element("strong", "", valid ? String(previousValue) : "—"));
      chip.setAttribute(
        "aria-label",
        valid
          ? t(
            `หน้า ${face} ใช้ได้ ค่าจากลูกก่อนหน้า ${previousValue}`,
            `Face ${face} is valid, previous value ${previousValue}`,
          )
          : t(`หน้า ${face} ใช้ไม่ได้`, `Face ${face} is not usable`),
      );
      facesGrid.append(chip);
    }

    if (isFinal) {
      answerLine.hidden = false;
      answerLine.dataset.kind = "success";
      answerLine.textContent = t(
        `คำตอบ: ${built.answer} วิธี ที่ใช้ ${built.dice} ลูกเต๋าให้ผลรวม ${built.target}`,
        `Answer: ${built.answer} ways to roll ${built.dice} dice with faces 1–${built.faces} and sum ${built.target}.`,
      );
      showFeedback(shell, "success", answerLine.textContent);
      setStatus(shell, answerLine.textContent, "success");
    } else {
      answerLine.hidden = true;
      answerLine.textContent = "";
      delete answerLine.dataset.kind;
      clearFeedback(shell);
      setStatus(shell, step.kind === "base"
        ? t("เริ่มที่ฐาน dp[0][0] = 1: ใช้ลูกเต๋า 0 ลูก จึงได้ผลรวม 0 ใน 1 วิธี", "Start at dp[0][0] = 1: with 0 dice there is 1 way to make sum 0.")
        : t(
          `กำลังคำนวณ dp[${step.dice}][${step.sum}] = ${step.value}`,
          `Computing dp[${step.dice}][${step.sum}] = ${step.value}.`,
        ));
    }
  }
}