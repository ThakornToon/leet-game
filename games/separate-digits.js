import {
  DEFAULT_LEN,
  MAX_LEN,
  MIN_LEN,
  buildSeparateDigitsSteps,
  randomizeSeparateDigits,
} from "./separate-digits-core.js";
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
    title: t("Separate the Digits in an Array", "Separate the Digits in an Array"),
    description: t(
      "แยกตัวเลขแต่ละจำนวนในอาเรย์ nums ออกเป็นเลขโดดทีละหลักตามลำดับจากซ้ายไปขวา แล้วต่อรวมกันเป็นอาเรย์ใหม่",
      "Split each integer in nums into its individual digits in order and concatenate them into a single array.",
    ),
  });

  let len = DEFAULT_LEN;
  let nums = [13, 25, 83, 77];
  let steps = buildSeparateDigitsSteps(nums);
  let stepIndex = 0;
  let autoTimer = null;

  const statsRow = element("div", "obp-stats");

  const stepCard = element("section", "obp-step-card");
  const stepKicker = element("p", "obp-step-kicker", "");
  const stepTitle = element("h3", "obp-step-title", "");
  const stepBody = element("p", "obp-step-body", "");
  const stepMath = element("p", "obp-step-math", "");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath);

  const inputCard = element("section", "cta-card");
  const outputCard = element("section", "cta-card");

  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("ลำดับตัวเลข (คลิกเพื่อข้ามไปขั้นนั้น)", "Number history (click to jump)"));
  const logList = element("div", "obp-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, stepCard, inputCard, outputCard, logSection);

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
    t("แยกหลักจากซ้ายไปขวา", "Split digits left to right"),
    t(
      "แปลงตัวเลขแต่ละตัวเป็นสตริง (หรือหารด้วย 10 แบบย้อนกลับ) แล้วกระจายหลักย่อยทั้งหมดลงอาเรย์ผลลัพธ์",
      "Convert each number to digits from most significant to least significant and append them to the answer array.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("สแกนทุกหลักของทุกตัวเลข", "Linear in total digits"),
    t("แวะดูตัวเลขทุกหลักเพียงครั้งเดียว", "Visits every digit across all numbers once."),
    [
      [t("เวลา", "Time"), "O(N · D)", t("N = จำนวนตัวเลข, D = จำนวนหลักเฉลี่ย", "N = numbers, D = avg digits")],
      [t("หน่วยความจำ", "Space"), "O(N · D)", t("อาเรย์ผลลัพธ์", "Output digits array")],
    ],
  );

  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนตัวเลข", "Array length"),
    min: MIN_LEN,
    max: MAX_LEN,
    initial: len,
    onApply(nextLen) {
      stopAuto();
      len = nextLen;
      nums = randomizeSeparateDigits(len);
      rebuild();
    },
  });

  function rebuild() {
    steps = buildSeparateDigitsSteps(nums);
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
    nums = randomizeSeparateDigits(len);
    rebuild();
  }

  function render() {
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;

    statsRow.replaceChildren(
      statBox(t("จำนวนตัวเลข", "Numbers"), String(nums.length)),
      statBox(t("ตัวที่", "Index"), `${Math.max(0, step.idx + 1)} / ${nums.length}`),
      statBox(t("ค่าปัจจุบัน", "Current"), step.kind === "split" ? String(step.num) : "-"),
      statBox(t("จำนวนหลักรวม", "Total digits"), String(step.answer.length), done),
    );

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Initial state");
      stepTitle.textContent = t(`มีตัวเลข ${nums.length} จำนวนรอแยกหลัก`, `${nums.length} numbers ready to split`);
      stepBody.textContent = t(
        `กด "ขั้นถัดไป" เพื่อแยกเลขโดดของแต่ละจำนวน`,
        `Press "Next step" to separate the digits of each number.`,
      );
      stepMath.textContent = `nums = [${nums.join(", ")}]`;
    } else if (step.kind === "split") {
      stepKicker.textContent = t(`ตัวที่ ${step.idx + 1} / ${nums.length}`, `Number ${step.idx + 1} / ${nums.length}`);
      stepTitle.textContent = t(
        `แยก ${step.num} → [${step.digits.join(", ")}]`,
        `Split ${step.num} → [${step.digits.join(", ")}]`,
      );
      stepBody.textContent = t(
        `ได้เลขโดด ${step.digits.length} หลัก นำไปต่อท้ายผลลัพธ์`,
        `Extracted ${step.digits.length} digit(s) and appended to answer.`,
      );
      stepMath.textContent = `answer = [${step.answer.join(", ")}]`;
    } else {
      stepKicker.textContent = t("สรุปผลลัพธ์", "Final result");
      stepTitle.textContent = t(`แยกครบทุกจำนวน รวม ${step.answer.length} หลัก`, `All digits separated (${step.answer.length} digits)`);
      stepBody.textContent = t(
        `ผลลัพธ์สุดท้าย: [${step.answer.join(", ")}]`,
        `Final answer: [${step.answer.join(", ")}]`,
      );
      stepMath.textContent = `answer = [${step.answer.join(", ")}]`;
      showFeedback(shell, "success", `[${step.answer.join(", ")}]`);
    }

    const inRow = element("div", "number-tiles");
    nums.forEach((v, idx) => {
      const cls = step.kind === "split" && idx === step.idx ? "is-selected" : idx <= step.idx ? "is-matched" : "";
      inRow.append(element("span", `choice-tile ${cls}`, String(v)));
    });
    inputCard.replaceChildren(
      element("h3", "cp-section-title", t("อาเรย์ต้นฉบับ (nums)", "Input array (nums)")),
      inRow,
    );

    const outRow = element("div", "number-tiles");
    if (step.answer.length === 0) {
      outRow.append(element("span", "bsc-empty", t("ยังว่าง []", "Empty []")));
    } else {
      step.answer.forEach((d, idx) => {
        const isNew = step.kind === "split" && idx >= step.newStart;
        outRow.append(element("span", `choice-tile${isNew ? " is-selected" : " is-matched"}`, String(d)));
      });
    }
    outputCard.replaceChildren(
      element("h3", "cp-section-title", t("ผลลัพธ์เลขโดด (answer)", "Separated digits (answer)")),
      outRow,
    );

    logList.replaceChildren(
      ...steps.map((s, idx) => {
        const btn = element("button", `obp-log-chip${idx === stepIndex ? " is-current" : ""}`);
        btn.type = "button";
        if (s.kind === "intro") btn.textContent = t("เริ่ม", "Start");
        else if (s.kind === "split") btn.textContent = String(s.num);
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
        ? t(`ผลลัพธ์: [${step.answer.join(", ")}]`, `Result: [${step.answer.join(", ")}]`)
        : t(`ขั้นที่ ${stepIndex} / ${steps.length - 1} · ${step.answer.length} หลัก`, `Step ${stepIndex} / ${steps.length - 1} · ${step.answer.length} digits`),
      done ? "success" : "",
    );
  }

  render();
}
