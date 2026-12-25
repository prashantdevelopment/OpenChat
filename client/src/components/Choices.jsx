import { CheckIcon } from "lucide-react";
import { COLOURS, setLook, useLook } from "../lib/theme.js";
import { cn } from "@/lib/utils";

// Around the picture of a choice; the chosen one gets a ring.
export const RING = "outline-2 outline-offset-3 outline-transparent peer-checked:outline-brand peer-focus-visible:outline-foreground";

// Choices as pictures with their name below: real radio buttons, so the arrow
// keys move between them. children(option, isChosen) draws the picture.
export const Choices = ({ legend, name, options, value, onChoose, className, children }) => (
  <div role="radiogroup" aria-label={legend} className={cn("grid gap-3", className)}>
    {options.map((option) => (
      <label key={option.value} className="relative cursor-pointer text-center text-sm font-medium text-muted-foreground has-checked:font-semibold has-checked:text-foreground">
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
);

// The colour themes (Settings and the landing page): changes OpenChat at once.
export const ColourChoices = ({ className }) => {
  const { colour } = useLook();
  return (
    <Choices legend="Colour" name="colour" options={COLOURS} value={colour} onChoose={(value) => setLook({ colour: value })} className={cn("grid-cols-4", className)}>
      {({ swatch }, chosen) => (
        <span className={cn("mx-auto grid size-13 place-items-center rounded-full rounded-bl-[18%] border border-foreground/15 text-white", RING)} style={{ backgroundColor: swatch }}>
          {chosen ? <CheckIcon aria-hidden="true" className="size-6" /> : null}
        </span>
      )}
    </Choices>
  );
};
