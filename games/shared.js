import { t } from "../i18n.js";

export { t };

export function element(tagName, className = "", text = "") {
  const item = document.createElement(tagName);
  if (className) item.className = className;
  if (text) item.textContent = text;
  return item;
}

export function renderDpWorksheet(container, id, raw) {
  const [list, parameter] = raw.split("|").map((part) => part.trim());
  const nums = (list || "").split(",").map(Number).filter(Number.isFinite);
  const section = element("section", "dp-worksheet");
  section.append(element("h3", "", t("ที่ทดคำนวณ", "Scratch work")));
  const addRow = (label, values) => {
    const row = element("div", "dp-worksheet-row");
    row.append(element("span", "dp-worksheet-label", label));
    for (const value of values) row.append(element("span", "stat-chip", String(value)));
    section.append(row);
  };
  if (id === 198 || id === 213) {
    const rob = (values, label) => {
      let before = 0, previous = 0;
      const states = ["0"];
      values.forEach((n, i) => {
        const current = Math.max(previous, before + n);
        states.push(`dp[${i + 1}]=${current}`);
        [before, previous] = [previous, current];
      });
      addRow(label, states);
    };
    if (id === 198) rob(nums, "บ้านถึงบ้าน");
    else { rob(nums.slice(0, -1), "ไม่ปล้นบ้านสุดท้าย"); rob(nums.slice(1), "ไม่ปล้นบ้านแรก"); }
  } else if (id === 322) {
    const coins = (list || "").split(",").map(Number).filter((n) => n > 0);
    const target = Math.max(0, Math.min(60, Number(parameter) || 0));
    const dp = Array(target + 1).fill(Infinity); dp[0] = 0;
    addRow("เริ่ม", dp.map((n) => Number.isFinite(n) ? n : "∞"));
    for (const coin of coins) {
      for (let amount = coin; amount <= target; amount++) dp[amount] = Math.min(dp[amount], dp[amount - coin] + 1);
      addRow(`เหรียญ ${coin}`, dp.map((n) => Number.isFinite(n) ? n : "∞"));
    }
  } else if (id === 518) {
    const coins = (list || "").split(",").map(Number).filter((n) => n > 0);
    const target = Math.max(0, Math.min(60, Number(parameter) || 0));
    const dp = Array(target + 1).fill(0); dp[0] = 1;
    addRow("เริ่ม", dp);
    for (const coin of coins) {
      for (let amount = coin; amount <= target; amount++) dp[amount] += dp[amount - coin];
      addRow(`เพิ่มเหรียญ ${coin}`, dp);
    }
  } else if (id === 746) {
    const dp = Array(nums.length).fill(0);
    for (let i = 2; i < nums.length; i++) dp[i] = Math.min(dp[i - 1] + nums[i - 1], dp[i - 2] + nums[i - 2]);
    addRow("ค่าใช้จ่ายถึงขั้น", dp.map((n, i) => `dp[${i}]=${n}`));
  } else if (id === 279) {
    const n = Math.max(0, Math.min(60, nums[0] || 0));
    const dp = Array(n + 1).fill(Infinity); dp[0] = 0;
    for (let i = 1; i <= n; i++) for (let square = 1; square * square <= i; square++) dp[i] = Math.min(dp[i], dp[i - square * square] + 1);
    addRow("จำนวนกำลังสองขั้นต่ำตามยอด", dp.map((v, i) => `${i}:${v}`));
  } else if (id === 377) {
    const choices = (list || "").split(",").map(Number).filter((n) => n > 0);
    const target = Math.max(0, Math.min(60, Number(parameter) || 0));
    const dp = Array(target + 1).fill(0); dp[0] = 1;
    for (let sum = 1; sum <= target; sum++) for (const choice of choices) if (choice <= sum) dp[sum] += dp[sum - choice];
    addRow("วิธีเรียงลำดับตามผลรวม", dp);
  } else if (id === 416) {
    const total = nums.reduce((sum, n) => sum + n, 0);
    const target = Math.floor(total / 2);
    const dp = Array(target + 1).fill(false); dp[0] = true;
    addRow("เริ่มต้น", dp.map((v) => v ? "✓" : "·"));
    for (const n of nums) {
      for (let sum = target; sum >= n; sum--) dp[sum] ||= dp[sum - n];
      addRow(`เพิ่ม ${n}`, dp.map((v) => v ? "✓" : "·"));
    }
  } else if (id === 494) {
    const target = Number(parameter) || 0;
    let ways = new Map([[0, 1]]);
    addRow("เริ่ม sum=0", [`1 วิธี`]);
    for (const n of nums) {
      const next = new Map();
      for (const [sum, count] of ways) {
        next.set(sum + n, (next.get(sum + n) || 0) + count);
        next.set(sum - n, (next.get(sum - n) || 0) + count);
      }
      ways = next;
      addRow(`ใช้ ${n}`, [`เป้าหมาย ${target}: ${ways.get(target) || 0}`, `ผลรวมที่เป็นไปได้ ${ways.size} ค่า`]);
    }
  } else if (id === 1155) {
    const [, faces, targetValue] = (list || "").split(",").map(Number);
    const target = Math.max(0, Math.min(60, Number(parameter) || targetValue || 0));
    const dice = Math.max(0, Math.min(10, nums[0] || 0));
    let dp = Array(target + 1).fill(0); dp[0] = 1;
    addRow("0 ลูกเต๋า", dp);
    for (let die = 1; die <= dice; die++) {
      const next = Array(target + 1).fill(0);
      for (let sum = 1; sum <= target; sum++) for (let face = 1; face <= faces && face <= sum; face++) next[sum] += dp[sum - face];
      dp = next;
      addRow(`${die} ลูกเต๋า`, dp);
    }
  } else if (id === 343) {
    const n = Math.max(0, Math.min(60, nums[0] || 0));
    const dp = Array(n + 1).fill(0);
    for (let i = 2; i <= n; i++) for (let part = 1; part < i; part++) dp[i] = Math.max(dp[i], part * (i - part), part * dp[i - part]);
    addRow("ผลคูณดีที่สุดตามจำนวนเต็ม", dp.map((v, i) => `${i}:${v}`));
  } else return;
  container.append(section);
}

