import { actionButton, clearFeedback, createGameShell, element, labelledInput, randomInteger, setStatus, settingsPanel, showFeedback, sidePanel, t } from "./shared.js";

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("ค้นหาในอาร์เรย์ภูเขา", "Find in Mountain Array"),
    description: t("หา index แรกของ target ด้วยการค้นหาแบบแบ่งครึ่ง: หายอดเขาก่อน แล้วค้นหาทั้งสองฝั่ง", "Find the smallest index of target: locate the peak, then search the increasing and decreasing slopes."),
  });
  let values = [1, 2, 3, 5, 4, 3, 2], target = 3, steps = [], cursor = 0, timer = null;
  const card = element("section", "mountain-step");
  const chart = element("div", "mountain-chart");
  const caption = element("p", "module-side-description");
  shell.board.append(card, chart, caption);
  const stop = () => { if (timer !== null) clearInterval(timer); timer = null; };
  const previous = actionButton(t("ขั้นก่อนหน้า", "Previous step"), () => move(cursor - 1), "button-outline");
  const next = actionButton(t("ขั้นถัดไป", "Next step"), () => move(cursor + 1), "button-primary");
  const auto = actionButton(t("เล่นอัตโนมัติ", "Auto play"), () => {
    if (timer !== null) { stop(); render(); return; }
    if (cursor === steps.length - 1) cursor = 0;
    timer = setInterval(() => {
      cursor = Math.min(cursor + 1, steps.length - 1);
      if (cursor === steps.length - 1) stop();
      render();
    }, 1200);
    render();
  }, "button-secondary");
  shell.actions.append(previous, next, auto,
    actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), () => move(steps.length - 1)),
    actionButton(t("เริ่มใหม่", "Restart"), () => move(0)),
    actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize));
  sidePanel(shell.sidebar, t("หลักการ", "The idea"), t("ค้นหาสามช่วง", "Three searches"),
    t("1. เปรียบเทียบ mid กับ mid+1 เพื่อหายอด 2. ค้นฝั่งเพิ่มก่อน 3. หากไม่พบ ค้นฝั่งลด การค้นฝั่งเพิ่มก่อนทำให้ได้ index แรกเสมอ", "1. Compare mid and mid+1 to find the peak. 2. Search the increasing slope first. 3. If absent, search the decreasing slope. Searching left first gives the smallest index."));
  sidePanel(shell.sidebar, t("ความซับซ้อน", "Complexity"), "O(log n)",
    t("ค้นหาแบบแบ่งครึ่งไม่เกินสามรอบ ใช้พื้นที่เพิ่ม O(1) สำหรับอัลกอริทึม", "At most three binary searches; the algorithm uses O(1) extra space."));
  const settings = settingsPanel(shell.sidebar, t("ตั้งค่าพารามิเตอร์", "Parameters"), t("อาร์เรย์และเป้าหมาย", "Array and target"));
  const arrField = labelledInput(t("อาร์เรย์ภูเขา (คั่นด้วยจุลภาค)", "Mountain array (comma separated)"), { value: values.join(", ") });
  const targetField = labelledInput(t("เป้าหมาย", "Target"), { type: "number", value: target });
  const error = element("p", "module-side-description");
  settings.append(arrField.label, targetField.label, error, actionButton(t("ใช้พารามิเตอร์และเริ่มใหม่", "Apply parameters and start"), () => {
    const parts = arrField.input.value.split(",").map(s => s.trim());
    const a = parts.map(Number), x = Number(targetField.input.value);
    const peak = a.indexOf(Math.max(...a));
    if (parts.length < 3 || parts.length > 40 || parts.some(s => !s) || !a.every(Number.isSafeInteger) ||
        !targetField.input.value.trim() || !Number.isSafeInteger(x) || peak <= 0 || peak >= a.length - 1 ||
        !a.every((v, i) => !i || (i <= peak ? v > a[i-1] : v < a[i-1]))) {
      error.textContent = t("ใช้จำนวนเต็ม 3–40 ค่า เพิ่มขึ้นอย่างเคร่งครัดแล้วลดลง และระบุ target เป็นจำนวนเต็ม", "Enter 3–40 integers strictly increasing then decreasing, and an integer target.");
      return;
    }
    values = a; target = x; error.textContent = ""; restart();
  }, "button-primary"));

  function randomize() {
    const left = randomInteger(1, 7), right = randomInteger(1, 7);
    const a = [randomInteger(0, 3)];
    for (let i = 0; i < left; i++) a.push(a.at(-1) + randomInteger(1, 4));
    for (let i = 0; i < right; i++) a.push(a.at(-1) - randomInteger(1, 4));
    values = a;
    target = Math.random() < 0.8 ? a[randomInteger(0, a.length - 1)] : Math.max(...a) + 1;
    arrField.input.value = a.join(", "); targetField.input.value = String(target);
    error.textContent = ""; restart();
  }
  function build() {
    const list = [{ phase: "intro", lo: 0, hi: values.length - 1 }];
    let lo = 0, hi = values.length - 1;
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      const rising = values[mid] < values[mid + 1];
      list.push({ phase: "peak", lo, hi, mid, rising });
      if (rising) lo = mid + 1; else hi = mid;
    }
    const peak = lo;
    list.push({ phase: "summit", lo: peak, hi: peak, mid: peak });
    for (const asc of [true, false]) {
      lo = asc ? 0 : peak + 1; hi = asc ? peak : values.length - 1;
      while (lo <= hi) {
        const mid = Math.floor((lo + hi) / 2), value = values[mid];
        const found = value === target;
        const goRight = asc ? value < target : value > target;
        list.push({ phase: asc ? "up" : "down", lo, hi, mid, found, goRight });
        if (found) { list.push({ phase: "done", answer: mid }); return list; }
        if (goRight) lo = mid + 1; else hi = mid - 1;
      }
    }
    list.push({ phase: "done", answer: -1 }); return list;
  }
  function move(index) {
    stop(); cursor = Math.max(0, Math.min(steps.length - 1, index)); render();
  }
  function restart() {
    stop(); steps = build(); cursor = 0; clearFeedback(shell); render();
  }
  function render() {
    const s = steps[cursor];
    let title, detail;
    if (s.phase === "intro") {
      title = t("เริ่มค้นหา", "Start searching");
      detail = t("เริ่มจากช่วงทั้งหมด หาจุดที่ความชันเปลี่ยนจากขึ้นเป็นลง", "Start with the whole array and find where the slope changes.");
    } else if (s.phase === "peak") {
      title = t("หายอดเขา", "Find the peak");
      detail = t(`เทียบ a[${s.mid}]=${values[s.mid]} กับ a[${s.mid+1}]=${values[s.mid+1]}: ${s.rising ? "ยังขึ้น เลื่อนซ้ายไป mid+1" : "ลงแล้ว เก็บ mid เป็นขอบขวา"}`,
        `Compare a[${s.mid}]=${values[s.mid]} with a[${s.mid+1}]=${values[s.mid+1]}: ${s.rising ? "rising, move low to mid+1" : "falling, move high to mid"}.`);
    } else if (s.phase === "summit") {
      title = t(`ยอดเขาที่ index ${s.mid}`, `Peak at index ${s.mid}`);
      detail = t("ต่อไปค้นฝั่งเพิ่มก่อน เพื่อให้ได้ index ที่น้อยที่สุด", "Search the increasing slope first to find the smallest index.");
    } else if (s.phase === "done") {
      title = t(`คำตอบ = ${s.answer}`, `Answer = ${s.answer}`);
      detail = t(s.answer < 0 ? "ค้นครบแล้วไม่พบเป้าหมาย" : "พบเป้าหมายที่ index แรก", s.answer < 0 ? "Target not found." : "Found the first occurrence.");
    } else {
      title = s.phase === "up" ? t("ค้นฝั่งเพิ่ม", "Search increasing slope") : t("ค้นฝั่งลด", "Search decreasing slope");
      detail = t(`mid=${s.mid}, a[mid]=${values[s.mid]}, target=${target} → ${s.found ? "พบคำตอบ" : s.goRight ? "ค้นทางขวา" : "ค้นทางซ้าย"}`,
        `mid=${s.mid}, a[mid]=${values[s.mid]}, target=${target} → ${s.found ? "found" : s.goRight ? "search right" : "search left"}.`);
    }
    card.replaceChildren(element("p", "stat-chip", t(`ขั้น ${cursor+1} / ${steps.length}`, `Step ${cursor+1} / ${steps.length}`)), element("h3", "", title), element("p", "", detail));
    chart.replaceChildren();
    const min = Math.min(...values), max = Math.max(...values);
    values.forEach((v, i) => {
      const active = s.lo !== undefined && i >= s.lo && i <= s.hi;
      const cell = element("div", "mountain-cell" + (active ? " in-range" : "") + (i === s.mid || i === s.answer ? " current" : ""));
      const bar = element("div", "mountain-bar");
      bar.style.height = `${24 + 120 * (v-min) / Math.max(1,max-min)}px`;
      bar.append(element("span", "", String(v)));
      cell.append(bar, element("small", "", String(i))); chart.append(cell);
    });
    caption.textContent = t(`ตัวเลขบนแท่ง = ค่า · ใต้แท่ง = index · target = ${target} · สีเข้ม = จุดตรวจ`, `Bar labels = values · below = index · target = ${target} · dark = current point`) +
      (s.lo !== undefined ? t(` · ช่วง ${s.lo}–${s.hi}`, ` · range ${s.lo}–${s.hi}`) : "");
    previous.disabled = cursor === 0; next.disabled = cursor === steps.length - 1;
    auto.textContent = timer !== null ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
    setStatus(shell, detail, s.phase === "done" ? "success" : "");
    if (s.phase === "done") showFeedback(shell, "success", title + " · " + detail);
    else clearFeedback(shell);
  }
  const style = element("style");
  style.textContent = `.mountain-chart{display:flex;align-items:flex-end;gap:5px;overflow-x:auto;padding:16px 4px}.mountain-cell{flex:1 0 30px;text-align:center;opacity:.5}.mountain-cell.in-range,.mountain-cell.current{opacity:1}.mountain-bar{background:#94a3b8;border-radius:6px 6px 0 0;display:flex;align-items:flex-start;justify-content:center;color:#172033;padding-top:3px;box-sizing:border-box}.in-range .mountain-bar{background:#67c5b7}.current .mountain-bar{background:#126b60;color:white}.mountain-step{padding:14px;border:1px solid #94a3b8;border-radius:12px}`;
  shell.board.append(style);
  restart();
}
