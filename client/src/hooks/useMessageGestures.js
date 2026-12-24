import { useRef } from "react";

const LONG_PRESS_MS = 420;
const SLOP_PX = 10; // a finger that moves less than this is still
const DOUBLE_TAP_MS = 280;
const SWIPE_PX = 56; // this far to the right = reply
const MAX_SWIPE_PX = 76;

// Touch gestures on a message, like the big chat apps: a long press opens its
// menu, a swipe to the right answers it, a double tap is a ❤️. With a mouse: a
// right-click opens the menu (unless text is selected, then the browser's own
// menu copies it). Returns the handlers for the message's row, whose first child
// moves with the swipe. Leave one out to turn it off.
export const useMessageGestures = ({ onMenu, onReply, onDoubleTap }) => {
  const state = useRef({});

  // Not for events from its menu, dialog or full-screen photo (portals), which
  // reach here too through React.
  const isInside = (event) => event.currentTarget.contains(event.target);
  const moveTo = (x, animate = false) => {
    const { element } = state.current;
    if (!element) return;
    element.style.transition = animate ? "translate 200ms var(--ease-out-soft)" : "none";
    element.style.translate = x ? `${x}px 0` : "";
    element.style.setProperty("--swipe", String(Math.min(1, x / SWIPE_PX)));
  };
  const end = () => {
    clearTimeout(state.current.timer);
    if (state.current.swipe) moveTo(0, true);
    state.current.start = null;
  };

  return {
    onPointerDown: (event) => {
      state.current.handled = false;
      if (event.pointerType !== "touch" || !isInside(event)) return;
      state.current.start = { x: event.clientX, y: event.clientY };
      state.current.swipe = 0;
      state.current.element = event.currentTarget.firstElementChild;
      clearTimeout(state.current.timer);
      state.current.timer = setTimeout(() => {
        state.current.handled = true;
        state.current.start = null;
        navigator.vibrate?.(12);
        onMenu?.();
      }, LONG_PRESS_MS);
    },
    onPointerMove: (event) => {
      const { start, swipe } = state.current;
      if (!start) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (Math.hypot(dx, dy) > SLOP_PX) clearTimeout(state.current.timer);
      if (!onReply || (!swipe && (dx < SLOP_PX || Math.abs(dy) > dx))) return;
      const next = Math.min(MAX_SWIPE_PX, Math.max(0, dx - SLOP_PX));
      if (swipe < SWIPE_PX && next >= SWIPE_PX) navigator.vibrate?.(8);
      state.current.swipe = next || 0.1;
      state.current.handled = true;
      moveTo(next);
    },
    onPointerUp: (event) => {
      const { start, swipe, handled, lastTap = 0 } = state.current;
      if (start && swipe >= SWIPE_PX) onReply();
      else if (start && !handled && isInside(event) && !event.target.closest("a, button, input")) {
        const now = event.timeStamp;
        if (now - lastTap < DOUBLE_TAP_MS) {
          onDoubleTap?.();
          state.current.lastTap = 0;
        } else state.current.lastTap = now;
      }
      end();
    },
    onPointerCancel: end, // the browser took over: the list scrolls
    // The finger lifts after a gesture: no tap from it (it would close the menu
    // that just opened, or open the photo under it).
    onTouchEnd: (event) => {
      if (state.current.handled && isInside(event) && event.cancelable) event.preventDefault();
    },
    onClickCapture: (event) => {
      if (!state.current.handled || !isInside(event)) return;
      state.current.handled = false;
      event.preventDefault();
      event.stopPropagation();
    },
    onContextMenu: (event) => {
      if (!isInside(event) || !onMenu || window.getSelection()?.toString()) return;
      event.preventDefault();
      if (!state.current.handled) onMenu();
    },
  };
};
