import { useEffect } from "react";

// Plays a MediaStream in an <audio> or <video> (srcObject can't be set as an
// attribute), and goes on playing after the phone paused it in the background.
export const useStream = (ref, stream) => {
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    element.srcObject = stream ?? null;
    const play = () => {
      if (stream && document.visibilityState === "visible" && element.paused) element.play?.().catch(() => {});
    };
    play();
    document.addEventListener("visibilitychange", play);
    return () => document.removeEventListener("visibilitychange", play);
  }, [ref, stream]);
};
