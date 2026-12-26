import {
  DEFAULT_SANDWICHES,
  DEFAULT_STUDENTS,
  LIMITS,
  buildSteps,
  randomBoard,
  parseInteger,
} from "./students-lunch-core.js?v=3";
import {
  actionButton,
  answerPanel,
  comparePanel,
  createGameShell,
  element,
  labelledInput,
  setStatus,
  settingsPanel,
  sidePanel,
  t,
} from "./shared.js";

const AUTO_DELAY_MS = 900;

function statBox(label, value, accent = false) {
  const item = element("div", `sll-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "sll-stat-label", label), element("strong", "sll-stat-value", value));
  return item;
}

function studentQueueCell(position, studentIndex, value, state) {
  const cell = element("div", `sll-cell ${state}`.trim());
  cell.append(
    element("span", "sll-cell-index", `#${studentIndex}`),
    element("strong", "sll-cell-value", String(value)),
  );
  const role = state.includes("is-eat")
    ? t("จะกิน", "will eat")
    : state.includes("is-wait")
      ? t("รอ/กำลังพิจารณา", "waiting/considering")
      : state.includes("is-front")
        ? t("กำลังพิจารณา", "considering")
        : state.includes("is-rotate")
          ? t("หมุนไปท้าย", "will rotate to back")
          : t("ในคิว", "in queue");
  cell.setAttribute(
    "aria-label",
    t(
      `คิวตำแหน่ง ${position + 1} · นักเรียน #${studentIndex} ชอบ ${value === 0 ? "วงกลม" : "สี่เหลี่ยม"} · ${role}`,
      `Queue position ${position + 1} · student #${studentIndex} prefers ${value === 0 ? "circular" : "square"} · ${role}`,
    ),
  );
  return cell;
}

function stackCell(index, value, state) {
  const cell = element("div", `sll-stack-cell ${state}`.trim());
  cell.append(
    element("span", "sll-cell-index", String(index)),
    element("strong", "sll-cell-value", String(value)),
  );
  const note = state === "is-blocked"
    ? t(" ถูกบล็อก", " — blocked")
    : state === "is-top"
      ? t(" ชั้นบน", " — top")
      : state === "is-served"
        ? t(" กินแล้ว", " — served")
        : "";
  cell.setAttribute(
    "aria-label",
    t(`แซนด์วิช ${index} ชนิด ${value}${note}`, `Sandwich ${index} type ${value}${note}`),
  );
  return cell;
}

function countRow(type, total) {
  const row = element("div", "sll-count-row");
  const head = element("div", "sll-count-head");
  const label = element(
    "span",
    "",
    `${type} ${type === 0 ? t("วงกลม", "circular") : t("สี่เหลี่ยม", "square")}`,
  );
  const value = element("strong", "sll-count-value", "0");
  head.append(label, value);
  const track = element("div", "sll-count-track");
  const fill = element("div", "sll-count-fill");
  track.append(fill);
  row.append(head, track);
  return { row, value, fill, total };
}

function candidateRow(type, before, after, top, blocked) {
  const isTop = type === top;
  const row = element("div", `sll-candidate${isTop ? " is-top" : ""}${blocked && isTop ? " is-blocked" : ""}`);
  const head = element("div", "sll-candidate-head");
  head.append(
    element("strong", "", `type ${type} · ${type === 0 ? t("วงกลม", "circular") : t("สี่เหลี่ยม", "square")}`),
  );
  if (blocked && isTop) head.append(element("span", "sll-candidate-badge", t("บล็อก", "blocked")));
  else if (isTop) head.append(element("span", "sll-candidate-badge", t("ชั้นบน", "top")));
  else head.append(element("span", "sll-candidate-badge is-alt", t("ไม่ใช้ชั้นบน", "not top")));
  row.append(
    head,
    element(
      "p",
      "sll-candidate-detail",
      t(`ก่อน ${before} · หลัง ${after} · เหลือ ${after}`, `before ${before} · after ${after} · remaining ${after}`),
    ),
  );
  return row;
}

