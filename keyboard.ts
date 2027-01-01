// Михаил 01.01.2027: «нажимаю на кнопки … клавиатура, чтобы не сворачивалась».
// A tap on a button under the composer takes focus off the editor: iOS drops
// the keyboard and bb folds the button row with it, so the tap shows no result
// and some buttons (the pstack guide) lose it. Keeping the editor focused fixes
// both. bb's own menus hide the keyboard on purpose to make room for the sheet;
// once such a menu closes, the editor gets its focus back.
const EDITOR = ".ProseMirror";
const TICK_MS = 100;
// A menu that never opened (a disabled trigger, a plain toggle) is dropped.
const OPENS_WITHIN_TICKS = 10;
// "+" can close its menu and open a plugin's sheet a moment later.
const SETTLED_TICKS = 2;

const composerOf = (el: Element) =>
  el.closest("[data-scroll-footer]") ?? el.closest("[data-promptbox-shell]");

const overlayOpen = () =>
  [...document.querySelectorAll('[role="dialog"], [role="menu"]')].some(
    (el) =>
      !el.closest('[inert], [aria-hidden="true"], [hidden], [data-state="closed"]') &&
      el.getClientRects().length > 0,
  );

export function keepKeyboard(signal: AbortSignal) {
  const touch = window.matchMedia("(pointer: coarse)");
  let timer: number | undefined;
  const stop = () => {
    window.clearInterval(timer);
    timer = undefined;
  };

  const returnFocusAfter = (trigger: Element, editor: HTMLElement) => {
    stop();
    const path = location.pathname;
    let opened = false;
    let ticks = 0;
    timer = window.setInterval(() => {
      // Another thread, or the composer was replaced: nothing to return to.
      if (location.pathname !== path || !editor.isConnected) return stop();
      if (trigger.getAttribute("aria-expanded") === "true" || overlayOpen()) {
        opened = true;
        ticks = 0;
        return;
      }
      ticks += 1;
      if (!opened) {
        if (ticks >= OPENS_WITHIN_TICKS) stop();
        return;
      }
      if (ticks < SETTLED_TICKS) return;
      stop();
      // The person is already typing somewhere else.
      if (document.activeElement?.matches("input, textarea, select, [contenteditable='true']")) return;
      editor.focus({ preventScroll: true });
    }, TICK_MS);
  };

  const onMouseDown = (e: MouseEvent) => {
    if (!touch.matches || !(e.target instanceof Element)) return;
    const editor = document.activeElement?.closest<HTMLElement>(EDITOR);
    const button = e.target.closest("button, [role='button']");
    // Sending keeps whatever bb does with the keyboard.
    if (!editor || !button || button.matches("[type='submit']")) return;
    if (!composerOf(editor)?.contains(button)) return;
    e.preventDefault();
    if (button.matches("[aria-haspopup][aria-expanded]")) returnFocusAfter(button, editor);
  };

  document.addEventListener("mousedown", onMouseDown, { capture: true, signal });
  signal.addEventListener("abort", stop);
}
