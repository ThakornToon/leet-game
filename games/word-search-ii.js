import {
  actionButton,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  labelledInput,
  randomInteger,
  setStatus,
  showFeedback,
  sidePanel,
  settingsPanel,
  t,
} from "./shared.js";

const WORD_POOL = [
  "cat", "cars", "card", "care", "cargo",
  "dog", "do", "dot", "double", "run",
  "running", "rung", "app", "apple", "apply",
  "test", "tester", "fast", "fate", "fat",
  "favor", "bed", "bee", "beef", "beet",
  "tree", "game", "node", "array", "stack",
  "queue", "code", "data", "file", "grid",
  "path", "word", "search", "board", "cell",
];

const DIRECTIONS = [[-1, 0], [1, 0], [0, -1], [0, 1]];

function shuffle(values) {
  const copy = [...values];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = randomInteger(0, index);
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }
  return copy;
}

function neighbors(cell, rows, cols) {
  const row = Math.floor(cell / cols);
  const column = cell % cols;
  const result = [];
  for (const [rowOffset, columnOffset] of DIRECTIONS) {
    const nextRow = row + rowOffset;
    const nextColumn = column + columnOffset;
    if (nextRow >= 0 && nextRow < rows && nextColumn >= 0 && nextColumn < cols) {
      result.push(nextRow * cols + nextColumn);
    }
  }
  return result;
}

function randomBoard(rows, cols) {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => String.fromCharCode(97 + randomInteger(0, 25))),
  );
}

function sampleWords(count) {
  return shuffle(WORD_POOL).slice(0, count);
}

function makeTrieNode(char, parent, depth, id) {
  return {
    id,
    char,
    parent,
    children: new Map(),
    isEnd: false,
    word: "",
    wordId: null,
    depth,
    isRoot: false,
  };
}

function buildTrie(words) {
  const root = {
    id: 0,
    char: "",
    parent: null,
    children: new Map(),
    isEnd: false,
    word: "",
    wordId: null,
    depth: 0,
    isRoot: true,
  };
  let nextId = 1;
  words.forEach((word, wordIndex) => {
    let node = root;
    for (const char of word) {
      let child = node.children.get(char);
      if (!child) {
        child = makeTrieNode(char, node, node.depth + 1, nextId);
        nextId += 1;
        node.children.set(char, child);
      }
      node = child;
    }
    node.isEnd = true;
    node.word = word;
    node.wordId = wordIndex;
  });
  return root;
}

function ancestors(node) {
  const result = [];
  let current = node;
  while (current && current.id !== 0) {
    result.unshift(current);
    current = current.parent;
  }
  return result;
}

function wordFoundOnBoard(board, word) {
  const rows = board.length;
  const cols = board[0].length;
  const seen = new Set();

  function visit(cell, index) {
    if (index === word.length) return true;
    const row = Math.floor(cell / cols);
    const column = cell % cols;
    if (board[row][column] !== word[index]) return false;
    seen.add(cell);
    for (const next of neighbors(cell, rows, cols)) {
      if (!seen.has(next) && visit(next, index + 1)) return true;
    }
    seen.delete(cell);
    return false;
  }

  for (let start = 0; start < rows * cols; start += 1) {
    if (visit(start, 0)) return true;
  }
  return false;
}

function makeFoundWord(board, words) {
  const candidates = shuffle(
    WORD_POOL.filter((word) => word.length >= 3 && word.length <= 6 && !words.includes(word)),
  );
  for (const word of candidates) {
    if (placeWord(board, word, new Set())) return word;
  }
  return null;
}

function placeWord(board, word, blocked) {
  const rows = board.length;
  const cols = board[0].length;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const start = randomInteger(0, rows * cols - 1);
    if (blocked.has(start)) continue;
    const path = [start];
    const visited = new Set([start]);
    while (path.length < word.length) {
      const options = neighbors(path[path.length - 1], rows, cols).filter((cell) => !visited.has(cell) && !blocked.has(cell));
      if (options.length === 0) break;
      const next = options[randomInteger(0, options.length - 1)];
      path.push(next);
      visited.add(next);
    }
    if (path.length !== word.length) continue;
    for (let index = 0; index < word.length; index += 1) {
      const cell = path[index];
      board[Math.floor(cell / cols)][cell % cols] = word[index];
    }
    path.forEach((cell) => blocked.add(cell));
    return path;
  }
  return null;
}

function makeNotFoundWord(board, words) {
  const used = new Set(words);
  for (const word of shuffle(WORD_POOL)) {
    if (!used.has(word) && !wordFoundOnBoard(board, word)) return word;
  }
  const present = new Set(board.flat());
  const absent = "abcdefghijklmnopqrstuvwxyz".split("").find((char) => !present.has(char));
  if (absent) return `${absent}qr`;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const candidate = Array.from(
      { length: randomInteger(4, 6) },
      () => String.fromCharCode(65 + randomInteger(0, 25)),
    ).join("");
    if (!used.has(candidate) && !wordFoundOnBoard(board, candidate)) return candidate;
  }
  return null;
}

function addFoundWord(board, words, blocked) {
  const candidates = shuffle(
    WORD_POOL.filter((word) => word.length >= 3 && word.length <= 6 && !words.includes(word)),
  );
  for (const word of candidates) {
    if (placeWord(board, word, blocked)) {
      words.push(word);
      return word;
    }
  }
  return null;
}

