import { useEffect } from "react";
import { getNotificationPrefs } from "../lib/notifications.js";

// The sounds of a call, made with Web Audio (no sound files).
// - "incoming": OpenChat's own ringtone, a short plucked tune, and vibration.
// - "outgoing": the ring you hear while theirs rings, as Indian phones sound
//   (400 Hz, two short bursts, a pause).
// Each note: [start in s, frequency, length].
const TUNES = {
  incoming: {
    every: 3200,
    volume: 0.16,
    type: "triangle",
    notes: [
      [0, 587.33, 0.5],
      [0.16, 739.99, 0.5],
      [0.32, 880, 0.6],
      [0.64, 1174.66, 0.9],
      [1.12, 880, 0.5],
      [1.28, 987.77, 1],
    ],
  },
  outgoing: {
    every: 3000,
    volume: 0.05,
    type: "sine",
    steady: true,
    notes: [
      [0, 400, 0.4],
      [0.6, 400, 0.4],
    ],
  },
};
const VIBRATION = [400, 200, 400, 1400];

const playTune = (context, { notes, volume, type, steady }) => {
  const now = context.currentTime + 0.02;
  for (const [start, frequency, length] of notes) {
    const tone = context.createOscillator();
    const gain = context.createGain();
    tone.type = type;
    tone.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, now + start);
    gain.gain.exponentialRampToValueAtTime(volume, now + start + 0.015);
    if (steady) gain.gain.setValueAtTime(volume, now + start + length - 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + start + length);
    tone.connect(gain).connect(context.destination);
    tone.start(now + start);
    tone.stop(now + start + length + 0.05);
  }
};

// Rings as long as `kind` is "incoming" or "outgoing"; null: silence. The
// ringtone follows "Sound" in Settings; browsers stay silent until the page was
// touched once.
export const useRinging = (kind) => {
  useEffect(() => {
    if (!kind) return;
    const tune = TUNES[kind];
    const isIncoming = kind === "incoming";
    const vibrate = () => isIncoming && navigator.vibrate?.(VIBRATION);
    let context = null;
    if (!isIncoming || getNotificationPrefs().sound) {
      try {
        context = new (window.AudioContext ?? window.webkitAudioContext)();
        context.resume().catch(() => {});
      } catch {
        // No sound here; the call is still shown.
      }
    }
    const ring = () => {
      if (context?.state === "running") playTune(context, tune);
      vibrate();
    };
    // The first ring waits a moment for the sound to be allowed.
    const first = setTimeout(ring, 150);
    const timer = setInterval(ring, tune.every);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      if (isIncoming) navigator.vibrate?.(0);
      context?.close().catch(() => {});
    };
  }, [kind]);
};
