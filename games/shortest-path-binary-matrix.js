import {
  actionButton, createGameShell, element, randomSizeLimitControl,
  sidePanel, t,
} from "./shared.js";

const directions = [-1, 0, 1].flatMap(dr =>
  [-1, 0, 1].filter(dc => dr !== 0 || dc !== 0).map(dc => [dr, dc]));
const example = [[0,1,0],[0,0,0],[1,0,0]];

export function buildSteps(grid) {
  const n = grid.length;
  const distance = Array.from({length:n}, () => Array(n).fill(0));
  const parent = new Map();
  const queue = [];
  const steps = [];
  function snapshot(kind, current, added = [], path = []) {
    steps.push({kind, current, added, path, queue: queue.map(p => [...p]),
      distance: distance.map(row => [...row])});
  }
  if (grid[0][0] || grid[n-1][n-1]) {
    snapshot("blocked", null);
    return steps;
  }
  distance[0][0] = 1;
  queue.push([0,0]);
  snapshot("start", null, [[0,0]]);
  while (queue.length) {
    const current = queue.shift();
    const [r,c] = current;
    if (r === n-1 && c === n-1) {
      const path = [];
      let p = current;
      while (p) {
        path.unshift(p);
        p = parent.get(p.join(","));
      }
      snapshot("goal", current, [], path);
      return steps;
    }
    const added = [];
    for (const [dr,dc] of directions) {
      const nr = r+dr, nc = c+dc;
      if (nr < 0 || nc < 0 || nr >= n || nc >= n ||
          grid[nr][nc] || distance[nr][nc]) continue;
      distance[nr][nc] = distance[r][c]+1;
      parent.set(`${nr},${nc}`, current);
      queue.push([nr,nc]);
      added.push([nr,nc]);
    }
    snapshot("expand", current, added);
  }
  snapshot("unreachable", null);
  return steps;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: "Shortest Path in Binary Matrix",
    description: t("หาเส้นทางสั้นที่สุดจากซ้ายบนไปขวาล่างด้วย BFS เดินได้ 8 ทิศทาง",
      "Find the shortest path from top-left to bottom-right using BFS in eight directions."),
  });
  let grid = example.map(row => [...row]);
  let steps = buildSteps(grid), index = 0, timer = null, limit = 6;
  const card = element("section", "bfs-card");
  const progress = element("p", "section-label");
  const title = element("h3");
  const explanation = element("p");
  const board = element("div", "bfs-grid");
  const legend = element("p", "bfs-legend", t("เทา: กำแพง · ฟ้า: ในคิว · ส้ม: กำลังตรวจ · เขียว: เส้นทาง",
    "Gray: wall · Blue: queued · Orange: current · Green: path"));
  const queueView = element("div", "bfs-queue");
  card.append(progress, title, explanation, board, legend, queueView);
  shell.board.append(card);
  sidePanel(shell.sidebar, t("วิธีแก้", "Approach"), "BFS",
    t("เริ่มระยะทางที่ 1 แล้วนำช่องหน้าคิวออก ตรวจเพื่อนบ้าน 8 ทิศ เพิ่มเฉพาะช่องว่างที่ยังไม่เคยพบ คิวทำให้ตรวจระยะใกล้ก่อน ถ้าจุดเริ่มหรือจุดสุดท้ายเป็น 1 ให้ตอบ -1 ทันทีโดยไม่ต้อง BFS",
      "Start at distance 1. Remove the front cell, inspect eight neighbors and enqueue unseen open cells; the queue visits nearer cells first. If either endpoint is 1, return -1 immediately without BFS."));
  randomSizeLimitControl(shell.sidebar, {
    label: t("ความยาวด้านสูงสุด", "Maximum side length"), min: 2, max: 10, initial: limit,
    onApply(value) { limit = value; randomize(); },
  });
  const prev = actionButton(t("ขั้นก่อนหน้า", "Previous step"), () => go(index-1), "button-outline");
  const next = actionButton(t("ขั้นถัดไป", "Next step"), () => go(index+1), "button-primary");
  const auto = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggle, "button-secondary");
  const result = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), () => go(steps.length-1), "button-outline");
  shell.actions.append(prev, next, auto, result,
    actionButton(t("เริ่มใหม่", "Restart"), () => go(0), "button-outline"),
    actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline"));

  function stop() { if (timer !== null) clearInterval(timer); timer = null; }
  function go(i) { stop(); index = Math.max(0, Math.min(steps.length-1, i)); render(); }
  function toggle() {
    if (timer !== null) { stop(); render(); return; }
    if (index === steps.length-1) return;
    timer = setInterval(() => {
      index++;
      if (index >= steps.length-1) stop();
      render();
    }, 900);
    render();
  }
  function randomize() {
    stop();
    const n = 2 + Math.floor(Math.random()*(limit-1));
    // Keep endpoints random: the problem allows 1 at either end and expects -1.
    grid = Array.from({length:n}, () => Array.from({length:n}, () => Math.random()<0.25 ? 1 : 0));
    steps = buildSteps(grid); index = 0; render();
  }
  function render() {
    const s = steps[index], n = grid.length;
    progress.textContent = t(`ขั้นที่ ${index+1} / ${steps.length}`, `Step ${index+1} / ${steps.length}`);
    const labels = {
      start: [t("เริ่ม BFS", "Start BFS"), t("ใส่จุดเริ่มลงคิว ระยะทางนับรวมช่องเริ่ม", "Enqueue the start with distance 1, counting the starting cell.")],
      expand: [t("ตรวจเพื่อนบ้าน", "Explore neighbors"), t("นำช่องสีส้มออกจากคิว ใส่ช่องว่างที่ยังไม่พบด้วยระยะทาง + 1", "Remove the orange cell and enqueue unseen open neighbors with distance + 1.")],
      goal: [t("ถึงเป้าหมาย", "Goal reached"), t("BFS พบเป้าหมายด้วยระยะทางสั้นที่สุด เส้นสีเขียวคือเส้นทางคำตอบ", "BFS reached the goal at the shortest distance. Green marks the answer path.")],
      blocked: [t("จุดเริ่มหรือเป้าหมายถูกปิด", "Endpoint blocked"), t("เดินทางไม่ได้", "No path is possible.")],
      unreachable: [t("คิวว่าง", "Queue exhausted"), t("ไม่พบเส้นทางถึงเป้าหมาย คำตอบคือ -1", "The goal is unreachable. Answer: -1.")],
    };
    [title.textContent, explanation.textContent] = labels[s.kind];
    board.style.setProperty("--n", n);
    board.replaceChildren();
    const has = (list,r,c) => list.some(([a,b]) => a===r && b===c);
    grid.forEach((row,r) => row.forEach((wall,c) => {
      const d = s.distance[r][c];
      const state = wall ? "wall" : has(s.path,r,c) ? "path" :
        s.current?.[0]===r && s.current?.[1]===c ? "current" :
        has(s.queue,r,c) ? "queued" : d ? "seen" : "open";
      const cell = element("div", `bfs-cell bfs-${state}`, wall ? "1" : d ? String(d) : "0");
      cell.setAttribute("aria-label", t(`แถว ${r+1} คอลัมน์ ${c+1} ค่า ${wall} ระยะ ${d}`,
        `Row ${r+1}, column ${c+1}, value ${wall}, distance ${d}`));
      board.append(cell);
    }));
    const q = s.queue.map(([r,c]) => `(${r},${c}) : ${s.distance[r][c]}`).join(" → ");
    queueView.textContent = t("คิว (แถว, คอลัมน์ เริ่มที่ 0): ", "Queue (zero-based row, column): ") + (q || "—");
    shell.status.textContent = s.kind === "goal"
      ? t(`คำตอบ = ${s.path.length} ช่อง`, `Answer = ${s.path.length} cells`)
      : s.kind === "unreachable" || s.kind === "blocked" ? t("คำตอบ = -1", "Answer = -1")
      : s.current ? t(`ตรวจ (${s.current.join(",")}) เพิ่ม ${s.added.length} ช่อง`,
        `Exploring (${s.current.join(",")}), added ${s.added.length} cells.`) : t("พร้อมเริ่ม", "Ready");
    prev.disabled = index === 0;
    next.disabled = result.disabled = auto.disabled = index === steps.length-1;
    auto.textContent = timer !== null ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
  }
  render();
}
