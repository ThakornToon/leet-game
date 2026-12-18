import {
  DEFAULT_M,
  MAX_M,
  MIN_M,
  buildQueriesPermSteps,
  randomizeQueriesPerm,
} from "./queries-permutation-core.js";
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

const AUTO_DELAY_MS = 850;

function statBox(label, value, accent = false) {
  const item = element("div", `obp-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "obp-stat-label", label), element("strong", "obp-stat-value", value));
  return item;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Queries on a Permutation With Key", "Queries on a Permutation With Key"),
    description: t(
      "เริ่มจากแถว P = [1..m] สำหรับแต่ละคำถาม q ให้หาตำแหน่งของ q ใน P บันทึกลงคำตอบ แล้วเลื่อน q มาไว้หน้าสุด (index 0)",
      "Start with P = [1..m]. For each query q, record its index in P and move q to the front (index 0).",
    ),
  });

  let m = DEFAULT_M;
  let queries = [3, 1, 2, 1];
  let steps = buildQueriesPermSteps(m, queries);
  let stepIndex = 0;
  let autoTimer = null;

  const statsRow = element("div", "obp-stats");

  const stepCard = element("section", "obp-step-card");
  const stepKicker = element("p", "obp-step-kicker", "");
  const stepTitle = element("h3", "obp-step-title", "");
  const stepBody = element("p", "obp-step-body", "");
  const stepMath = element("p", "obp-step-math", "");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath);

  const queriesCard = element("section", "cta-card");
  const permCard = element("section", "cta-card");
  const resultCard = element("section", "cta-card");

  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("ลำดับคำถาม (คลิกเพื่อข้ามไปขั้นนั้น)", "Query history (click to jump)"));
  const logList = element("div", "obp-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, stepCard, queriesCard, permCard, resultCard, logSection);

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
    t("Move-to-Front บนแถว P", "Move-to-front on permutation P"),
    t(
      "ค้นหาตำแหน่งของ q ใน P, เก็บตำแหน่งนั้นลงอาเรย์ผลลัพธ์ แล้วดึง q ออกจากตำแหน่งเดิมมาแทรกไว้หน้าสุด (index 0)",
      "Find q in P, append its index to result, remove q from that index, and insert it at index 0.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("จำลองการค้นหาและเลื่อนตำแหน่ง", "Array search & shift"),
    t("แต่ละคำถามค้นหาและเลื่อนสมาชิกใน P", "Each query searches and shifts within P."),
    [
      [t("เวลา", "Time"), "O(Q · m)", t("Q = จำนวนคำถาม, m = ขนาด P", "Q = queries, m = size of P")],
      [t("หน่วยความจำ", "Space"), "O(m)", t("เก็บแถว P", "Permutation array P")],
    ],
  );

  randomSizeLimitControl(shell.sidebar, {
    label: t("ขนาดแถว P (m)", "Permutation size (m)"),
    min: MIN_M,
    max: MAX_M,
    initial: m,
    onApply(nextM) {
      stopAuto();
      const next = randomizeQueriesPerm(nextM);
      m = next.m;
      queries = next.queries;
      rebuild();
    },
  });

  function rebuild() {
    steps = buildQueriesPermSteps(m, queries);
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
    const next = randomizeQueriesPerm(m);
    queries = next.queries;
    rebuild();
  }

  function render() {
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;

    statsRow.replaceChildren(
      statBox(t("ขนาด P (m)", "Size (m)"), String(m)),
      statBox(t("คำถามที่", "Query"), `${Math.max(0, step.qIdx + 1)} / ${queries.length}`),
      statBox(t("ค่าที่ถาม (q)", "Query value"), step.kind === "query" ? String(step.query) : "-"),
      statBox(t("ตำแหน่งที่พบ", "Found index"), step.kind === "query" ? String(step.foundAt) : "-", step.kind === "query"),
    );

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Initial state");
      stepTitle.textContent = t(`P เริ่มต้น = [1..${m}]`, `Initial P = [1..${m}]`);
      stepBody.textContent = t(
        `มี ${queries.length} คำถาม กด "ขั้นถัดไป" เพื่อค้นหาและเลื่อนค่ามาไว้หน้าสุดทีละคำถาม`,
        `${queries.length} queries queued. Press "Next step" to process each query.`,
      );
      stepMath.textContent = `queries = [${queries.join(", ")}]`;
    } else if (step.kind === "query") {
      stepKicker.textContent = t(`คำถามที่ ${step.qIdx + 1} / ${queries.length}`, `Query ${step.qIdx + 1} / ${queries.length}`);
      stepTitle.textContent = t(
        `ค้นหา ${step.query} → พบที่ดัชนี [${step.foundAt}] แล้วเลื่อนมาหน้าสุด`,
        `Query ${step.query} → found at [${step.foundAt}], moved to front`,
      );
      stepBody.textContent = t(
        `บันทึกตำแหน่ง ${step.foundAt} ลงคำตอบ และย้าย ${step.query} มาอยู่ที่ P[0]`,
        `Recorded ${step.foundAt} into result and placed ${step.query} at P[0].`,
      );
      stepMath.textContent = `P = [${step.perm.join(", ")}]   |   result = [${step.result.join(", ")}]`;
    } else {
      stepKicker.textContent = t("สรุปผลลัพธ์", "Final result");
      stepTitle.textContent = t("ตอบครบทุกคำถามแล้ว", "All queries processed");
      stepBody.textContent = t(
        `ลำดับตำแหน่งที่พบทั้งหมด: [${step.result.join(", ")}]`,
        `Final recorded indices: [${step.result.join(", ")}]`,
      );
      stepMath.textContent = `result = [${step.result.join(", ")}]`;
      showFeedback(shell, "success", `[${step.result.join(", ")}]`);
    }

    const qStrip = element("div", "number-tiles");
    queries.forEach((q, idx) => {
      const cls = step.kind === "query" && idx === step.qIdx
        ? "is-selected"
        : idx < step.qIdx || done
          ? "is-matched"
          : "";
      qStrip.append(element("span", `choice-tile ${cls}`, String(q)));
    });
    queriesCard.replaceChildren(
      element("h3", "cp-section-title", t("รายการคำถาม (queries)", "Queries")),
      qStrip,
    );

    const permRow = element("div", "cta-target-row");
    step.perm.forEach((v, idx) => {
      const isMovedFront = step.kind === "query" && idx === 0;
      const slot = element("div", `cta-slot${isMovedFront ? " is-inserted" : ""}`);
      slot.append(
        element("strong", "cta-slot-val", String(v)),
        element("span", "cta-slot-idx", `[${idx}]`),
      );
      permRow.append(slot);
    });
    permCard.replaceChildren(
      element("h3", "cp-section-title", t("แถว P ปัจจุบัน", "Current permutation P")),
      permRow,
    );

    const resStrip = element("div", "number-tiles");
    if (step.result.length === 0) {
      resStrip.append(element("span", "bsc-empty", t("ยังไม่มีคำตอบ []", "Empty []")));
    } else {
      step.result.forEach((v, idx) => {
        resStrip.append(element("span", `choice-tile${step.kind === "query" && idx === step.result.length - 1 ? " is-selected" : " is-matched"}`, String(v)));
      });
    }
    resultCard.replaceChildren(
      element("h3", "cp-section-title", t("ผลลัพธ์ (result)", "Result")),
      resStrip,
    );

    logList.replaceChildren(
      ...steps.map((s, idx) => {
        const btn = element("button", `obp-log-chip${idx === stepIndex ? " is-current" : ""}`);
        btn.type = "button";
        if (s.kind === "intro") btn.textContent = t("เริ่ม", "Start");
        else if (s.kind === "query") btn.textContent = `q=${s.query}→${s.foundAt}`;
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
        ? t(`ผลลัพธ์: [${step.result.join(", ")}]`, `Result: [${step.result.join(", ")}]`)
        : t(`ขั้นที่ ${stepIndex} / ${steps.length - 1} · P = [${step.perm.join(", ")}]`, `Step ${stepIndex} / ${steps.length - 1} · P = [${step.perm.join(", ")}]`),
      done ? "success" : "",
    );
  }

  render();
}
