import { useEffect, useEffectEvent, useRef } from "react";

// On a phone a call fills the screen, and Back means "let me see the app", not
// "leave the page under it" (which could close the app, and the call with it).
// While the call is large there is one more history entry with the same
// address: Back takes it away and the call becomes small.
export const useBackToMinimise = (isLarge, onMinimise) => {
  const open = useRef(false);
  const minimise = useEffectEvent(onMinimise);
  useEffect(() => {
    if (!isLarge || !window.matchMedia("(max-width: 639px)").matches) return;
    open.current = true;
    if (!history.state?.largeCall) history.pushState({ ...history.state, largeCall: true }, "");
    const onPop = () => {
      if (!history.state?.largeCall) minimise();
    };
    window.addEventListener("popstate", onPop);
    return () => {
      open.current = false;
      window.removeEventListener("popstate", onPop);
      // Made small (or over) some other way: the extra entry goes too. Later,
      // so that nothing happens if the call is large again at once.
      setTimeout(() => {
        if (!open.current && history.state?.largeCall) history.back();
      });
    };
  }, [isLarge]);
};
