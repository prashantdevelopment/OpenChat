import { useRef, useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { EMOJI_GROUPS, recentEmoji, rememberEmoji } from "../lib/emoji.js";

// Emoji to put in a message or react with, in a small panel. `trigger`: the
// button that opens it; or open it yourself (`open`, `anchor`). onPick(emoji);
// it stays open unless closeOnPick.
const EmojiPicker = ({ trigger, open, onOpenChange, anchor, onPick, closeOnPick = false, side = "top", align = "start", finalFocus }) => {
  const [ownOpen, setOwnOpen] = useState(false);
  const isOpen = open ?? ownOpen;
  const setOpen = onOpenChange ?? setOwnOpen;
  return (
    <Popover.Root open={isOpen} onOpenChange={setOpen}>
      {trigger ? <Popover.Trigger render={trigger} /> : null}
      <Popover.Portal>
        <Popover.Positioner className="z-50" side={side} align={align} sideOffset={10} anchor={anchor} collisionPadding={8}>
          <Popover.Popup
            aria-label="Emoji"
            finalFocus={finalFocus}
            className="flex h-80 w-[min(22rem,calc(100vw-1rem))] origin-(--transform-origin) flex-col overflow-hidden rounded-2xl border border-border bg-popover shadow-[0_12px_32px_-8px_var(--shadow-color)] transition-[opacity,scale] duration-150 outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none"
          >
            <EmojiGrid
              onPick={(emoji) => {
                rememberEmoji(emoji);
                onPick(emoji);
                if (closeOnPick) setOpen(false);
              }}
            />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
};

const emojiButton = "grid aspect-square cursor-pointer place-items-center rounded-lg text-2xl hover:bg-accent focus-visible:-outline-offset-2";

const EmojiGrid = ({ onPick }) => {
  const scroller = useRef(null);
  const [recent] = useState(recentEmoji); // as it was on opening: the grid doesn't shift while picking
  const groups = recent.length ? [{ label: "Recent", icon: "🕘", emoji: recent }, ...EMOJI_GROUPS] : EMOJI_GROUPS;
  const goTo = (label) => {
    const section = scroller.current.querySelector(`[data-group="${label}"]`);
    scroller.current.scrollTop = section.offsetTop;
  };
  return (
    <>
      <div className="flex shrink-0 border-b border-border px-1.5">
        {groups.map(({ label, icon }) => (
          <button key={label} type="button" data-slot="emoji-group" aria-label={label} title={label} onClick={() => goTo(label)} className="h-11 flex-1 cursor-pointer rounded-lg text-lg grayscale hover:grayscale-0">
            {icon}
          </button>
        ))}
      </div>
      <div ref={scroller} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2">
        {groups.map(({ label, emoji }) => (
          <section key={label} data-group={label} aria-label={label}>
            <h3 className="px-1 pt-2.5 pb-1 text-[0.8125rem] font-semibold tracking-normal text-muted-foreground">{label}</h3>
            <div className="grid grid-cols-8">
              {emoji.map((item) => (
                <button key={item} type="button" data-slot="emoji" onClick={() => onPick(item)} className={emojiButton}>
                  {item}
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
};

export default EmojiPicker;
