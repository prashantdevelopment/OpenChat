import { m } from "motion/react";
import { PhoneOffIcon } from "lucide-react";
import StreamVideo from "./StreamVideo.jsx";
import { FREE_POSITION, useFreePosition } from "./useFreePosition.js";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// A call made small while the rest of the app is used, 1:1 and group: with any
// picture on, them large and me small inside; in a voice call a pill. It can be
// dragged anywhere on the screen; tapped, the call opens again.
//
// them: { stream, contain } or null (then `face`, their avatar, is shown).
// me: { stream, mirrored, contain } or null. children: the pill's text.
const MiniCall = ({ label, openLabel, onOpen, endLabel, onEnd, position, onPosition, them, videoRef, me, face, status, children }) => {
  const free = useFreePosition(position, onPosition);
  const hasPicture = Boolean(them || me);
  return (
    <m.section
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      aria-label={label}
      className="pointer-events-none fixed inset-0 z-40 text-stage-foreground"
    >
      <div
        data-slot="call-mini"
        {...free}
        className={cn(
          FREE_POSITION,
          "pointer-events-auto absolute cursor-grab overflow-hidden bg-stage shadow-2xl ring-1 ring-white/10 [--b:calc(env(safe-area-inset-bottom)+5.5rem)] [--l:0.75rem] [--r:0.75rem] [--t:calc(env(safe-area-inset-top)+4.5rem)] active:cursor-grabbing sm:[--b:1.5rem] sm:[--l:1.5rem] sm:[--r:1.5rem] sm:[--t:1.5rem]",
          hasPicture ? "w-38 rounded-3xl sm:w-56" : "flex items-center gap-2 rounded-full py-1.5 pr-1.5 pl-2",
        )}
      >
        <button
          type="button"
          data-slot="call-tile"
          onClick={onOpen}
          aria-label={openLabel}
          className={cn("cursor-pointer text-left outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white", hasPicture ? "relative block aspect-3/4 w-full rounded-t-3xl" : "flex min-h-9 items-center gap-2 rounded-full")}
        >
          {hasPicture ? (
            <>
              {them ? (
                <StreamVideo stream={them.stream} videoRef={videoRef} className={cn("size-full bg-black", them.contain ? "object-contain" : "object-cover")} />
              ) : (
                <span className="grid size-full place-items-center pb-6">{face}</span>
              )}
              {me ? (
                <span data-slot="call-mini-me" className="absolute right-2 bottom-2 block aspect-3/4 w-[34%] overflow-hidden rounded-xl bg-neutral-800 shadow-lg ring-1 ring-white/20">
                  <StreamVideo stream={me.stream} className={cn("size-full", me.contain ? "object-contain" : "object-cover", me.mirrored && "-scale-x-100")} />
                </span>
              ) : null}
            </>
          ) : (
            children
          )}
        </button>
        <div className={cn("flex items-center justify-between gap-2", hasPicture && "p-1.5 pl-3")}>
          {status}
          <Button variant="destructive" size="icon" className="shrink-0" aria-label={endLabel} onClick={onEnd}>
            <PhoneOffIcon aria-hidden="true" />
          </Button>
        </div>
      </div>
    </m.section>
  );
};

export default MiniCall;
