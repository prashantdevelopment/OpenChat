import { useId } from "react";
import { cn } from "@/lib/utils";

// The building blocks of the info pages: contact and group info, a person's
// profile and Settings.

// A titled part. aside: a small count or note beside the title.
export const InfoSection = ({ title, aside, level: Heading = "h2", className, children }) => {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className={cn("py-4", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <Heading id={headingId} className="text-lg">
          {title}
        </Heading>
        {aside !== undefined ? <span className="text-sm text-muted-foreground tabular-nums">{aside}</span> : null}
      </div>
      {children}
    </section>
  );
};

// The main things to do with a person or group, side by side: an icon over
// one word. Put them in an <ActionTiles>.
export const ActionTiles = ({ children }) => <div className="mt-5 grid w-full auto-cols-fr grid-flow-col gap-2">{children}</div>;
export const ActionTile = ({ Icon, label, ...props }) => (
  <button
    type="button"
    data-slot="action-tile"
    className="flex h-17 min-w-0 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl bg-muted text-sm font-medium transition-[background-color,scale] duration-150 hover:bg-foreground/10 active:scale-97 disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:scale-100"
    {...props}
  >
    <Icon aria-hidden="true" className="size-5.5 text-brand" />
    <span className="max-w-full truncate px-1">{label}</span>
  </button>
);

// One thing to do, as a row over the full width.
export const ActionRow = ({ Icon, label, hint, destructive = false, ...props }) => (
  <button
    type="button"
    data-slot="action-row"
    className={cn(
      "-mx-3 flex min-h-13 w-[calc(100%+1.5rem)] cursor-pointer items-center gap-4 rounded-2xl px-3 py-2 text-left hover:bg-accent focus-visible:-outline-offset-2 disabled:pointer-events-none disabled:opacity-50",
      destructive && "text-destructive-foreground",
    )}
    {...props}
  >
    <Icon aria-hidden="true" className={cn("size-5.5 shrink-0", !destructive && "text-muted-foreground")} />
    <span className="min-w-0">
      <span className="block font-medium">{label}</span>
      {hint ? <span className="block text-sm text-muted-foreground">{hint}</span> : null}
    </span>
  </button>
);

// An on/off choice: what it is, what it does, and the switch.
export const SwitchRow = ({ label, hint, ...props }) => {
  const hintId = useId();
  return (
    <label className="flex min-h-13 cursor-pointer items-center justify-between gap-6 py-2.5 has-disabled:cursor-not-allowed">
      <span className="min-w-0">
        <span className="block font-medium">{label}</span>
        {hint ? (
          <span id={hintId} className="mt-0.5 block text-sm text-muted-foreground">
            {hint}
          </span>
        ) : null}
      </span>
      <input type="checkbox" role="switch" aria-describedby={hint ? hintId : undefined} className="switch" {...props} />
    </label>
  );
};

// One of a few choices in a dialog, over the full width (radio button).
export const RadioRow = ({ label, ...props }) => (
  <label className="-mx-3 flex min-h-12 cursor-pointer items-center justify-between gap-4 rounded-xl px-3 hover:bg-accent has-checked:font-semibold">
    {label}
    <input type="radio" className="size-5 shrink-0 accent-brand" {...props} />
  </label>
);

// The safety number, in rows of four groups, easy to compare line by line.
export const SafetyDigits = ({ number, className }) => (
  <p aria-label="Safety number digits" className={cn("grid grid-cols-4 gap-x-3 gap-y-2 rounded-2xl bg-muted p-4 text-center font-mono text-base tracking-wider", className)}>
    {number ? number.split(" ").map((group, i) => <span key={i}>{group}</span>) : <span className="col-span-4 font-sans tracking-normal">Calculating…</span>}
  </p>
);