export function renderSearchRange(container, { min, max, low, high }) {
  const range = element("div", "search-boundary-range");
  const summary = element("p", "target-label", t(`ช่วงที่ยังเป็นไปได้: ${low}–${high}`, `Possible range: ${low}–${high}`));
  const track = element("div", "search-boundary-track");
  track.setAttribute("role", "img");
  track.setAttribute("aria-label", t(`ขอบเขตค้นหาจาก ${low} ถึง ${high}`, `Search bounds from ${low} to ${high}`));
  const band = element("span", "search-boundary-band");
  const width = Math.max(1, max - min);
  const start = Math.max(0, Math.min(100, ((low - min) / width) * 100));
  const end = Math.max(0, Math.min(100, ((high - min) / width) * 100));
  band.style.left = `${start}%`;
  band.style.width = `${Math.max(0, end - start)}%`;
  track.append(band);
  for (const [value, label, cls] of [[low, "LOW", "is-low"], [high, "HIGH", "is-high"]]) {
    if (value < min || value > max) continue;
    const marker = element("span", `search-boundary-marker ${cls}`);
    marker.style.left = `${((value - min) / width) * 100}%`;
    marker.setAttribute("aria-hidden", "true");
    marker.title = `${label}: ${value}`;
    track.append(marker);
  }
  const ends = element("div", "search-boundary-ends");
  ends.append(element("span", "", String(min)), element("span", "", String(max)));
  range.append(summary, track, ends);
  container.replaceChildren(range);
}

export function actionButton(text, onClick, variant = "button-outline") {
  const item = element("button", `button ${variant}`, text);
  item.type = "button";
  item.addEventListener("click", onClick);
  return item;
}