function buildSteps(board, words) {
  const rows = board.length;
  const cols = board[0].length;
  const trie = buildTrie(words);
  const steps = [];
  const foundWords = [];
  const foundNodeIds = new Set();
  const prunedNodeIds = new Set();

  const label = (cell) => {
    const row = Math.floor(cell / cols);
    const column = cell % cols;
    return `(${row + 1},${column + 1}) ${board[row][column]}`;
  };
  const pathText = (path) => path.map(label).join(" → ");
  const triePathOf = (node) => (node.id === 0 ? [0] : [0, ...ancestors(node).map((item) => item.id)]);

  const snap = (
    kind,
    text,
    path,
    currentCell,
    currentNode,
    deadCell = null,
    deadLetter = null,
    done = false,
    notFound = [],
  ) => {
    steps.push({
      kind,
      text,
      path: [...path],
      currentCell,
      currentNodeId: currentNode.id,
      triePath: triePathOf(currentNode),
      foundWords: foundWords.map((item) => ({
        word: item.word,
        nodes: [...item.nodes],
        order: item.order,
        nodeId: item.nodeId,
      })),
      foundNodeIds: [...foundNodeIds],
      prunedNodeIds: [...prunedNodeIds],
      deadCell,
      deadLetter,
      done,
      notFoundWords: [...notFound],
    });
  };

  snap("initial", t("กดถัดไปเพื่อเริ่มค้นหา", "Press Next to start the search."), [], null, trie);

  function dfs(cell, node, path, visited) {
    if (node.isEnd && !foundNodeIds.has(node.id)) {
      const word = node.word;
      foundNodeIds.add(node.id);
      foundWords.push({
        word,
        nodes: [...path],
        order: foundWords.length + 1,
        nodeId: node.id,
      });
      if (node.children.size === 0) prunedNodeIds.add(node.id);
      snap("find", `พบคำ "${word}" ที่ ${pathText(path)} — บันทึกและตัดออก`, path, cell, node);
      if (foundWords.length === words.length) {
        snap("done", `พบครบทุกคำ (${words.length}) — ค้นหาเสร็จ`, [], null, trie, null, null, true, []);
        return true;
      }
    }

    for (const next of neighbors(cell, rows, cols)) {
      if (visited.has(next)) continue;
      const letter = board[Math.floor(next / cols)][next % cols];
      const child = node.children.get(letter);
      if (!child) {
        snap("prune", `${label(cell)} มี '${letter}' แต่ trie ไม่มี child — ตัดก้อน`, path, cell, node, next, letter);
        continue;
      }
      const nextPath = [...path, next];
      const nextVisited = new Set(visited);
      nextVisited.add(next);
      snap("move", `ไปเซลล์ ${label(next)} ตาม '${letter}' — โหนด '${letter}'`, nextPath, next, child);
      if (dfs(next, child, nextPath, nextVisited)) return true;
    }

    const parentCell = path.length > 1 ? path[path.length - 2] : null;
    const parentNode = node.parent;
    snap("backtrack", `ย้อนกลับจาก ${label(cell)} — ลบออกจากเส้นทาง/visited`, path.slice(0, -1), parentCell, parentNode);
    return false;
  }

  for (let start = 0; start < rows * cols; start += 1) {
    if (foundWords.length === words.length) break;
    const letter = board[Math.floor(start / cols)][start % cols];
    const child = trie.children.get(letter);
    if (!child) {
      snap("prune", `เริ่มที่ ${label(start)} ด้วย '${letter}' แต่ trie ไม่มี child — ข้ามเซลล์นี้`, [], null, trie, start, letter);
      continue;
    }
    snap("start", `เริ่ม DFS ที่ ${label(start)} — ตาม '${letter}' จากราก`, [start], start, child);
    if (dfs(start, child, [start], new Set([start]))) break;
  }

  if (foundWords.length < words.length) {
    const notFound = words.filter((word) => !foundWords.some((item) => item.word === word));
    snap(
      "done",
      `ค้นหาเสร็จ — พบ ${foundWords.length} จาก ${words.length} คำ (ไม่พบ ${notFound.length})`,
      [],
      null,
      trie,
      null,
      null,
      true,
      notFound,
    );
  }

  return { steps, trie, foundWords, notFoundWords: words.filter((word) => !foundWords.some((item) => item.word === word)), totalActions: steps.length - 1 };
}

function placeWordMerge(board, word) {
  const rows = board.length;
  const cols = board[0].length;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  function dfs(row, col, index, path) {
    if (index === word.length) return path;
    for (const [dr, dc] of dirs) {
      const nr = row + dr;
      const nc = col + dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      const cell = nr * cols + nc;
      if (path.has(cell)) continue;
      const existing = board[nr][nc];
      if (existing !== "" && existing !== word[index]) continue;
      board[nr][nc] = word[index];
      path.add(cell);
      const found = dfs(nr, nc, index + 1, path);
      if (found) return found;
      path.delete(cell);
      board[nr][nc] = existing;
    }
    return null;
  }

  for (let start = 0; start < rows * cols; start += 1) {
    const sr = Math.floor(start / cols);
    const sc = start % cols;
    if (board[sr][sc] !== "") continue;
    board[sr][sc] = word[0];
    const path = new Set([start]);
    const found = dfs(sr, sc, 1, path);
    if (found) return found;
    board[sr][sc] = "";
  }
  return null;
}

