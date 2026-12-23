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
import {
  DICE_FACES,
  MAX_LIMIT,
  MAX_N,
  MIN_LIMIT,
  MIN_N,
  buildDiceRollSimulationSteps,
} from "./dice-roll-simulation-core.js?v=2";

const AUTO_DELAY = 320;
const DEFAULT_LIMITS = [2, 2, 2, 2, 2, 2];
const DEFAULT_N = 4;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("จำลองการทอยลูกเต๋า", "Dice Roll Simulation"),
    description: t(
      "ทอยลูกเต๋า n ครั้ง โดยแต่ละหน้าสุ่มขีดจำกัดติดกันไม่เกินเพดานเดียวกัน (ค่าแต่ละหน้าอาจต่างกันได้) นับลำดับที่ถูกต้องทีละขั้นด้วย DP",
      "Roll n dice where each face gets its own random consecutive limit up to a shared ceiling. Count valid sequences step by step with DP.",
    ),
  });

  let ceilings = { maxN: MAX_N, maxLimit: MAX_LIMIT };
  let params = { n: DEFAULT_N, limits: [...DEFAULT_LIMITS] };
  let built = null;
  let index = 0;
  let timer = null;

  const metrics = element("div", "drs-metrics");
  const limitsRow = element("div", "drs-limits");
  const statusLine = element("p", "drs-status-line");
  statusLine.setAttribute("aria-live", "off");

  const legend = element("div", "drs-legend");
  legend.append(
    legendItem("drs-swatch drs-swatch-current", t("กำลังคำนวณ", "Calculating")),
    legendItem("drs-swatch drs-swatch-contributing", t("ถูกใช้ในการคำนวณ", "Used in calculation")),
    legendItem("drs-swatch drs-swatch-pending", t("รอคำนวณ", "Pending")),
    legendItem("drs-swatch drs-swatch-invalid", t("ไม่อยู่ในขอบเขต", "Out of range")),
  );

  const layers = element("div", "drs-layers");
  const previousBlock = createLayerBlock(t("รอบก่อนหน้า", "Previous layer"));
  const currentBlock = createLayerBlock(t("รอบปัจจุบัน", "Current layer"));
  layers.append(previousBlock.wrap, currentBlock.wrap);

  const bottom = element("div", "drs-bottom");
  const equationCard = element("section", "drs-card");
  const equationTitle = element("h3", "drs-card-title");
  const equationLine = element("div", "drs-equation-line");
  const equationNote = element("p", "drs-note");
  equationCard.append(equationTitle, equationLine, equationNote);

  const sourcesCard = element("section", "drs-card");
  const sourcesTitle = element("h3", "drs-card-title");
  const sourcesBody = element("div", "drs-sources");
  sourcesCard.append(sourcesTitle, sourcesBody);

  const answerLine = element("div", "drs-answer");
  answerLine.hidden = true;

  bottom.append(equationCard, sourcesCard);
  shell.board.append(
    metrics,
    limitsRow,
    statusLine,
    legend,
    layers,
    bottom,
    answerLine,
  );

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
  const restartButton = actionButton(
    t("เริ่มใหม่", "Restart"),
    restartGame,
    "button-outline",
  );
  const random = actionButton(
    t("สุ่มพารามิเตอร์", "Randomize parameters"),
    randomize,
    "button-outline",
  );

  previous.dataset.action = "previous";
  next.dataset.action = "next";
  auto.dataset.action = "auto";
  result.dataset.action = "result";
  restartButton.dataset.action = "restart";
  random.dataset.action = "randomize";

  shell.actions.append(previous, next, auto, result, restartButton, random);

  const rules = sidePanel(
    shell.sidebar,
    t("วิธีคิด", "How it works"),
    t("DP ตามความยาว หน้าสุด และความติดกัน", "DP by length, last face, and run"),
    t(
      "dp[pos][face][run] คือจำนวนลำดับความยาว pos ที่จบด้วยหน้า face และติดกัน run ครั้ง คำตอบคือผลรวมของ dp[n][face][run] ทุกหน้าและทุกความติดกัน",
      "dp[pos][face][run] counts sequences of length pos ending with face face and run consecutive copies. The answer is the sum of dp[n][face][run] over all faces and runs.",
    ),
  );
  rules.append(element(
    "p",
    "module-side-description drs-rules-formula",
    t(
      "dp[pos][face][1] = Σ dp[pos-1][other][*] · dp[pos][face][run] = dp[pos-1][face][run-1] · คำตอบ = Σ dp[n][face][run] (mod 1e9+7)",
      "dp[pos][face][1] = sum of dp[pos-1][other][*] · dp[pos][face][run] = dp[pos-1][face][run-1] · answer = sum of dp[n][face][run] (mod 1e9+7)",
    ),
  ));

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("กำหนดเพดาน n และ rollMax", "Set ceilings for n and rollMax"),
  );
  const settingsHint = element(
    "p",
    "module-side-description",
    t(
      `ค่าที่กรอกคือเพดานสูงสุดสำหรับการสุ่ม: สุ่ม n ในช่วง ${MIN_N}–เพดาน และสุ่ม rollMax ของแต่ละหน้าแยกกันในช่วง ${MIN_LIMIT}–เพดาน (ค่าแต่ละหน้าอาจไม่เหมือนกัน และกดสุ่มใหม่จะไม่เปลี่ยนค่าเพดานนี้)`,
      `Values are upper bounds for randomization: n is randomized from ${MIN_N} to max n, and each face's rollMax is randomized independently from ${MIN_LIMIT} to max rollMax (ceilings stay unchanged across randomizations).`,
    ),
  );
  const nField = numberField(
    "max n",
    t(`เพดานความยาวลำดับ (${MIN_N}–${MAX_N})`, `Max sequence length (${MIN_N}–${MAX_N})`),
    ceilings.maxN,
    MIN_N,
    MAX_N,
  );
  const limitField = numberField(
    "max rollMax",
    t(`เพดานสุ่ม rollMax ต่อหน้า (${MIN_LIMIT}–${MAX_LIMIT})`, `Max rollMax per face (${MIN_LIMIT}–${MAX_LIMIT})`),
    ceilings.maxLimit,
    MIN_LIMIT,
    MAX_LIMIT,
  );
  const settingsGrid = element("div", "drs-settings-grid");
  settingsGrid.append(nField.label, limitField.label);
  const settingsMessage = element("p", "module-side-description setting-range");
  const applyButton = actionButton(
    t("ใช้เพดานและสุ่มใหม่", "Apply limits and randomize"),
    applySettings,
    "button-outline",
  );
  applyButton.dataset.action = "apply";
  settings.append(settingsHint, settingsGrid, settingsMessage, applyButton);

  [nField.input, limitField.input].forEach((input) => {
    input.addEventListener("input", () => {
      settingsMessage.textContent = "";
    });
  });

  syncFields();
  reset();

  function numberField(name, labelText, value, min, max) {
    const label = element("label", "module-field");
    label.append(element("span", "", `${name} · ${labelText}`));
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
    const item = element("div", "drs-metric");
    item.append(element("span", "", label), element("strong", "", value));
    return item;
  }

  function legendItem(className, label) {
    const item = element("span");
    item.append(element("i", className));
    item.append(document.createTextNode(label));
    return item;
  }

  function createLayerBlock(captionText) {
    const wrap = element("div", "drs-layer");
    const caption = element("p", "drs-layer-caption", captionText);
    const grid = element("div", "drs-grid");
    wrap.append(caption, grid);
    return { wrap, grid, caption };
  }

  function syncFields() {
    nField.input.value = String(ceilings.maxN);
    limitField.input.value = String(ceilings.maxLimit);
  }

  function applySettings() {
    const maxN = Number(nField.input.value);
    const maxLimit = Number(limitField.input.value);
    const valid = Number.isInteger(maxN)
      && maxN >= MIN_N
      && maxN <= MAX_N
      && Number.isInteger(maxLimit)
      && maxLimit >= MIN_LIMIT
      && maxLimit <= MAX_LIMIT;

    if (!valid) {
      const message = t(
        `ค่าไม่ถูกต้อง: เพดาน n ต้องเป็นจำนวนเต็ม ${MIN_N}–${MAX_N} และเพดาน rollMax ต้องเป็นจำนวนเต็ม ${MIN_LIMIT}–${MAX_LIMIT}`,
        `Invalid values: max n must be an integer from ${MIN_N} to ${MAX_N}, and max rollMax must be an integer from ${MIN_LIMIT} to ${MAX_LIMIT}.`,
      );
      settingsMessage.textContent = message;
      setStatus(shell, message, "error");
      return;
    }

    settingsMessage.textContent = "";
    ceilings = { maxN, maxLimit };
    randomize();
  }

  function randomize() {
    stopAuto();
    const n = randomInteger(MIN_N, ceilings.maxN);
    const limits = Array.from(
      { length: DICE_FACES },
      () => randomInteger(MIN_LIMIT, ceilings.maxLimit),
    );
    params = { n, limits };
    reset();
  }

  function reset() {
    stopAuto();
    built = buildDiceRollSimulationSteps({
      n: params.n,
      limits: params.limits,
    });
    index = 0;
    settingsMessage.textContent = "";
    syncFields();
    render();
  }

  function move(delta) {
    if (timer) stopAuto();
    const nextIndex = Math.max(0, Math.min(built.steps.length - 1, index + delta));
    if (nextIndex === index) return;
    index = nextIndex;
    render();
  }

  function jumpToResult() {
    if (timer) stopAuto();
    index = built.steps.length - 1;
    render();
  }

  function restartGame() {
    stopAuto();
    index = 0;
    render();
  }

  function toggleAuto() {
    if (timer) {
      stopAuto();
      setStatus(shell, t("หยุดการเล่นอัตโนมัติ", "Auto play paused."));
      return;
    }
    if (index >= built.steps.length - 1) index = 0;
    auto.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    auto.dataset.running = "true";
    timer = setInterval(() => {
      if (index >= built.steps.length - 1) {
        stopAuto();
        setStatus(shell, t("จบการเดินอัตโนมัติ", "Auto play finished."), "success");
        return;
      }
      index += 1;
      render();
    }, AUTO_DELAY);
  }

  function stopAuto() {
    if (timer) clearInterval(timer);
    timer = null;
    auto.textContent = t("เล่นอัตโนมัติ", "Auto play");
    delete auto.dataset.running;
  }

  function render() {
    const step = built.steps[index];
    const isSummary = step.kind === "summary";
    const isFinal = index === built.steps.length - 1;

    previous.disabled = index === 0;
    next.disabled = isFinal;
    result.disabled = isFinal;

    metrics.replaceChildren(
      metric(t("ความยาว", "Length"), String(built.n)),
      metric(t("ขั้น", "Step"), `${index + 1} / ${built.steps.length}`),
      metric(t("ค่าปัจจุบัน", "Current value"), String(step.value)),
      metric(t("คำตอบ", "Answer"), isSummary ? String(built.answer) : "—"),
    );

    renderLimits(step);
    statusLine.textContent = isSummary
      ? t(
        `รอบสุดท้ายครบแล้ว: รวมคำตอบ ${built.answer} วิธี`,
        `Final layer complete: ${built.answer} valid sequences.`,
      )
      : step.kind === "base"
        ? t(
          `เริ่มสร้างลำดับความยาว 1 ที่จบด้วยหน้า ${step.face + 1}`,
          `Start length-1 sequences ending with face ${step.face + 1}.`,
        )
        : t(
          `กำลังคำนวณ dp[${step.pos}][${step.face + 1}][${step.run}] = ${step.value}`,
          `Computing dp[${step.pos}][${step.face + 1}][${step.run}] = ${step.value}.`,
        );

    renderGrid(
      previousBlock.grid,
      step.previous,
      {
        limits: built.limits,
        maxRun: built.maxRun,
        pos: step.pos - 1,
        highlight: step.contributions.filter((item) => item.run > 0),
      },
    );
    renderGrid(
      currentBlock.grid,
      step.layer,
      {
        limits: built.limits,
        maxRun: built.maxRun,
        pos: step.pos,
        current: isSummary ? null : { face: step.face, run: step.run },
      },
    );

    previousBlock.caption.textContent = step.kind === "summary"
      ? t(
        `รอบก่อนหน้า · ความยาว ${built.n - 1}`,
        `Previous layer · length ${built.n - 1}`,
      )
      : t(
        `รอบก่อนหน้า · ความยาว ${step.pos - 1}`,
        `Previous layer · length ${step.pos - 1}`,
      );
    currentBlock.caption.textContent = step.kind === "summary"
      ? t(
        `รอบปัจจุบัน · ความยาว ${built.n} (ครบตามที่กำหนด)`,
        `Current layer · length ${built.n} (complete)`,
      )
      : t(
        `รอบปัจจุบัน · ความยาว ${step.pos}`,
        `Current layer · length ${step.pos}`,
      );

    renderEquation(step, index);
    renderSources(step);

    if (isSummary) {
      const text = t(
        `คำตอบ: ${built.answer} วิธี ที่ใช้ ${built.n} ลูกเต๋าโดยแต่ละหน้าไม่เกินขีดจำกัด rollMax ของหน้านั้น`,
        `Answer: ${built.answer} valid sequences of length ${built.n} within each face's rollMax limit.`,
      );
      answerLine.hidden = false;
      answerLine.dataset.kind = "success";
      answerLine.textContent = text;
      showFeedback(shell, "success", text);
      setStatus(shell, text, "success");
    } else {
      answerLine.hidden = true;
      answerLine.textContent = "";
      delete answerLine.dataset.kind;
      clearFeedback(shell);
      setStatus(shell, statusForStep(step));
    }
  }

  function renderLimits(step) {
    limitsRow.replaceChildren();
    built.limits.forEach((limit, face) => {
      const chip = element("div", "drs-limit-chip");
      chip.append(element("span", "", t(`หน้า ${face + 1}`, `Face ${face + 1}`)));
      chip.append(element("strong", "", `≤ ${limit}`));
      chip.setAttribute(
        "aria-label",
        t(
          `หน้า ${face + 1} ติดกันได้สูงสุด ${limit} ครั้ง`,
          `Face ${face + 1} may repeat at most ${limit} times in a row`,
        ),
      );
      if (step.kind !== "summary" && step.face === face) chip.classList.add("is-current");
      limitsRow.append(chip);
    });
    const ceilingChip = element("div", "drs-limit-chip is-ceiling");
    ceilingChip.append(element("span", "", t("เพดานสุ่ม", "Ceiling")));
    ceilingChip.append(element("strong", "", `n ≤ ${ceilings.maxN} · rollMax ≤ ${ceilings.maxLimit}`));
    limitsRow.append(ceilingChip);
  }

  function renderGrid(container, layer, { limits, maxRun, pos, current = null, highlight = [] }) {
    const highlightKeys = new Set(highlight.map((item) => `${item.face}:${item.run}`));
    const currentKey = current ? `${current.face}:${current.run}` : null;
    container.replaceChildren();

    const grid = element("div", "drs-grid");
    grid.setAttribute("role", "grid");
    grid.setAttribute(
      "aria-label",
      t("ตาราง dp[ความยาว][หน้า][ความติดกัน]", "dp[length][face][run] table"),
    );
    grid.style.gridTemplateColumns = `64px repeat(${maxRun}, minmax(40px, 1fr))`;

    const corner = element("div", "drs-corner");
    corner.textContent = t("หน้า \\ ติดกัน", "face \\ run");
    corner.setAttribute(
      "aria-label",
      t("มุมตาราง: หน้าและความติดกัน", "Table corner: face and run"),
    );
    grid.append(corner);

    for (let run = 1; run <= maxRun; run += 1) {
      const head = element("div", "drs-head", String(run));
      head.setAttribute("role", "columnheader");
      head.setAttribute("aria-label", t(`ความติดกัน ${run}`, `run ${run}`));
      grid.append(head);
    }

    for (let face = 0; face < DICE_FACES; face += 1) {
      const rowHead = element("div", "drs-head", t(`หน้า ${face + 1}`, `Face ${face + 1}`));
      rowHead.setAttribute("role", "rowheader");
      rowHead.setAttribute("aria-label", t(`หน้า ${face + 1}`, `Face ${face + 1}`));
      grid.append(rowHead);

      for (let run = 1; run <= maxRun; run += 1) {
        const cell = element("div", "drs-cell");
        cell.setAttribute("role", "gridcell");
        const invalid = pos > 0 && (run > pos || run > limits[face]);
        const value = layer[face][run];

        if (invalid) {
          cell.classList.add("is-invalid");
          cell.textContent = "—";
          cell.setAttribute(
            "aria-label",
            t(
              `หน้า ${face + 1} ติดกัน ${run}: เกินขีดจำกัด ${limits[face]}`,
              `Face ${face + 1}, run ${run}: limit ${limits[face]} exceeded`,
            ),
          );
        } else if (value === null || value === undefined) {
          cell.classList.add("is-pending");
          cell.textContent = "…";
          cell.setAttribute(
            "aria-label",
            t(
              `หน้า ${face + 1} ติดกัน ${run}: ยังไม่คำนวณ`,
              `Face ${face + 1}, run ${run}: not calculated`,
            ),
          );
        } else {
          cell.textContent = String(value);
          cell.classList.add("is-computed");
          if (currentKey === `${face}:${run}`) {
            cell.classList.add("is-current");
            cell.setAttribute("aria-current", "true");
          }
          if (highlightKeys.has(`${face}:${run}`)) cell.classList.add("is-contributing");
          cell.setAttribute(
            "aria-label",
            t(
              `หน้า ${face + 1} ติดกัน ${run}: ${value}`,
              `Face ${face + 1}, run ${run}: ${value}`,
            ),
          );
        }

        grid.append(cell);
      }
    }

    container.append(grid);
  }

  function renderEquation(step, stepIndex) {
    equationTitle.textContent = step.kind === "base"
      ? t("ฐานของสถานะ", "Base state")
      : step.kind === "summary"
        ? t("ผลลัพธ์สุดท้าย", "Final result")
        : t(
          `ขั้น ${stepIndex + 1} · dp[${step.pos}][${step.face + 1}][${step.run}]`,
          `Step ${stepIndex + 1} · dp[${step.pos}][${step.face + 1}][${step.run}]`,
        );

    equationLine.replaceChildren();
    equationNote.replaceChildren();

    if (step.kind === "base") {
      equationLine.append(element("code", "drs-equation", `dp[1][${step.face + 1}][1] = 1`));
      equationNote.append(element("span", "", t(
        `ลำดับความยาว 1 ที่จบด้วยหน้า ${step.face + 1} มีเพียงวิธีเดียว และใช้ได้เพราะขีดจำกัดหน้านี้มากกว่าหรือเท่ากับ 1`,
        `There is exactly one length-1 sequence ending with face ${step.face + 1}, and it is valid because this face's limit is at least 1.`,
      )));
      return;
    }

    if (step.kind === "summary") {
      equationLine.append(element("code", "drs-equation", `answer = Σ dp[${built.n}][face][run]`));
      equationLine.append(element("code", "drs-operator", "mod"));
      equationLine.append(element("strong", "drs-result", String(built.answer)));
      equationNote.append(element("span", "", t(
        "รวมทุกหน้าและทุกความยาวติดกันในรอบสุดท้าย แล้วเก็บค่า modulo 1e9+7 ตามโจทย์",
        "Sum every face and run length in the final layer, then apply the problem's modulo 1e9+7.",
      )));
      return;
    }

    if (step.run === 1) {
      equationLine.append(element("code", "drs-equation", `dp[${step.pos}][${step.face + 1}][1] =`));
      equationLine.append(element("code", "drs-operator", "Σ"));
      equationLine.append(element("strong", "drs-result", String(step.value)));
      equationNote.append(element("span", "", t(
        `นำทุกหน้าที่ไม่ใช่หน้า ${step.face + 1} จากรอบก่อนหน้ามารวมทุกความยาวติดกัน`,
        `Add every state of the other faces from the previous layer, across all run lengths.`,
      )));
      return;
    }

    equationLine.append(element(
      "code",
      "drs-equation",
      `dp[${step.pos}][${step.face + 1}][${step.run}] = dp[${step.pos - 1}][${step.face + 1}][${step.run - 1}]`,
    ));
    equationLine.append(element("strong", "drs-result", String(step.value)));
    equationNote.append(element("span", "", t(
      "ถ้าต่อหน้าเดิมอีกหนึ่งครั้ง ความติดกันเพิ่มขึ้น 1 จึงใช้ค่าจากหน้าเดิมในรอบก่อนหน้า",
      "Appending the same face increases the run by one, so this copies the previous layer's value.",
    )));
  }

  function renderSources(step) {
    sourcesTitle.textContent = step.kind === "summary"
      ? t("แยกตามหน้า", "Breakdown by face")
      : step.kind === "base"
        ? t("ไม่มีแหล่งรวม", "No sources")
        : t(
          `แหล่งข้อมูลจากรอบก่อนหน้า (${step.contributions.length})`,
          `Sources from the previous layer (${step.contributions.length})`,
        );

    sourcesBody.replaceChildren();

    if (step.kind === "base") {
      sourcesBody.append(element("p", "drs-sources-empty", t(
        "ค่าเริ่มต้นคือ 1 โดยไม่ต้องนำมาบวกจากรอบก่อนหน้า",
        "The base value is 1 and does not come from a previous layer.",
      )));
      return;
    }

    if (step.kind === "summary") {
      step.contributions.forEach((item) => {
        const chip = element("div", "drs-source-chip");
        chip.append(element("span", "", t(`หน้า ${item.face + 1}`, `Face ${item.face + 1}`)));
        chip.append(element("strong", "", String(item.value)));
        chip.setAttribute(
          "aria-label",
          t(
            `หน้า ${item.face + 1} รวมความติดกันทั้งหมด ${item.value}`,
            `Face ${item.face + 1} total across runs: ${item.value}`,
          ),
        );
        sourcesBody.append(chip);
      });

      const total = element("div", "drs-source-chip drs-source-chip is-total");
      total.append(element("span", "", t("รวมทั้งหมด", "Total")));
      total.append(element("strong", "", String(built.answer)));
      sourcesBody.append(total);
      return;
    }

    if (step.contributions.length === 0) {
      sourcesBody.append(element("p", "drs-sources-empty", t(
        "ไม่มีค่าจากรอบก่อนหน้า",
        "No values from the previous layer.",
      )));
      return;
    }

    step.contributions.forEach((item) => {
      const chip = element("div", "drs-source-chip");
      chip.append(element("code", "", `dp[${step.pos - 1}][${item.face + 1}][${item.run}]`));
      chip.append(element("strong", "", String(item.value)));
      chip.setAttribute(
        "aria-label",
        t(
          `dp[${step.pos - 1}][${item.face + 1}][${item.run}] = ${item.value}`,
          `dp[${step.pos - 1}][${item.face + 1}][${item.run}] = ${item.value}`,
        ),
      );
      sourcesBody.append(chip);
    });
  }

  function statusForStep(step) {
    if (step.kind === "base") {
      return t(
        `เริ่มที่ dp[1][${step.face + 1}][1] = 1`,
        `Start at dp[1][${step.face + 1}][1] = 1.`,
      );
    }
    if (step.kind === "summary") {
      return t(
        `รอบสุดท้ายครบแล้ว คำตอบ ${built.answer} วิธี`,
        `Final layer complete: ${built.answer} sequences.`,
      );
    }
    return t(
      `กำลังคำนวณ dp[${step.pos}][${step.face + 1}][${step.run}] = ${step.value}`,
      `Computing dp[${step.pos}][${step.face + 1}][${step.run}] = ${step.value}.`,
    );
  }
}