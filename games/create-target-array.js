import {
  DEFAULT_LEN,
  MAX_LEN,
  MIN_LEN,
  buildCreateTargetSteps,
  randomizeTargetArrayInput,
} from "./create-target-array-core.js?v=2";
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
    title: t("Create Target Array in the Given Order", "Create Target Array in the Given Order"),
    description: t(
      "อ่านคู่ค่า (nums[i], index[i]) ทีละคู่ แล้วแทรก nums[i] ลงในอาเรย์ target ที่ตำแหน่ง index[i] (สมาชิกที่อยู่ด้านขวาจะขยับไป 1 ช่อง)",
      "Read each pair (nums[i], index[i]) and insert nums[i] into target at position index[i], shifting elements to the right.",
    ),
  });

  let len = DEFAULT_LEN;
  let data = { nums: [0, 1, 2, 3, 4], index: [0, 1, 2, 2, 1] };
  let steps = buildCreateTargetSteps(data.nums, data.index);
  let stepIndex = 0;
  let autoTimer = null;

  const statsRow = element("div", "obp-stats");

  const stepCard = element("section", "obp-step-card");
  const stepKicker = element("p", "obp-step-kicker", "");
  const stepTitle = element("h3", "obp-step-title", "");
  const stepBody = element("p", "obp-step-body", "");
  const stepMath = element("p", "obp-step-math", "");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath);

  const pairsCard = element("section", "cta-card");
  const targetCard = element("section", "cta-card");
  const movementCard = element("section", "cta-walk-moves");

  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("ลำดับการแทรก (คลิกเพื่อข้ามไปขั้นนั้น)", "Insertion history (click to jump)"));
  const logList = element("div", "obp-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, stepCard, pairsCard, targetCard, movementCard, logSection);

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
    t("แทรกค่าตามดัชนีทีละคู่", "Insert at index step by step"),
    t(
      "เริ่มจากอาเรย์ว่าง อ่านคำสั่งทีละคู่ ถ้าตำแหน่งแทรกมีสมาชิกอยู่ ให้เลื่อนสมาชิกตั้งแต่ตำแหน่งนั้นไปทางขวา 1 ช่อง แล้ววางค่าใหม่",
      "Start with an empty array and insert nums[i] at index[i], shifting existing elements from index[i] rightward.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("แทรกในอาเรย์แบบไดนามิก", "Dynamic array insertion"),
    t("การแทรกแต่ละครั้งอาจต้องเลื่อนสมาชิกทางขวา", "Each insertion may shift up to O(N) elements."),
    [
      [t("เวลา", "Time"), "O(N²)", t("N = จำนวนสมาชิก", "N = array length")],
      [t("หน่วยความจำ", "Space"), "O(N)", t("อาเรย์ผลลัพธ์ target", "Output target array")],
    ],
  );

  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนสมาชิก", "Array length"),
    min: MIN_LEN,
    max: MAX_LEN,
    initial: len,
    onApply(nextLen) {
      stopAuto();
      len = nextLen;
      data = randomizeTargetArrayInput(len);
      rebuild();
    },
  });

  function rebuild() {
    steps = buildCreateTargetSteps(data.nums, data.index);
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
    data = randomizeTargetArrayInput(len);
    rebuild();
  }

  function render() {
    const step = steps[stepIndex];
    const done = step.kind === "done";
    const active = ["select", "shift", "insert"].includes(step.kind);
    const phase = {
      select: t("เลือกตำแหน่ง", "Choose position"),
      shift: t("เลื่อนสมาชิก", "Shift elements"),
      insert: t("วางค่า", "Place value"),
    };
    statsRow.replaceChildren(
      statBox(t("คำสั่ง", "Operation"), active ? `${step.stepIdx + 1} / ${data.nums.length}` : done ? t("ครบแล้ว", "Complete") : "—"),
      statBox(t("ค่าที่จะใส่", "Value to insert"), active ? String(step.val) : "—"),
      statBox(t("ดัชนีปลายทาง", "Target index"), active ? `[${step.pos}]` : "—", active),
      statBox(t("ขั้นย่อย", "Current action"), phase[step.kind] ?? (done ? t("สรุป", "Result") : t("เริ่มต้น", "Start"))),
    );

    stepKicker.textContent = active
      ? t(`คำสั่ง ${step.stepIdx + 1} · ${phase[step.kind]}`, `Operation ${step.stepIdx + 1} · ${phase[step.kind]}`)
      : done ? t("สรุปผลลัพธ์", "Final result") : t("เริ่มต้น", "Start");
    if (step.kind === "intro") {
      stepTitle.textContent = t("เริ่มจาก target ว่าง", "Start with an empty target");
      stepBody.textContent = t(
        "อ่าน nums และ index เป็นคู่ตามลำดับจากซ้ายไปขวา nums บอกค่าที่จะใส่ ส่วน index บอกตำแหน่งใน target ขณะนั้น ดัชนีเริ่มที่ 0",
        "Read nums and index together from left to right. nums gives the value and index gives its position in the current target. Indices start at 0.",
      );
      stepMath.textContent = t("target = []", "target = []");
    } else if (step.kind === "select") {
      stepTitle.textContent = t(`เตรียมใส่ ${step.val} ที่ดัชนี ${step.pos}`, `Prepare to insert ${step.val} at index ${step.pos}`);
      stepBody.textContent = step.pos === step.before.length
        ? t(`target มี ${step.before.length} ตัว ดัชนี ${step.pos} อยู่ท้ายอาเรย์ จึงวางต่อท้ายได้เลย`,
            `Target has ${step.before.length} values. Index ${step.pos} is at the end, so the value can be appended.`)
        : t(`ดูคู่ nums[${step.stepIdx}] กับ index[${step.stepIdx}] จะใส่ ${step.val} ก่อนสมาชิกที่ดัชนี ${step.pos} สมาชิกตั้งแต่ตำแหน่งนี้ต้องเลื่อนไปทางขวา`,
            `Read nums[${step.stepIdx}] and index[${step.stepIdx}]. Insert ${step.val} before the value at index ${step.pos}; elements from that position must move right.`);
      stepMath.textContent = `nums[${step.stepIdx}] = ${step.val} · index[${step.stepIdx}] = ${step.pos}`;
    } else if (step.kind === "shift") {
      stepTitle.textContent = t(`เว้นช่อง [${step.pos}] โดยเลื่อนสมาชิก`, `Make room at [${step.pos}]`);
      stepBody.textContent = t(
        `เริ่มที่ตัวขวาสุด แล้วเลื่อนแต่ละตัวไปทางขวา 1 ช่อง ทำย้อนมาจนถึงดัชนี ${step.pos} เพื่อเก็บค่าที่ยังต้องเลื่อนไว้`,
        `Move ${step.shiftedCount} values, starting at the right end. Each moves one index right so no value is overwritten before it moves.`,
      );
      stepMath.textContent = t("ช่องว่างคือจุดที่จะวางค่าใหม่", "The empty slot is ready for the new value");
    } else if (step.kind === "insert") {
      stepTitle.textContent = t(`วาง ${step.val} ที่ดัชนี ${step.pos}`, `Place ${step.val} at index ${step.pos}`);
      stepBody.textContent = t(
        `ใส่ค่า ${step.val} ลงตำแหน่ง ${step.pos} ตอนนี้ target มี ${step.target.length} ตัว พร้อมรับคำสั่งถัดไป`,
        `Place ${step.val} at index ${step.pos}. Target now has ${step.target.length} values and is ready for the next operation.`,
      );
      stepMath.textContent = `target = [${step.target.join(", ")}]`;
    } else {
      stepTitle.textContent = t("สร้าง target ครบแล้ว", "Target is complete");
      stepBody.textContent = t(`แทรกครบ ${data.nums.length} ค่า ผลลัพธ์คือ ${step.target.join(", ")}`,
        `All ${data.nums.length} values have been inserted.`);
      stepMath.textContent = `target = [${step.target.join(", ")}]`;
      showFeedback(shell, "success", `[${step.target.join(", ")}]`);
    }

    const pairsRow = element("div", "cta-walk-pairs");
    data.nums.forEach((value, i) => {
      const current = active && step.stepIdx === i;
      const pair = element("div", `cta-walk-pair${current ? " is-current" : ""}${done || (active && i < step.stepIdx) ? " is-done" : ""}`);
      pair.append(
        element("small", "", `i = ${i}`),
        element("strong", "", `nums[${i}] = ${value}`),
        element("span", "", `index[${i}] = ${data.index[i]}`),
      );
      pairsRow.append(pair);
    });
    pairsCard.replaceChildren(
      element("h3", "cp-section-title", t("อ่านคำสั่งทีละคู่", "Read each input pair")),
      pairsRow,
    );

    const targetRow = element("div", "cta-walk-array");
    const showEnd = step.kind === "select" && step.pos === step.before.length;
    const values = showEnd ? [...step.target, null] : step.target;
    values.forEach((value, i) => {
      const isPosition = active && i === step.pos;
      const slot = element("div", `cta-walk-slot${isPosition ? " is-position" : ""}${value === null ? " is-gap" : ""}${step.kind === "shift" && i > step.pos ? " is-moved" : ""}${step.kind === "insert" && isPosition ? " is-placed" : ""}`);
      slot.append(
        element("small", "", `[${i}]`),
        element("strong", "", value === null ? "·" : String(value)),
      );
      if (isPosition) slot.append(element("span", "", step.kind === "insert"
        ? t("ใส่แล้ว", "Placed") : step.kind === "shift" ? t("ช่องว่าง", "Space") : t("จุดแทรก", "Insert here")));
      targetRow.append(slot);
    });
    targetCard.replaceChildren();
    if (step.kind === "shift" || step.kind === "insert") {
      const previous = step.kind === "shift" ? step.before
        : step.shiftedCount > 0 ? step.shifted : [...step.before, null];
      targetCard.append(element("p", "cta-walk-label", step.kind === "shift"
        ? t("ก่อนเลื่อน", "Before shifting") : t("ก่อนวางค่า", "Before placing")));
      const previousRow = element("div", "cta-walk-array");
      previous.forEach((value, i) => {
        const slot = element("div", `cta-walk-slot${value === null ? " is-gap" : ""}`);
        slot.append(element("small", "", `[${i}]`), element("strong", "", value === null ? "·" : String(value)));
        previousRow.append(slot);
      });
      targetCard.append(previousRow);
    }
    targetCard.append(
      element("h3", "cp-section-title", step.kind === "shift"
        ? t("target หลังเลื่อน", "Target after shifting")
        : step.kind === "done" ? t("target สุดท้าย", "Final target")
          : step.kind === "insert" ? t("target หลังแทรก", "Target after insertion")
          : t("target ก่อนแทรก", "Target before insertion")),
      values.length ? targetRow : element("span", "bsc-empty", "[]"),
    );

    movementCard.hidden = step.kind !== "shift";
    movementCard.replaceChildren();
    if (step.kind === "shift") {
      movementCard.append(element("h3", "cp-section-title", t("ลำดับการเลื่อน", "Shift order")));
      for (const move of step.moves) {
        movementCard.append(element("div", "cta-walk-move", t(
          `ค่า ${move.value} ย้ายจาก [${move.from}] ไป [${move.to}]`,
          `Move ${move.value} from [${move.from}] to [${move.to}]`,
        )));
      }
    }

    logList.replaceChildren(...steps.filter((s) => s.kind === "select").map((s) => {
      const index = steps.indexOf(s);
      const btn = element("button", `obp-log-chip${active && s.stepIdx === step.stepIdx ? " is-current" : ""}`);
      btn.type = "button";
      btn.textContent = t(`คำสั่ง ${s.stepIdx + 1} · ใส่ ${s.val} ที่ [${s.pos}]`,
        `Operation ${s.stepIdx + 1} · insert ${s.val} at [${s.pos}]`);
      btn.addEventListener("click", () => {
        stopAuto();
        stepIndex = index;
        clearFeedback(shell);
        render();
      });
      return btn;
    }));

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = done;
    resultButton.disabled = done;
    setStatus(shell, done ? t("สร้างอาเรย์ครบแล้ว", "Target complete")
      : t(`ขั้นที่ ${stepIndex + 1} / ${steps.length}`, `Step ${stepIndex + 1} / ${steps.length}`), done ? "success" : "");
  }

  render();
}
