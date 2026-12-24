import { useEffect } from "react";

// Keeps the phone's screen on while `active` (a call): a locked phone stops the
// camera and, on iPhones, the microphone. The browser drops it whenever the app
// goes to the background, so it is asked for again on coming back.
export const useWakeLock = (active) => {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let lock = null;
    let done = false;
    const request = async () => {
      if (document.visibilityState !== "visible" || (lock && !lock.released)) return;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (done) next.release();
        else lock = next;
      } catch {
        // Low battery mode, for example: the screen may turn off.
      }
    };
    request();
    document.addEventListener("visibilitychange", request);
    return () => {
      done = true;
      document.removeEventListener("visibilitychange", request);
      lock?.release().catch(() => {});
    };
  }, [active]);
};
