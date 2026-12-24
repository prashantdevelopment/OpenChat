import { FREE_POSITION, useFreePosition } from "./useFreePosition.js";
import { cn } from "@/lib/utils";

// The small picture of a video call. Tapped, it swaps with the large one;
// dragged, it stays wherever it is dropped, never over the buttons (raised:
// they are showing). Keyboard: Enter swaps, the arrow keys move it.
const SelfView = ({ position, onPosition, raised, landscape, onSwap, label, children }) => {
  const free = useFreePosition(position, onPosition);
  return (
    <button
      type="button"
      data-slot="call-small-picture"
      aria-label={`${label}. Swap views`}
      {...free}
      onClick={(event) => {
        event.stopPropagation();
        onSwap();
      }}
      className={cn(
        FREE_POSITION,
        "absolute z-10 cursor-grab overflow-hidden rounded-2xl bg-neutral-800 shadow-lg ring-1 ring-white/15 outline-none [--l:0.75rem] [--r:0.75rem] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:cursor-grabbing",
        "transition-[top] duration-200 motion-reduce:transition-none",
        landscape ? "aspect-video w-[42vw] max-w-52" : "aspect-3/4 w-[28vw] max-w-36 sm:w-32",
        raised
          ? "[--b:calc(env(safe-area-inset-bottom)+8rem)] [--t:calc(env(safe-area-inset-top)+5.5rem)]"
          : "[--b:calc(env(safe-area-inset-bottom)+0.75rem)] [--t:calc(env(safe-area-inset-top)+0.75rem)]",
      )}
    >
      {children}
    </button>
  );
};

export default SelfView;