export function createGameShell(root, { title, description }) {
  const layout = element("section", "game-layout", "");
  layout.setAttribute("aria-label", title);
  const main = element("section", "game-panel module-panel", "");
  const heading = element("div", "panel-heading", "");
  const headingCopy = element("div", "", "");
  headingCopy.append(
    element("p", "section-label", t("โจทย์ปัจจุบัน", "Current problem")),
    element("h2", "", title),
  );
  heading.append(headingCopy);

  const descriptionText = element("p", "module-description", description);
  const board = element("div", "module-board", "");
  observeTreeViews(board);
  const status = element("p", "module-status", "");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  const actions = element("div", "game-actions", "");
  const feedback = element("div", "result-message", "");
  feedback.setAttribute("role", "status");
  feedback.setAttribute("aria-live", "polite");
  feedback.hidden = true;
  main.append(heading, descriptionText, board, status, actions, feedback);

  const sidebar = element("aside", "side-panel", "");
  layout.append(main, sidebar);
  root.replaceChildren(layout);
  return { main, board, status, actions, feedback, sidebar };
}

function observeTreeViews(board) {
  const redraw = (tree) => {
    if (tree.classList.contains("traversal-tree") || tree.classList.contains("path-sum-tree") || tree.classList.contains("rv-tree") || tree.classList.contains("btp-tree")) return;
    requestAnimationFrame(() => {
      if (!tree.isConnected || !tree.querySelector(".tree-level")) return;
      tree.querySelector(".tree-connections")?.remove();
      const levels = [...tree.querySelectorAll(":scope > .tree-level")];
      if (levels.length < 2) return;
      const explicitParents = tree.querySelector("[data-parent]");
      if (!explicitParents) {
        const columns = 2 ** (levels.length - 1);
        tree.style.setProperty("--tree-columns", String(columns));
        levels.forEach((level, rowIndex) => {
          level.classList.add("tree-grid-row");
          const span = 2 ** (levels.length - rowIndex - 1);
          [...level.children].forEach((node, index) => {
            node.style.gridColumn = `${index * span + 1} / span ${span}`;
          });
        });
      }
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.classList.add("tree-connections");
      svg.setAttribute("aria-hidden", "true");
      const rect = tree.getBoundingClientRect();
      const width = Math.max(tree.scrollWidth, rect.width);
      const height = Math.max(tree.scrollHeight, rect.height);
      svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
      svg.setAttribute("width", String(width));
      svg.setAttribute("height", String(height));
      levels.slice(1).forEach((level, depth) => {
        const parents = [...levels[depth].children];
        const nodesById = new Map([...tree.querySelectorAll("[data-tree-node]")].map((node) => [node.dataset.treeNode, node]));
        [...level.children].forEach((child, index) => {
          if (child.textContent.trim() === "·") return;
          const parent = child.dataset.parent
            ? nodesById.get(child.dataset.parent)
            : parents[Math.floor(index / 2)];
          if (!parent || parent.textContent.trim() === "·") return;
          const a = parent.getBoundingClientRect();
          const b = child.getBoundingClientRect();
          const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
          line.setAttribute("x1", String(a.left + a.width / 2 - rect.left + tree.scrollLeft));
          line.setAttribute("y1", String(a.bottom - rect.top + tree.scrollTop));
          line.setAttribute("x2", String(b.left + b.width / 2 - rect.left + tree.scrollLeft));
          line.setAttribute("y2", String(b.top - rect.top + tree.scrollTop));
          svg.append(line);
        });
      });
      tree.prepend(svg);
    });
  };
  const observer = new MutationObserver((records) => {
    const trees = new Set();
    for (const record of records) {
      if ([...record.addedNodes, ...record.removedNodes].every((node) => node.nodeType === Node.ELEMENT_NODE && node.classList.contains("tree-connections"))) continue;
      const target = record.target.nodeType === Node.ELEMENT_NODE ? record.target : record.target.parentElement;
      const tree = target?.closest?.(".tree-view");
      if (tree) trees.add(tree);
      record.addedNodes.forEach((node) => {
        if (node.nodeType !== Node.ELEMENT_NODE) return;
        if (node.matches?.(".tree-view")) trees.add(node);
        node.querySelectorAll?.(".tree-view").forEach((item) => trees.add(item));
      });
    }
    trees.forEach(redraw);
  });
  observer.observe(board, { childList: true, subtree: true });
  board.addEventListener("scroll", (event) => {
    const tree = event.target.closest?.(".tree-view");
    if (tree) redraw(tree);
  }, true);
  window.addEventListener("resize", () => board.querySelectorAll(".tree-view").forEach(redraw), { passive: true });
}

