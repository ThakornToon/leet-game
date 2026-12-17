import {
  MAX_ITEMS,
  MAX_K,
  MAX_TARGET,
  MIN_ITEMS,
  MIN_K,
  MIN_TARGET,
  buildTrace,
  generateInstance,
  randomizePartition,
} from "./partition-core.js?v=1";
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

const BUCKET_COLORS = ["#c96f4a", "#4f7f9b", "#b08a3e", "#7a6a9e", "#3f8f7a", "#a35d78"];

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("แบ่งเป็น k กลุ่มที่ผลรวมเท่ากัน", "Partition to K Equal Sum Subsets"),
    description: t(
      "หารผลรวมทั้งหมดด้วย k ก่อน แล้ววางรายการที ๆ ลงกลุ่ม ถ้าเส้นทางหนึ่งไม่ไปถึงจุดจบให้ถอดออกและลองกลุ่มถัดไป",
      "Divide the total by k, then place items one at a time into groups, backtracking when a path does not reach the end.",
    ),
  });

  let k = 4;
  let items = 7;
  let target = 5;
  let mode = "solvable";
  let nums = [];
  let trace = null;
  let stepIndex = 0;
  let autoTimer = null;

  const progress = element("div", "pk-progress");
  const stepCard = element("section", "pk-step-card");
  stepCard.setAttribute("aria-live", "polite");
  const stepKicker = element("p", "pk-step-kicker");
  const stepTitle = element("h3", "pk-step-title");
  const stepText = element("p", "pk-step-text");
  const stepMath = element("p", "pk-step-math");
  stepCard.append(stepKicker, stepTitle, stepText, stepMath);

  const stackPanel = element("section", "pk-stack-panel");
  const stackHeading = element("h3", "pk-stack-heading");
  const stackList = element("ol", "pk-stack-list");
  stackPanel.append(stackHeading, stackList);

  const itemsView = element("div", "pk-items");
  itemsView.setAttribute("aria-label", t("รายการทั้งหมด", "All items"));
  const bucketsView = element("div", "pk-buckets");
  bucketsView.setAttribute("role", "group");
  bucketsView.setAttribute("aria-label", t("กลุ่มที่แบ่ง", "Partition groups"));
  const metrics = element("div", "pk-metrics");

  shell.board.append(progress, stepCard, stackPanel, itemsView, bucketsView, metrics);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), jumpToResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomRound, "button-outline");
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("วิธีคิด", "Approach"),
    t("แบ่งเป็น k กลุ่มที่ผลรวมเท่ากัน", "Partition into k equal-sum groups"),
    t(
      "ผลรวมทั้งหมดต้องหารด้วย k ลงตัว ค่าที่ได้คือผลรวมของแต่ละกลุ่ม จากนั้นเรียงรายการจากมากไปน้อยเป็นลำดับค้นหา และใช้ backtracking (DFS): ลองใส่รายการในกลุ่มหนึ่งแล้วเดินต่อ ถ้าไม่ไปถึงจุดจบให้ถอดออกและลองกลุ่มถัดไป ลำดับนี้ช่วยตัดกิ่งที่ไม่เหมาะและไม่ใช่ greedy guarantee",
      "The total must divide by k; the quotient is the sum of each group. Then sort items largest first as a search order and use depth-first backtracking: try an item in a group, recurse, and undo it to try the next group when the path fails. The order is a heuristic, not a greedy guarantee.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("Backtracking เทียบ DP", "Backtracking vs DP"),
    t("ทั้งสองวิธีอาจใช้เวลาแบบเอ็กซ์โพเนนเชียลในกรณีเลวร้าย แต่การตัดกลุ่มที่ผลรวมซ้ำและกลุ่มว่างช่วยให้ backtracking เร็วขึ้นในกรณีปฏิบัติ", "Both approaches can be exponential in the worst case, but pruning equal-sum and empty buckets makes backtracking faster in practice."),
    [
      [t("Backtracking แบบกลุ่ม", "Bucket backtracking"), "O(k^n) worst case", t("เรียงจากมากไปน้อย ตัดผลรวมซ้ำและกลุ่มว่าง", "Sort descending, prune equal sums and empty buckets")],
      [t("DP over subsets", "DP over subsets"), "O(n · 2^n)", t("ใช้ bitmask ของชุดที่เลือกแล้ว", "Uses a bitmask of selected items")],
    ],
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าตัวอย่าง", "Example settings"),
    t("จำนวนกลุ่ม จำนวนรายการ และเป้าหมาย", "Groups, items, and target"),
  );
  const kField = labelledInput(
    t(`จำนวนกลุ่ม k (${MIN_K}–${MAX_K})`, `Number of groups k (${MIN_K}–${MAX_K})`),
    { type: "number", value: k, min: MIN_K, max: MAX_K, step: 1 },
  );
  const itemsField = labelledInput(
    t(`จำนวนรายการ (${MIN_ITEMS}–${MAX_ITEMS})`, `Number of items (${MIN_ITEMS}–${MAX_ITEMS})`),
    { type: "number", value: items, min: MIN_ITEMS, max: MAX_ITEMS, step: 1 },
  );
  const targetField = labelledInput(
    t(`เป้าหมายต่อกลุ่ม (${MIN_TARGET}–${MAX_TARGET})`, `Target per group (${MIN_TARGET}–${MAX_TARGET})`),
    { type: "number", value: target, min: MIN_TARGET, max: MAX_TARGET, step: 1 },
  );
  const modeLabel = element("label", "module-field", t("ลักษณะตัวอย่าง", "Example type"));
  const modeSelect = element("select", "module-input");
  const solvableOption = element("option", "", t("แก้ได้เสมอ", "Always solvable"));
  solvableOption.value = "solvable";
  const mixedOption = element("option", "", t("อาจไม่แก้ได้", "May be unsolvable"));
  mixedOption.value = "mixed";
  const unsolvableOption = element("option", "", t("ไม่แก้ได้", "Unsolvable"));
  unsolvableOption.value = "unsolvable";
  modeSelect.append(solvableOption, mixedOption, unsolvableOption);
  modeSelect.value = mode;
  modeLabel.append(modeSelect);
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t("เปลี่ยนค่าแล้วกดใช้ เพื่อสร้างตัวอย่างใหม่ที่สอดคล้องกับค่าที่เลือก", "Change the values and apply to generate a fresh example."),
  );
  const settingsSummary = element("p", "pk-settings-summary", "");
  const applyButton = actionButton(
    t("ใช้ค่าและสร้างใหม่", "Apply and build"),
    applySettings,
    "button-outline",
  );
  settings.append(kField.label, itemsField.label, targetField.label, modeLabel, settingsHint, settingsSummary, applyButton);
  kField.input.addEventListener("input", () => kField.input.setCustomValidity(""));
  itemsField.input.addEventListener("input", () => itemsField.input.setCustomValidity(""));
  targetField.input.addEventListener("input", () => targetField.input.setCustomValidity(""));

  newRound();

  function applySettings() {
    const nextK = kField.input.valueAsNumber;
    const nextItems = itemsField.input.valueAsNumber;
    const nextTarget = targetField.input.valueAsNumber;
    const nextMode = modeSelect.value;
    const validK = Number.isInteger(nextK) && nextK >= MIN_K && nextK <= MAX_K;
    const validItemCount = Number.isInteger(nextItems) && nextItems >= MIN_ITEMS && nextItems <= MAX_ITEMS;
    const validItems = validItemCount && nextItems >= nextK;
    const validTarget = Number.isInteger(nextTarget) && nextTarget >= MIN_TARGET && nextTarget <= MAX_TARGET;
    const feasible = nextItems >= nextK && nextItems <= nextK * nextTarget;
    kField.input.setCustomValidity(
      validK ? "" : t(`ใส่จำนวนกลุ่ม ${MIN_K}–${MAX_K}`, `Enter a group count from ${MIN_K} to ${MAX_K}.`),
    );
    if (!validItemCount) {
      itemsField.input.setCustomValidity(
        t(`ใส่จำนวนรายการ ${MIN_ITEMS}–${MAX_ITEMS}`, `Enter an item count from ${MIN_ITEMS} to ${MAX_ITEMS}.`),
      );
    } else if (nextItems < nextK) {
      itemsField.input.setCustomValidity(
        t(`จำนวนรายการต้องอย่างน้อย k (${nextK})`, `Item count must be at least k (${nextK}).`),
      );
    } else if (!feasible) {
      itemsField.input.setCustomValidity(
        t(`จำนวนรายการต้องไม่เกิน k × target (${nextK} × ${nextTarget} = ${nextK * nextTarget})`, `Item count must not exceed k × target (${nextK} × ${nextTarget} = ${nextK * nextTarget}).`),
      );
    } else {
      itemsField.input.setCustomValidity("");
    }
    targetField.input.setCustomValidity(
      validTarget ? "" : t(`ใส่เป้าหมาย ${MIN_TARGET}–${MAX_TARGET}`, `Enter a target from ${MIN_TARGET} to ${MAX_TARGET}.`),
    );
    if (!kField.input.reportValidity() || !itemsField.input.reportValidity() || !targetField.input.reportValidity()) return;
    k = nextK;
    items = nextItems;
    target = nextTarget;
    mode = nextMode;
    newRound();
  }

  function newRound(preset = null) {
    stopAuto();
    let generated = preset ?? generateInstance({ k, items, target, mode });
    let downgraded = false;
    if (!preset && mode === "unsolvable" && generated.fallback) {
      generated = generateInstance({ k, items, target, mode: "mixed" });
      mode = "mixed";
      modeSelect.value = "mixed";
      downgraded = true;
    }
    if (preset) {
      k = preset.k;
      items = preset.items;
      target = preset.target;
      mode = preset.mode;
      kField.input.value = String(k);
      itemsField.input.value = String(items);
      targetField.input.value = String(target);
      modeSelect.value = mode;
    }
    nums = generated.nums.slice();
    trace = buildTrace(nums, k, 3000);
    stepIndex = 0;
    clearFeedback(shell);
    render();
    settingsSummary.textContent = roundSummary(trace, downgraded);
    setStatus(shell, roundSummary(trace, downgraded));
  }

  function randomRound() {
    newRound(randomizePartition({ mode: "mixed" }));
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    clearFeedback(shell);
    render();
    setStatus(shell, t("เริ่มจากต้นทางอีกครั้ง", "Back to the beginning."));
  }

  function nextStep() {
    if (!trace || stepIndex >= trace.steps.length - 1) return;
    stepIndex += 1;
    clearFeedback(shell);
    render();
    if (stepIndex === trace.steps.length - 1) revealFinalStep();
    else setStatus(shell, statusFor(trace.steps[stepIndex]));
  }

  function revealFinalStep() {
    const step = trace.steps[stepIndex];
    if (step.kind === "done") {
      setStatus(shell, t("แบ่งสำเร็จ k กลุ่มที่ผลรวมเท่ากัน", "Solved: k equal-sum groups"), "success");
      showFeedback(
        shell,
        "success",
        t(`ทุกกลุ่มมีผลรวม ${trace.target} · ${step.groups.map((group) => group.join(" + ")).join(" | ")}`, `Every group sums to ${trace.target} · ${step.groups.map((group) => group.join(" + ")).join(" | ")}`),
      );
    } else if (step.kind === "impossible") {
      setStatus(shell, t("ตัวอย่างนี้ไม่มีการแบ่ง", "This example has no valid partition"), "error");
      showFeedback(shell, "error", reasonMessage(step));
    } else if (step.kind === "truncated") {
      setStatus(shell, t("การค้นหานี้ยาวเกินขีดจำนัด", "This search exceeds the display limit"), "error");
      showFeedback(
        shell,
        "error",
        t("ยังไม่พบวิธีในขอบเขตที่ค้นหา ลดจำนวนรายการหรือปรับค่า k แล้วลองใหม่", "No solution was found within the searched scope. Try fewer items or adjust k and try again."),
      );
    }
  }

  function jumpToResult() {
    if (!trace || stepIndex >= trace.steps.length - 1) return;
    stopAuto();
    stepIndex = trace.steps.length - 1;
    clearFeedback(shell);
    render();
    revealFinalStep();
  }

  function previousStep() {
    if (stepIndex === 0) return;
    stepIndex -= 1;
    clearFeedback(shell);
    render();
    setStatus(shell, statusFor(trace.steps[stepIndex]));
  }

  function toggleAuto() {
    if (autoTimer) {
      stopAuto();
      return;
    }
    if (stepIndex === trace.steps.length - 1) stepIndex = 0;
    autoTimer = window.setInterval(() => {
      if (stepIndex >= trace.steps.length - 1) {
        stopAuto();
        return;
      }
      nextStep();
    }, 1400);
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
  }

  function stopAuto() {
    if (autoTimer) window.clearInterval(autoTimer);
    autoTimer = null;
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
  }

  function statusFor(step) {
    if (step.kind === "place") return t(`นำ ${step.value} ไปใส่กลุ่ม ${step.bucketIndex + 1}`, `Placed ${step.value} in group ${step.bucketIndex + 1}`);
    if (step.kind === "backtrack") return t(`ถอด ${step.value} ออกจากกลุ่ม ${step.bucketIndex + 1}`, `Removed ${step.value} from group ${step.bucketIndex + 1}`);
    if (step.kind === "deadEnd") return t(`ไม่มีกลุ่มไหนรับ ${step.value} ได้`, `No group can accept ${step.value}`);
    if (step.kind === "sorted") return t("เรียงรายการจากมากไปน้อยแล้ว", "Items are sorted largest first");
    return t(`ขั้น ${stepIndex + 1} จาก ${trace.steps.length}`, `Step ${stepIndex + 1} of ${trace.steps.length}`);
  }

  function reasonMessage(step) {
    if (step.reason === "sum") return t(`ผลรวม ${step.total} ไม่หารด้วย ${k} ลงตัว`, `The total ${step.total} is not divisible by ${k}.`);
    if (step.reason === "tooLong") return t(`มีรายการยาว ${step.longest} ที่มากกว่าเป้าหมาย ${step.target}`, `An item is ${step.longest}, which is longer than the target ${step.target}.`);
    return t("ลองทุกเส้นทางแล้วไม่พบการแบ่งที่ใช้ได้", "Every path was tried and no valid partition exists.");
  }

  function roundSummary(trace, downgraded = false) {
    const note = downgraded
      ? t("หมายเหตุ: ค่านี้ไม่มีตัวอย่างที่ไม่แก้ได้ จึงเปลี่ยนเป็น 'อาจไม่แก้ได้' ", "Note: this combination has no unsolvable example, so it switched to 'May be unsolvable'. ")
      : "";
    if (trace.truncated) {
      return note + t(
        `ตัวอย่าง: ${nums.length} รายการ · k=${k} · การค้นหานี้ยาวเกินขีดจำนัด`,
        `Example: ${nums.length} items · k=${k} · the search exceeds the display limit`,
      );
    }
    if (trace.solvable) {
      return note + t(
        `ตัวอย่าง: ${nums.length} รายการ · k=${k} · แต่ละกลุ่ม ${trace.target} · แบ่งได้`,
        `Example: ${nums.length} items · k=${k} · target ${trace.target} · solvable`,
      );
    }
    if (trace.reason === "sum") {
      return note + t(
        `ตัวอย่าง: ${nums.length} รายการ · ผลรวม ${trace.total} ไม่หารด้วย ${k} ลงตัว`,
        `Example: ${nums.length} items · the total ${trace.total} is not divisible by ${k}`,
      );
    }
    if (trace.reason === "tooLong") {
      return note + t(
        `ตัวอย่าง: ${nums.length} รายการ · มีรายการยาวกว่าเป้าหมาย ${trace.target}`,
        `Example: ${nums.length} items · an item is longer than the target ${trace.target}`,
      );
    }
    return note + t(
      `ตัวอย่าง: ${nums.length} รายการ · k=${k} · ไม่มีการแบ่งที่ใช้ได้`,
      `Example: ${nums.length} items · k=${k} · no valid partition`,
    );
  }

  function render() {
    if (!trace) return;
    const step = trace.steps[stepIndex];
    const copy = stepCopy(step);
    stepKicker.textContent = t(`ขั้น ${stepIndex + 1} จาก ${trace.steps.length}`, `Step ${stepIndex + 1} of ${trace.steps.length}`);
    stepTitle.textContent = copy.title;
    stepText.textContent = copy.text;
    stepMath.textContent = copy.math ?? "";
    stepMath.hidden = !copy.math;
    renderStack(step);

    progress.replaceChildren();
    const label = element("span", "", t(`ขั้น ${stepIndex + 1} / ${trace.steps.length}`, `Step ${stepIndex + 1} / ${trace.steps.length}`));
    const track = element("div", "pk-progress-track");
    const fill = element("span", "pk-progress-fill");
    const ratio = trace.steps.length <= 1 ? 1 : stepIndex / (trace.steps.length - 1);
    fill.style.width = `${Math.round(ratio * 100)}%`;
    track.append(fill);
    progress.append(label, track);

    renderItems(step);
    renderBuckets(step);
    renderMetrics(step);

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = stepIndex === trace.steps.length - 1;
    nextButton.textContent = stepIndex === trace.steps.length - 1
      ? t("เสร็จสิ้น", "Done")
      : t("ขั้นถัดไป", "Next step");
    resultButton.disabled = stepIndex === trace.steps.length - 1;
  }

  function stepCopy(step) {
    if (step.kind === "intro") {
      const targetText = step.target === null ? t("ไม่เท่า", "not whole") : String(step.target);
      return {
        title: t("เริ่มจากผลรวมทั้งหมด", "Start with the total"),
        text: step.target === null
          ? t(`รวม ${nums.join(" + ")} = ${step.total} แต่ ${step.total} ไม่หารด้วย ${k} ลงตัว`, `The items add up to ${step.total}, which is not divisible by ${k}.`)
          : t(`รวม ${nums.join(" + ")} = ${step.total} ถ้าแบ่งเป็น ${k} กลุ่มเท่า แต่ละกลุ่มต้อง ${step.total} ÷ ${k} = ${targetText}`, `The items add up to ${step.total}; each of the ${k} groups must total ${step.total} ÷ ${k} = ${targetText}.`),
        math: step.target === null
          ? t(`${nums.join(" + ")} = ${step.total} · ${step.total} ÷ ${k} = ${(step.total / k).toFixed(2)} (เศษ)`, `${nums.join(" + ")} = ${step.total} · ${step.total} ÷ ${k} = ${(step.total / k).toFixed(2)} (fraction)`)
          : t(`${nums.join(" + ")} = ${step.total} · ${step.total} ÷ ${k} = ${targetText}`, `${nums.join(" + ")} = ${step.total} · ${step.total} ÷ ${k} = ${targetText}`),
      };
    }
    if (step.kind === "sorted") {
      return {
        title: t("เรียงจากมากไปน้อย", "Sort largest first"),
        text: t(`เรียงเป็น ${step.ordered.join(", ")} เป็นลำดับค้นหา โดยวางรายการที่ใหญ่ก่อน เพราะรายการใหญ่กว่าเป้าหมายจะใส่กลุ่มไหนไม่ได้`, `Use ${step.ordered.join(", ")} as the search order and place the largest first; an item larger than the target cannot fit anywhere.`),
        math: t(`เรียงจากมากไปน้อย: ${step.ordered.join(" → ")}`, `desc: ${step.ordered.join(" → ")}`),
      };
    }
    if (step.kind === "place") {
      return {
        title: t(`นำ ${step.value} ไปใส่กลุ่ม ${step.bucketIndex + 1}`, `Place ${step.value} in group ${step.bucketIndex + 1}`),
        text: t(`กลุ่ม ${step.bucketIndex + 1} มี ${step.before} วาง ${step.value} แล้วเหลือ ${step.remaining} จากเป้าหมาย ${trace.target}`, `Group ${step.bucketIndex + 1} had ${step.before}; adding ${step.value} leaves ${step.remaining} of the ${trace.target} target.`),
        math: `${step.before} + ${step.value} = ${step.before + step.value} / ${trace.target}`,
      };
    }
    if (step.kind === "backtrack") {
      return {
        title: t(`ถอด ${step.value} ออกจากกลุ่ม ${step.bucketIndex + 1}`, `Remove ${step.value} from group ${step.bucketIndex + 1}`),
        text: t("เส้นทางนี้ไม่ไปถึงจุดจบ จึงคืนรายการนี้และลองกลุ่มถัดไป", "This path did not finish, so put the item back and try the next group."),
        math: t(`กลุ่ม ${step.bucketIndex + 1}: ${step.buckets[step.bucketIndex]} / ${trace.target}`, `Group ${step.bucketIndex + 1}: ${step.buckets[step.bucketIndex]} / ${trace.target}`),
      };
    }
    if (step.kind === "deadEnd") {
      return {
        title: t(`ไม่มีกลุ่มไหนรับ ${step.value} ได้`, `No group can accept ${step.value}`),
        text: t(`พื้นที่ว่างของกลุ่มทั้งหมดน้อยกว่า ${step.value} ต้องถอดรายการก่อนหน้าออกก่อน`, `Every group has less than ${step.value} free, so an earlier item must be removed first.`),
        math: `need ${step.value} · free ${step.buckets.map((value) => Math.max(0, trace.target - value)).join(", ")}`,
      };
    }
    if (step.kind === "done") {
      return {
        title: t("แบ่งสำเร็จ k กลุ่มที่ผลรวมเท่ากัน", "Solved: k equal-sum groups"),
        text: t(`แต่ละกลุ่มได้ ${trace.target} พอดี: ${step.groups.map((group) => group.join(" + ")).join(" | ")}`, `Each group reaches ${trace.target}: ${step.groups.map((group) => group.join(" + ")).join(" | ")}`),
        math: t(`แต่ละกลุ่ม ${trace.target} · รวม ${trace.total}`, `Each group ${trace.target} · total ${trace.total}`),
      };
    }
    if (step.kind === "impossible") {
      if (step.reason === "tooLong") {
        return {
          title: t("ไม่เป็นไปได้: มีรายการยาวกว่าเป้าหมาย", "Impossible: an item is longer than the target"),
          text: t(`รายการยาว ${step.longest} แต่เป้าหมายคือ ${step.target} ไม่มีกลุ่มไหนรับรายการนี้ได้`, `An item is ${step.longest} but the target is ${step.target}, so no group can hold it.`),
          math: `longest ${step.longest} > target ${step.target}`,
        };
      }
      if (step.reason === "search") {
        return {
          title: t("ไม่พบการแบ่ง", "No partition found"),
          text: t("ลองทุกเส้นทางที่เป็นไปได้แล้ว ไม่มีการแบ่งที่ใช้ได้", "Every path was tried and no valid partition exists."),
          math: `target ${trace.target}`,
        };
      }
      return {
        title: t(`ไม่เป็นไปได้: ผลรวมไม่หารด้วย ${k}`, "Impossible: the total is not divisible by k"),
        text: t(`ผลรวม ${step.total} ไม่หารด้วย ${k} ลงตัว ทำให้การแบ่งเป็น k กลุ่มที่เท่ากันเป็นจำนวนเต็มไม่ได้`, `The total ${step.total} does not divide by ${k}, so k equal integer groups are impossible.`),
        math: t(`${step.total} ÷ ${k} = ${(step.total / k).toFixed(2)} (เศษ)`, `${step.total} ÷ ${k} = ${(step.total / k).toFixed(2)} (fraction)`),
      };
    }
    return {
      title: t("การค้นหานี้ยาวเกินขีดจำนัด", "The search exceeds the limit"),
      text: t("ตัวอย่างนี้ต้องไล่ความเป็นไปได้มากกว่าที่หน้าจอแสดง จึงแสดงส่วนต้นของการค้นหา และไม่พบวิธีในขอบเขตที่ค้นหา", "This case needs a wider search, so the view shows the beginning and finds no solution within the searched scope."),
      math: t("ขีดจำนัดการค้นหา", "search limit reached"),
    };
  }

  function renderItems(step) {
    const ordered = trace.ordered;
    const assignments = step.assignments ?? new Array(ordered.length).fill(-1);
    const currentIndex = step.kind === "place" || step.kind === "backtrack" ? step.index : -1;
    itemsView.replaceChildren(...ordered.map((value, index) => {
      const bucket = assignments[index];
      const item = element("div", `pk-item${bucket >= 0 ? ` is-assigned-${bucket}` : ""}${index === currentIndex ? " is-current" : ""}`);
      item.append(
        element("span", "pk-item-index", String(index + 1)),
        element("strong", "pk-item-value", String(value)),
        element("span", "pk-item-bucket", bucket >= 0 ? t(`กลุ่ม ${bucket + 1}`, `group ${bucket + 1}`) : t("ยังไม่ใส่", "unplaced")),
      );
      item.setAttribute("aria-label", t(
        `รายการที่ ${index + 1} ค่า ${value}${bucket >= 0 ? ` ในกลุ่ม ${bucket + 1}` : " ที่ยังไม่ได้ใส่"}${index === currentIndex ? " กำลังดำเนินการ" : ""}`,
        `Item ${index + 1} value ${value}${bucket >= 0 ? ` in group ${bucket + 1}` : " unplaced"}${index === currentIndex ? ", current step" : ""}`,
      ));
      return item;
    }));
  }

  function renderBuckets(step) {
    const target = trace.target ?? 0;
    const groups = step.groups ?? Array.from({ length: k }, () => []);
    const buckets = step.buckets ?? Array(k).fill(0);
    const active = step.kind === "place" || step.kind === "backtrack" ? step.bucketIndex : -1;
    bucketsView.style.setProperty("--pk-cols", String(Math.min(k, 3)));
    bucketsView.replaceChildren(...groups.map((group, bucketIndex) => {
      const fill = buckets[bucketIndex] ?? 0;
      const remaining = Math.max(0, target - fill);
      const color = BUCKET_COLORS[bucketIndex % BUCKET_COLORS.length];
      const bucket = element("div", `pk-bucket${bucketIndex === active ? " is-active" : ""}${target !== 0 && fill === target ? " is-complete" : ""}`);
      bucket.style.setProperty("--pk-accent", color);
      bucket.style.setProperty("--pk-soft", `${color}33`);
      const head = element("div", "pk-bucket-head");
      head.append(
        element("span", "", t(`กลุ่ม ${bucketIndex + 1}`, `Group ${bucketIndex + 1}`)),
        element("strong", "", target === 0 ? "—" : `${fill}/${target}`),
      );
      const track = element("div", "pk-bucket-track");
      const fillBar = element("span", "pk-bucket-fill");
      fillBar.style.width = `${target ? (fill / target) * 100 : 0}%`;
      track.append(fillBar);
      const meta = element("p", "pk-bucket-meta", target === 0
        ? t("ยังไม่มีเป้าหมาย", "no target yet")
        : t(`เหลือ ${remaining}`, `${remaining} left`));
      const sticks = element("div", "pk-bucket-sticks");
      if (group.length === 0) sticks.append(element("span", "pk-bucket-empty", t("ว่าง", "empty")));
      else group.forEach((value) => sticks.append(element("span", "pk-chip", String(value))));
      bucket.append(head, track, meta, sticks);
      bucket.setAttribute("aria-label", t(
        `กลุ่ม ${bucketIndex + 1} ใช้ ${fill} จาก ${target || "?"} มี ${group.length} รายการ`,
        `Group ${bucketIndex + 1} has ${fill} of ${target || "?"} with ${group.length} items`,
      ));
      return bucket;
    }));
  }

  function renderMetrics(step) {
    const assignments = step.assignments ?? new Array(trace.ordered.length).fill(-1);
    const placed = assignments.filter((bucket) => bucket >= 0).length;
    const current = step.kind === "place" || step.kind === "backtrack" ? step.value : null;
    const currentBucket = step.kind === "place" || step.kind === "backtrack" ? step.bucketIndex + 1 : null;
    metrics.replaceChildren(
      metric(t("ผลรวมทั้งหมด", "Total"), String(trace.total)),
      metric(t("เป้าหมายต่อกลุ่ม", "Target per group"), trace.target === null ? t("ไม่มี (เศษ)", "none (fraction)") : String(trace.target)),
      metric(t("จำนวนกลุ่ม", "Groups"), String(k)),
      metric(t("ใส่แล้ว", "Placed"), `${placed}/${trace.ordered.length}`),
      metric(t("กำลังดำเนินการ", "Current"), current === null ? "—" : `${current}${currentBucket ? ` · กลุ่ม ${currentBucket}` : ""}`),
    );
  }

  function metric(label, value) {
    const item = element("div", "pk-metric");
    item.append(element("span", "", label), element("strong", "", value));
    return item;
  }

  function renderStack(step) {
    const showsStack = ["place", "backtrack", "deadEnd", "done", "truncated"].includes(step.kind);
    stackPanel.hidden = !showsStack;
    if (!showsStack) {
      stackList.replaceChildren();
      return;
    }
    const stack = step.stack ?? [];
    stackHeading.textContent = t(`เส้นทางค้นหา ${stack.length} รายการ`, `Search path (${stack.length} items)`);
    if (stack.length === 0) {
      stackList.replaceChildren(element("li", "pk-stack-empty", t("ยังไม่มีรายการที่กำลังสำรวจ", "No items on the search path yet.")));
      return;
    }
    stackList.replaceChildren(
      ...stack.map((frame, index) => {
        const item = element("li", `pk-stack-frame${index === stack.length - 1 ? " is-active" : ""}`);
        item.append(element("code", "", t(
          `รายการที่ ${frame.index + 1} (${frame.value}) → กลุ่ม ${frame.bucket + 1}`,
          `item ${frame.index + 1} (${frame.value}) → group ${frame.bucket + 1}`,
        )));
        return item;
      }),
    );
  }
}