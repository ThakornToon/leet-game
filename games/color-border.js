import {
  actionButton,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  gridDimensionsControl,
  randomInteger,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const COLORS = [1, 2, 3, 4];
const NEIGHBORS = [[-1, 0], [1, 0], [0, -1], [0, 1]];

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("ระบายขอบพื้นที่", "Coloring A Border"),
    description: t(
      "มีเมทริกซ์สีอยู่แล้ว เลือกช่องเริ่มต้นและสีใหม่ จากนั้นระบายเฉพาะช่องขอบของพื้นที่เชื่อมต่อสีเดียวกัน โดยช่องที่อยู่ข้างในจะคงสีเดิม",
      "A matrix of colors is already on the board. Pick a starting cell and a new color, then recolor only the border of its same-colored connected component; interior cells keep their original color.",
    ),
  });

  let autoTimer = null;
  let n = 5;
  let grid = [];
  let initialGrid = [];
  let start = null;
  let paintColor = 4;
  let component = [];
  let border = [];
  let revealed = new Set();
  let paintedKeys = new Set();
  let stepIndex = 0;

  const board = element("div", "path-count-grid");
  const boardScroll = element("div", "matrix-scroll");
  boardScroll.append(board);
  const stats = element("div", "dg-chips");
  const detail = element("p", "target-label", "");
  shell.board.append(boardScroll, stats, detail);

  const prev = actionButton(t("ขั้นก่อนหน้า", "Previous step"), () => move(-1), "button-outline");
  const next = actionButton(t("ขั้นถัดไป", "Next step"), () => move(1), "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), () => {
    stopAuto();
    setStep(border.length);
  }, "button-outline");
  const restart = actionButton(t("เริ่มใหม่", "Restart"), reset, "button-outline");
  const random = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  const apply = actionButton(t("ระบายขอบ", "Color border"), applyBorder, "button-secondary");
  shell.actions.append(prev, next, autoButton, resultButton, apply, restart, random);

  const palette = element("div", "number-tiles");
  sidePanel(
    shell.sidebar,
    t("วิธีเล่น", "How to play"),
    t("เลือกช่องเริ่มและสีใหม่", "Pick a start cell and a new color"),
    t(
      "พื้นที่คือช่องที่เชื่อมต่อกันด้านข้าง (ไม่ทแยง) และสีเหมือนช่องเริ่มทั้งหมด ช่องขอบคือช่องในพื้นที่ที่ติดขอบกระดานหรือมีเพื่อนที่สีต่างกัน",
      "A component is the group of cells connected by sides (not diagonals) sharing the start cell's color. A border cell is one in the component that touches the grid edge or has a neighbor of a different color.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("ทุกช่องบนกระดาน", "All cells on the board"),
    t("สำรวจพื้นที่แบบ BFS แล้วทดสอบขอบของแต่ละช่อง","BFS the component, then test each cell for the border condition"),
    [
      [t("เวลา", "Time"), `O(n*m)`, t("แต่ละช่องถูกตรวจหนึ่งครั้ง","each cell is visited once")],
      [t("หน่วยความจำ", "Space"), `O(n*m)`, t("คิวและเซตที่เยี่ยมแล้ว","queue and visited set")],
    ],
  );

  const palettePanel = element("section", "custom-deal module-settings");
  palettePanel.append(
    element("p", "section-label", t("สีที่จะใช้ระบาย", "Paint color")),
    element("h2", "", t("เลือกสีใหม่", "Choose a new color")),
  );
  const colorField = element("label", "setting-range");
  const colorInput = document.createElement("input");
  colorInput.type = "number";
  colorInput.min = "1";
  colorInput.max = "1000";
  colorInput.step = "1";
  colorInput.value = String(paintColor);
  colorInput.setAttribute("aria-label", t("สีที่ใช้ระบาย (1–1000)", "Paint color (1-1000)"));
  colorInput.addEventListener("input", () => {
    const value = Number(colorInput.value);
    if (Number.isInteger(value) && value >= 1 && value <= 1000) {
      chooseColor(value);
    }
  });
  colorField.append(
    element("span", "", t("สีระบาย (1–1000):", "Paint color (1-1000):")),
    colorInput,
  );
  const paletteHint = element("p", "module-side-description setting-range");
  palettePanel.append(palette, colorField, paletteHint);
  shell.sidebar.append(palettePanel);

  gridDimensionsControl(shell.sidebar, {
    rows: n,
    cols: n,
    maxRows: 20,
    maxCols: 20,
    square: true,
    onApply: (size) => {
      n = size;
      reset();
    },
  });

  const key = (r, c) => `${r},${c}`;

  function makeGrid() {
    grid = Array.from({ length: n }, () => Array.from({ length: n }, () => randomInteger(1, COLORS.length)));
    // Grow a few same-colored blobs so most starting cells belong to a
    // component with a real border instead of an isolated single cell.
    const blobCount = Math.max(3, Math.floor((n * n) / 8));
    for (let b = 0; b < blobCount; b += 1) {
      const color = randomInteger(1, COLORS.length);
      const r0 = randomInteger(0, n - 1);
      const c0 = randomInteger(0, n - 1);
      const target = randomInteger(8, Math.max(8, Math.floor((n * n) / 4)));
      const seen = new Set([`${r0},${c0}`]);
      grid[r0][c0] = color;
      const frontier = [[r0, c0]];
      while (seen.size < target && frontier.length > 0) {
        const [r, c] = frontier.splice(randomInteger(0, frontier.length - 1), 1)[0];
        for (const [dr, dc] of NEIGHBORS) {
          if (seen.size >= target) break;
          const nr = r + dr;
          const nc = c + dc;
          if (nr < 0 || nr >= n || nc < 0 || nc >= n) continue;
          const k = `${nr},${nc}`;
          if (seen.has(k)) continue;
          seen.add(k);
          grid[nr][nc] = color;
          frontier.push([nr, nc]);
        }
      }
    }
  }

  function rebuildPlan() {
    if (!start) {
      component = [];
      border = [];
      revealed = new Set();
      stepIndex = 0;
      return;
    }
    const [sr, sc] = start;
    const original = grid[sr][sc];
    const seen = new Set([key(sr, sc)]);
    const queue = [[sr, sc]];
    const cells = [];
    for (let head = 0; head < queue.length; head += 1) {
      const [r, c] = queue[head];
      cells.push([r, c]);
      for (const [dr, dc] of NEIGHBORS) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= n || nc < 0 || nc >= n) continue;
        if (grid[nr][nc] !== original) continue;
        const k = key(nr, nc);
        if (seen.has(k)) continue;
        seen.add(k);
        queue.push([nr, nc]);
      }
    }
    component = cells;
    border = cells.filter(([r, c]) => {
      if (r === 0 || c === 0 || r === n - 1 || c === n - 1) return true;
      return NEIGHBORS.some(([dr, dc]) => {
        const nr = r + dr;
        const nc = c + dc;
        return nr < 0 || nr >= n || nc < 0 || nc >= n || grid[nr][nc] !== original;
      });
    });
    revealed = new Set();
    paintedKeys = new Set();
    stepIndex = 0;
  }

  function reset() {
    if (initialGrid.length !== n || initialGrid.some((row) => row.length !== n)) {
      makeGrid();
      initialGrid = grid.map((row) => row.slice());
    }
    grid = initialGrid.map((row) => row.slice());
    stopAuto();
    start = null;
    paintColor = paintColor || 4;
    paintedKeys = new Set();
    rebuildPlan();
    clearFeedback(shell);
    render();
  }

  function randomize() {
    stopAuto();
    makeGrid();
    initialGrid = grid.map((row) => row.slice());
    start = null;
    paintColor = 4;
    colorInput.value = String(paintColor);
    paintedKeys = new Set();
    rebuildPlan();
    clearFeedback(shell);
    render();
  }

  function move(delta) {
    if (!border.length) return;
    stopAuto();
    setStep(stepIndex + delta);
  }

  function setStep(index) {
    // Preview colors are derived from the original grid until Color border commits them.
    stepIndex = Math.max(0, Math.min(border.length, index));
    paintedKeys = new Set(border.slice(0, stepIndex).map(([r, c]) => key(r, c)));
    revealed = paintedKeys;
    render();
  }

  function toggleAuto() {
    if (!border.length) return;
    if (autoTimer !== null) {
      stopAuto();
      setStatus(shell, t("หยุดการเล่นอัตโนมัติ", "Auto play paused."));
      return;
    }
    if (stepIndex >= border.length) setStep(0);
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    autoButton.dataset.running = "true";
    autoTimer = setInterval(() => {
      if (stepIndex >= border.length) {
        stopAuto();
        setStatus(shell, t("เล่นอัตโนมัติจบแล้ว", "Auto play finished."));
        return;
      }
      setStep(stepIndex + 1);
    }, 600);
    setStatus(shell, t("กำลังเล่นอัตโนมัติ…", "Auto playing…"));
  }


  function stopAuto() {
    if (autoTimer !== null) {
      clearInterval(autoTimer);
      autoTimer = null;
    }
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
    autoButton.dataset.running = "false";
  }

  function chooseColor(value) {
    paintColor = value;
    colorInput.value = String(value);
    render();
  }

  function applyBorder() {
    if (!start) {
      setStatus(shell, t("เลือกช่องเริ่มต้นก่อน", "Choose a starting cell first."), "error");
      return;
    }
    if (!border.length) {
      setStatus(shell, t("ไม่พบช่องขอบ", "No border cells."), "error");
      return;
    }
    const count = border.length;
    for (const [r, c] of border) grid[r][c] = paintColor;
    stopAuto();
    clearFeedback(shell);
    start = null;
    component = [];
    border = [];
    revealed = new Set();
    paintedKeys = new Set();
    stepIndex = 0;
    showFeedback(
      shell,
      "success",
      t("ช่องภายในพื้นที่ยังคงสีเดิม","Interior cells kept their original color."),
    );
    render();
    setStatus(
      shell,
      t(`เปลี่ยนสีขอบ ${count} ช่องเป็นสี ${paintColor}`, `Recolored ${count} border cells to color ${paintColor}.`),
      "success",
    );
  }

  function render() {
    const borderKeys = new Set(border.map(([r, c]) => key(r, c)));
    board.style.setProperty("--path-cols", n);
    board.replaceChildren(
      ...grid.flatMap((row, r) =>
        row.map((value, c) => {
          const shown = paintedKeys.has(key(r, c)) ? paintColor : value;
          const classes = ["matrix-cell", `color-${shown}`];
          const isStart = start && start[0] === r && start[1] === c;
          if (isStart) classes.push("is-start");
          if (borderKeys.has(key(r, c))) classes.push("is-border");
          if (isStart || revealed.has(key(r, c))) classes.push("is-revealed");
          if (paintedKeys.has(key(r, c))) classes.push("is-painted");
          const button = actionButton(String(shown), () => {
            start = [r, c];
            stopAuto();
            rebuildPlan();
            clearFeedback(shell);
            render();
          }, classes.join(" "));
          if (shown > COLORS.length) {
            button.style.backgroundColor = `hsl(${(shown * 137.508) % 360} 55% 82%)`;
          }
          button.setAttribute(
            "aria-label",
            t(`แถว ${r + 1} คอลัมน์ ${c + 1} สี ${shown}`,`row ${r + 1} column ${c + 1} color ${shown}`),
          );
          return button;
        }),
      ),
    );

    palette.replaceChildren(
      ...COLORS.map((value) => {
        const button = actionButton(String(value), () => chooseColor(value), "choice-tile");
        if (paintColor === value) button.classList.add("is-selected");
        button.setAttribute("aria-pressed", paintColor === value ? "true" : "false");
        return button;
      }),
    );
    paletteHint.textContent = t(
      `สีที่เลือก: ${paintColor} (ใช้ระบายขอบ)`,
      `Selected color: ${paintColor} (used for the border)`,
    );

    prev.disabled = stepIndex <= 0;
    next.disabled = stepIndex >= border.length;
    resultButton.disabled = border.length === 0 || stepIndex === border.length;

    const totalBorder = border.length;
    const painted = paintedKeys.size;
    const interior = component.filter(([r, c]) => !borderKeys.has(key(r, c)));
    stats.replaceChildren(
      element("span", "dg-chip", t(`พื้นที่: ${component.length} ช่อง`,`component: ${component.length} cells`)),
      element("span", "dg-chip", t(`ขอบ: ${totalBorder} ช่อง`,`border: ${totalBorder} cells`)),
      element("span", "dg-chip", t(`ข้างใน: ${interior.length} ช่อง`,`interior: ${interior.length} cells`)),
      element("span", "dg-chip", t(`ระบายแล้ว: ${painted}/${totalBorder}`,`painted: ${painted}/${totalBorder}`)),
      element(
        "span",
        "dg-chip",
        start
          ? t(`จุดเริ่ม (${start[0] + 1}, ${start[1] + 1})`,`start (${start[0] + 1}, ${start[1] + 1})`)
          : t("ยังไม่เลือกจุดเริ่ม","no start selected"),
      ),
    );

    if (!start) {
      detail.textContent = t("คลิกช่องใดก็ได้บนกระดานเพื่อเลือกจุดเริ่มต้น","Click any cell to choose a starting point.");
    } else if (component.length === 1) {
      detail.textContent = t(
        "ช่องเริ่มเป็นพื้นที่เดี่ยว (1 ช่อง) จึงไม่มีขั้นให้ลอง — กดช่องอื่นที่มีพื้นที่ใหญ่กว่า หรือกด 'สุ่มพารามิเตอร์' เพื่อสร้างกระดานใหม่",
        "This starting cell is an isolated 1-cell component, so there is nothing to step through. Pick another cell with a larger region, or press 'Randomize parameters' for a new board.",
      );
    } else if (!border.length) {
      detail.textContent = t("พื้นที่นี้ไม่มีช่องขอบ","This component has no border cells.");
    } else if (stepIndex >= border.length) {
      detail.textContent = t(
        `เสร็จสิ้น: ระบายขอบ ${border.length} ช่อง สงวนช่องข้างใน ${interior.length} ช่องไว้`,
        `Done: recolored ${border.length} border cells and kept ${interior.length} interior cells.`,
      );
    } else {
      detail.textContent = t(
        `ขั้น ${stepIndex}/${border.length}: ระบายแล้ว ${stepIndex} ช่อง · กำลังระบายช่องขอบ (${border[stepIndex][0] + 1}, ${border[stepIndex][1] + 1})`,
        `Step ${stepIndex}/${border.length}: painted ${stepIndex} cells · next border cell (${border[stepIndex][0] + 1}, ${border[stepIndex][1] + 1}).`,
      );
    }

    setStatus(
      shell,
      start
        ? t(`พื้นที่ ${component.length} ช่อง · ขอบ ${border.length} ช่อง · ระบาย ${painted} ช่อง`, `${component.length} cells in the component · ${border.length} border · ${painted} painted`)
        : t("เลือกจุดเริ่ม","Pick a starting cell"),
      painted === totalBorder && totalBorder > 0 ? "success" : "",
    );
  }

  reset();
}
