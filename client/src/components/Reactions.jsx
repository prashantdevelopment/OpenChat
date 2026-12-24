import { Popover } from "@base-ui/react/popover";
import Avatar from "./Avatar.jsx";
import { groupReactions } from "../lib/reactions.js";

// The reactions under a message: the emoji and how many. Tapped, they say who
// reacted with what; mine can be taken back there.
const Reactions = ({ list, myId, nameOf, onRemove }) => {
  if (list.length === 0) return null;
  const groups = groupReactions(list);
  const name = (userId) => (userId === myId ? "You" : nameOf(userId));
  return (
    <Popover.Root>
      <Popover.Trigger
        data-slot="reactions"
        aria-label={`Reactions: ${list.map(({ user, emoji }) => `${name(user)} ${emoji}`).join(", ")}`}
        className="relative z-1 mx-2 -mt-1.5 flex h-7 cursor-pointer items-center gap-0.5 rounded-full border-2 border-canvas bg-bubble px-1.5 text-[0.9375rem] leading-none shadow-xs pointer-coarse:after:absolute pointer-coarse:after:-inset-x-2 pointer-coarse:after:top-1.5 pointer-coarse:after:-bottom-3"
      >
        {groups.slice(0, 4).map(({ emoji }) => (
          <span key={emoji}>{emoji}</span>
        ))}
        {list.length > 1 ? <span className="pl-0.5 text-xs font-semibold text-muted-foreground tabular-nums">{list.length}</span> : null}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner className="z-50" sideOffset={6} collisionPadding={8}>
          <Popover.Popup className="max-h-72 w-64 origin-(--transform-origin) overflow-y-auto rounded-2xl border border-border bg-popover p-2 shadow-[0_12px_32px_-8px_var(--shadow-color)] transition-[opacity,scale] duration-150 outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none">
            <Popover.Title className="px-2 pt-1 pb-1.5 text-sm font-semibold tracking-normal">
              {list.length} {list.length === 1 ? "reaction" : "reactions"}
            </Popover.Title>
            <ul>
              {list.map(({ user, emoji }) => {
                const content = (
                  <>
                    <Avatar name={user === myId ? "You" : nameOf(user)} className="size-8" />
                    <span className="min-w-0 flex-1 text-left">
                      <span className="block truncate text-[0.9375rem] font-medium">{name(user)}</span>
                      {user === myId ? <span className="block text-xs text-muted-foreground">Tap to remove</span> : null}
                    </span>
                    <span className="text-xl">{emoji}</span>
                  </>
                );
                return (
                  <li key={user}>
                    {user === myId ? (
                      <Popover.Close onClick={onRemove} className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-2 hover:bg-accent">
                        {content}
                      </Popover.Close>
                    ) : (
                      <span className="flex min-h-11 items-center gap-3 px-2">{content}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
};

export default Reactions;
