import { useRef } from "react";

const TAP_SLOP_PX = 8;
const KEY_STEP = 0.2;
const KEYS = { ArrowLeft: ["x", -KEY_STEP], ArrowRight: ["x", KEY_STEP], ArrowUp: ["y", -KEY_STEP], ArrowDown: ["y", KEY_STEP] };
const clamp = (value) => Math.min(1, Math.max(0, value));

// Needs these classes: --l, --r, --t and --b are the free margins on each side
// (they may change, the element moves along and never covers what is there).
export const FREE_POSITION =
  "left-[calc(var(--l)+var(--x)*(100%-var(--l)-var(--r)))] top-[calc(var(--t)+var(--y)*(100%-var(--t)-var(--b)))] [translate:calc(var(--x)*-100%)_calc(var(--y)*-100%)] touch-none select-none";

// Something small that can be dragged anywhere and stays where it is dropped.
// position: { x, y } from 0 (left, top) to 1 (right, bottom) of the free room,
// so it also fits after the phone is turned or the window resized. A tap still
// works as a click; the arrow keys move it too.
export const useFreePosition = (position, onPosition) => {
  const element = useRef(null);
  const drag = useRef(null);

  const place = ({ x, y }) => {
    element.current.style.setProperty("--x", x);
    element.current.style.setProperty("--y", y);
  };
  const drop = () => {
    const { style } = element.current;
    const at = element.current.getBoundingClientRect();
    style.transform = "";
    // Where it would be at both ends says what part of the way this is,
    // whatever the margins are.
    place({ x: 0, y: 0 });
    const start = element.current.getBoundingClientRect();
    place({ x: 1, y: 1 });
    const end = element.current.getBoundingClientRect();
    const part = (value, from, to) => (to > from ? clamp((value - from) / (to - from)) : 0);
    const next = { x: part(at.left, start.left, end.left), y: part(at.top, start.top, end.top) };
    place(next);
    const to = element.current.getBoundingClientRect();
    style.transition = "";
    onPosition(next);
    // Dropped past the edge: it slides back in.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    element.current.animate([{ transform: `translate(${at.left - to.left}px, ${at.top - to.top}px)` }, { transform: "none" }], { duration: 220, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
  };

  return {
    ref: element,
    style: { "--x": position.x, "--y": position.y },
    onPointerDown: (event) => {
      if (event.button > 0 || !event.isPrimary) return;
      drag.current = { x: event.clientX, y: event.clientY, moved: false };
      // A quick mouse leaves the element at once. The target itself, so that a
      // click still goes to the button that was pressed.
      event.target.setPointerCapture(event.pointerId);
    },
    onPointerMove: (event) => {
      const start = drag.current;
      if (!start || start.dropped) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (!start.moved) {
        if (Math.hypot(dx, dy) < TAP_SLOP_PX) return;
        start.moved = true;
        element.current.style.transition = "none";
      }
      element.current.style.transform = `translate(${dx}px, ${dy}px)`;
    },
    onPointerUp: () => {
      if (drag.current?.moved) {
        drag.current.dropped = true;
        drop();
      } else drag.current = null;
    },
    onPointerCancel: () => {
      if (drag.current?.moved && !drag.current.dropped) drop();
      drag.current = null;
    },
    // The click that follows a drag isn't a tap.
    onClickCapture: (event) => {
      const moved = drag.current?.moved;
      drag.current = null;
      if (!moved) return;
      event.preventDefault();
      event.stopPropagation();
    },
    onKeyDown: (event) => {
      const [axis, step] = KEYS[event.key] ?? [];
      if (!axis) return;
      event.preventDefault();
      onPosition({ ...position, [axis]: clamp(position[axis] + step) });
    },
  };
};

// Where a small call starts: under the top bar on a phone (the keyboard and the
// composer are at the bottom), in the lower corner on wider screens.
export const miniStart = () => ({ x: 1, y: window.matchMedia("(max-width: 639px)").matches ? 0 : 1 });