function buildBoardFromWords(rows, cols, words) {
  const board = Array.from({ length: rows }, () => Array(cols).fill(""));
  for (const word of words) {
    if (!placeWordMerge(board, word)) return null;
  }
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (board[r][c] === "") board[r][c] = String.fromCharCode(97 + randomInteger(0, 25));
    }
  }
  return board;
}

function generateScenario(rows, cols, wordCount) {
  // Preferred: lay the requested words onto a fresh board (letters may share cells
  // when they match), so the word list length is always exactly wordCount and all
  // targets are findable.
  for (let attempt = 0; attempt < 120; attempt += 1) {
    const words = sampleWords(wordCount);
    const board = buildBoardFromWords(rows, cols, words);
    if (!board) continue;
    const built = buildSteps(board, words);
    if (built.foundWords.length === words.length && built.steps.length <= 700) {
      return { rows, cols, words, board, ...built, totalActions: built.steps.length - 1 };
    }
  }

  // Fallback: random board/words; only accept when every requested word is found.
  let fallback = null;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const board = randomBoard(rows, cols);
    const words = sampleWords(wordCount);
    const built = buildSteps(board, words);
    const foundCount = built.foundWords.length;
    if (foundCount === words.length && built.steps.length <= 700) {
      return { rows, cols, words, board, ...built, totalActions: built.steps.length - 1 };
    }
    if (!fallback || foundCount > fallback.foundWords.length) {
      fallback = { rows, cols, words, board, ...built, totalActions: built.steps.length - 1 };
    }
  }

  // Last resort: keep the word list exact by adding missing words to the board
  // (or trimming only if the board physically cannot fit them; 3–6 words should
  // fit on the 3–5 × 3–5 range used by this game).
  const board = randomBoard(rows, cols);
  const words = sampleWords(wordCount);
  let built = buildSteps(board, words);
  const blocked = new Set(built.foundWords.flatMap((word) => word.nodes));
  let guard = 0;
  while (guard < 50) {
    const missing = words.filter((word) => !built.foundWords.some((item) => item.word === word));
    if (missing.length === 0) break;
    const added = addFoundWord(board, words, blocked);
    if (!added) break;
    built = buildSteps(board, words);
    built.foundWords.forEach((word) => word.nodes.forEach((cell) => blocked.add(cell)));
    guard += 1;
  }
  if (built.foundWords.length === words.length && built.steps.length <= 700) {
    return { rows, cols, words, board, ...built, totalActions: built.steps.length - 1 };
  }

  const keep = new Set(built.foundWords.map((item) => item.word));
  const finalWords = words.filter((word) => keep.has(word));
  const finalBuilt = buildSteps(board, finalWords);
  return { rows, cols, words: finalWords, board, ...finalBuilt, totalActions: finalBuilt.steps.length - 1 };
}

function labelledSelect(labelText, options, value) {
  const label = element("label", "module-field", labelText);
  const select = document.createElement("select");
  select.className = "module-select";
  for (const [optionValue, optionText] of options) {
    const option = document.createElement("option");
    option.value = String(optionValue);
    option.textContent = optionText;
    select.append(option);
  }
  select.value = String(value);
  label.append(select);
  return { label, input: select };
}

function statChip(label, value) {
  const chip = element("span", "stat-chip");
  chip.append(element("strong", "", String(value)), element("span", "", label));
  return chip;
}

function legendRow(dotClass, text) {
  const row = element("div", "trie-legend-row");
  row.append(element("i", `trie-dot ${dotClass}`), element("span", "", text));
  return row;
}

