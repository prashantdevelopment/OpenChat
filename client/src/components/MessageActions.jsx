import { useState } from "react";
import { ChevronDownIcon, CopyIcon, ForwardIcon, PencilIcon, PlusIcon, ReplyIcon, Trash2Icon } from "lucide-react";
import EmojiPicker from "./EmojiPicker.jsx";
import { QUICK_REACTIONS } from "../lib/reactions.js";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogDescription, DialogHeader, DialogPopup, DialogTitle } from "@/components/ui/dialog";
import { Menu, MenuItem, MenuPopup, MenuSeparator, MenuTrigger } from "@/components/ui/menu";
import { cn } from "@/lib/utils";

// A message's menu: react (six quick emoji, + for all), reply, forward, copy,
// edit, delete. Opened from the arrow that shows on hover or keyboard focus,
// or, by the message itself, with a right-click or a long press (`open`); it
// opens beside the bubble (`anchor`). Only the actions that are passed show.
// canDeleteForAll: "Delete for everyone" too, not only "for me".
const MessageActions = ({ open, onOpenChange, anchor, isOwn, myReaction, onReact, onReply, onForward, onCopy, onEdit, canDeleteForAll, onDelete }) => {
  const [confirming, setConfirming] = useState(false);
  const [picking, setPicking] = useState(false);
  const remove = (forEveryone) => {
    setConfirming(false);
    onDelete(forEveryone);
  };

  return (
    <>
      <Menu open={open} onOpenChange={onOpenChange}>
        <MenuTrigger
          render={
            <Button
              variant="secondary"
              size="icon-sm"
              aria-label="Message options"
              className={cn(
                "absolute top-1/2 -translate-y-1/2 bg-bubble text-muted-foreground opacity-0 shadow-sm transition-opacity duration-150 hover:bg-bubble hover:text-foreground",
                "group-hover/message:opacity-100 focus-visible:opacity-100 data-popup-open:opacity-100 pointer-coarse:hidden motion-reduce:transition-none",
                isOwn ? "right-full mr-2" : "left-full ml-2",
              )}
            />
          }
        >
          <ChevronDownIcon aria-hidden="true" />
        </MenuTrigger>
        <MenuPopup align={isOwn ? "end" : "start"} anchor={anchor}>
          {onReact ? (
            <>
              <div role="group" aria-label="React" className="flex gap-0.5">
                {QUICK_REACTIONS.map((emoji) => (
                  <MenuItem
                    key={emoji}
                    aria-label={`React with ${emoji}`}
                    onClick={() => onReact(emoji)}
                    className={cn("grid size-11 min-h-0 place-items-center rounded-full p-0 text-2xl", myReaction === emoji && "bg-bubble-own")}
                  >
                    {emoji}
                  </MenuItem>
                ))}
                <MenuItem aria-label="More emoji" onClick={() => setPicking(true)} className="grid size-11 min-h-0 place-items-center rounded-full p-0">
                  <PlusIcon aria-hidden="true" />
                </MenuItem>
              </div>
              <MenuSeparator />
            </>
          ) : null}
          {onReply ? (
            <MenuItem onClick={onReply}>
              <ReplyIcon aria-hidden="true" />
              Reply
            </MenuItem>
          ) : null}
          {onForward ? (
            <MenuItem onClick={onForward}>
              <ForwardIcon aria-hidden="true" />
              Forward
            </MenuItem>
          ) : null}
          {onCopy ? (
            <MenuItem onClick={onCopy}>
              <CopyIcon aria-hidden="true" />
              Copy
            </MenuItem>
          ) : null}
          {onEdit ? (
            <MenuItem onClick={onEdit}>
              <PencilIcon aria-hidden="true" />
              Edit
            </MenuItem>
          ) : null}
          <MenuItem destructive onClick={() => setConfirming(true)}>
            <Trash2Icon aria-hidden="true" />
            Delete
          </MenuItem>
        </MenuPopup>
      </Menu>

      {onReact ? <EmojiPicker open={picking} onOpenChange={setPicking} anchor={anchor} onPick={onReact} closeOnPick align={isOwn ? "end" : "start"} /> : null}

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogPopup showCloseButton={false} className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete message?</DialogTitle>
            <DialogDescription>
              {canDeleteForAll ? "Deleting for everyone leaves a note that something was deleted." : "It goes only from your chat. Others still have it."}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2 px-6 pb-6">
            {canDeleteForAll ? (
              <Button variant="destructive" size="lg" onClick={() => remove(true)}>
                Delete for everyone
              </Button>
            ) : null}
            <Button variant="destructive-outline" size="lg" onClick={() => remove(false)}>
              Delete for me
            </Button>
            <DialogClose render={<Button variant="ghost" size="lg" />}>Cancel</DialogClose>
          </div>
        </DialogPopup>
      </Dialog>
    </>
  );
};

export default MessageActions;
