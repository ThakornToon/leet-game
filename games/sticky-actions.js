const TOP_STICKY = new Set([
  122, 123, 188, 198, 213, 230, 289, 303, 304, 310, 329, 337, 399, 460,
  463, 542, 733, 874, 1091, 1706,
]);

// Games with an input use a fixed bottom bar so a top bar never covers the
// input when the user scrolls to it.
const BOTTOM_FIXED = new Set([295, 297, 300, 309, 322, 355, 378, 739]);

export function applyStickyActionBar(host, problemNumber) {
  if (!TOP_STICKY.has(problemNumber) && !BOTTOM_FIXED.has(problemNumber)) return;

  const main = host.querySelector(".game-panel");
  const board = host.querySelector(".module-board");
  const actions = host.querySelector(".game-actions");
  if (!main || !board || !actions || actions.dataset.stickyApplied === "true") return;

  actions.dataset.stickyApplied = "true";

  if (BOTTOM_FIXED.has(problemNumber)) {
    actions.classList.add("game-actions--sticky-bottom-fixed");
    main.classList.add("has-fixed-bottom-actions");
    const syncHeight = () => {
      main.style.setProperty("--fixed-bar-height", `${actions.offsetHeight}px`);
    };
    syncHeight();
    if ("ResizeObserver" in window) {
      new ResizeObserver(syncHeight).observe(actions);
    } else {
      window.addEventListener("resize", syncHeight, { passive: true });
    }
    return;
  }

  board.before(actions);
  actions.classList.add("game-actions--sticky-top");
}