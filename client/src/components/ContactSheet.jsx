import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { BellIcon, BellOffIcon, PhoneIcon, SearchIcon, UserRoundIcon, VideoIcon } from "lucide-react";
import { useDecryptedText } from "../crypto/hooks.js";
import { parseAttachmentContent } from "../lib/messageContent.js";
import { loadDecrypted } from "../lib/encryptedFiles.js";
import { useCloseThen } from "../hooks/useCloseThen.js";
import { useSafetyNumber } from "../hooks/useSafetyNumber.js";
import { isMutedNow } from "../lib/mute.js";
import ViewableAvatar from "./PhotoViewer.jsx";
import PersonActions from "./PersonActions.jsx";
import MediaViewer from "./MediaViewer.jsx";
import { ActionTile, ActionTiles, InfoSection, SafetyDigits } from "./InfoParts.jsx";
import { Sheet, SheetPopup, SheetTitle } from "@/components/ui/sheet";
import { displayName, handle, stateName } from "../lib/people.js";

const SHOWN_PHOTOS = 6;

// A shared photo, small; tap it to see it full screen. Decrypted in the
// browser like in the chat.
const SharedPhoto = ({ message, conversationKey, peerId, peerName }) => {
  const { text } = useDecryptedText(conversationKey, message, message.sender);
  const fileId = message.attachment?.fileId;
  const [url, setUrl] = useState(null);
  const [viewing, setViewing] = useState(false);
  const attachment = useMemo(() => (text === undefined ? null : parseAttachmentContent(text)), [text]);
  const from = String(message.sender) === String(peerId) ? peerName : "You";
  const label = attachment?.caption || `Photo from ${from === "You" ? "you" : from}`;

  useEffect(() => {
    if (!fileId || !attachment) return;
    let ignore = false;
    loadDecrypted(fileId, attachment.file, "image")
      .then((objectUrl) => !ignore && setUrl(objectUrl))
      .catch(() => {});
    return () => {
      ignore = true;
    };
  }, [fileId, attachment]);

  return (
    <li className="aspect-square overflow-hidden rounded-xl bg-muted">
      {url ? (
        <>
          <button type="button" onClick={() => setViewing(true)} aria-label={`${label}. View full screen`} className="block size-full cursor-zoom-in border-0 bg-transparent p-0">
            <img src={url} alt="" className="size-full object-cover" />
          </button>
          <MediaViewer open={viewing} onOpenChange={setViewing} kind="image" url={url} file={attachment.file} from={from} label={label} caption={attachment.caption} />
        </>
      ) : null}
    </li>
  );
};

// Contact info for the open chat (tap the name in the header): who they are,
// call, search and mute, the photos shared in this chat, the safety number to
// compare, and block / report. Calling, searching and muting happen after the
// sheet has closed.
const ContactSheet = ({ open, onOpenChange, peer, myPublicKey, conversationId, conversationKey, photos, blocked, onBlockedChange, onCall, callDisabled, onSearch, onMute, mutedUntil }) => {
  const { closeThen, runAfterClose } = useCloseThen(onOpenChange);
  const number = useSafetyNumber(open ? myPublicKey : null, peer?.publicKey);
  if (!peer) return null;

  const name = displayName(peer);
  const muted = isMutedNow(mutedUntil);
  const shown = photos.filter((message) => message.attachment?.fileId).slice(-SHOWN_PHOTOS).reverse();

  return (
    <Sheet open={open} onOpenChange={onOpenChange} onOpenChangeComplete={runAfterClose}>
      <SheetPopup title="Contact info">
        <div className="flex flex-col items-center px-5 pt-3 pb-4 text-center">
          <ViewableAvatar name={name} avatarId={peer.avatar} className="size-28" />
          <SheetTitle className="mt-4 max-w-full wrap-break-word">{name}</SheetTitle>
          <p className="mt-0.5 text-muted-foreground">{[handle(peer), stateName(peer.state)].filter(Boolean).join(" · ")}</p>
          {peer.bio ? <p className="mt-3 max-w-full wrap-break-word">{peer.bio}</p> : null}
          <ActionTiles>
            <ActionTile Icon={PhoneIcon} label="Voice" aria-label={`Voice call ${name}`} disabled={callDisabled} onClick={closeThen(() => onCall("audio"))} />
            <ActionTile Icon={VideoIcon} label="Video" aria-label={`Video call ${name}`} disabled={callDisabled} onClick={closeThen(() => onCall("video"))} />
            <ActionTile Icon={SearchIcon} label="Search" aria-label="Search in chat" onClick={closeThen(onSearch)} />
            <ActionTile Icon={muted ? BellIcon : BellOffIcon} label={muted ? "Unmute" : "Mute"} onClick={closeThen(onMute)} />
          </ActionTiles>
        </div>

        <div className="px-5 pb-4">
          <InfoSection title="Shared photos" aside={photos.length || undefined}>
            {shown.length ? (
              <ul aria-label="Shared photos" className="mt-3 grid grid-cols-3 gap-1.5">
                {shown.map((message) => (
                  <SharedPhoto key={message._id} message={message} conversationKey={conversationKey} peerId={peer._id} peerName={name} />
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-muted-foreground">Photos you send each other show here.</p>
            )}
          </InfoSection>

          {peer.publicKey ? (
            <InfoSection title="Safety number">
              <p className="mt-1 text-sm text-muted-foreground">
                Compare it with {name} in person or on a call. The same on both screens means nobody is reading along.
              </p>
              <SafetyDigits number={number} className="mt-3" />
            </InfoSection>
          ) : null}

          <div className="pt-2">
            <Link to={`/u/${peer.username}`} className="-mx-3 flex min-h-13 items-center gap-4 rounded-2xl px-3 font-medium no-underline hover:bg-accent focus-visible:-outline-offset-2">
              <UserRoundIcon aria-hidden="true" className="size-5.5 shrink-0 text-muted-foreground" />
              View profile
            </Link>
            <PersonActions user={peer} blocked={blocked} conversationId={conversationId} onBlockedChange={onBlockedChange} />
          </div>
        </div>
      </SheetPopup>
    </Sheet>
  );
};

export default ContactSheet;
