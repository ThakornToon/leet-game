const TOP_STICKY = new Set([
  122, 123, 150, 188, 198, 213, 224, 230, 289, 303, 304, 310, 329, 337, 399, 460,
  463, 542, 733, 874, 1091, 1575, 1706, 1727, 1765, 1770, 2029, 2075, 2267, 2596, 2770, 3418, 3573, 3652,
]);

// Games with an input use a fixed bottom bar so a top bar never covers the
// input when the user scrolls to it.
const BOTTOM_FIXED = new Set([295, 297, 300, 309, 322, 355, 378, 1871]);

export function applyStickyActionBar(host, problemNumber) {
  const main = host.querySelector(".game-panel");
  const board = host.querySelector(".module-board");
  const actions = host.querySelector(".game-actions");
  if (
    !main ||
    !board ||
    !actions ||
    actions.children.length === 0 ||
    actions.dataset.stickyApplied === "true"
  ) {
    return;
  }

  actions.dataset.stickyApplied = "true";

  const hasBoardInput = Boolean(board.querySelector("input, textarea, select"));
  if (BOTTOM_FIXED.has(problemNumber) || (!TOP_STICKY.has(problemNumber) && hasBoardInput)) {
    actions.classList.add("game-actions--sticky-bottom-fixed");
    main.classList.add("has-fixed-bottom-actions");
    let rafId = null;
    let lastHeight = -1;
    let lastLeft = null;
    let lastWidth = null;
    let lastDesktop = null;
    let ro = null;

    const cleanup = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      ro?.disconnect();
      window.removeEventListener("resize", scheduleSync);
      window.removeEventListener("scroll", scheduleSync);
    };

    const syncPosition = () => {
      rafId = null;
      if (!actions.isConnected || !main.isConnected) {
        cleanup();
        return;
      }
      const height = actions.offsetHeight;
      if (height !== lastHeight) {
        lastHeight = height;
        main.style.setProperty("--fixed-bar-height", `${height}px`);
      }
      const isDesktop = window.innerWidth > 760;
      if (isDesktop) {
        const rect = main.getBoundingClientRect();
        const left = Math.max(12, Math.round(rect.left));
        const width = Math.max(280, Math.round(rect.width));
        if (left !== lastLeft) {
          lastLeft = left;
          actions.style.setProperty("--fixed-bar-left", `${left}px`);
        }
        if (width !== lastWidth) {
          lastWidth = width;
          actions.style.setProperty("--fixed-bar-width", `${width}px`);
        }
        if (lastDesktop !== true) {
          lastDesktop = true;
          actions.style.setProperty("--fixed-bar-transform", "none");
        }
      } else if (lastDesktop !== false) {
        lastDesktop = false;
        lastLeft = null;
        lastWidth = null;
        actions.style.removeProperty("--fixed-bar-left");
        actions.style.removeProperty("--fixed-bar-width");
        actions.style.removeProperty("--fixed-bar-transform");
      }
    };

    const scheduleSync = () => {
      if (rafId === null) rafId = requestAnimationFrame(syncPosition);
    };

    syncPosition();
    if ("ResizeObserver" in window) {
      ro = new ResizeObserver(scheduleSync);
      ro.observe(actions);
      ro.observe(main);
    }
    window.addEventListener("resize", scheduleSync, { passive: true });
    window.addEventListener("scroll", scheduleSync, { passive: true });
    return;
  }

  if (TOP_STICKY.has(problemNumber)) {
    actions.classList.add("game-actions--sticky-top");
    // Keep the bar inside the panel above the board, matching the previous
    // walkthroughs: the panel is the sticky containing block.
    board.before(actions);
    return;
  }

  board.before(actions);
  actions.classList.add("game-actions--sticky-top");
}
