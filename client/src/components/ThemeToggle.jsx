import { useState } from "react";
import { MoonIcon, SunIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { applyThemeChoice } from "../lib/theme.js";

// Switches between the light (default) and dark look. More choices (colour,
// wallpaper) are in Settings.
const ThemeToggle = ({ className }) => {
  const [isDark, setIsDark] = useState(() => document.documentElement.classList.contains("dark"));

  const toggle = () => setIsDark(applyThemeChoice(isDark ? "light" : "dark"));

  return (
    <Button variant="ghost" size="icon-xl" className={className} onClick={toggle} aria-label="Dark theme" aria-pressed={isDark}>
      {isDark ? <SunIcon aria-hidden="true" /> : <MoonIcon aria-hidden="true" />}
    </Button>
  );
};

export default ThemeToggle;
