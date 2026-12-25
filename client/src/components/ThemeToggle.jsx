import { MoonIcon, SunIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { setLook, useLook } from "../lib/theme.js";

// Switches between the light and dark look. More choices (colour, wallpaper,
// match device) are in Settings.
const ThemeToggle = ({ className }) => {
  const { isDark } = useLook();
  return (
    <Button variant="ghost" size="icon-xl" className={className} onClick={() => setLook({ mode: isDark ? "light" : "dark" })} aria-label="Dark theme" aria-pressed={isDark}>
      {isDark ? <SunIcon aria-hidden="true" /> : <MoonIcon aria-hidden="true" />}
    </Button>
  );
};

export default ThemeToggle;
