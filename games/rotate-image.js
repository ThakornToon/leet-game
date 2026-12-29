import { actionButton, createGameShell, element, gridDimensionsControl, randomInteger, setStatus, showFeedback, sidePanel, t } from "./shared.js";

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("หมุนภาพ", "Rotate Image"),
    description: t("หมุนเมทริกซ์ 90 องศาตามเข็มนาฬิกา แล้วดูว่าค่าทุกช่องย้ายไปตำแหน่งใด", "Rotate the matrix 90 degrees clockwise and see where every cell moves."),
  });
  let matrix = [[1, 2, 3], [4, 5, 6], [7, 8, 9]];
  const board = element("div", "rotate-image-board");
  const boardScroll = element("div", "matrix-scroll");
  boardScroll.append(board);
  shell.board.append(boardScroll);
  shell.actions.append(actionButton(t("หมุน 90° ตามเข็ม", "Rotate 90° clockwise"), rotate, "button-primary"), actionButton(t("สุ่มภาพใหม่", "New image"), newRound, "button-secondary"));
  sidePanel(shell.sidebar, t("การแปลง", "Transformation"), t("แถวกลายเป็นคอลัมน์", "Rows become columns"), t("ช่องแถวบนสุดจะย้ายไปเป็นคอลัมน์ขวาสุด", "Cells from the top row move into the rightmost column."));
  gridDimensionsControl(shell.sidebar,{rows:matrix.length,cols:matrix.length,maxRows:20,maxCols:20,square:true,onApply:size=>{matrix=Array.from({length:size},()=>Array.from({length:size},()=>randomInteger(0,9)));render();}});
  function render() {
    board.style.setProperty("--matrix-size", matrix.length);
    board.replaceChildren(...matrix.flatMap((row) => row.map((value) => element("span", "matrix-cell", String(value)))));
  }
  function rotate() {
    const n = matrix.length;
    matrix = Array.from({ length: n }, (_, row) => Array.from({ length: n }, (_, column) => matrix[n - 1 - column][row]));
    setStatus(shell, t("หมุนกระดานแล้ว", "Matrix rotated."), "success");
    showFeedback(shell, "success", t("แต่ละช่องย้ายจาก [แถว, คอลัมน์] ไปเป็น [คอลัมน์, n−1−แถว]", "Each cell moves from [row, column] to [column, n−1−row]."));
    render();
  }
  function newRound() {
    const n = matrix.length;
    matrix = Array.from({ length: n }, () => Array.from({ length: n }, () => randomInteger(0, 9)));
    setStatus(shell, t("กดหมุนเพื่อดูการย้ายตำแหน่ง", "Rotate to see how positions change."));
    render();
  }
  render();
}
