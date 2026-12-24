import { useState } from "react";
import Avatar from "./Avatar.jsx";
import { displayName } from "../lib/people.js";
import { Dialog, DialogHeader, DialogPopup, DialogTitle } from "@/components/ui/dialog";

// "Forward to": my chats and groups. chats: the chat list, newest first.
const ForwardDialog = ({ open, onOpenChange, chats, myId, onChoose }) => {
  const [filter, setFilter] = useState("");
  const targets = chats
    .filter((chat) => !chat.blockedByMe)
    .map((chat) => {
      const peer = chat.type === "group" ? null : chat.participants.find((person) => person._id !== myId);
      return { id: chat._id, name: peer ? displayName(peer) : chat.name, avatarId: peer?.avatar, square: !peer };
    })
    .filter(({ name }) => name?.toLowerCase().includes(filter.trim().toLowerCase()));

  return (
    <Dialog open={open} onOpenChange={onOpenChange} onOpenChangeComplete={(isOpen) => !isOpen && setFilter("")}>
      <DialogPopup className="max-sm:h-[80dvh] sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Forward to</DialogTitle>
          <input type="search" aria-label="Search chats" placeholder="Search chats" autoComplete="off" value={filter} onChange={(e) => setFilter(e.target.value)} className="field mt-2" />
        </DialogHeader>
        <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-4 sm:max-h-96">
          {targets.map(({ id, name, ...avatar }) => (
            <li key={id}>
              <button type="button" data-slot="forward-target" onClick={() => onChoose(id)} className="flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-left hover:bg-accent focus-visible:-outline-offset-2">
                <Avatar name={name} {...avatar} />
                <span className="truncate font-medium">{name}</span>
              </button>
            </li>
          ))}
          {targets.length === 0 ? <li className="px-3 py-6 text-center text-muted-foreground">No chat with that name</li> : null}
        </ul>
      </DialogPopup>
    </Dialog>
  );
};

export default ForwardDialog;
