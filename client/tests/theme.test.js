import { beforeEach, describe, expect, it, vi } from "vitest";

// A page just big enough for lib/theme.js: <html>, localStorage and a device
// that can turn dark.
let root, saved, device, setLook, startLook;
const open = async (stored = {}, dark = false) => {
  vi.resetModules();
  const classes = new Set();
  root = { dataset: {}, classList: { toggle: (name, on) => (on ? classes.add(name) : classes.delete(name)), contains: (name) => classes.has(name) } };
  saved = new Map(Object.entries(stored));
  device = { matches: dark, addEventListener: (_event, listener) => (device.change = listener) };
  vi.stubGlobal("document", { documentElement: root, querySelectorAll: () => [] });
  vi.stubGlobal("getComputedStyle", () => ({ getPropertyValue: () => "#FFFFFF" }));
  vi.stubGlobal("window", { matchMedia: () => device });
  vi.stubGlobal("localStorage", { getItem: (key) => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value), removeItem: (key) => saved.delete(key) });
  ({ setLook, startLook } = await import("../src/lib/theme.js"));
  startLook();
};

describe("the look of OpenChat", () => {
  beforeEach(() => open());

  it("starts teal, plain and like the device", () => {
    expect(root.classList.contains("dark")).toBe(false);
    expect(root.dataset).toEqual({});
  });

  it("applies and remembers a choice, and forgets it when it is the default again", () => {
    setLook({ mode: "dark", colour: "jamun", wallpaper: "kolam" });
    expect(root.classList.contains("dark")).toBe(true);
    expect(root.dataset).toEqual({ theme: "jamun", wallpaper: "kolam" });
    expect(Object.fromEntries(saved)).toEqual({ "openchat-theme": "dark", "openchat-colour": "jamun", "openchat-wallpaper": "kolam" });
    setLook({ mode: "system", colour: "teal", wallpaper: "plain" });
    expect(root.dataset).toEqual({});
    expect(saved.size).toBe(0);
  });

  it("falls back to teal for a colour that no longer exists", async () => {
    await open({ "openchat-colour": "chai" });
    expect(root.dataset).toEqual({});
  });

  it("follows the device when it turns dark, unless light was chosen", () => {
    device.matches = true;
    device.change();
    expect(root.classList.contains("dark")).toBe(true);
    setLook({ mode: "light" });
    device.change();
    expect(root.classList.contains("dark")).toBe(false);
  });
});