export function mount(container) {
  const shell = createGameShell(container, {
    title: t("ค้นหาคำหลายคำบนกระดาน", "Word Search II"),
    description: t(
      "ค้นหาคำเป้าหมายทั้งหมดบนกระดานโดยเดินผ่านตัวอักษรที่อยู่ติดกันแนวตั้ง/แนวนอน ไม่ใช้ช่องเดิมซ้ำในคำเดียว ดูการท่องต้นไม้คำ (trie) และ DFS ทีละขั้น",
      "Find every target word on the board by moving through adjacent letters horizontally or vertically, without reusing a cell in one word. Follow a trie of the target words and the DFS one step at a time.",
    ),
  });

  let rows = 4;
  let cols = 4;
  let wordCount = 5;
  let speed = 700;
  let scenario = null;
  let steps = [];
  let stepIndex = 0;
  let autoTimer = null;

  const trieView = element("div", "trie-view");
  const edgesSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  edgesSvg.setAttribute("class", "trie-edges");
  edgesSvg.setAttribute("aria-hidden", "true");
  trieView.append(edgesSvg);

  const topCard = element("section", "trie-top-card");
  const topRow = element("div", "trie-top-row");
  const opCopy = element("div", "trie-operation");
  const kicker = element("p", "trie-kicker", "");
  const opTitle = element("p", "trie-op-title", "");
  const progress = element("div", "trie-progress", "");
  const boardPathRow = element("div", "trie-path-row");
  const boardPathLabel = element("span", "trie-path-label", t("กระดาน", "Board"));
  const boardPathChips = element("div", "trie-path-chips");
  const triePathRow = element("div", "trie-path-row");
  const triePathLabel = element("span", "trie-path-label", t("Trie", "Trie"));
  const triePathChips = element("div", "trie-path-chips");
  const message = element("p", "trie-message", "");
  const stats = element("div", "trie-stats", "");
  opCopy.append(kicker, opTitle, progress);
  boardPathRow.append(boardPathLabel, boardPathChips);
  triePathRow.append(triePathLabel, triePathChips);
  topRow.append(opCopy, stats);
  topCard.append(topRow, boardPathRow, triePathRow, message);

  const dataCard = element("section", "trie-data-card");
  const dataHead = element("div", "trie-data-head");
  const dataTitle = element("h3", "trie-data-title", t("ชุดข้อมูล", "Dataset"));
  const dataMeta = element("span", "trie-data-meta", "");
  dataHead.append(dataTitle, dataMeta);
  const dataGrid = element("div", "trie-data-grid");
  const wordsBlock = element("div", "trie-data-block");
  const wordsLabel = element("p", "trie-data-label", t("คำเป้าหมาย (ตามลำดับ)", "Target words (input order)"));
  const wordChips = element("div", "trie-word-chips");
  wordsBlock.append(wordsLabel, wordChips);
  const statusBlock = element("div", "trie-data-block");
  const statusLabel = element("p", "trie-data-label", t("สถานะคำ", "Word status"));
  const statusRows = element("div", "trie-query-list");
  statusBlock.append(statusLabel, statusRows);
  dataGrid.append(wordsBlock, statusBlock);
  dataCard.append(dataHead, dataGrid);

  const stage = element("div", "ws-stage");
  const boardPane = element("section", "ws-pane");
  const boardHead = element("div", "ws-pane-head");
  const boardTitle = element("h3", "ws-pane-title", t("กระดาน", "Board"));
  const boardMeta = element("span", "ws-pane-meta", "");
  boardHead.append(boardTitle, boardMeta);
  const boardGrid = element("div", "ws-board-grid");
  boardPane.append(boardHead, boardGrid);

  const triePane = element("section", "ws-pane");
  const triePaneHead = element("div", "ws-pane-head");
  const triePaneTitle = element("h3", "ws-pane-title", t("Trie คำเป้าหมาย", "Target trie"));
  const triePaneMeta = element("span", "ws-pane-meta", "");
  triePaneHead.append(triePaneTitle, triePaneMeta);
  triePane.append(triePaneHead, trieView);

  stage.append(boardPane, triePane);

  const bottomCard = element("section", "trie-bottom-card");
  const resultsBlock = element("div", "trie-results");
  const logWrap = element("div", "trie-log-wrap");
  const logTitle = element("p", "trie-log-title", t("ลำดับขั้นล่าสุด", "Recent steps"));
  const logList = element("ol", "trie-log");
  logList.setAttribute("aria-label", t("ลำดับขั้นล่าสุด", "Recent steps"));
  logWrap.append(logTitle, logList);
  bottomCard.append(resultsBlock, logWrap);

  shell.board.append(topCard, dataCard, stage, bottomCard);

  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), step, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), reset, "button-outline");
  const randomizeButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), newScenario, "button-outline");
  shell.actions.append(nextButton, autoButton, restartButton, randomizeButton);
  shell.main.insertBefore(shell.actions, shell.board);

  const idea = sidePanel(
    shell.sidebar,
    t("หลักการ", "The idea"),
    t("สร้าง trie แล้วค้นด้วย DFS + ย้อนกลับ", "Build a trie, then DFS with backtracking"),
    t(
      "ใส่คำเป้าหมายทุกคำลง trie แล้วเริ่ม DFS จากแต่ละช่อง เคลื่อนไปเฉพาะตัวอักษรที่ trie มี เจอคำก็บันทึก ตัดก้อนที่ไม่มีทาง และย้อนกลับไปลองเส้นอื่น",
      "Insert every target word into a trie, then start DFS from each cell. Only follow letters present in the trie, record words when found, prune dead branches, and backtrack to try another path.",
    ),
  );
  const stepsList = element("ol", "rv-steps");
  stepsList.append(
    element("li", "", t("สร้าง trie จากคำเป้าหมายทุกคำ", "Build a trie from all target words.")),
    element("li", "", t("DFS จากแต่ละช่อง: เคลื่อนไปตัวอักษรที่ trie มีเท่านั้น", "DFS from each cell, following only letters that exist in the trie.")),
    element("li", "", t("เจอคำ = บันทึก ไม่มี child = ตัดก้อน ถ้าเดินครบคำต้องจบโหนดสิ้นสุดคำ", "Find a word = record it; no child = prune; a complete word must end on an end-node.")),
    element("li", "", t("ย้อนกลับแล้วเริ่มช่องถัดไป เมื่อค้นจนครบทุกช่อง/คำ = แสดงผล", "Backtrack, then start at the next cell; when the search is complete, show the results.")),
  );
  idea.append(stepsList);

  const alternatives = comparePanel(
    shell.sidebar,
    t("ทางเลือก", "Alternatives"),
    t("เทียบวิธี", "Compare the approaches"),
    t("เลือกตามจำนวนคำและเวลาที่มี", "Choose based on the number of words and time"),
    [
      [
        t("สร้าง trie แล้ว DFS + ย้อนกลับ (วิธีในเกม)", "Build a trie, then DFS with backtracking (current)"),
        t("O(N · 4^L) แบบ worst-case, ตัดก้อนด้วย trie ทำให้จริงเร็วกว่า", "O(N · 4^L) worst-case; trie pruning makes it faster in practice"),
        t("วิธีใน repo: trie + DFS, ตัดก้อนด้วย wordCount", "Repo approach: trie + DFS with wordCount pruning"),
      ],
      [
        t("DFS ต่อคำแยก (ไม่ใช้ trie)", "DFS per word without a trie"),
        t("O(W · N · 4^L)", "O(W · N · 4^L)"),
        t("เข้าใจง่ายแต่ทำงานซ้ำกันเมื่อคำมีโพรฟิกซ์ซ้ำ", "Simpler but repeats work when words share prefixes"),
      ],
      [
        t("ทดลองเส้นทุกเส้น (brute force)", "Try every path (brute force)"),
        t("O(N · 4^N)", "O(N · 4^N)"),
        t("ใช้แค่กระดันเล็กมากเพื่อตรวจสอบ", "Only practical for tiny boards to verify"),
      ],
    ],
  );

  const legendPanel = sidePanel(
    shell.sidebar,
    t("สัญลักษณ์", "Legend"),
    t("อ่านกระดานและ trie", "Reading the board and trie"),
    t("สีบนกระดานและโหนด trie แสดงบทบาทของขั้นปัจจุบัน", "Colors on the board and trie nodes show the role in the current step."),
  );
  const legendBoard = element("div", "ws-legend-group");
  legendBoard.append(element("p", "ws-legend-title", t("กระดาน", "Board")));
  legendBoard.append(
    legendRow("trie-dot-is-current", t("ช่องปัจจุบัน", "current cell")),
    legendRow("trie-dot-is-path", t("เส้นทางปัจจุบัน", "current path")),
    legendRow("trie-dot-is-found", t("ช่องในคำที่พบแล้ว", "cells in a found word")),
    legendRow("trie-dot-is-dead", t("ตัวช่องที่ไม่มีใน trie (ตาย)", "cell with no trie child (dead)")),
  );
  const legendTrie = element("div", "ws-legend-group");
  legendTrie.append(element("p", "ws-legend-title", t("Trie", "Trie")));
  legendTrie.append(
    legendRow("trie-dot-is-current", t("โหนดปัจจุบัน / เส้นทาง", "current node / path")),
    legendRow("trie-dot-is-found", t("จุดสิ้นสุดคำที่พบแล้ว", "found word end")),
    legendRow("trie-dot-is-end", t("จุดสิ้นสุดคำที่ยังไม่พบ", "word end not found yet")),
    legendRow("trie-dot-is-pruned", t("ก้อนที่ตัด/ไม่มีคำเหลือ", "pruned / no words left")),
    legendRow("trie-dot-is-missing", t("ตัวอักษรที่ trie ไม่มี", "missing trie character")),
  );
  legendPanel.append(legendBoard, legendTrie);

  const settings = settingsPanel(shell.sidebar, t("ตั้งค่า", "Settings"), t("ปรับกระดัน คำ และความเร็ว", "Adjust board, words, and speed"));
  const rowsField = labelledInput(t("แถว (3–5)", "Rows (3–5)"), { type: "number", value: String(rows), min: 3, max: 5, step: 1 });
  const colsField = labelledInput(t("คอลัมน์ (3–5)", "Columns (3–5)"), { type: "number", value: String(cols), min: 3, max: 5, step: 1 });
  const wordField = labelledInput(t("จำนวนคำ (3–6)", "Number of words (3–6)"), { type: "number", value: String(wordCount), min: 3, max: 6, step: 1 });
  const speedField = labelledSelect(
    t("ความเร็วเล่นอัตโนมัติ", "Autoplay speed"),
    [
      [1200, t("ช้า", "Slow")],
      [700, t("ปกติ", "Normal")],
      [350, t("เร็ว", "Fast")],
      [180, t("เร็วมาก", "Very fast")],
    ],
    String(speed),
  );
  const hint = element(
    "p",
    "module-side-description setting-range",
    t("กดใช้ค่าเพื่อสุ่มกระดันและชุดคำใหม่", "Press Apply to randomize a new board and word set."),
  );
  const applyButton = actionButton(t("ใช้ค่าและสุ่มใหม่", "Apply and randomize"), applySettings, "button-outline");
  settings.append(rowsField.label, colsField.label, wordField.label, speedField.label, hint, applyButton);

  speedField.input.addEventListener("change", () => {
    speed = Number(speedField.input.value);
    if (autoTimer) {
      stopAuto();
      startAuto();
    }
  });

  function renderTop(snapshot) {
    const total = scenario.totalActions;
    kicker.textContent = snapshot.done
      ? t(`เสร็จสิ้น · ${stepIndex}/${total} ขั้น`, `Done · step ${stepIndex}/${total}`)
      : t(`ขั้น ${stepIndex}/${total} · DFS + Trie`, `Step ${stepIndex}/${total} · DFS + Trie`);
    opTitle.textContent = t(`ค้นหาในกระดาน ${rows}×${cols}`, `Search the ${rows}×${cols} board`);
    progress.replaceChildren();
    if (snapshot.path.length === 0) {
      progress.append(element("span", "trie-char is-done", "—"));
    } else {
      snapshot.path.forEach((cell, index) => {
        const letter = scenario.board[Math.floor(cell / cols)][cell % cols];
        const chip = element("span", "trie-char", letter);
        if (index === snapshot.path.length - 1 && !snapshot.done) chip.classList.add("is-current");
        else if (index < snapshot.path.length - 1) chip.classList.add("is-done");
        progress.append(chip);
      });
    }

    boardPathChips.replaceChildren();
    if (snapshot.path.length === 0) {
      boardPathChips.append(element("span", "trie-path-chip is-root", "—"));
    } else {
      snapshot.path.forEach((cell, index) => {
        const row = Math.floor(cell / cols);
        const column = cell % cols;
        const chip = element(
          "span",
          `trie-path-chip${index === snapshot.path.length - 1 && !snapshot.done ? " is-current" : ""}`,
          `(${row + 1},${column + 1}) ${scenario.board[row][column]}`,
        );
        boardPathChips.append(chip);
      });
    }

    triePathChips.replaceChildren();
    snapshot.triePath.forEach((nodeId, index) => {
      const node = nodeId === 0 ? scenario.trie : findNode(scenario.trie, nodeId);
      const chip = element(
        "span",
        `trie-path-chip${index === snapshot.triePath.length - 1 && !snapshot.done ? " is-current" : ""}`,
        node.isRoot ? "root" : node.char,
      );
      triePathChips.append(chip);
    });

    message.textContent = snapshot.text;
    message.dataset.kind = snapshot.kind === "find" || snapshot.done ? "success" : "";
    stats.replaceChildren(
      statChip(t("ช่อง", "cells"), String(rows * cols)),
      statChip(t("พบ", "found"), `${snapshot.foundWords.length}/${scenario.words.length}`),
      statChip(t("ขั้น", "steps"), `${stepIndex}/${total}`),
      statChip(t("เส้นทาง", "path"), String(snapshot.path.length)),
    );
  }

  function findNode(root, id) {
    if (root.id === id) return root;
    for (const child of root.children.values()) {
      const found = findNode(child, id);
      if (found) return found;
    }
    return null;
  }

  function renderBoard(snapshot) {
    boardGrid.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
    const cells = [];
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < cols; column += 1) {
        const index = row * cols + column;
        const cell = element("div", "ws-cell");
        cell.textContent = scenario.board[row][column];
        const inFound = snapshot.foundWords.some((word) => word.nodes.includes(index));
        const inPath = snapshot.path.includes(index);
        const isCurrent = snapshot.currentCell === index;
        const isDead = snapshot.deadCell === index;
        let className = "ws-cell";
        if (snapshot.done) {
          if (inFound) className += " is-found";
        } else if (isCurrent) {
          className += " is-current";
          if (index === snapshot.path[0]) className += " is-start";
        } else if (inPath) {
          className += " is-path";
          if (index === snapshot.path[0]) className += " is-start";
        } else if (inFound) {
          className += " is-found";
        }
        if (isDead) className += " is-dead";
        cell.className = className;
        cell.setAttribute("role", "gridcell");
        cell.setAttribute("aria-label", t(
          `แถว ${row + 1} คอลัมน์ ${column + 1} ตัว ${scenario.board[row][column]}`,
          `Row ${row + 1}, column ${column + 1}, letter ${scenario.board[row][column]}`,
        ));
        cells.push(cell);
      }
    }
    boardGrid.replaceChildren(...cells);
  }

  function buildTrieLayout(root, phantom) {
    const all = [];
    let leaf = 0;
    const childrenOf = (node) => {
      const kids = [...node.children.values()];
      return phantom && node === phantom.parent ? [...kids, phantom] : kids;
    };
    function walk(node) {
      const kids = childrenOf(node);
      if (kids.length === 0) {
        node.leaf = leaf;
        node.leafCount = 1;
        leaf += 1;
      } else {
        kids.forEach(walk);
        node.leafCount = kids.reduce((sum, kid) => sum + kid.leafCount, 0);
      }
      all.push(node);
    }
    walk(root);
    const assign = (node) => {
      const kids = childrenOf(node);
      if (kids.length === 0) {
        node.x = node.leaf + 0.5;
      } else {
        kids.forEach(assign);
        node.x = (kids[0].x + kids[kids.length - 1].x) / 2;
      }
    };
    assign(root);
    return { all, byId: new Map(all.map((node) => [node.id, node])), totalLeaves: leaf };
  }

  function renderTrie(snapshot) {
    const currentNode = snapshot.currentNodeId === 0 ? scenario.trie : findNode(scenario.trie, snapshot.currentNodeId) || scenario.trie;
    const phantom = snapshot.deadLetter && !snapshot.done
      ? {
          id: `dead-${snapshot.deadLetter}`,
          char: snapshot.deadLetter,
          parent: currentNode,
          children: new Map(),
          isEnd: false,
          word: "",
          wordId: null,
          depth: currentNode.depth + 1,
          isRoot: false,
          missing: true,
        }
      : null;
    const layout = buildTrieLayout(scenario.trie, phantom);
    const width = Math.max(260, trieView.clientWidth - 4);
    const spacing = width / Math.max(1, layout.totalLeaves);
    const nodeSize = Math.max(22, Math.min(44, spacing * 0.72));
    const rowHeight = nodeSize + 24;
    const top = 12;
    const maxDepth = layout.all.reduce((max, node) => Math.max(max, node.depth), 0);
    const viewHeight = top + (maxDepth + 1) * rowHeight + 10;
    trieView.style.height = `${viewHeight}px`;

    layout.all.forEach((node) => {
      node.px = node.x * spacing;
      node.py = top + node.depth * rowHeight;
    });

    edgesSvg.setAttribute("viewBox", `0 0 ${width} ${viewHeight}`);
    edgesSvg.setAttribute("width", String(width));
    edgesSvg.setAttribute("height", String(viewHeight));
    edgesSvg.style.width = `${width}px`;
    edgesSvg.style.height = `${viewHeight}px`;
    edgesSvg.replaceChildren();

    for (const node of layout.all) {
      if (!node.parent) continue;
      const parent = layout.byId.get(node.parent.id);
      if (!parent) continue;
      const startY = parent.isRoot ? parent.py + nodeSize / 2 : parent.py + nodeSize;
      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      const classes = ["trie-edge"];
      if (node.missing) classes.push("is-missing-edge");
      else if (!snapshot.done && snapshot.triePath.includes(node.id) && snapshot.triePath.includes(parent.id)) classes.push("is-path-edge");
      line.setAttribute("class", classes.join(" "));
      line.setAttribute("x1", String(parent.px));
      line.setAttribute("y1", String(startY));
      line.setAttribute("x2", String(node.px));
      line.setAttribute("y2", String(node.py));
      edgesSvg.append(line);
    }

    trieView.replaceChildren(edgesSvg);
    for (const node of layout.all) {
      const chip = element("div", "trie-node");
      chip.textContent = node.isRoot ? "root" : node.char;
      chip.style.left = `${node.px - (node.isRoot ? nodeSize * 1.35 : nodeSize) / 2}px`;
      chip.style.top = `${node.py + (node.isRoot ? (nodeSize - nodeSize * 0.9) / 2 : 0)}px`;
      chip.style.setProperty("--node-size", `${nodeSize}px`);
      let className = "trie-node";
      if (node.isRoot) className += " is-root";
      if (node.missing) {
        className += " is-missing";
      } else {
        if (snapshot.prunedNodeIds.includes(node.id)) className += " is-pruned";
        if (snapshot.foundNodeIds.includes(node.id)) className += " is-found";
        if (!snapshot.done) {
          if (node.id === snapshot.currentNodeId) className += " is-current";
          else if (snapshot.triePath.includes(node.id)) className += " is-path";
        }
        if (node.isEnd && !snapshot.prunedNodeIds.includes(node.id) && !snapshot.foundNodeIds.includes(node.id)) {
          className += " is-end";
        }
      }
      chip.className = className;
      chip.setAttribute("role", "img");
      chip.setAttribute(
        "aria-label",
        node.missing
          ? t(`ตัวอักษร '${node.char}' ที่ trie ไม่มี`, `missing trie character '${node.char}'`)
          : node.isRoot
            ? t("ราก", "root")
            : t(`โหนด '${node.char}'`, `node '${node.char}'`),
      );
      trieView.append(chip);
    }
  }

  function renderData(snapshot) {
    wordChips.replaceChildren(
      ...scenario.words.map((word) => {
        const chip = element("span", "trie-word-chip", word);
        if (snapshot.foundWords.some((item) => item.word === word)) chip.classList.add("is-done");
        if (snapshot.kind === "find" && snapshot.foundWords[snapshot.foundWords.length - 1]?.word === word) {
          chip.classList.add("is-current");
        }
        return chip;
      }),
    );

    statusRows.replaceChildren(
      ...scenario.words.map((word) => {
        const row = element("div", "trie-query-row");
        const badge = element("span", "trie-query-badge", "word");
        const wordLabel = element("span", "trie-query-word", word);
        const status = element("span", "trie-query-status");
        const found = snapshot.foundWords.some((item) => item.word === word);
        const notFound = snapshot.done && snapshot.notFoundWords.includes(word);
        if (found) {
          status.textContent = "✓";
          status.classList.add("is-true");
          row.classList.add("is-done");
        } else if (notFound) {
          status.textContent = "✗";
          status.classList.add("is-false");
          row.classList.add("is-done");
        } else {
          status.textContent = "…";
          status.classList.add("is-pending");
        }
        row.append(badge, wordLabel, status);
        return row;
      }),
    );

    dataMeta.textContent = t(
      `${rows}×${cols} · ${scenario.words.length} คำ · ${scenario.totalActions} ขั้น`,
      `${rows}×${cols} · ${scenario.words.length} words · ${scenario.totalActions} steps`,
    );
  }

  function renderResults(snapshot) {
    const found = snapshot.foundWords;
    const notFound = snapshot.done ? snapshot.notFoundWords : [];
    resultsBlock.replaceChildren(
      element("p", "trie-results-title", t("ผลลัพธ์", "Results")),
      element("p", "trie-data-meta", found.length === 0
        ? t("ยังไม่พบคำใด ๆ", "No words found yet")
        : t(`พบ ${found.length} จาก ${scenario.words.length} คำ`, `Found ${found.length} of ${scenario.words.length} words`)),
      ...found.map((item) => {
        const row = element("div", "trie-result is-true");
        const label = element("span", "", `✓ ${item.word}`);
        const note = element("strong", "", item.nodes.map((cell) => {
          const rowIndex = Math.floor(cell / cols);
          const column = cell % cols;
          return `(${rowIndex + 1},${column + 1}) ${scenario.board[rowIndex][column]}`;
        }).join(" → "));
        row.append(label, note);
        return row;
      }),
    );
    if (snapshot.done) {
      for (const word of notFound) {
        const row = element("div", "trie-result is-false");
        row.append(element("span", "", `✗ ${word}`), element("strong", "", t("ไม่มีเส้นทางที่ใช้ได้", "no valid path")));
        resultsBlock.append(row);
      }
    } else if (scenario.words.length - found.length > 0) {
      const row = element("div", "trie-result");
      row.append(element("span", "", t("กำลังค้นหาคำที่เหลือ...", "Searching for the remaining words...")), element("strong", "", `${scenario.words.length - found.length}`));
      resultsBlock.append(row);
    }
  }

  function renderLog(snapshot) {
    const entries = steps.slice(1, stepIndex + 1).slice(-6).reverse();
    logList.replaceChildren(
      ...entries.map((entry, index) => {
        const originalIndex = steps.indexOf(entry);
        return element("li", "", `${originalIndex}. ${entry.text}`);
      }),
    );
  }

  function renderControls() {
    if (!scenario) return;
    const done = stepIndex >= scenario.totalActions;
    nextButton.disabled = done;
    nextButton.textContent = done ? t("ครบแล้ว", "Done") : t("ขั้นถัดไป", "Next step");
    autoButton.disabled = done;
    autoButton.classList.toggle("is-active", Boolean(autoTimer));
    autoButton.textContent = autoTimer ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
  }

  function render() {
    const snapshot = steps[stepIndex];
    renderTop(snapshot);
    renderBoard(snapshot);
    renderTrie(snapshot);
    renderData(snapshot);
    renderResults(snapshot);
    renderLog(snapshot);
    renderControls();
  }

  function step() {
    if (!scenario || stepIndex >= scenario.totalActions) return;
    stepIndex += 1;
    const snapshot = steps[stepIndex];
    setStatus(shell, snapshot.text);
    if (snapshot.done) {
      stopAuto();
      const found = snapshot.foundWords.length;
      const all = found === scenario.words.length;
      showFeedback(shell, all ? "success" : "info", all
        ? t(`พบครบทุกคำ (${found})`, `Found all ${found} words.`)
        : t(`พบ ${found} จาก ${scenario.words.length} คำ`, `Found ${found} of ${scenario.words.length} words.`));
    }
    render();
  }

  function reset() {
    stopAuto();
    stepIndex = 0;
    clearFeedback(shell);
    setStatus(shell, steps[0].text);
    render();
  }

  function newScenario() {
    stopAuto();
    clearFeedback(shell);
    scenario = generateScenario(rows, cols, wordCount);
    steps = scenario.steps;
    stepIndex = 0;
    setStatus(shell, t(`สุ่มสถานการณ์ใหม่: ${rows}×${cols} · ${wordCount} คำ`, `New scenario: ${rows}×${cols} · ${wordCount} words`));
    render();
  }

  function applySettings() {
    const nextRows = Number(rowsField.input.value);
    const nextCols = Number(colsField.input.value);
    const nextWords = Number(wordField.input.value);
    const validRows = Number.isInteger(nextRows) && nextRows >= 3 && nextRows <= 5;
    const validCols = Number.isInteger(nextCols) && nextCols >= 3 && nextCols <= 5;
    const validWords = Number.isInteger(nextWords) && nextWords >= 3 && nextWords <= 6;
    rowsField.input.setCustomValidity(validRows ? "" : t("ใส่จำนวนแถว 3–5", "Enter 3–5 rows."));
    colsField.input.setCustomValidity(validCols ? "" : t("ใส่จำนวนคอลัมน์ 3–5", "Enter 3–5 columns."));
    wordField.input.setCustomValidity(validWords ? "" : t("ใส่จำนวนคำ 3–6", "Enter 3–6 words."));
    if (!rowsField.input.reportValidity() || !colsField.input.reportValidity() || !wordField.input.reportValidity()) return;
    rows = nextRows;
    cols = nextCols;
    wordCount = nextWords;
    speed = Number(speedField.input.value);
    newScenario();
  }

  function startAuto() {
    if (!scenario || stepIndex >= scenario.totalActions) return;
    stopAuto();
    autoTimer = setInterval(() => {
      if (stepIndex >= scenario.totalActions) {
        stopAuto();
        return;
      }
      step();
    }, speed);
    renderControls();
  }

  function stopAuto() {
    if (autoTimer) clearInterval(autoTimer);
    autoTimer = null;
    renderControls();
  }

  function toggleAuto() {
    if (autoTimer) stopAuto();
    else startAuto();
  }

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(render, 120);
  });

  newScenario();
}