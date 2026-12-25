import {
  DEFAULT_N,
  DEFAULT_ROUNDS,
  MAX_N,
  MAX_ROUNDS,
  MIN_N,
  MIN_ROUNDS,
  buildSteps,
  clockwisePath,
  parseSectorList,
  randomizeBoard,
} from "./most-visited-sector-core.js";
import {
  actionButton,
  answerPanel,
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

const AUTO_DELAY_MS = 1100;

function statBox(label, value, accent = false) {
  const item = element("div", `mvs-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "mvs-stat-label", label), element("strong", "mvs-stat-value", value));
  return item;
}

function pathChip(sector, state = "") {
  return element("span", `mvs-path-chip${state ? ` ${state}` : ""}`, String(sector));
}

function pathSeparator() {
  return element("span", "mvs-path-sep", "→");
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Most Visited Sector in a Circular Track", "Most Visited Sector in a Circular Track"),
    description: t(
      "วิ่งรอบต่อเนื่องบนสนามวงกลมแล้วนับจำนวนครั้งที่แต่ละเซกเตอร์ถูกผ่าน แสดงทีละเส้นทางจนถึงเส้นทางสุดท้าย จากนั้นบอกว่าเซกเตอร์ไหน visits มากที่สุด",
      "Run a continuous marathon on a circular track and count how often each sector is passed. Follow each round, then find the sectors with the most visits.",
    ),
  });

  let n = DEFAULT_N;
  let rounds = [...DEFAULT_ROUNDS];
  let maxN = MAX_N;
  let maxRounds = MAX_ROUNDS;
  let steps = buildSteps(n, rounds);
  let stepIndex = 0;
  let autoTimer = null;
  let answerTarget = steps.at(-1).result;
  let answerMax = steps.at(-1).max;

  const statsRow = element("div", "mvs-stats");
  const track = element("div", "mvs-track");
  const pathLabel = element("p", "mvs-path-label", "");
  const pathStrip = element("div", "mvs-path");
  const stepCard = element("section", "mvs-step-card");
  const stepKicker = element("p", "mvs-kicker", "");
  const stepTitle = element("h3", "mvs-step-title", "");
  const stepBody = element("p", "mvs-step-body", "");
  const stepDetail = element("div", "mvs-detail");
  const stepMath = element("p", "mvs-step-math", "");
  stepCard.append(stepKicker, stepTitle, stepBody, stepDetail, stepMath);

  const logSection = element("section", "mvs-log-section");
  const logTitle = element(
    "p",
    "mvs-log-title",
    t("ลำดับเส้นทาง (คลิกเพื่อข้ามไปขั้นนั้น)", "Round sequence (click to jump)"),
  );
  const logList = element("div", "mvs-log");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, track, pathLabel, pathStrip, stepCard, logSection);

  sidePanel(
    shell.sidebar,
    t("แนวคิด", "Approach"),
    t("วิ่งต่อเนื่องแล้วนับทีละเซกเตอร์", "Run continuously and count as you go"),
    t(
      "มาราธอนเป็นเส้นทางเดียวกันต่อเนื่อง: วงจรหนึ่งจบลงที่จุดเริ่มของวงจรถัดไป ดังนั้นจุดเริ่มของรอบถัดไปไม่ต้องนับซ้ำ เส้นแรกนับจุดเริ่ม และแต่ละรอบถัดไปนับเฉพาะเซกเตอร์ที่ยังไม่นับจากจุดนั้น ถึงเส้นทางสุดท้าย เซกเตอร์ที่ได้จำนวนสูงสุดคือช่วงจากจุดเริ่มแรกถึงจุดสิ้นสุดสุดท้าย (เมื่อหมุนวงก็แบ่งเป็นช่วง 1..end และ start..n)",
      "The marathon is one continuous path: a round ends where the next begins, so the start of a later round is already counted. The first segment includes its start; each later segment adds only the sectors after its start. At the end, the most-visited sectors are the clockwise range from the first to the last round (split into 1..end and start..n when it wraps).",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("จำนวนที่ผ่านทั้งหมด V", "Total visits V"),
    t("มี n เซกเตอร์และ rounds ความยาว m", "n sectors and a rounds array of length m"),
    [
      [t("เวลา (จำลอง)", "Time (simulate)"), `O(V + n)`, t("ผ่านทุกจุด + นับทุกเซกเตอร์", "visit every point + count sectors")],
      [t("เวลา (shortcut)", "Time (shortcut)"), `O(n)`, t("ใช้แค่จุดเริ่ม/จุดสิ้นสุด", "only the start/end sectors")],
      [t("หน่วยความจำ", "Space"), `O(n)`, t("ตัวนับและผลลัพธ์", "counts and the result")],
    ],
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าขนาด", "Size settings"),
    t("จำนวนเซกเตอร์และจำนวนรอบ", "Number of sectors and rounds"),
  );
  const nField = labelledInput(t(`เพดานเซกเตอร์ (${MIN_N}–${MAX_N})`, `Max sectors (${MIN_N}–${MAX_N})`), {
    type: "number",
    value: MAX_N,
    min: MIN_N,
    max: MAX_N,
    step: 1,
  });
  const roundsField = labelledInput(t(`เพดานจำนวนรอบ (${MIN_ROUNDS}–${MAX_ROUNDS})`, `Max rounds (${MIN_ROUNDS}–${MAX_ROUNDS})`), {
    type: "number",
    value: MAX_ROUNDS,
    min: MIN_ROUNDS,
    max: MAX_ROUNDS,
    step: 1,
  });
  const applyButton = actionButton(t("ใช้ค่าและเริ่มใหม่", "Apply & restart"), applySettings, "button-outline");
  const settingsHint = element(
    "p",
    "module-side-description",
    t(
      "ค่าที่เลือกใช้เป็นขอบเขตบนของการสุ่ม และจำนวนรอบต้องอยู่ระหว่าง 2 ถึง 8",
      "The values are upper bounds for random draws; the round count must be between 2 and 8.",
    ),
  );
  nField.input.addEventListener("input", () => nField.input.setCustomValidity(""));
  roundsField.input.addEventListener("input", () => roundsField.input.setCustomValidity(""));
  settings.append(nField.label, roundsField.label, settingsHint, applyButton);

  const answer = answerPanel(shell, {
    title: t("เซกเตอร์ที่ visits มากที่สุด", "Most visited sectors"),
    label: t("ใส่เลขเซกเตอร์ คั่นด้วย comma หรือช่องว่าง", "Enter sector numbers, separated by commas or spaces"),
    placeholder: t("เช่น 1,2", "e.g. 1,2"),
    validate(raw) {
      const parsed = parseSectorList(raw, n);
      if (!parsed.ok) {
        const messages = {
          empty: t("ใส่รายชื่อเซกเตอร์ก่อน", "Enter the sector list first."),
          integer: t("ใช้เลขจำนวนเต็มเท่านั้น", "Use whole numbers only."),
          range: t("เลขต้องอยู่ระหว่าง 1 และ n", "Numbers must be between 1 and n."),
          duplicate: t("อย่าใส่เซกเตอร์ซ้ำ", "Do not repeat sectors."),
        };
        return { ok: false, message: messages[parsed.error] };
      }
      const same = parsed.values.length === answerTarget.length
        && parsed.values.every((value, index) => value === answerTarget[index]);
      if (!same) {
        return {
          ok: false,
          message: t("ยังไม่ใช่ชุดเซกเตอร์ที่ visits มากที่สุด ลองนับจากตารางอีกครั้ง", "Not the most-visited set yet — count again from the table."),
        };
      }
      return {
        ok: true,
        message: t(
          `ถูกต้อง! เซกเตอร์ ${answerTarget.join(", ")} visits ${answerMax} ครั้ง`,
          `Correct! Sectors ${answerTarget.join(", ")} were visited ${answerMax} times.`,
        ),
      };
    },
  });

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

  function move(delta) {
    stopAuto();
    const next = Math.max(0, Math.min(steps.length - 1, stepIndex + delta));
    if (next === stepIndex) return;
    stepIndex = next;
    if (next !== steps.length - 1) clearFeedback(shell);
    render();
  }

  function showResult() {
    stopAuto();
    stepIndex = steps.length - 1;
    if (!answer.isSolved()) clearFeedback(shell);
    render();
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    answer.reset();
    render();
  }

  function rebuild() {
    steps = buildSteps(n, rounds);
    stepIndex = 0;
    answerTarget = steps.at(-1).result;
    answerMax = steps.at(-1).max;
    answer.reset();
    render();
  }

  function randomize() {
    stopAuto();
    const board = randomizeBoard(Math.random, maxN, maxRounds);
    n = board.n;
    rounds = board.rounds;
    rebuild();
  }

  function applySettings() {
    const nextMaxN = nField.input.valueAsNumber;
    const nextMaxRounds = roundsField.input.valueAsNumber;
    nField.input.setCustomValidity(
      Number.isInteger(nextMaxN) && nextMaxN >= MIN_N && nextMaxN <= MAX_N
        ? ""
        : t(`ใส่จำนวนเต็ม ${MIN_N}–${MAX_N}`, `Enter a whole number from ${MIN_N} to ${MAX_N}.`),
    );
    roundsField.input.setCustomValidity(
      Number.isInteger(nextMaxRounds) && nextMaxRounds >= MIN_ROUNDS && nextMaxRounds <= MAX_ROUNDS
        ? ""
        : t(`ใส่จำนวนเต็ม ${MIN_ROUNDS}–${MAX_ROUNDS}`, `Enter a whole number from ${MIN_ROUNDS} to ${MAX_ROUNDS}.`),
    );
    if (!nField.input.reportValidity() || !roundsField.input.reportValidity()) {
      setStatus(shell, t("การตั้งค่าไม่ถูก ใช้ค่าเดิมก่อน", "Invalid settings — keeping the current board."), "error");
      return;
    }
    stopAuto();
    maxN = nextMaxN;
    maxRounds = nextMaxRounds;
    const board = randomizeBoard(Math.random, maxN, maxRounds);
    n = board.n;
    rounds = board.rounds;
    rebuild();
  }

  function renderStats(step) {
    const done = step.kind === "done";
    const segment = step.kind === "segment";
    statsRow.replaceChildren(
      statBox(t("จำนวนเซกเตอร์", "Sectors"), String(step.n)),
      statBox(
        done ? t("ค่าสูงสุด", "Maximum") : segment ? t("สูงสุด (ปัจจุบัน)", "Current maximum") : t("จำนวนเส้นทาง", "Segments"),
        done ? String(step.max) : segment ? String(step.maxAfter) : String(step.segmentCount),
        done || segment,
      ),
      statBox(
        done ? t("จำนวนเซกเตอร์ที่สูงสุด", "Sectors at the maximum") : segment ? t("เซกเตอร์ที่สูงสุด", "Sectors at the maximum") : t("จำนวนครั้งที่ผ่านทั้งหมด", "Visits in total"),
        done ? String(step.result.length) : segment ? String(step.leadersAfter.length) : String(step.totalVisits),
        done || segment,
      ),
      statBox(
        done ? t("จำนวนครั้งที่ผ่าน", "Visits") : segment ? t("ผ่านไปแล้ว", "Visited so far") : t("จุดเริ่ม / จุดสิ้นสุด", "Start / end"),
        done ? String(step.totalVisits) : segment ? String(step.totalVisitsAfter) : `${step.rounds[0]} / ${step.rounds.at(-1)}`,
      ),
    );
  }

  function renderTrack(step) {
    const counts = step.kind === "segment" ? step.countsAfter : step.counts;
    const nodes = [];
    for (let sector = 1; sector <= step.n; sector += 1) {
      const count = counts[sector];
      const isAdded = step.kind === "segment" && step.added.includes(sector);
      const isLeader = step.kind === "done"
        ? step.result.includes(sector)
        : step.maxAfter > 0 && step.countsAfter[sector] === step.maxAfter;
      const classes = ["mvs-sector"];
      if (isAdded) classes.push("is-added");
      if (isLeader) classes.push("is-leader");
      const card = element("div", classes.filter(Boolean).join(" "));
      card.append(element("span", "mvs-sector-number", String(sector)), element("strong", "mvs-sector-count", String(count)));
      card.setAttribute("aria-label", t(`เซกเตอร์ ${sector}: ${count} ครั้ง`, `Sector ${sector}: ${count} visits`));
      nodes.push(card);
    }
    track.replaceChildren(...nodes);
  }

  function renderPath(step) {
    if (step.kind === "intro") {
      pathLabel.textContent = t("ลำดับเริ่ม / สิ้นสุดของแต่ละรอบ", "Round start / end sequence");
      pathStrip.replaceChildren(
        ...step.rounds.flatMap((sector, index) => [
          index === 0 ? [] : pathSeparator(),
          pathChip(sector, index === 0 ? "is-start" : index === step.rounds.length - 1 ? "is-end" : "is-round"),
        ]),
      );
      return;
    }

    if (step.kind === "done") {
      pathLabel.textContent = t("เซกเตอร์ที่ visits มากที่สุด", "Most visited sectors");
      pathStrip.replaceChildren(...step.result.map((sector) => pathChip(sector, "is-leader")));
      return;
    }

    pathLabel.textContent = t("เซกเตอร์ที่นับเพิ่มในเส้นทางนี้", "Sectors added by this round");
    const nodes = [];
    const full = clockwisePath(step.n, step.from, step.to);
    full.forEach((sector, index) => {
      if (index > 0) nodes.push(pathSeparator());
      const isAdded = step.added.includes(sector);
      const isPast = index === 0 && step.index > 0;
      const state = isAdded ? "is-added" : isPast ? "is-past" : sector === step.to ? "is-end" : "";
      nodes.push(pathChip(sector, state));
    });
    pathStrip.replaceChildren(...nodes);
  }

  function renderDetail(step) {
    stepDetail.replaceChildren();
    if (step.kind !== "segment") return;
    if (step.added.length === 0) {
      stepDetail.append(element("p", "mvs-note", t(
        `อยู่ที่ ${step.from} อยู่แล้ว ไม่มีเซกเตอร์ใหม่ในเส้นทางนี้`,
        `Already at ${step.from}; this round adds no new sector.`,
      )));
      return;
    }
    stepDetail.append(
      ...step.added.map((sector) => {
        const row = element("div", "mvs-delta");
        row.append(
          element("span", "mvs-delta-sector", String(sector)),
          element("span", "mvs-delta-flow", `${step.countsBefore[sector]} → ${step.countsAfter[sector]}`),
          element("span", "mvs-delta-plus", "+1"),
        );
        return row;
      }),
    );
  }

  function renderStepCard(step) {
    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Start");
      stepTitle.textContent = t(`ไม้ ${step.n} เส้นทาง ${step.rounds.join(" → ")}`, `Track ${step.n}: ${step.rounds.join(" → ")}`);
      stepBody.textContent = t(
        "การวิ่งเป็นเส้นทางต่อเนื่อง วงจรหนึ่งจบที่จุดเริ่มของวงจรถัดไป จึงไม่นับจุดเริ่มซ้ำ เส้นแรกนับจุดเริ่ม และแต่ละรอบถัดไปนับเฉพาะเซกเตอร์ที่ยังไม่นับ",
        "The marathon is one continuous path: a round ends where the next begins, so the start is not counted twice. The first segment includes its start; each later segment adds only the sectors not yet counted.",
      );
      stepMath.textContent = t(
        `rounds = [${step.rounds.join(", ")}] · ผ่านทั้งหมด ${step.totalVisits} ครั้ง`,
        `rounds = [${step.rounds.join(", ")}] · ${step.totalVisits} visits in total`,
      );
      stepDetail.replaceChildren();
      return;
    }

    if (step.kind === "segment") {
      stepKicker.textContent = t(
        `ขั้น ${step.index + 1} / ${step.segmentCount} · ${step.from} → ${step.to}`,
        `Step ${step.index + 1} / ${step.segmentCount} · ${step.from} → ${step.to}`,
      );
      stepTitle.textContent = step.added.length
        ? t(`เพิ่ม ${step.added.length} เซกเตอร์: ${step.added.join(", ")}`, `Add ${step.added.length} sector(s): ${step.added.join(", ")}`)
        : t(`ไม่มีเซกเตอร์ใหม่ (อยู่ที่ ${step.from})`, `No new sectors (already at ${step.from})`);
      stepBody.textContent = step.index === 0
        ? t(`เริ่มที่ ${step.from} แล้วเดินไป ${step.to} นับ ${step.added.join(", ")}`, `Start at ${step.from} and walk to ${step.to}, counting ${step.added.join(", ")}.`)
        : step.added.length
          ? t(`ต่อเนื่องจากก่อนหน้า ไม่นับ ${step.from} เพราะนับไปแล้ว จึงนับเพิ่ม ${step.added.join(", ")}`, `Continue from the previous step; ${step.from} was already counted, so add ${step.added.join(", ")}.`)
          : t(`อยู่ที่ ${step.from} อยู่แล้ว เส้นทางนี้ไม่มีเซกเตอร์ใหม่`, `Already at ${step.from}; this round adds no new sector.`);
      renderDetail(step);
      stepMath.textContent = t(
        `หลังจากนี้: สูงสุด ${step.maxAfter} ที่ ${step.leadersAfter.join(", ")} · ผ่านไป ${step.totalVisitsAfter} ครั้ง`,
        `Now: max ${step.maxAfter} at ${step.leadersAfter.join(", ")} · ${step.totalVisitsAfter} visits so far`,
      );
      return;
    }

    stepKicker.textContent = t("สรุปผล", "Result");
    stepTitle.textContent = t(`เซกเตอร์ที่ visits มากที่สุด: ${step.result.join(", ")}`, `Most visited sectors: ${step.result.join(", ")}`);
    stepBody.textContent = t(
      `ค่าสูงสุด ${step.max} ครั้ง เริ่มที่ ${step.rangeStart} และสิ้นสุดที่ ${step.rangeEnd} ทุกเซกเตอร์ในช่วงจากจุดเริ่มถึงจุดสิ้นสุด (แบ่งวงเมื่อจำเป็น) ได้ ${step.max} ครั้ง จึงเป็นคำตอบ`,
      `The maximum is ${step.max}. The race starts at ${step.rangeStart} and ends at ${step.rangeEnd}; every sector on the clockwise path between them (splitting the circle when needed) reaches that maximum, so that range is the answer.`,
    );
    stepDetail.replaceChildren();
    stepMath.textContent = `counts: ${step.counts.slice(1).map((value, index) => `${index + 1}:${value}`).join("  ")}`;
    showFeedback(shell, "success", t(`ค่าสูงสุด ${step.max} ครั้ง`, `Maximum ${step.max}`));
  }

  function renderLog() {
    const step = steps[stepIndex];
    logList.replaceChildren(
      ...steps.map((entry, index) => {
        const button = element("button", `mvs-log-chip${index === stepIndex ? " is-current" : ""}`);
        button.type = "button";
        button.textContent =
          entry.kind === "intro"
            ? t("เริ่ม", "Start")
            : entry.kind === "done"
              ? t("สรุป", "Result")
              : `${entry.index + 1}: ${entry.from}→${entry.to} (+${entry.added.length})`;
        button.setAttribute(
          "aria-label",
          t(
            `ขั้นที่ ${index + 1}: ${entry.kind === "segment" ? `เส้นทาง ${entry.from} ถึง ${entry.to} นับเพิ่ม ${entry.added.length}` : entry.kind === "done" ? `สรุป สูงสุด ${entry.max} ที่ ${entry.result.join(", ")}` : "เริ่มต้น"}`,
            `Step ${index + 1}: ${entry.kind === "segment" ? `route ${entry.from} to ${entry.to}, adding ${entry.added.length}` : entry.kind === "done" ? `result, max ${entry.max} at ${entry.result.join(", ")}` : "start"}`,
          ),
        );
        button.addEventListener("click", () => {
          stopAuto();
          stepIndex = index;
          if (index !== steps.length - 1) clearFeedback(shell);
          render();
        });
        return button;
      }),
    );
  }

  function render() {
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;

    renderStats(step);
    renderTrack(step);
    renderPath(step);
    renderStepCard(step);
    renderLog();

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = done;
    resultButton.disabled = done;

    setStatus(
      shell,
      done
        ? t(`สรุป · สูงสุด ${step.max} ที่ ${step.result.join(", ")}`, `Result · max ${step.max} at ${step.result.join(", ")}`)
        : step.kind === "intro"
          ? t(`ขั้น 0 / ${steps.length - 1} · เริ่มต้น`, `Step 0 / ${steps.length - 1} · start`)
          : t(`ขั้น ${step.index + 1} / ${steps.length - 1} · ${step.from} → ${step.to} (+${step.added.length})`, `Step ${step.index + 1} / ${steps.length - 1} · ${step.from} → ${step.to} (+${step.added.length})`),
      done ? "success" : "",
    );
  }

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), () => move(-1), "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), () => move(1), "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  previousButton.dataset.action = "previous";
  nextButton.dataset.action = "next";
  autoButton.dataset.action = "auto";
  resultButton.dataset.action = "result";
  restartButton.dataset.action = "restart";
  randomButton.dataset.action = "randomize";
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  render();
}