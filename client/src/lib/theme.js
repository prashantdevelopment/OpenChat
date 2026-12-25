import { useSyncExternalStore } from "react";

// How OpenChat looks on this device: light or dark ("system" follows the
// device), the colour theme and the chat wallpaper. Kept in localStorage; the
// inline script in index.html applies all three before the first paint, so
// keep the keys and attributes in step with it.
const KEYS = { mode: "openchat-theme", colour: "openchat-colour", wallpaper: "openchat-wallpaper" };
const DEFAULTS = { mode: "system", colour: "teal", wallpaper: "plain" };

// The colour themes (index.css, [data-theme]). swatch: the picker's preview.
export const COLOURS = [
  { value: "teal", label: "Teal", swatch: "#0F766E" },
  { value: "neem", label: "Neem", swatch: "#0F7B4F" },
  { value: "jamun", label: "Jamun", swatch: "#6B3F7A" },
  { value: "graphite", label: "Graphite", swatch: "#2B2F2E" },
];
const ALLOWED = { mode: ["light", "dark", "system"], colour: COLOURS.map(({ value }) => value), wallpaper: ["plain", "kolam"] };

const readStored = (setting) => {
  try {
    const saved = localStorage.getItem(KEYS[setting]);
    return ALLOWED[setting].includes(saved) ? saved : DEFAULTS[setting];
  } catch {
    return DEFAULTS[setting]; // storage can be blocked (some private windows)
  }
};
// The default is not stored.
const store = (setting, value) => {
  try {
    if (value === DEFAULTS[setting]) localStorage.removeItem(KEYS[setting]);
    else localStorage.setItem(KEYS[setting], value);
  } catch {
    // Not remembered, but the look still changes.
  }
};

const deviceDark = () => window.matchMedia("(prefers-color-scheme: dark)");
const withDark = (look) => ({ ...look, isDark: look.mode === "system" ? deviceDark().matches : look.mode === "dark" });

// { mode, colour, wallpaper, isDark }, shared by everything that shows or
// changes it (Settings, the light/dark button).
let look = null;
const getLook = () => (look ??= withDark({ mode: readStored("mode"), colour: readStored("colour"), wallpaper: readStored("wallpaper") }));
const listeners = new Set();

// The phone's status bar takes the colour of the page.
const syncStatusBar = () => {
  const colour = getComputedStyle(document.documentElement).getPropertyValue("--background").trim();
  if (colour) document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => meta.setAttribute("content", colour));
};

const applyLook = () => {
  const { colour, wallpaper, isDark } = getLook();
  const root = document.documentElement;
  root.classList.toggle("dark", isDark);
  if (colour === DEFAULTS.colour) delete root.dataset.theme;
  else root.dataset.theme = colour;
  if (wallpaper === DEFAULTS.wallpaper) delete root.dataset.wallpaper;
  else root.dataset.wallpaper = wallpaper;
  syncStatusBar();
};

// Changes one or more of mode, colour and wallpaper, and remembers them.
export const setLook = (changes) => {
  look = withDark({ ...getLook(), ...changes });
  Object.entries(changes).forEach(([setting, value]) => store(setting, value));
  applyLook();
  listeners.forEach((listener) => listener());
};

// Called once at the start (main.jsx). The device can turn dark in the
// evening while OpenChat is open: "system" follows it.
export const startLook = () => {
  applyLook();
  deviceDark().addEventListener("change", () => setLook({}));
};

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const useLook = () => useSyncExternalStore(subscribe, getLook);