function resultItem(label, value, accent = false) {
  const item = element("div", `sll-result-item${accent ? " is-accent" : ""}`);
  item.append(element("span", "sll-result-label", label), element("strong", "sll-result-value", String(value)));
  return item;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Number of Students Unable to Eat Lunch", "Number of Students Unable to Eat Lunch"),
    description: t(
      "นักเรียนยืนในคิวและแซนด์วิชอยู่ในกอง (ชั้นบนคือตัวแรก) ถ้านักเรียนคนแรกชอบชั้นบน ให้เขากินและตัดออกทั้งสองอย่าง ไม่เช่นนั้นเขาไปอยู่ท้ายคิว ถ้าชั้นบนไม่มีใครชอบอีก นักเรียนที่เหลือต้องรอ จงหาจำนวนนักเรียนที่ต้องรอ",
      "Students stand in a queue and sandwiches sit in a stack (the first is the top). If the front student likes the top sandwich, they eat and both leave; otherwise they go to the back of the queue. When the top sandwich is nobody's preference, the remaining students wait. Return how many students cannot eat.",
    ),
  });

  let students = [...DEFAULT_STUDENTS];
  let sandwiches = [...DEFAULT_SANDWICHES];
  const params = new URLSearchParams(window.location.search);
  const studentsParam = params.get("students");
  const sandwichesParam = params.get("sandwiches");
  if (studentsParam !== null && sandwichesParam !== null) {
    const parseBoard = (raw) => raw.split(",").map((value) => value.trim()).map((value) => (value === "0" ? 0 : value === "1" ? 1 : Number.NaN));
    const parsedStudents = parseBoard(studentsParam);
    const parsedSandwiches = parseBoard(sandwichesParam);
    const parsedN = parsedStudents.length;
    if (
      parsedN >= LIMITS.minN &&
      parsedN <= LIMITS.maxN &&
      parsedSandwiches.length === parsedN &&
      parsedStudents.every((value) => value === 0 || value === 1) &&
      parsedSandwiches.every((value) => value === 0 || value === 1)
    ) {
      students = parsedStudents;
      sandwiches = parsedSandwiches;
    }
  }
  let maxN = LIMITS.maxN;
  let built = buildSteps({ n: students.length, students, sandwiches });
  let steps = built.steps;
  let stepIndex = 0;
  let autoTimer = null;

  const statsRow = element("div", "sll-stats");
  const topGrid = element("div", "sll-top-grid");

  const studentsPanel = element("section", "sll-panel");
  const studentsTitle = element(
    "p",
    "sll-panel-title",
    t("คิวนักเรียนปัจจุบัน (front/จะกิน)", "Current student queue (front/will eat)"),
  );
  const studentsHint = element(
    "p",
    "sll-hint",
    t(
      "front = กำลังพิจารณา · matched = คนแรกที่ชอบชั้นบน (จะกิน) · ลำดับหลังหมุน",
      "front = considering · matched = first who likes the top (will eat) · order after rotations",
    ),
  );
  const studentsCells = element("div", "sll-cells");
  studentsPanel.append(studentsTitle, studentsHint, studentsCells);

  const countsPanel = element("section", "sll-panel");
  const countsTitle = element(
    "p",
    "sll-panel-title",
    t("จำนวนนักเรียนที่เหลือตามชนิด", "Remaining students by type"),
  );
  const countsTotal = element("p", "sll-counts-total", "");
  const count0 = countRow(0, students.length);
  const count1 = countRow(1, students.length);
  countsPanel.append(countsTitle, countsTotal, count0.row, count1.row);

  topGrid.append(studentsPanel, countsPanel);

  const stackPanel = element("section", "sll-panel");
  const stackTitle = element("p", "sll-panel-title", t("แซนด์วิช (ชั้นบนอยู่ข้างซ้าย)", "Sandwiches (top on the left)"));
  const stackHint = element(
    "p",
    "sll-hint",
    t("กินแล้วจะถูกตัดออก; ชั้นบนคือช่องแรกที่เหลือ", "Served sandwiches are removed; the top is the first remaining."),
  );
  const stackCells = element("div", "sll-stack-cells");
  stackPanel.append(stackTitle, stackHint, stackCells);

  const stepCard = element("section", "sll-step-card");
  const stepKicker = element("p", "sll-kicker");
  const stepTitle = element("h3", "sll-step-title");
  const stepBody = element("p", "sll-step-body");
  const queueNote = element("p", "sll-queue-note");
  const candidateList = element("div", "sll-candidates");
  const stepMath = element("p", "sll-step-math");
  const resultBox = element("div", "sll-result");
  resultBox.hidden = true;
  stepCard.append(stepKicker, stepTitle, stepBody, queueNote, candidateList, stepMath, resultBox);

  const pathPanel = element("section", "sll-path-panel");
  const pathTitle = element("p", "sll-panel-title", t("แซนด์วิชที่กินได้", "Sandwiches served"));
  const pathHead = element("div", "sll-path-head");
  pathHead.append(
    element("span", "", t("ลำดับ", "Visit")),
    element("span", "", t("แซนด์วิช", "Sandwich")),
    element("span", "", t("ชนิด", "Type")),
    element("span", "", t("กินสะสม", "Served so far")),
  );
  const pathList = element("div", "sll-path-list");
  const pathSummary = element("div", "sll-path-summary");
  pathPanel.append(pathTitle, pathHead, pathList, pathSummary);
  pathPanel.hidden = true;

  const logSection = element("section", "sll-log-section");
  const logTitle = element("p", "sll-log-title", t("ลำดับขั้น (คลิกเพื่อข้ามไป)", "Steps (click to jump)"));
  const logList = element("div", "sll-log");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, topGrid, stackPanel, stepCard, pathPanel, logSection);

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

  sidePanel(
    shell.sidebar,
    t("แนวคิด", "Approach"),
    t("ใช้จำนวน 0/1 ไม่ใช้การเลียนแบบคิว", "Count 0/1 instead of simulating the queue"),
    t(
      "คิวหมุนได้เรื่อย ๆ แต่ผลลัพธ์ขึ้นกับจำนวนนักเรียนที่ชอบแต่ละชนิดเพียงอย่างเดียว ถ้าชั้นบนเป็นชนิดที่ยังเหลือคนอยู่ ให้ลดจำนวนนั้นลง 1 และกินไปทีละครั้ง ถ้าจำนวนเป็น 0 จะไม่มีใครกินและคนรอส่วนที่เหลือตลอด จบผล",
      "The queue may rotate forever, but the outcome depends only on how many students prefer each type. If the top type still has students, decrement that count and serve one; if it is 0, nobody can eat and the rest wait, so the process stops.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("นับจำนวน 0/1", "Count 0/1"),
    t("เกมนี้จำกัด n ที่ 12 เพื่อแสดงขั้นให้ชัด ข้อสอบจริงยอมรับ n ถึง 300", "The game caps n at 12 for readability; the original allows n up to 300."),
    [
      [t("เวลา", "Time"), "O(n)", t("ผ่านแซนด์วิชแต่ละอันหนึ่งครั้ง", "one pass over the sandwiches")],
      [t("หน่วยความจำ", "Space"), "O(n)", t("ตัวนับ/อาร์เรย์อินพุต", "counts/input arrays")],
    ],
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าขนาด", "Size settings"),
    t("จำนวนนักเรียน/แซนด์วิช", "Number of students and sandwiches"),
  );
  const maxNField = labelledInput(t(`เพดานจำนวนช่วง (${LIMITS.minN}–${LIMITS.maxN})`, `Max count (${LIMITS.minN}–${LIMITS.maxN})`), {
    type: "number",
    value: maxN,
    min: LIMITS.minN,
    max: LIMITS.maxN,
    step: 1,
  });
  const settingsHint = element(
    "p",
    "module-side-description",
    t(
      "ค่าที่เลือกใช้เป็นขอบเขตบนของการสุ่ม n 1–12 (ข้อสอบจริงถึง 300) และค่าเป็น 0/1 เท่านั้น",
      "The value is the upper bound for randomization (n 1–12; the original allows up to 300). Values are 0/1 only.",
    ),
  );
  maxNField.input.addEventListener("input", () => maxNField.input.setCustomValidity(""));
  settings.append(maxNField.label, settingsHint, actionButton(t("ใช้ค่าและเริ่มใหม่", "Apply & restart"), applySettings, "button-outline"));

  const answerCheck = answerPanel(shell, {
    title: t("นักเรียนที่ต้องรอ", "Students unable to eat"),
    label: t("จำนวนนักเรียน (0–n)", "Number of students (0–n)"),
    placeholder: t("เช่น 3", "e.g. 3"),
    type: "number",
    min: 0,
    max: students.length,
    step: 1,
    validate(raw) {
      const parsed = parseInteger(raw);
      if (!parsed.ok) {
        const messages = {
          empty: t("ใส่จำนวนนักเรียนให้ถูกก่อน", "Enter a number first."),
          integer: t("ใช้จำนวนเต็มเท่านั้น", "Use a whole number only."),
          range: t("จำนวนนักเรียนต้องอยู่ระหว่าง 0 และ n", "The number must be between 0 and n."),
        };
        return { ok: false, message: messages[parsed.code] };
      }
      const done = steps.at(-1);
      if (parsed.value > done.n) {
        return { ok: false, message: t(`จำนวนนักเรียนต้องไม่เกิน ${done.n}`, `The number cannot exceed ${done.n}.`) };
      }
      if (parsed.value !== done.unable) {
        return {
          ok: false,
          message: t("ยังไม่ใช่จำนวนนักเรียนที่ต้องรอ ลองดูชั้นบน/จำนวน 0/1 อีกครั้ง", "Not the number of students who must wait yet — check the top sandwich and the 0/1 counts."),
        };
      }
      return {
        ok: true,
        message: t(`นักเรียนต้องรอ ${done.unable} คน — ตอบถูกต้อง!`, `The number of students unable to eat is ${done.unable} — correct!`),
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
    if (stepIndex >= steps.length - 1) return;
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

  function showResult() {
    stepIndex = steps.length - 1;
    render();
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    answerCheck.reset();
    render();
  }

  function randomize() {
    stopAuto();
    const next = randomBoard(Math.random, maxN);
    students = next.students;
    sandwiches = next.sandwiches;
    built = buildSteps({ n: students.length, students, sandwiches });
    steps = built.steps;
    stepIndex = 0;
    answerCheck.reset();
    render();
  }

  function applySettings() {
    stopAuto();
    const nextMaxN = maxNField.input.valueAsNumber;
    if (!Number.isInteger(nextMaxN) || nextMaxN < LIMITS.minN || nextMaxN > LIMITS.maxN) {
      setStatus(shell, t(`เพดานจำนวนช่วงต้องอยู่ระหว่าง ${LIMITS.minN} และ ${LIMITS.maxN}`, `Max count must be between ${LIMITS.minN} and ${LIMITS.maxN}.`), "error");
      return;
    }
    maxN = nextMaxN;
    built = buildSteps({ n: students.length, students, sandwiches });
    steps = built.steps;
    stepIndex = 0;
    answerCheck.reset();
    render();
  }

  function move(delta) {
    stopAuto();
    const next = Math.max(0, Math.min(steps.length - 1, stepIndex + delta));
    if (next === stepIndex) return;
    stepIndex = next;
    render();
  }

  function stateFor(step) {
    if (step.kind === "intro") {
      return {
        counts: step.counts,
        served: 0,
        unable: 0,
        blockingIndex: null,
        blockingType: null,
        done: false,
      };
    }
    if (step.kind === "done") {
      return {
        counts: step.counts,
        served: step.served,
        unable: step.unable,
        blockingIndex: step.blockingIndex,
        blockingType: step.blockingType,
        done: true,
      };
    }
    return {
      counts: step.countsAfter,
      served: step.servedAfter,
      unable: step.countsAfter[0] + step.countsAfter[1],
      blockingIndex: step.blocked ? step.index : null,
      blockingType: step.blocked ? step.top : null,
      done: false,
    };
  }

  function renderStats(step) {
    const state = stateFor(step);
    statsRow.replaceChildren(
      statBox(t("จำนวนนักเรียน", "Students"), String(step.n)),
      statBox(t("กินแล้ว", "Served"), String(state.served)),
      statBox(t("เหลือ/ต้องรอ", "Waiting / unable"), step.kind === "intro" ? "—" : step.kind === "done" ? String(step.unable) : String(state.unable), step.kind === "done"),
      statBox(
        t("ชั้นบนล่าสุด", "Latest top"),
        step.kind === "intro"
          ? "—"
          : step.kind === "done"
            ? step.allServed
              ? t(`ครบ ${step.n}`, `Done ${step.n}`)
              : t(`บล็อก ${step.blockingIndex + 1} · ${step.blockingType}`, `Blocked ${step.blockingIndex + 1} · ${step.blockingType}`)
            : `${step.index + 1} · ${step.top}`,
        step.kind === "done",
      ),
    );
  }

  function renderStudents(step) {
    const queue = step.queue ?? [];
    const front = step.front ?? null;
    const matched = step.kind === "sandwich" ? step.matched : null;
    const rotationOrder = step.kind === "sandwich" ? step.queue.slice(0, step.matchedPosition) : [];
    const rotating = new Set(rotationOrder.filter((index) => index !== front));
    const cells = queue.map((studentIndex, position) => {
      let state = "";
      if (step.kind === "intro") {
        state = studentIndex === front ? "is-front" : "";
      } else if (step.kind === "rotate") {
        if (studentIndex === front) state += " is-front";
      } else if (step.kind === "sandwich") {
        if (studentIndex === front) state += " is-front";
        if (studentIndex === matched) state += " is-eat";
        if (rotating.has(studentIndex)) state += " is-rotate";
      } else if (step.kind === "blocked") {
        if (studentIndex === front) state += " is-front";
      } else if (step.kind === "done") {
        if (!step.allServed && studentIndex === front) state += " is-wait";
      }
      return studentQueueCell(position, studentIndex, students[studentIndex], state.trim());
    });
    if (cells.length === 0) {
      studentsCells.replaceChildren(
        element("div", "sll-empty", t("คิวว่าง · กินครบทุกคน", "Queue empty · everyone ate")),
      );
    } else {
      studentsCells.replaceChildren(...cells);
    }
  }

  function renderCounts(counts) {
    const total = students.length;
    count0.value.textContent = String(counts[0]);
    count1.value.textContent = String(counts[1]);
    count0.fill.style.width = `${total ? (counts[0] / total) * 100 : 0}%`;
    count1.fill.style.width = `${total ? (counts[1] / total) * 100 : 0}%`;
    count0.total = total;
    count1.total = total;
    countsTotal.textContent = t(
      `เหลือรวม ${counts[0] + counts[1]} / ${total}`,
      `Remaining ${counts[0] + counts[1]} / ${total}`,
    );
  }

  function renderStack(served, blockingIndex) {
    stackCells.replaceChildren(
      ...sandwiches.map((value, index) => {
        let state = "";
        if (index < served) state = "is-served";
        else if (blockingIndex !== null && index === blockingIndex) state = "is-blocked";
        else if (index === served && served < sandwiches.length) state = "is-top";
        return stackCell(index, value, state);
      }),
    );
  }

  function renderStepCard(step) {
    stepKicker.textContent = "";
    stepTitle.textContent = "";
    stepBody.textContent = "";
    queueNote.textContent = "";
    candidateList.replaceChildren();
    stepMath.textContent = "";
    resultBox.hidden = true;
    resultBox.replaceChildren();

    const rotationNumber = steps.slice(0, stepIndex + 1).filter((entry) => entry.kind === "rotate").length;
    const eatNumber = steps.slice(0, stepIndex + 1).filter((entry) => entry.kind === "sandwich").length;

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Start");
      stepTitle.textContent = t(
        `students = [${step.students.join(", ")}] · sandwiches = [${step.sandwiches.join(", ")}]`,
        `students = [${step.students.join(", ")}] · sandwiches = [${step.sandwiches.join(", ")}]`,
      );
      stepBody.textContent = t(
        "นักเรียนยืนในคิวและแซนด์วิชอยู่ในกอง (ชั้นบนคือตัวแรก) ถ้านักเรียนคนแรกชอบชั้นบน ให้เขากินและตัดออกทั้งสองอย่าง ไม่เช่นนั้นเขาไปอยู่ท้ายคิว ถ้าชั้นบนไม่มีใครชอบอีก นักเรียนที่เหลือต้องรอ",
        "Students stand in a queue and sandwiches sit in a stack (the first is the top). If the front student likes the top sandwich, they eat and both leave; otherwise they go to the back. When the top sandwich is nobody's preference, the remaining students wait.",
      );
      stepMath.textContent = t(
        `count0 = ${step.counts[0]} · count1 = ${step.counts[1]}\nถ้า count[top] > 0: กินหนึ่งคนและลด count[top] ครั้งเดียว\nถ้า count[top] == 0: จบและเหลือ ${step.counts[0] + step.counts[1]} คน`,
        `count0 = ${step.counts[0]} · count1 = ${step.counts[1]}\nif count[top] > 0: serve one and decrement count[top]\nif count[top] == 0: stop with ${step.counts[0] + step.counts[1]} remaining`,
      );
      candidateList.append(
        element("div", "sll-candidate is-note", t(
          "ลำดับคิวไม่เปลี่ยนผลลัพธ์; เฉพาะจำนวน 0/1 ที่เหลือมีความหมาย",
          "Queue order does not change the result; only the remaining 0/1 counts matter.",
        )),
      );
      queueNote.textContent = t(
        `คิวเริ่ม: ${step.queue.map((index) => `#${index}`).join(" → ")} · front = #${step.front}`,
        `Starting queue: ${step.queue.map((index) => `#${index}`).join(" → ")} · front = #${step.front}`,
      );
      return;
    }

    if (step.kind === "rotate") {
      const nextQueueText = step.nextQueue.map((index) => `#${index}`).join(" → ");
      stepKicker.textContent = t(
        `หมุน ${rotationNumber} · sandwich ${step.index + 1} · top ${step.top}`,
        `Rotate ${rotationNumber} · sandwich ${step.index + 1} · top ${step.top}`,
      );
      stepTitle.textContent = t(
        `front #${step.front} (ชอบ ${step.frontValue}) ไม่ตรง top ${step.top}`,
        `front #${step.front} (prefers ${step.frontValue}) does not match top ${step.top}`,
      );
      stepBody.textContent = t(
        `ชั้นบนเป็น ${step.top} · count${step.top} = ${step.countsBefore[step.top]} · front #${step.front} (ชอบ ${step.frontValue}) ไม่ตรง → ไปท้าย (ไม่กิน) · คิวถัดไป ${nextQueueText} · served ${step.servedBefore} → ${step.servedAfter} (ไม่เปลี่ยน) · เหลือ ${step.remaining} คน`,
        `The top is ${step.top} · count${step.top} = ${step.countsBefore[step.top]} · front #${step.front} (prefers ${step.frontValue}) does not match → goes to the back (does not eat) · next queue ${nextQueueText} · served ${step.servedBefore} → ${step.servedAfter} (unchanged) · ${step.remaining} left`,
      );
      stepMath.textContent = t(
        `count${step.top}: ${step.countsBefore[step.top]} → ${step.countsAfter[step.top]} (คงเดิม) · served: ${step.servedBefore} → ${step.servedAfter} (คงเดิม)`,
        `count${step.top}: ${step.countsBefore[step.top]} → ${step.countsAfter[step.top]} (unchanged) · served: ${step.servedBefore} → ${step.servedAfter} (unchanged)`,
      );
      candidateList.append(
        candidateRow(0, step.countsBefore[0], step.countsAfter[0], step.top, false),
        candidateRow(1, step.countsBefore[1], step.countsAfter[1], step.top, false),
      );
      candidateList.append(
        element("div", "sll-candidate is-note", t(
          "การหมุนไม่เปลี่ยนจำนวนหรือการกิน; front ที่ไม่ชอบชั้นบนไปท้าย (ไม่กิน) และคิวถัดไปคือ next queue",
          "Rotating does not change the counts or serving; a front that does not prefer the top goes to the back without eating, and the next queue is shown below.",
        )),
      );
      queueNote.textContent = t(`คิวถัดไป: ${nextQueueText}`, `Next queue: ${nextQueueText}`);
      return;
    }

    if (step.kind === "blocked") {
      const blocked = step.kind === "blocked";
      const rotationOrder = blocked ? step.queue : step.queue.slice(0, step.matchedPosition);
      const rotationCycle = blocked
        ? step.queue.map((index) => `#${index}`).join(" → ")
        : rotationOrder.map((index) => `#${index} → ท้าย`).join(" · ");
      const rotationEn = blocked
        ? step.queue.map((index) => `#${index}`).join(" → ")
        : rotationOrder.map((index) => `#${index} → back`).join(" · ");
      stepKicker.textContent = blocked
        ? t(`บล็อกที่ sandwich ${step.index + 1} · top = ${step.top}`, `Blocked at sandwich ${step.index + 1} · top = ${step.top}`)
        : t(`sandwich ${step.index + 1} · top = ${step.top}`, `sandwich ${step.index + 1} · top = ${step.top}`);
      stepTitle.textContent = blocked
        ? t(`ไม่มีใครชอบ ${step.top} อีก`, `Nobody prefers ${step.top} anymore`)
        : t(`มี ${step.countsBefore[step.top]} คนที่ชอบ ${step.top}`, `${step.countsBefore[step.top]} students prefer ${step.top}`);
      stepBody.textContent = blocked
        ? t(
            `ชั้นบนเป็น ${step.top} แต่ count${step.top} เป็น 0 · front #${step.front} (ชอบ ${step.frontValue}) ไม่ตรง → หมุนวง ${rotationCycle} · วนทวน → จบทันที · เหลือ ${step.remaining} คน`,
            `The top is ${step.top} but count${step.top} is 0 · front #${step.front} (prefers ${step.frontValue}) does not match → rotate the cycle ${rotationEn} · repeat → stop immediately with ${step.remaining} left`,
          )
        : t(
            `ชั้นบนเป็น ${step.top} · count${step.top} = ${step.countsBefore[step.top]} · front #${step.front} (ชอบ ${step.frontValue})` +
              (step.matched === step.front
                ? ` ตรงกัน → #${step.front} กิน`
                : ` ไม่ตรง → หมุน ${rotationCycle} · #${step.matched} (ชอบ ${step.top}) หน้า → กิน`) +
              ` · served ${step.servedBefore} → ${step.servedAfter}`,
            `The top is ${step.top} · count${step.top} = ${step.countsBefore[step.top]} · front #${step.front} (prefers ${step.frontValue})` +
              (step.matched === step.front
                ? ` matches → #${step.front} eats`
                : ` does not match → rotate ${rotationEn} · #${step.matched} (prefers ${step.top}) at the front eats`) +
              ` · served ${step.servedBefore} → ${step.servedAfter}`,
          );
      stepMath.textContent = t(
        blocked
          ? `remaining = ${step.countsAfter[0]} + ${step.countsAfter[1]} = ${step.remaining}`
          : `count${step.top}: ${step.countsBefore[step.top]} → ${step.countsAfter[step.top]} · served: ${step.servedBefore} → ${step.servedAfter}`,
        blocked
          ? `remaining = ${step.countsAfter[0]} + ${step.countsAfter[1]} = ${step.remaining}`
          : `count${step.top}: ${step.countsBefore[step.top]} → ${step.countsAfter[step.top]} · served: ${step.servedBefore} → ${step.servedAfter}`,
      );
      candidateList.append(
        candidateRow(0, step.countsBefore[0], step.countsAfter[0], step.top, blocked),
        candidateRow(1, step.countsBefore[1], step.countsAfter[1], step.top, blocked),
      );
      candidateList.append(
        element("div", "sll-candidate is-note", blocked
          ? t("ไม่มีการหมุนเปลี่ยนจำนวน; นักเรียนที่เหลือคือชนิดอื่น", "Rotating does not change the counts; the remaining students are the other type.")
          : t("ถ้า count ของชั้นบนเป็น 0 จะไม่มีใครกินและจบทันที (ดูขั้นบล็อก)", "If the top count is 0, nobody eats and the process stops immediately (see the blocked step).")),
      );
      queueNote.textContent = blocked
        ? t(
            `คิววนทวน: ${rotationCycle} · จบทันที`,
            `Repeating queue: ${rotationEn} · stop immediately`,
          )
        : t(
            `คิวถัดไป: ${step.nextQueue.map((index) => `#${index}`).join(" → ")}`,
            `Next queue: ${step.nextQueue.map((index) => `#${index}`).join(" → ")}`,
          );
      return;
    }

    if (step.kind === "sandwich") {
      const nextQueueText = step.nextQueue.map((index) => `#${index}`).join(" → ");
      stepKicker.textContent = t(
        `กิน ${eatNumber} · sandwich ${step.index + 1} · top ${step.top}`,
        `Eat ${eatNumber} · sandwich ${step.index + 1} · top ${step.top}`,
      );
      stepTitle.textContent = t(
        `front #${step.front} (ชอบ ${step.top}) กินชั้นบน`,
        `front #${step.front} (prefers ${step.top}) eats the top sandwich`,
      );
      stepBody.textContent = t(
        `ชั้นบนเป็น ${step.top} · count${step.top} = ${step.countsBefore[step.top]} · front #${step.front} (ชอบ ${step.top}) ตรงกัน → #${step.front} กินและออกจากคิว (ไม่ต่อท้าย) · served ${step.servedBefore} → ${step.servedAfter} · เหลือ ${step.remaining} คน`,
        `The top is ${step.top} · count${step.top} = ${step.countsBefore[step.top]} · front #${step.front} (prefers ${step.top}) matches → #${step.front} eats and leaves the queue (does not go to the back) · served ${step.servedBefore} → ${step.servedAfter} · ${step.remaining} left`,
      );
      stepMath.textContent = t(
        `count${step.top}: ${step.countsBefore[step.top]} → ${step.countsAfter[step.top]} · served: ${step.servedBefore} → ${step.servedAfter}`,
        `count${step.top}: ${step.countsBefore[step.top]} → ${step.countsAfter[step.top]} · served: ${step.servedBefore} → ${step.servedAfter}`,
      );
      candidateList.append(
        candidateRow(0, step.countsBefore[0], step.countsAfter[0], step.top, false),
        candidateRow(1, step.countsBefore[1], step.countsAfter[1], step.top, false),
      );
      candidateList.append(
        element("div", "sll-candidate is-note", t(
          "การกินตัดทั้งนักเรียนกับแซนด์วิชชั้นบน; คนที่กินไม่ไปต่อท้าย คิวถัดไปคือ next queue",
          "Eating removes both the student and the top sandwich; the student who ate does not go to the back, and the next queue is shown below.",
        )),
      );
      queueNote.textContent = t(`คิวถัดไป: ${nextQueueText}`, `Next queue: ${nextQueueText}`);
      return;
    }

    // done
    stepKicker.textContent = t("ผลลัพธ์", "Result");
    stepTitle.textContent = step.allServed
      ? t(`กินครบทุกคน (0 คน)`, `Everyone ate (0 students)`)
      : t(`นักเรียนต้องรอ ${step.unable} คน`, `${step.unable} students must wait`);
    stepBody.textContent = t(
      step.allServed
        ? `กินแล้ว ${step.served}/${step.n} ต้องรอ 0 คน`
        : `กินแล้ว ${step.served}/${step.n} ต้องรอ ${step.unable} คน เพราะชั้นบน ${step.blockingType} ที่ดัชนี ${step.blockingIndex + 1} ไม่มีใครชอบอีก`,
      step.allServed
        ? `Served ${step.served}/${step.n}; 0 students wait.`
        : `Served ${step.served}/${step.n}; ${step.unable} students wait because the top ${step.blockingType} at index ${step.blockingIndex + 1} is nobody's preference anymore.`,
    );
    stepMath.textContent = t(
      `unable = ${step.counts[0]} + ${step.counts[1]} = ${step.unable}`,
      `unable = ${step.counts[0]} + ${step.counts[1]} = ${step.unable}`,
    );
    candidateList.append(
      element("div", "sll-candidate is-note", t(
        `ดูแผนการกินด้านล่าง (${step.served} แซนด์วิช) และตรวจว่าเหลือ ${step.unable} คน`,
        `The served-sandwich path is below (${step.served} sandwiches), with ${step.unable} students remaining.`,
      )),
    );
    queueNote.textContent = step.allServed
      ? t("คิวว่าง · กินครบทุกคน", "Queue empty · everyone ate")
      : t(
          `คิวที่เหลือ: ${step.queue.map((index) => `#${index}`).join(" → ")} · front = #${step.front} (รอ)`,
          `Remaining queue: ${step.queue.map((index) => `#${index}`).join(" → ")} · front = #${step.front} (waiting)`,
        );

    const resultGrid = element("div", "sll-result-grid");
    resultGrid.append(
      resultItem(t("นักเรียนทั้งหมด", "Students"), step.n),
      resultItem(t("กินแล้ว", "Served"), step.served),
      resultItem(t("ต้องรอ", "Unable"), step.unable, true),
      resultItem(t("ชอบ 0 / 1", "Prefer 0 / 1"), `${step.counts[0]} / ${step.counts[1]}`),
    );
    resultBox.append(
      element("p", "sll-result-line", t(`นักเรียนต้องรอ ${step.unable} คน`, `Students unable to eat: ${step.unable}`)),
      resultGrid,
      element("p", "sll-result-answer", t(`คำตอบ → ${step.unable}`, `Answer → ${step.unable}`)),
    );
    resultBox.append(
      element("p", "sll-result-note", t(
        step.allServed
          ? "กินครบทุกคน/แซนด์วิช"
          : `ชั้นบนเป็น ${step.blockingType} ที่ดัชนี ${step.blockingIndex + 1} แต่ count เป็น 0 · คิวที่เหลือ ${step.queue.map((index) => `#${index}`).join(", ")}`,
        step.allServed
          ? "Everyone ate; all sandwiches were served."
          : `The top was ${step.blockingType} at index ${step.blockingIndex + 1}, but its count was 0 · remaining queue ${step.queue.map((index) => `#${index}`).join(", ")}`,
      )),
    );
    resultBox.append(
      element("p", "sll-result-proof", t(
        "ถ้ามีคนชอบชั้นบนอย่างน้อย 1 คน → กินและตัดออก; ถ้าเป็น 0 → คิวหมุนวนโดยไม่เปลี่ยนจำนวน จบผล",
        "If at least one student prefers the top, serve and remove it; if 0, the queue rotates without changing the count and the process stops.",
      )),
    );
    resultBox.hidden = false;
  }

  function renderPath(step) {
    if (step.kind !== "done") {
      pathPanel.hidden = true;
      pathList.replaceChildren();
      pathSummary.replaceChildren();
      return;
    }
    pathPanel.hidden = false;
    pathList.replaceChildren(
      ...step.servedIndices.map((index, position) => {
        const row = element("div", "sll-path-row");
        row.append(
          element("span", "sll-path-visit", `#${position + 1}`),
          element("span", "sll-path-sandwich", `#${index + 1}`),
          element("span", "sll-path-type", String(step.sandwiches[index])),
          element("span", "sll-path-total", String(position + 1)),
        );
        return row;
      }),
    );
    pathSummary.replaceChildren(
      element("p", "sll-path-summary-line", t(
        `served ${step.served}/${step.n} · unable ${step.unable}`,
        `served ${step.served}/${step.n} · unable ${step.unable}`,
      )),
      element("p", "sll-path-note", t(
        step.allServed
          ? "กินครบทุกคน/แซนด์วิช"
          : `บล็อกที่ชั้นบน ${step.blockingType} ดัชนี ${step.blockingIndex + 1} · คิวที่เหลือ ${step.queue.map((index) => `#${index}`).join(" → ")} · front #${step.front}`,
        step.allServed
          ? "Everyone ate."
          : `Blocked at top ${step.blockingType}, index ${step.blockingIndex + 1} · remaining queue ${step.queue.map((index) => `#${index}`).join(" → ")} · front #${step.front}`,
      )),
    );
  }

  function renderLog() {
    const chips = [];
    let rotationNumber = 0;
    let eatNumber = 0;
    const labelFor = (step, index) => {
      if (index === 0) return t("เริ่ม", "Start");
      if (step.kind === "rotate") {
        rotationNumber += 1;
        return t(`หมุน ${rotationNumber}`, `Rotate ${rotationNumber}`);
      }
      if (step.kind === "sandwich") {
        eatNumber += 1;
        return t(`กิน ${eatNumber}`, `Eat ${eatNumber}`);
      }
      if (step.kind === "blocked") return t(`บล็อก ${step.index + 1}`, `Blocked #${step.index + 1}`);
      return t("ผล", "Result");
    };
    steps.forEach((step, index) => {
      const label = labelFor(step, index);
      const chip = element("button", `sll-log-chip${stepIndex === index ? " is-active" : ""}`, label);
      chip.type = "button";
      chip.addEventListener("click", () => {
        stopAuto();
        stepIndex = index;
        render();
      });
      chips.push(chip);
    });
    logList.replaceChildren(...chips);
  }

  function updateActions() {
    const done = stepIndex === steps.length - 1;
    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = done;
    resultButton.disabled = done;
    autoButton.disabled = done;
    autoButton.textContent = autoTimer !== null ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
  }

  function render() {
    const step = steps[stepIndex];
    const state = stateFor(step);
    answerCheck.input.max = String(students.length);
    renderStats(step);
    renderStudents(step);
    renderCounts(state.counts);
    renderStack(state.served, state.blockingIndex);
    renderStepCard(step);
    renderPath(step);
    renderLog();
    updateActions();
    if (step.kind === "done") {
      setStatus(shell, t(`นักเรียนต้องรอ ${step.unable} คน`, `${step.unable} students unable to eat`), "success");
    } else if (step.kind === "blocked") {
      setStatus(shell, t(`บล็อกที่ sandwich ${step.index + 1} · เหลือ ${step.remaining} คน`, `Blocked at sandwich ${step.index + 1} · ${step.remaining} left`), "error");
    } else if (step.kind === "rotate") {
      setStatus(shell, t(`หมุน front #${step.front} · เหลือ ${step.remaining} คน`, `Rotating front #${step.front} · ${step.remaining} left`));
    } else if (step.kind === "sandwich") {
      setStatus(shell, t(`กินแล้ว ${step.servedAfter} คน · เหลือ ${step.remaining} คน`, `Served ${step.servedAfter}; ${step.remaining} left`));
    } else {
      setStatus(shell, t("กดขั้นถัดไปเพื่อเริ่ม", "Press next to start"));
    }
  }

  render();
  }