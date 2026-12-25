import { Choices, ColourChoices, RING } from "../components/Choices.jsx";
import { InfoSection } from "../components/InfoParts.jsx";
import { setLook, useLook } from "../lib/theme.js";
import { cn } from "@/lib/utils";

const MODES = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "Match device" },
];
const WALLPAPERS = [
  { value: "plain", label: "Plain" },
  { value: "kolam", label: "Kolam" },
];

// A small chat in the chosen look, so the choices below can be judged here.
const Preview = () => (
  <div aria-hidden="true" className="kolam flex flex-col gap-1.5 overflow-hidden rounded-3xl border border-border p-4 select-none">
    <span className="self-start rounded-[1.25rem] rounded-bl-md bg-bubble px-4 py-2">Reached home?</span>
    <span className="self-end rounded-[1.25rem] rounded-br-md bg-bubble-own px-4 py-2 text-bubble-own-foreground">Just now. The hills are green 🌿</span>
    <span className="mt-1 self-start rounded-[1.25rem] rounded-bl-md bg-bubble px-4 py-2">Send photos!</span>
  </div>
);

// A phone screen in light or dark colours, whatever the page looks like now.
const Screen = ({ dark, className }) => (
  <span className={cn("flex flex-col gap-1.5 p-3", dark ? "bg-[#0B0E0D]" : "bg-white", className)}>
    <span className={cn("h-2.5 w-3/5 rounded-full", dark ? "bg-[#2A3230]" : "bg-[#DDE5E2]")} />
    <span className="h-2.5 w-3/5 self-end rounded-full bg-bubble-own" />
    <span className={cn("h-2.5 w-2/5 rounded-full", dark ? "bg-[#2A3230]" : "bg-[#DDE5E2]")} />
  </span>
);

const AppearanceSettings = () => {
  const { mode, wallpaper } = useLook();
  return (
    <>
      <Preview />

      <div className="pt-3">
        <InfoSection title="Light or dark">
          <Choices legend="Light or dark" name="mode" options={MODES} value={mode} onChoose={(value) => setLook({ mode: value })} className="mt-3 grid-cols-3">
            {({ value }) => (
              <span className={cn("flex overflow-hidden rounded-2xl border border-border", RING)}>
                {value === "system" ? (
                  <>
                    <Screen className="w-1/2 pr-1.5" />
                    <Screen dark className="w-1/2 pl-1.5" />
                  </>
                ) : (
                  <Screen dark={value === "dark"} className="w-full" />
                )}
              </span>
            )}
          </Choices>
        </InfoSection>

        <InfoSection title="Colour">
          <ColourChoices className="mt-3" />
        </InfoSection>

        <InfoSection title="Chat wallpaper">
          <Choices legend="Chat wallpaper" name="wallpaper" options={WALLPAPERS} value={wallpaper} onChoose={(value) => setLook({ wallpaper: value })} className="mt-3 grid-cols-2">
            {({ value }) => (
              <span className={cn("relative block h-24 overflow-hidden rounded-2xl border border-border bg-canvas", RING)}>
                {value === "kolam" ? <span className="kolam-lines" /> : null}
              </span>
            )}
          </Choices>
        </InfoSection>
      </div>
      <p className="pt-2 text-sm text-muted-foreground">For this device only.</p>
    </>
  );
};

export default AppearanceSettings;
