import { useState } from "react";
import { NavLink } from "react-router";
import { ArchiveIcon, ArchiveRestoreIcon, BellIcon, BellOffIcon, ChevronDownIcon, PinIcon, PinOffIcon } from "lucide-react";
import Avatar from "./Avatar.jsx";
import MuteDialog from "./MuteDialog.jsx";
import { useSlideOnMove } from "../hooks/useSlideOnMove.js";
import { useDraft } from "../lib/drafts.js";
import { isMutedNow } from "../lib/mute.js";
import { setArchived, setPinned } from "../lib/chatFlags.js";
import { formatConversationTime, formatFullDateTime } from "../lib/time.js";
import { Button } from "@/components/ui/button";
import { ContextMenu, ContextMenuTrigger, Menu, MenuItem, MenuPopup, MenuTrigger } from "@/components/ui/menu";
import { cn } from "@/lib/utils";

// One chat in the list, 1:1 or group: photo, name, time, the last message in
// one line with its time after it (or "Draft: ..." while something is typed and
// not sent), "Seen" if my message was read, muted / pinned marks and how many are unread. Its menu (pin, mute,
// archive) opens with a long press, a right-click or the arrow that shows on
// hover.
const ChatRow = ({ chat, name, avatar, preview, receipt, onMuteChange }) => {
  const { _id: id, lastMessageAt, unreadCount, mutedUntil, pinnedAt, archivedAt } = chat;
  const draft = useDraft(id);
  const [muteOpen, setMuteOpen] = useState(false);
  const isUnread = unreadCount > 0;
  const muted = isMutedNow(mutedUntil);
  const slideRef = useSlideOnMove(); // moves to the top smoothly

  const menu = (
    <>
      {archivedAt ? null : (
        <MenuItem onClick={() => setPinned(id, !pinnedAt)}>
          {pinnedAt ? <PinOffIcon aria-hidden="true" /> : <PinIcon aria-hidden="true" />}
          {pinnedAt ? "Unpin" : "Pin to top"}
        </MenuItem>
      )}
      <MenuItem onClick={() => setMuteOpen(true)}>
        {muted ? <BellIcon aria-hidden="true" /> : <BellOffIcon aria-hidden="true" />}
        {muted ? "Unmute" : "Mute"}
      </MenuItem>
      <MenuItem onClick={() => setArchived(id, !archivedAt, name)}>
        {archivedAt ? <ArchiveRestoreIcon aria-hidden="true" /> : <ArchiveIcon aria-hidden="true" />}
        {archivedAt ? "Move out of archive" : "Archive"}
      </MenuItem>
    </>
  );

  return (
    <li ref={slideRef} className="group/row relative">
      <ContextMenu>
        <ContextMenuTrigger className="[-webkit-touch-callout:none]">
          {/* NavLink marks the open conversation with aria-current="page". */}
          <NavLink
            to={`/chat/${id}`}
            draggable={false}
            className="flex items-center gap-3.5 px-4 py-2 text-foreground no-underline outline-none select-none hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring active:bg-muted aria-[current=page]:bg-muted md:mx-2 md:rounded-2xl md:px-3"
          >
            <Avatar name={name} className="size-13" {...avatar} />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="flex items-baseline">
                <span className={cn("min-w-0 flex-1 truncate text-[1.0625rem] leading-snug", isUnread ? "font-bold" : "font-semibold")}>
                  {name}
                  {avatar.square ? <span className="sr-only">, group</span> : null}
                  {avatar.online ? <span className="sr-only">, online</span> : null}
                </span>
              </span>
              <span className="flex min-h-5.5 items-center gap-1.5">
                {draft ? (
                  <span className="min-w-0 flex-1 truncate text-[0.9375rem] text-muted-foreground">
                    <span className="font-semibold text-brand">Draft:</span> {draft}
                  </span>
                ) : (
                  <span className={cn("flex min-w-0 flex-1 items-center gap-1 text-[0.9375rem]", isUnread ? "font-medium text-foreground" : "text-muted-foreground")}>
                    <span className="truncate">{preview}</span>
                    {lastMessageAt ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <time dateTime={lastMessageAt} title={formatFullDateTime(lastMessageAt)} className="shrink-0 tabular-nums">
                          {formatConversationTime(lastMessageAt)}
                        </time>
                      </>
                    ) : null}
                  </span>
                )}
                {receipt === "read" && !draft ? <span className="shrink-0 text-[0.8125rem] font-medium text-brand">Seen</span> : null}
                {muted ? (
                  <>
                    <BellOffIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                    <span className="sr-only">, muted</span>
                  </>
                ) : null}
                {pinnedAt ? (
                  <>
                    <PinIcon aria-hidden="true" className="size-4 shrink-0 rotate-45 text-muted-foreground" />
                    <span className="sr-only">, pinned</span>
                  </>
                ) : null}
                {isUnread ? (
                  <span
                    className={cn(
                      "grid h-5.5 min-w-5.5 shrink-0 place-items-center rounded-full px-1.5 text-xs leading-none font-bold tabular-nums",
                      muted ? "bg-muted-foreground text-background" : "bg-primary text-primary-foreground",
                    )}
                  >
                    <span>
                      {unreadCount > 99 ? "99+" : unreadCount}
                      <span className="sr-only"> unread</span>
                    </span>
                  </span>
                ) : null}
              </span>
            </span>
          </NavLink>
        </ContextMenuTrigger>
        <MenuPopup align="start">{menu}</MenuPopup>
      </ContextMenu>
      <Menu>
        <MenuTrigger
          render={
            <Button
              variant="secondary"
              size="icon-sm"
              aria-label={`Options for ${name}`}
              className="absolute right-4 bottom-2 bg-background opacity-0 shadow-sm group-hover/row:opacity-100 focus-visible:opacity-100 data-popup-open:opacity-100 pointer-coarse:hidden"
            />
          }
        >
          <ChevronDownIcon aria-hidden="true" />
        </MenuTrigger>
        <MenuPopup>{menu}</MenuPopup>
      </Menu>
      <MuteDialog open={muteOpen} onOpenChange={setMuteOpen} conversationId={id} name={name} mutedUntil={mutedUntil} onChanged={onMuteChange} />
    </li>
  );
};

export default ChatRow;
