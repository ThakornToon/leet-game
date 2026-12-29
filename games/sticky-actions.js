const TOP_STICKY = new Set([
  122, 123, 188, 198, 213, 230, 289, 303, 304, 310, 329, 337, 399, 460,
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
    const syncPosition = () => {
      main.style.setProperty("--fixed-bar-height", `${actions.offsetHeight}px`);
      if (window.innerWidth > 760) {
        const rect = main.getBoundingClientRect();
        actions.style.setProperty("--fixed-bar-left", `${Math.max(12, Math.round(rect.left))}px`);
        actions.style.setProperty("--fixed-bar-width", `${Math.max(280, Math.round(rect.width))}px`);
        actions.style.setProperty("--fixed-bar-transform", "none");
      } else {
        actions.style.removeProperty("--fixed-bar-left");
        actions.style.removeProperty("--fixed-bar-width");
        actions.style.removeProperty("--fixed-bar-transform");
      }
    };
    syncPosition();
    if ("ResizeObserver" in window) {
      const ro = new ResizeObserver(syncPosition);
      ro.observe(actions);
      ro.observe(main);
    }
    window.addEventListener("resize", syncPosition, { passive: true });
    window.addEventListener("scroll", syncPosition, { passive: true });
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
