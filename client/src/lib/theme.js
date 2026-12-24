// How OpenChat looks on this device: light or dark ("system" follows the
// device), the colour theme and the chat wallpaper. Kept in localStorage; the
// inline script in index.html applies all three before the first paint, so
// keep the keys and attributes in step with it.
const MODE_KEY = "openchat-theme";
const COLOUR_KEY = "openchat-colour";
const WALLPAPER_KEY = "openchat-wallpaper";

// The colour themes (index.css, [data-theme]). swatch: the picker's preview,
// the theme's main colour and the tint around the panels.
export const COLOURS = [
  { value: "teal", label: "Teal", swatch: ["#0F766E", "#E3ECE9"] },
  { value: "neem", label: "Neem", swatch: ["#0F7B4F", "#E4EEE7"] },
  { value: "chai", label: "Chai", swatch: ["#8C4A22", "#EFE7E0"] },
  { value: "graphite", label: "Graphite", swatch: ["#2B2F2E", "#E8EAEA"] },
];

const read = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // storage can be blocked (some private windows)
  }
};
// value null = the default: nothing stored.
const write = (key, value) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Not remembered, but the look still changes.
  }
};

// The phone's status bar takes the colour of the page.
export const syncStatusBar = () => {
  const colour = getComputedStyle(document.documentElement).getPropertyValue("--background").trim();
  if (colour) document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => meta.setAttribute("content", colour));
};

export const getThemeChoice = () => {
  const saved = read(MODE_KEY);
  return saved === "light" || saved === "dark" ? saved : "system";
};

// The "dark" class on <html> swaps every colour. Returns whether the page is
// now dark.
export const applyThemeChoice = (choice) => {
  const isDark = choice === "system" ? window.matchMedia("(prefers-color-scheme: dark)").matches : choice === "dark";
  document.documentElement.classList.toggle("dark", isDark);
  write(MODE_KEY, choice === "system" ? null : choice);
  syncStatusBar();
  return isDark;
};

export const getColour = () => (COLOURS.some(({ value }) => value === read(COLOUR_KEY)) ? read(COLOUR_KEY) : "teal");
export const applyColour = (value) => {
  if (value === "teal") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = value;
  write(COLOUR_KEY, value === "teal" ? null : value);
  syncStatusBar();
};

// "plain" (default) or "kolam".
export const getWallpaper = () => (read(WALLPAPER_KEY) === "kolam" ? "kolam" : "plain");
export const applyWallpaper = (value) => {
  if (value === "kolam") document.documentElement.dataset.wallpaper = "kolam";
  else delete document.documentElement.dataset.wallpaper;
  write(WALLPAPER_KEY, value === "kolam" ? "kolam" : null);
};
