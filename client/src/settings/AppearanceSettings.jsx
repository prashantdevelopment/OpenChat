import { CheckIcon } from "lucide-react";
import { InfoSection } from "../components/InfoParts.jsx";
import { COLOURS, setLook, useLook } from "../lib/theme.js";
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

// Choices as pictures with their name below: real radio buttons, so the arrow
// keys move between them.
const Choices = ({ legend, name, options, value, onChoose, className, children }) => (
  <InfoSection title={legend}>
    <div role="radiogroup" aria-label={legend} className={cn("mt-3 grid gap-3", className)}>
      {options.map((option) => (
        <label key={option.value} className="group relative cursor-pointer text-center text-sm font-medium text-muted-foreground has-checked:font-semibold has-checked:text-foreground">
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            onChange={() => onChoose(option.value)}
            className="peer absolute inset-0 z-10 size-full cursor-pointer appearance-none opacity-0"
          />
          {children(option, value === option.value)}
          <span className="mt-2 block">{option.label}</span>
        </label>
      ))}
    </div>
  </InfoSection>
);

// Around the picture of a choice; the chosen one gets a ring.
const RING = "outline-2 outline-offset-3 outline-transparent peer-checked:outline-brand peer-focus-visible:outline-foreground";

// A phone screen in light or dark colours, whatever the page looks like now.
const Screen = ({ dark, className }) => (
  <span className={cn("flex flex-col gap-1.5 p-3", dark ? "bg-[#0B0E0D]" : "bg-white", className)}>
    <span className={cn("h-2.5 w-3/5 rounded-full", dark ? "bg-[#2A3230]" : "bg-[#DDE5E2]")} />
    <span className="h-2.5 w-3/5 self-end rounded-full bg-bubble-own" />
    <span className={cn("h-2.5 w-2/5 rounded-full", dark ? "bg-[#2A3230]" : "bg-[#DDE5E2]")} />
  </span>
);

const AppearanceSettings = () => {
  const { mode, colour, wallpaper } = useLook();
  return (
    <>
      <Preview />

      <div className="pt-3">
        <Choices legend="Light or dark" name="mode" options={MODES} value={mode} onChoose={(value) => setLook({ mode: value })} className="grid-cols-3">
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

        <Choices legend="Colour" name="colour" options={COLOURS} value={colour} onChoose={(value) => setLook({ colour: value })} className="grid-cols-4">
          {({ swatch }, chosen) => (
            <span className={cn("mx-auto grid size-13 place-items-center rounded-full rounded-bl-[18%] border border-foreground/15 text-white", RING)} style={{ backgroundColor: swatch }}>
              {chosen ? <CheckIcon aria-hidden="true" className="size-6" /> : null}
            </span>
          )}
        </Choices>

        <Choices legend="Chat wallpaper" name="wallpaper" options={WALLPAPERS} value={wallpaper} onChoose={(value) => setLook({ wallpaper: value })} className="grid-cols-2">
          {({ value }) => (
            <span className={cn("relative block h-24 overflow-hidden rounded-2xl border border-border bg-canvas", RING)}>
              {value === "kolam" ? <span className="kolam-lines" /> : null}
            </span>
          )}
        </Choices>
      </div>
      <p className="pt-2 text-sm text-muted-foreground">For this device only.</p>
    </>
  );
};

export default AppearanceSettings;