export function sidePanel(sidebar, label, title, description = "") {
  const panel = element("section", "answer-card module-side-panel", "");
  panel.append(element("p", "section-label", label), element("h2", "", title));
  if (description) panel.append(element("p", "module-side-description", description));
  sidebar.append(panel);
  return panel;
}

export function compareRow(name, complexity, note) {
  const row = element("div", "compare-row");
  const copy = element("div");
  copy.append(element("strong", "", name), element("span", "", note));
  row.append(copy, element("code", "", complexity));
  return row;
}

export function comparePanel(sidebar, label, title, description, rows) {
  const panel = sidePanel(sidebar, label, title, description);
  rows.forEach(([name, complexity, note]) => panel.append(compareRow(name, complexity, note)));
  return panel;
}

export function settingsPanel(sidebar, label, title) {
  const panel = element("section", "custom-deal module-settings", "");
  panel.append(element("p", "section-label", label), element("h2", "", title));
  sidebar.append(panel);
  return panel;
}

function withRange(label,min,max){
  return label.includes("(") ? label : `${label} (${min}–${max})`;
}

export function randomSizeLimitControl(sidebar, { label, min, max, initial = max, onApply }) {
  const panel = settingsPanel(
    sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("กำหนดเพดานขนาด", "Set a size limit"),
  );
  const field = labelledInput(withRange(label,min,max), { type: "number", value: initial, min, max, step: 1 });
  const hint = element(
    "p",
    "module-side-description setting-range",
    t(
      "ค่าที่เลือกใช้เป็นขอบเขตบนของค่าที่สุ่ม",
      "The value you enter is the upper bound for the randomized values.",
    ),
  );
  const applyButton = actionButton(
    t("ใช้ค่าและสุ่มใหม่", "Apply and randomize"),
    () => {
      const value = field.input.valueAsNumber;
      field.input.setCustomValidity(
        Number.isInteger(value) && value >= min && value <= max
          ? ""
          : t(`ใส่จำนวนเต็มตั้งแต่ ${min} ถึง ${max}`, `Enter a whole number from ${min} to ${max}.`),
      );
      if (!field.input.reportValidity()) return;
      onApply(value);
    },
    "button-outline",
  );
  field.input.addEventListener("input", () => field.input.setCustomValidity(""));
  panel.append(field.label, hint, applyButton);
}

export function gridDimensionsControl(sidebar, { rows, cols, minRows = 1, maxRows = 20, minCols = 1, maxCols = 20, square = false, onApply }) {
  const panel = settingsPanel(sidebar, t("ตั้งค่าขนาดกระดาน", "Board dimensions"), t("เลือกจำนวนแถวและคอลัมน์", "Choose rows and columns"));
  const rowLabel = square ? t("ขนาดด้าน", "Board side") : t("แถว", "Rows");
  const colLabel = square ? null : t("คอลัมน์", "Columns");
  const rowField = labelledInput(withRange(rowLabel, minRows, maxRows), { type: "number", value: rows, min: minRows, max: maxRows, step: 1 });
  const colField = square ? null : labelledInput(withRange(colLabel, minCols, maxCols), { type: "number", value: cols, min: minCols, max: maxCols, step: 1 });
  const hint = element(
    "p",
    "module-side-description setting-range",
    square
      ? t("ใช้ค่านี้เป็นขนาดด้านของกระดาน", "Use this value as the board side length.")
      : t("ใช้ค่าเหล่านี้เพื่อสร้างกระดานใหม่", "Use these values to create a new board."),
  );
  rowField.input.addEventListener("input", () => rowField.input.setCustomValidity(""));
  colField?.input.addEventListener("input", () => colField.input.setCustomValidity(""));
  const apply = actionButton(t("ใช้ขนาดและสุ่มกระดานใหม่", "Apply size and create a new board"), () => {
    const nextRows = rowField.input.valueAsNumber;
    const nextCols = square ? nextRows : colField.input.valueAsNumber;
    const validRows = Number.isInteger(nextRows) && nextRows >= minRows && nextRows <= maxRows;
    const validCols = Number.isInteger(nextCols) && nextCols >= minCols && nextCols <= maxCols;
    rowField.input.setCustomValidity(validRows ? "" : t(`ใส่จำนวนแถว ${minRows}–${maxRows}`, `Enter ${minRows}–${maxRows} rows.`));
    if (colField) colField.input.setCustomValidity(validCols ? "" : t(`ใส่จำนวนคอลัมน์ ${minCols}–${maxCols}`, `Enter ${minCols}–${maxCols} columns.`));
    if (!rowField.input.reportValidity() || (colField && !colField.input.reportValidity())) return;
    onApply(nextRows, nextCols);
  }, "button-outline");
  panel.append(rowField.label);
  if (colField) panel.append(colField.label);
  panel.append(hint, apply);
  return panel;
}

