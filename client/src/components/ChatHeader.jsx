import { useState } from "react";
import { Link } from "react-router";
import { ArrowLeftIcon, BellIcon, BellOffIcon, EllipsisVerticalIcon, PhoneIcon, SearchIcon, ShieldCheckIcon, UserRoundIcon, VideoIcon } from "lucide-react";
import Avatar from "./Avatar.jsx";
import SafetyNumber from "./SafetyNumber.jsx";
import ContactSheet from "./ContactSheet.jsx";
import MuteDialog from "./MuteDialog.jsx";
import { isMutedNow } from "../lib/mute.js";
import { Button } from "@/components/ui/button";
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "@/components/ui/menu";
import { usePeerTyping } from "../socket/useTyping.js";
import { formatLastSeen } from "../lib/time.js";
import { displayName, handle } from "../lib/people.js";

// The open chat's top bar, one slim row like WhatsApp or Instagram: back (on
// phones), the person's photo and name with one small line under it
// (online, last seen, or "typing…"), voice call, video call
// and a menu (contact info, safety number). Tapping the name opens the
// contact info sheet.
// onSearch opens the search bar over the messages.
// mutedUntil / onMuteChange: this chat's notifications (MuteDialog).
const ChatHeader = ({ peer, currentUser, conversationId, conversationKey, photos, blocked, onBlockedChange, headingLevel: Heading = "h2", callDisabled, onCall, onSearch, mutedUntil, onMuteChange }) => {
  const [safetyOpen, setSafetyOpen] = useState(false);
  const [muteOpen, setMuteOpen] = useState(false);
  const muted = isMutedNow(mutedUntil);
  const [contactOpen, setContactOpen] = useState(false);
  const isTyping = usePeerTyping(conversationId, currentUser._id);
  const name = displayName(peer);

  const status = isTyping ? (
    <span data-typing className="font-medium text-brand">
      typing…
    </span>
  ) : peer?.online ? (
    "Online"
  ) : peer?.lastSeen ? (
    formatLastSeen(peer.lastSeen)
  ) : null;

  return (
    <header className="flex shrink-0 items-center gap-0.5 px-1.5 pt-[calc(env(safe-area-inset-top)+0.375rem)] pb-1.5 md:h-18 md:gap-1 md:px-5 md:py-0">
      <Button render={<Link to="/chat" />} variant="ghost" size="icon-lg" className="md:hidden" aria-label="Back to conversations">
        <ArrowLeftIcon aria-hidden="true" />
      </Button>

      {peer ? (
        // The name is a button inside the heading; its ::after stretches over
        // the photo and the status line, so the whole block opens the sheet.
        <div className="relative flex min-h-12 min-w-0 flex-1 items-center gap-3 pr-2">
          <Avatar name={name} avatarId={peer.avatar} className="size-10" online={peer.online} />
          <span className="min-w-0">
            <Heading className="font-sans text-[1.0625rem] leading-snug font-semibold tracking-normal [font-stretch:100%]">
              <button
                type="button"
                data-slot="contact-trigger"
                aria-haspopup="dialog"
                onClick={() => setContactOpen(true)}
                className="block w-full cursor-pointer truncate text-left after:absolute after:inset-0 after:rounded-lg"
              >
                {name}
              </button>
            </Heading>
            <p data-status className="truncate text-sm leading-snug text-muted-foreground">
              {status ?? handle(peer)}
            </p>
          </span>
        </div>
      ) : (
        <Heading className="min-w-0 flex-1 truncate px-2 font-heading text-[1.1875rem] md:text-[1.375rem]">Conversation</Heading>
      )}

      {/* The two ways to call, in one piece. */}
      <div className="flex shrink-0 rounded-full bg-muted">
        <Button variant="ghost" size="icon-lg" aria-label={`Voice call ${name}`.trim()} disabled={callDisabled} onClick={() => onCall("audio")}>
          <PhoneIcon aria-hidden="true" />
        </Button>
        <Button variant="ghost" size="icon-lg" aria-label={`Video call ${name}`.trim()} disabled={callDisabled} onClick={() => onCall("video")}>
          <VideoIcon aria-hidden="true" />
        </Button>
      </div>
      {peer ? (
        <Menu>
          <MenuTrigger render={<Button variant="ghost" size="icon-lg" aria-label="More options" />}>
            <EllipsisVerticalIcon aria-hidden="true" />
          </MenuTrigger>
          <MenuPopup>
            <MenuItem onClick={() => setContactOpen(true)}>
              <UserRoundIcon aria-hidden="true" />
              Contact info
            </MenuItem>
            <MenuItem onClick={onSearch}>
              <SearchIcon aria-hidden="true" />
              Search in chat
            </MenuItem>
            <MenuItem onClick={() => setMuteOpen(true)}>
              {muted ? <BellIcon aria-hidden="true" /> : <BellOffIcon aria-hidden="true" />}
              {muted ? "Unmute notifications" : "Mute notifications"}
            </MenuItem>
            {peer.publicKey ? (
              <MenuItem onClick={() => setSafetyOpen(true)}>
                <ShieldCheckIcon aria-hidden="true" />
                Safety number
              </MenuItem>
            ) : null}
          </MenuPopup>
        </Menu>
      ) : null}
      <ContactSheet
        open={contactOpen}
        onOpenChange={setContactOpen}
        peer={peer}
        myPublicKey={currentUser.publicKey}
        conversationId={conversationId}
        conversationKey={conversationKey}
        photos={photos}
        blocked={blocked}
        onBlockedChange={onBlockedChange}
        onCall={onCall}
        callDisabled={callDisabled}
        onSearch={onSearch}
        onMute={() => setMuteOpen(true)}
        mutedUntil={mutedUntil}
      />
      {peer ? (
        <MuteDialog open={muteOpen} onOpenChange={setMuteOpen} conversationId={conversationId} name={name} mutedUntil={mutedUntil} onChanged={onMuteChange} />
      ) : null}
      <SafetyNumber myPublicKey={currentUser.publicKey} peerPublicKey={peer?.publicKey} peerName={name} open={safetyOpen} onOpenChange={setSafetyOpen} />
    </header>
  );
};

export default ChatHeader;
