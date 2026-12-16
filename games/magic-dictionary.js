import {
  MAX_WORDS,
  MIN_WORDS,
  buildMagicSteps,
  randomizeMagicDict,
} from "./magic-dictionary-core.js";
import {
  actionButton,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  labelledInput,
  setStatus,
  settingsPanel,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const AUTO_DELAY_MS = 1000;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Implement Magic Dictionary", "Implement Magic Dictionary"),
    description: t(
      "ค้นหาว่ามีคำในพจนานุกรมที่ความยาวเท่ากับคำค้นและต่างกันอยู่เพียง 1 ตัวอักษรพอดีหรือไม่ ทีละคำ",
      "Check whether any dictionary word has the same length as searchWord and differs by exactly 1 character, one word at a time.",
    ),
  });

  let wordCount = 4;
  let dictionary = ["hello", "hallo", "leetcode", "judge"];
  let searchWord = "hhllo";
  let steps = buildMagicSteps(dictionary, searchWord);
  let stepIndex = 0;
  let autoTimer = null;

  const queryBanner = element("p", "target-label");

  const stepCard = element("section", "obp-step-card");
  const stepKicker = element("p", "obp-step-kicker", "");
  const stepTitle = element("h3", "obp-step-title", "");
  const stepBody = element("p", "obp-step-body", "");
  stepCard.append(stepKicker, stepTitle, stepBody);

  const dictSection = element("section", "obp-log-section");
  const dictTitle = element("p", "obp-log-title", t("คำในพจนานุกรม", "Dictionary words"));
  const dictStrip = element("div", "number-tiles");
  dictSection.append(dictTitle, dictStrip);

  const compareStrip = element("div", "number-tiles");

  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("ลำดับการตรวจ (คลิกเพื่อข้าม)", "Checks (click to jump)"));
  const logList = element("div", "obp-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(queryBanner, stepCard, dictSection, compareStrip, logSection);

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
    t("ความยาวต้องเท่ากัน และต่างกัน 1 ตำแหน่ง", "Equal length + exactly 1 mismatch"),
    t(
      "คำที่ความยาวไม่เท่ากันตัดทิ้งได้ทันที คำที่ความยาวเท่ากันให้นับตำแหน่งที่ตัวอักษรต่างกัน ถ้าเท่ากับ 1 พอดีถือว่าพบ (ห้ามต่าง 0 ตำแหน่ง)",
      "Skip words with different lengths. For equal-length words, count differing positions; return true only if the count is exactly 1.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("เปรียบเทียบตรง vs Trie", "Length-bucketed scan vs Trie"),
    t("จัดกลุ่มคำตามความยาวเพื่อตรวจเฉพาะคำที่ยาวเท่ากัน", "Group words by length to scan only matching lengths."),
    [
      [t("จัดกลุ่มตามความยาว", "Length-bucket"), "O(N · L)", t("N คำ ยาวเฉลี่ย L", "N words of length L")],
      [t("Trie + DFS", "Trie + DFS"), "O(26 · L)", t("จำกัดโควตาเปลี่ยนอักษร 1 ครั้ง", "DFS with 1 wildcard budget")],
    ],
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าขนาด", "Size settings"),
    t("กำหนดจำนวนคำในพจนานุกรม", "Set dictionary word count"),
  );
  const countField = labelledInput(t(`จำนวนคำ (${MIN_WORDS}–${MAX_WORDS})`, `Words (${MIN_WORDS}–${MAX_WORDS})`), {
    type: "number",
    value: wordCount,
    min: MIN_WORDS,
    max: MAX_WORDS,
    step: 1,
  });
  const applyButton = actionButton(t("ใช้ค่าและสุ่มชุดคำใหม่", "Apply size & randomize"), applySettings, "button-outline");
  countField.input.addEventListener("input", () => countField.input.setCustomValidity(""));
  settings.append(countField.label, applyButton);

  function applySettings() {
    const n = countField.input.valueAsNumber;
    countField.input.setCustomValidity(Number.isInteger(n) && n >= MIN_WORDS && n <= MAX_WORDS ? "" : t(`ใส่ ${MIN_WORDS}–${MAX_WORDS}`, `Enter ${MIN_WORDS}–${MAX_WORDS}`));
    if (!countField.input.reportValidity()) return;
    stopAuto();
    wordCount = n;
    const next = randomizeMagicDict(wordCount);
    dictionary = next.dictionary;
    searchWord = next.searchWord;
    rebuild();
  }

  function rebuild() {
    steps = buildMagicSteps(dictionary, searchWord);
    stepIndex = 0;
    countField.input.value = String(wordCount);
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
    const next = randomizeMagicDict(wordCount);
    dictionary = next.dictionary;
    searchWord = next.searchWord;
    rebuild();
  }

  function render() {
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;

    queryBanner.replaceChildren(
      element("span", "", t("คำที่ค้นหา (searchWord)", "Search word")),
      element("strong", "", `"${searchWord}"`),
    );

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Initial state");
      stepTitle.textContent = t(`เทียบ "${searchWord}" กับพจนานุกรม ${dictionary.length} คำ`, `Compare "${searchWord}" against ${dictionary.length} words`);
      stepBody.textContent = t(`กด "ขั้นถัดไป" เพื่อตรวจทีละคำ`, `Press "Next step" to check word by word.`);
      compareStrip.replaceChildren();
    } else {
      stepKicker.textContent = done ? t(`สรุปผลลัพธ์ · ขั้นที่ ${stepIndex}`, `Result · Step ${stepIndex}`) : t(`ขั้นที่ ${stepIndex} / ${steps.length - 1}`, `Step ${stepIndex} / ${steps.length - 1}`);
      if (!step.lengthMatch) {
        stepTitle.textContent = t(`"${step.word}" ความยาวไม่เท่ากัน (${step.word.length} ≠ ${searchWord.length}) → ข้าม`, `"${step.word}" length mismatch (${step.word.length} ≠ ${searchWord.length}) → Skip`);
        stepBody.textContent = t("ไม่สามารถเปลี่ยนตัวอักษร 1 ตัวให้ยาวเท่ากันได้", "Cannot match by changing 1 letter when lengths differ.");
        compareStrip.replaceChildren();
      } else {
        const diffCount = step.diffPositions.length;
        stepTitle.textContent = step.matched
          ? t(`"${step.word}" ต่างกัน 1 ตำแหน่งพอดี → พบคำตอบ (true)!`, `"${step.word}" differs by 1 letter → Match (true)!`)
          : t(`"${step.word}" ต่างกัน ${diffCount} ตำแหน่ง → ไม่ตรงเงื่อนไข`, `"${step.word}" differs by ${diffCount} letter(s) → Not a match`);
        stepBody.textContent = step.matched
          ? t(`ต่างกันเฉพาะตำแหน่งที่ ${step.diffPositions[0]} ('${step.word[step.diffPositions[0]]}' vs '${searchWord[step.diffPositions[0]]}')`, `Differs only at index ${step.diffPositions[0]} ('${step.word[step.diffPositions[0]]}' vs '${searchWord[step.diffPositions[0]]}').`)
          : diffCount === 0
            ? t("เหมือนกันทุกตัวอักษร (ต่าง 0 ตำแหน่ง ไม่ถือว่าเปลี่ยน 1 ตัว)", "Identical word (0 differences does not count).")
            : t(`ต่างกันที่ตำแหน่ง ${step.diffPositions.join(", ")} (เกิน 1 ตำแหน่ง)`, `Differs at indices ${step.diffPositions.join(", ")} (more than 1).`);

        compareStrip.replaceChildren(
          ...[...step.word].map((ch, idx) => {
            const isDiff = step.diffPositions.includes(idx);
            return element(
              "span",
              `choice-tile${isDiff ? " is-selected" : " is-matched"}`,
              `${ch}/${searchWord[idx]}`,
            );
          }),
        );
      }

      if (done) {
        showFeedback(
          shell,
          step.matched ? "success" : "error",
          step.matched ? `true — "${step.word}" ↔ "${searchWord}"` : `false — ${t("ไม่พบคำที่ต่าง 1 ตัวอักษร", "no 1-letter match")}`,
        );
      }
    }

    dictStrip.replaceChildren(
      ...dictionary.map((w, idx) =>
        element(
          "span",
          `stat-chip${idx === step.wordIndex ? " is-active" : ""}${idx < step.wordIndex ? " is-muted" : ""}`,
          w,
        ),
      ),
    );

    logList.replaceChildren(
      ...steps.map((s, idx) => {
        const btn = element("button", `obp-log-chip${idx === stepIndex ? " is-current" : ""}`);
        btn.type = "button";
        btn.textContent = idx === 0 ? t("เริ่ม", "Start") : `${s.word}:${s.matched ? "✓" : "✕"}`;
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
        ? step.matched
          ? t(`พบคำที่ต่าง 1 ตัวอักษร: "${step.word}" (true)`, `Match found: "${step.word}" (true)`)
          : t("ไม่พบคำที่ต่างกัน 1 ตัวอักษร (false)", "No 1-letter match found (false)")
        : t(`ขั้นที่ ${stepIndex} / ${steps.length - 1}`, `Step ${stepIndex} / ${steps.length - 1}`),
      done ? (step.matched ? "success" : "error") : "",
    );
  }

  render();
}