export function labelledInput(labelText, {
  type = "text",
  value = "",
  min,
  max,
  step,
  placeholder = "",
  className = "module-input",
} = {}) {
  const label = element("label", "module-field", labelText);
  const input = element("input", className, "");
  input.type = type;
  input.value = value;
  if (min !== undefined) input.min = String(min);
  if (max !== undefined) input.max = String(max);
  if (step !== undefined) input.step = String(step);
  if (placeholder) input.placeholder = placeholder;
  label.append(input);
  return { label, input };
}

export function answerPanel(shell, {
  title,
  label,
  placeholder = "",
  validate,
  type = "text",
  min,
  max,
  step,
  variant = "button-primary",
}) {
  const panel = element("section", "answer-card module-side-panel answer-check-panel");
  panel.append(
    element("p", "section-label", t("ตรวจคำตอบ", "Check answer")),
    element("h2", "", title),
  );

  const field = labelledInput(label, { type, placeholder, min, max, step });
  const check = actionButton(t("ตรวจคำตอบ", "Check answer"), submit, variant);
  const message = element("div", "result-message answer-check-message", "");
  message.hidden = true;
  message.setAttribute("role", "status");
  panel.append(field.label, check, message);
  shell.sidebar.append(panel);

  let solved = false;

  function submit() {
    if (solved) return;
    const result = validate(field.input.value);
    if (!result) return;
    if (result.ok) {
      solved = true;
      check.disabled = true;
      field.input.disabled = true;
      message.hidden = false;
      message.dataset.kind = "success";
      message.textContent = result.message;
      showFeedback(shell, "success", result.message);
      setStatus(shell, result.message, "success");
    } else {
      message.hidden = false;
      message.dataset.kind = "error";
      message.textContent = result.message;
      field.input.setAttribute("aria-invalid", "true");
      showFeedback(shell, "error", result.message);
      setStatus(shell, result.message, "error");
    }
  }

  field.input.addEventListener("input", () => {
    field.input.setCustomValidity("");
    field.input.removeAttribute("aria-invalid");
    if (!solved) {
      message.hidden = true;
      message.textContent = "";
      delete message.dataset.kind;
    }
  });

  return {
    panel,
    input: field.input,
    check,
    message,
    isSolved() {
      return solved;
    },
    reset() {
      solved = false;
      check.disabled = false;
      field.input.disabled = false;
      field.input.value = "";
      field.input.removeAttribute("aria-invalid");
      field.input.setCustomValidity("");
      message.hidden = true;
      message.textContent = "";
      delete message.dataset.kind;
      clearFeedback(shell);
    },
  };
}

export function showFeedback(shell, kind, message) {
  shell.feedback.dataset.kind = kind;
  shell.feedback.textContent = message;
  shell.feedback.hidden = false;
}

export function setStatus(shell, message, kind = "") {
  shell.status.textContent = message;
  if (kind) shell.status.dataset.kind = kind;
  else delete shell.status.dataset.kind;
}

export function clearFeedback(shell) {
  shell.feedback.hidden = true;
  shell.feedback.textContent = "";
  delete shell.feedback.dataset.kind;
}

export function randomInteger(minimum, maximum) {
  return Math.floor(Math.random() * (maximum - minimum + 1)) + minimum;
}

export function randomSize(minimum, maximum) {
  return randomInteger(Math.max(minimum, Math.ceil(maximum / 2)), maximum);
}
