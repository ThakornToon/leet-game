import { actionButton, createGameShell, element, labelledInput, randomInteger, randomSizeLimitControl, setStatus, sidePanel, t } from "./shared.js";

export function buildShelfSteps(books, width) {
  const dp = [0], split = [0], steps = [{ type: "start" }];
  function shelvesFor(end) {
    const shelves = [];
    while (end > 0) {
      const start = split[end];
      shelves.unshift({ start, end });
      end = start;
    }
    return shelves;
  }
  for (let end = 1; end <= books.length; end++) {
    dp[end] = Infinity;
    let w = 0, h = 0;
    for (let start = end - 1; start >= 0; start--) {
      w += books[start][0];
      h = Math.max(h, books[start][1]);
      if (w > width) {
        steps.push({ type: "overflow", start, end, w, h, prefix: shelvesFor(start) });
        break;
      }
      const cost = dp[start] + h;
      const better = cost < dp[end];
      if (better) { dp[end] = cost; split[end] = start; }
      steps.push({ type: "try", start, end, w, h, cost, best: dp[end], better, prefix: shelvesFor(start) });
    }
    steps.push({ type: "done", end, best: dp[end], shelves: shelvesFor(end) });
  }
  const shelves = [];
  for (let end = books.length; end > 0;) {
    const start = split[end];
    shelves.unshift({ start, end });
    end = start;
  }
  steps.push({ type: "result", shelves, best: dp.at(-1) });
  return steps;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: "Filling Bookcase Shelves",
    description: t("วางหนังสือตามลำดับเดิม แต่ละชั้นกว้างไม่เกินกำหนด ลดผลรวมความสูงของทุกชั้นให้ต่ำที่สุด", "Place books in order on shelves within the width limit. Minimize the sum of shelf heights.")
  });
  let books = [[1,3],[2,4],[3,2],[1,5],[2,2]], width = 4, steps, cursor = 0, timer = null;
  let maxBooks = 8, maxWidth = 8;
  const card = element("section", "bookcase-step");
  const board = element("section", "bookcase-visual");
  const caption = element("p", "module-side-description");
  const table = element("div", "bookcase-dp");
  shell.board.append(card, board, caption, table);
  const stop = () => { if (timer !== null) clearInterval(timer); timer = null; };
  const previous = actionButton(t("ขั้นก่อนหน้า", "Previous step"), () => move(cursor - 1));
  const next = actionButton(t("ขั้นถัดไป", "Next step"), () => move(cursor + 1), "button-primary");
  const auto = actionButton(t("เล่นอัตโนมัติ", "Auto play"), () => {
    if (timer !== null) { stop(); render(); return; }
    if (cursor === steps.length - 1) cursor = 0;
    timer = setInterval(() => { cursor++; if (cursor >= steps.length - 1) stop(); render(); }, 1000);
    render();
  }, "button-secondary");
  const result = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), () => move(steps.length - 1));
  shell.actions.append(previous, next, auto, result,
    actionButton(t("เริ่มใหม่", "Restart"), () => move(0)),
    actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize));
  sidePanel(shell.sidebar, t("หลักการ", "The idea"), t("ความสูงของชั้น", "Shelf height"),
    t("ความสูงแต่ละชั้นเท่ากับหนังสือที่สูงที่สุดในชั้น ทดลองรวมหนังสือท้ายชุด แล้วเก็บผลรวมที่ต่ำที่สุด", "A shelf's height is its tallest book. Try groups ending at each book and keep the minimum total."));
  const parameters = element("section", "bookcase-step");
  parameters.append(element("h3", "", t("กำหนดโจทย์เอง", "Set problem parameters")));
  shell.board.prepend(parameters);
  const widthField = labelledInput(t("ความกว้างชั้น", "Shelf width"), { type: "number", value: width, min: 1, max: 20, step: 1 });
  const booksField = labelledInput(t("หนังสือ (กว้าง,สูง คั่นเล่มด้วย ;)", "Books (width,height separated by ;)"), { value: books.map(b => b.join(",")).join(";") });
  const widthInput = widthField.input, booksInput = booksField.input;
  const error = element("p", "module-side-description"); error.setAttribute("role", "alert");
  parameters.append(widthField.label, booksField.label, error, actionButton(t("ใช้พารามิเตอร์และเริ่มใหม่", "Apply parameters and start"), () => {
    const w = Number(widthInput.value);
    const parts = booksInput.value.trim().split(";").map(s => s.split(",").map(v => v.trim() === "" ? NaN : Number(v)));
    if (!Number.isInteger(w) || w < 1 || w > 20 || parts.length > 20 ||
      parts.some(b => b.length !== 2 || b.some(v => !Number.isInteger(v) || v < 1 || v > 30) || b[0] > w)) {
      error.textContent = t("ใช้ 1–20 เล่ม ค่าจำนวนเต็ม 1–30 และความกว้างหนังสือไม่เกินชั้น (1–20)", "Use 1–20 books, integers 1–30, and book widths within the shelf width (1–20).");
      return;
    }
    width = w; books = parts; reset();
  }, "button-outline"));
  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนหนังสือสูงสุด", "Maximum number of books"), min: 1, max: 20, initial: maxBooks,
    onApply: value => { maxBooks = value; randomize(); }
  });
  randomSizeLimitControl(shell.sidebar, {
    label: t("ความกว้างชั้นสูงสุด", "Maximum shelf width"), min: 1, max: 20, initial: maxWidth,
    onApply: value => { maxWidth = value; randomize(); }
  });
  function reset() {
    stop(); cursor = 0; steps = buildShelfSteps(books, width);
    widthInput.value = width; booksInput.value = books.map(b => b.join(",")).join(";"); error.textContent = "";
    render();
  }
  function randomize() {
    width = randomInteger(1, maxWidth);
    books = Array.from({ length: randomInteger(1, maxBooks) }, () => [randomInteger(1, width), randomInteger(1, 7)]);
    reset();
  }
  function move(n) { stop(); cursor = Math.max(0, Math.min(steps.length - 1, n)); render(); }
  function drawBookList() {
    board.append(element("strong", "", t("หนังสือตามลำดับ · ยังไม่จัดชั้น", "Books in order · not yet shelved")));
    const list = element("div", "bookcase-list");
    books.forEach(([w, h], i) => {
      const item = element("div", "bookcase-item");
      item.append(element("strong", "", t("เล่ม ", "Book ") + (i + 1)),
        element("span", "", t("กว้าง ", "Width ") + w + " · " + t("สูง ", "height ") + h));
      list.append(item);
    });
    board.append(list);
  }
  function drawShelf(start, end, label) {
    const row = element("div", "bookcase-row");
    row.append(element("strong", "", label));
    const track = element("div", "bookcase-track");
    const unit = Math.min(32, 360 / width);
    const used = books.slice(start, end).reduce((sum, b) => sum + b[0], 0);
    const overflow = used > width;
    track.style.width = Math.max(width, used) * unit + "px";
    if (overflow) track.classList.add("bookcase-track-overflow");
    row.append(element("small", "", t("ใช้ความกว้าง ", "Width used ") + used + " / " + width));
    const maxHeight = Math.max(...books.map(b => b[1]));
    for (let i = start; i < end; i++) {
      const [w,h] = books[i];
      const book = element("div", "bookcase-book", String(i + 1));
      if (overflow) book.classList.add("bookcase-overflow");
      book.style.flex = "0 0 " + w * unit + "px";
      book.style.width = w * unit + "px";
      book.style.height = (24 + 100 * h / maxHeight) + "px";
      book.title = t("เล่ม ", "Book ") + (i + 1) + " · " + w + " × " + h;
      track.append(book);
    }
    row.append(track);
    row.append(element("small", "bookcase-dimensions", books.slice(start, end).map(([w,h], i) =>
      t("เล่ม ", "Book ") + (start+i+1) + " (" + w + " × " + h + ")").join(" · ")));
    board.append(row);
  }
  function render() {
    const s = steps[cursor];
    board.replaceChildren(); table.replaceChildren();
    board.append(element("p", "", t("ความกว้างชั้นสูงสุด ", "Shelf width limit ") + width));
    let message;
    if (s.type === "result") {
      s.shelves.forEach(({start,end}, i) => drawShelf(start,end,
        t("ชั้น ", "Shelf ") + (i+1) + " · " + t("สูง ", "Height ") + Math.max(...books.slice(start,end).map(b => b[1]))));
      message = t("ผลรวมความสูงต่ำสุด = ", "Minimum total height = ") + s.best;
    } else {
      if (s.type === "try" || s.type === "overflow") {
        s.prefix.forEach(({start,end}, i) => drawShelf(start, end, t("ชั้น ", "Shelf ") + (i+1)));
        drawShelf(s.start, s.end, t("ชั้น ", "Shelf ") + (s.prefix.length+1) + " · " +
          (s.type === "overflow" ? t("ทดลองแล้วกว้างเกิน", "Over-width trial") : t("กำลังทดลอง", "Current trial")));
        board.lastElementChild.classList.add(s.type === "overflow" ? "is-overflow" : "is-trial");
      } else if (s.type === "done") {
        s.shelves.forEach(({start,end}, i) => drawShelf(start, end, t("ชั้น ", "Shelf ") + (i+1)));
      } else {
        drawBookList();
      }
      message = s.type === "start" ? t("เริ่มจากไม่มีหนังสือ dp[0] = 0", "Start with no books: dp[0] = 0") :
        s.type === "overflow" ? t("กว้างเกินชั้น จึงหยุดขยายกลุ่ม", "Width exceeds the limit. Stop extending this group.") + " (" + s.w + " > " + width + ")" :
        s.type === "done" ? "dp[" + s.end + "] = " + s.best :
        t("กว้าง ", "Width ") + s.w + "/" + width + " · " + t("สูง ", "Height ") + s.h +
        " · dp[" + s.start + "] + " + s.h + " = " + s.cost + " · " +
        (s.better ? t("ปรับค่าดีที่สุด", "New best") : t("คงค่าดีที่สุดเดิม", "Keep current best")) + " (" + s.best + ")";
    }
    const known = new Map([[0,0]]);
    for (let i=0; i<=cursor; i++) if (steps[i].type === "done") known.set(steps[i].end, steps[i].best);
    table.append(element("strong", "", t("ค่าที่คำนวณแล้ว", "Computed values")));
    for (const [i,v] of known) table.append(element("span", "bookcase-value", "dp[" + i + "] = " + v));
    const heading = s.type === "start" ? t("เริ่มจัดหนังสือ", "Start arranging books") :
      s.type === "try" ? t("ทดลองจัดหนังสือลงชั้น", "Try a shelf") :
      s.type === "overflow" ? t("เกินความกว้างชั้น", "Shelf width exceeded") :
      s.type === "done" ? t("บันทึกค่าต่ำสุด", "Save the minimum") : t("การจัดชั้นที่ดีที่สุด", "Optimal arrangement");
    card.replaceChildren(
      element("p", "stat-chip", t("ขั้น ", "Step ") + (cursor + 1) + " / " + steps.length),
      element("h3", "", heading), element("p", "", message));
    caption.textContent = s.type === "start" || s.type === "done" ? "" : t("เลขบนหนังสือ = ลำดับหนังสือ · ความสูงของแท่ง = ความสูงหนังสือ", "Book labels show order · Bar height represents book height");
    setStatus(shell, message, s.type === "result" ? "success" : "");
    previous.disabled = cursor === 0; next.disabled = result.disabled = cursor === steps.length - 1;
    auto.textContent = timer === null ? t("เล่นอัตโนมัติ", "Auto play") : t("หยุดอัตโนมัติ", "Stop auto");
  }
  reset();
}
