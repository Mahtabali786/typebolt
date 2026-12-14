/**
 * Runs a theme change with every CSS transition off until the new colours have been drawn.
 * Without it the page switched in pieces: plain text and backgrounds at once, while buttons
 * and other controls with colour transitions faded over a few hundred milliseconds (passing
 * through unreadable mixes on the way), which looked like a glitch.
 */
export function switchThemeInstantly(change: () => void): void {
  const root = document.documentElement;
  if (root.hasAttribute("data-theme-switching")) {
    change();
    return;
  }
  root.setAttribute("data-theme-switching", "");
  change();
  // Make the browser take the new colours while transitions are off, then let them back in
  // after the next frame has been drawn.
  getComputedStyle(root).getPropertyValue("color");
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      root.removeAttribute("data-theme-switching");
    });
  });
}
