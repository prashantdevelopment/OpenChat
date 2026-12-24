import { useRef, useState } from "react";
import { m } from "motion/react";
import { BanIcon, CircleAlertIcon, ForwardIcon, PhoneIcon, PhoneIncomingIcon, PhoneMissedIcon, PhoneOutgoingIcon, ReplyIcon, RotateCwIcon, VideoIcon } from "lucide-react";
import { useDecryptedText } from "../crypto/hooks.js";
import { useMessageGestures } from "../hooks/useMessageGestures.js";
import { formatFullDateTime, formatTimeOfDay } from "../lib/time.js";
import { DELETABLE_TYPES, RECEIPT_LABELS, canDeleteForAll, canEdit, receiptStatus } from "../lib/receipts.js";
import { deletedText, describeCall, parseAttachmentContent, parseCallContent, parseText, quoteOf } from "../lib/messageContent.js";
import { isJumboEmoji } from "../lib/richText.js";
import { nameColour } from "../lib/people.js";
import { useReactions } from "../lib/reactions.js";
import EncryptedImage from "./EncryptedImage.jsx";
import VideoAttachment from "./VideoAttachment.jsx";
import FileAttachment from "./FileAttachment.jsx";
import VoiceNote from "./VoiceNote.jsx";
import Avatar from "./Avatar.jsx";
import MessageActions from "./MessageActions.jsx";
import Quote from "./Quote.jsx";
import Reactions from "./Reactions.jsx";
import RichText from "./RichText.jsx";
import { Button } from "@/components/ui/button";
import { toastManager } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

const ATTACHMENTS = ["image", "video", "audio", "file"];

// One message. It arrives encrypted and is decrypted here, in the browser.
// Mine on the right in the theme's colour, theirs on the left; messages sent
// close together (lib/timeline.js) sit close; under the last of them stand the
// time and, for mine, how far it got ("Seen"). Its bottom corner is drawn in,
// like the tail of the logo.
// A message still on its way (ConversationView's outbox) has `status`
// "sending" or "failed", its plain `text`, and for a file `attachmentContent`,
// `previewUrl` and the upload's `progress` (0 to 1).
//
// inGroup: the first of someone's messages shows their name, the last their
// photo.
// actions: { react(message, emoji | null), reply(quote), edit(message, text),
//   forward(message, raw), delete(message, forEveryone), jumpTo(messageId) }.
// canWrite: false while I can't answer (blocked, or their key changed).
const MessageBubble = ({ message, conversationKey, myId, nameOf, inGroup = false, isFirstInGroup, isLastInGroup, receipts, isAdmin, canWrite, actions, onRetry, animateIn, isHighlighted }) => {
  const isOwn = message.sender === myId;
  const senderName = nameOf(message.sender);
  const type = message.messageType ?? "text";
  const isDeleted = type === "deleted";
  const showsPerson = inGroup && !isOwn;
  const showSender = showsPerson && isFirstInGroup && !isDeleted;
  const isPending = Boolean(message.status);
  const decrypted = useDecryptedText(conversationKey, message, message.sender);
  const reactions = useReactions(conversationKey, message);
  const myReaction = reactions.find((reaction) => reaction.user === myId)?.emoji;
  const [menuOpen, setMenuOpen] = useState(false);
  const bubbleRef = useRef(null);

  const raw = isPending ? (message.attachmentContent ? JSON.stringify(message.attachmentContent) : message.text) : decrypted.text;
  const kind = ATTACHMENTS.includes(type) ? type : null;
  const attachment = kind && raw !== undefined ? parseAttachmentContent(raw) : null;
  const callRecord = type === "call" && raw !== undefined ? parseCallContent(raw) : null;
  const plain = !kind && type !== "call" && raw !== undefined ? parseText(raw) : null;
  const text = attachment ? attachment.caption : (plain?.text ?? "");
  const { replyTo, forwarded } = attachment ?? plain ?? {};

  // Why there is no text to show, if there isn't.
  let note = null;
  if (isDeleted) note = deletedText(message, myId);
  else if (isPending) note = null;
  else if (!message.ciphertext) note = "Sent before encryption, can't be shown";
  else if (decrypted.failed) note = "This message can't be opened on this device";
  else if (raw === undefined) note = "Opening…";
  else if ((kind && !attachment) || (type === "call" && !callRecord)) note = "This message can't be opened";

  const isReady = !isPending && !isDeleted && raw !== undefined;
  const canAnswer = canWrite && isReady && type !== "call";
  const reply = canAnswer ? () => actions.reply(quoteOf(message, raw)) : undefined;
  const react = canAnswer ? (emoji) => actions.react(message, emoji === myReaction ? null : emoji) : undefined;
  const openMenu = isPending ? undefined : () => setMenuOpen(true);
  const gestures = useMessageGestures({ onMenu: openMenu, onReply: reply, onDoubleTap: react && (() => react("❤️")) });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toastManager.add({ title: "Copied" });
    } catch {
      toastManager.add({ type: "error", title: "This browser didn't allow copying" });
    }
  };

  const isMedia = (kind === "image" || kind === "video") && Boolean(attachment);
  const isJumbo = !note && type === "text" && !replyTo && !forwarded && isJumboEmoji(text);
  const progress = message.status === "sending" && message.progress < 1 ? message.progress : null;

  const status = isPending || !isOwn || isDeleted || type === "call" ? null : receiptStatus(message, receipts);
  const time = (
    <time dateTime={message.createdAt} title={formatFullDateTime(message.createdAt)}>
      {formatTimeOfDay(message.createdAt)}
    </time>
  );

  return (
    // animateIn: a message that just arrived or was just sent rises in (only
    // transform + opacity, so the list's height and scroll never jump).
    <m.div
      data-message-id={message._id}
      initial={animateIn ? { opacity: 0, y: 10 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      className={cn(
        "-mx-3 touch-pan-y px-3 transition-colors duration-500 md:-mx-6 md:px-6 lg:-mx-10 lg:px-10",
        isFirstInGroup ? "pt-3" : "pt-0.5",
        isHighlighted && "bg-primary/20",
      )}
      {...gestures}
    >
      <div className={cn("relative flex flex-col", isOwn ? "items-end" : "items-start", showsPerson && "pl-10")}>
        {/* Comes out from the left while the message is swiped. */}
        {reply ? (
          <span aria-hidden="true" className="pointer-events-none absolute top-1/2 -left-14 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-bubble opacity-(--swipe,0) shadow-xs">
            <ReplyIcon className="size-5" />
          </span>
        ) : null}
        {showSender ? (
          <span aria-hidden="true" className="mb-0.5 max-w-full truncate px-3 text-[0.8125rem] font-semibold" style={{ color: nameColour(senderName) }}>
            {senderName}
          </span>
        ) : null}
        <div
          ref={bubbleRef}
          className={cn(
            // relative: keeps the sr-only label (position: absolute) inside the
            // scrolling log, otherwise it stretches the whole page.
            "group/message relative max-w-[82%] sm:max-w-[min(68%,34rem)]",
            // No text selection or phone callout on a long press: it opens the menu.
            "pointer-coarse:select-none [-webkit-touch-callout:none]",
            isJumbo
              ? null
              : cn(
                  "rounded-[1.375rem]",
                  (isMedia && (text || replyTo || forwarded)) || kind === "file" ? "p-1" : isMedia ? "p-0 [&_[data-media]]:rounded-[inherit]" : kind === "audio" ? "p-2" : "px-3.5 py-2",
                  isOwn ? "bg-bubble-own text-bubble-own-foreground" : "bg-bubble text-foreground",
                  isLastInGroup && (isOwn ? "rounded-br-md" : "rounded-bl-md"),
                  isDeleted && "bg-transparent text-muted-foreground inset-ring inset-ring-border",
                ),
          )}
        >
          {showsPerson && isLastInGroup ? <Avatar name={senderName} className="absolute bottom-0 -left-10 size-8" /> : null}
          {/* Screen readers hear who said it; sighted users see it from the side. */}
          <span className="sr-only">{isOwn ? "You" : senderName}: </span>
          {forwarded ? (
            <span className={cn("flex items-center gap-1 text-xs opacity-70", (isMedia || kind === "file") && "px-2 pb-1")}>
              <ForwardIcon aria-hidden="true" className="size-3.5" />
              Forwarded
            </span>
          ) : null}
          {replyTo ? (
            <Quote
              quote={replyTo}
              name={replyTo.sender === myId ? "You" : nameOf(replyTo.sender)}
              onClick={() => actions.jumpTo(replyTo.id)}
              plain={isOwn}
              className={cn("mb-1.5", !isMedia && kind !== "file" && "-mx-2 w-[calc(100%+1rem)]")}
            />
          ) : null}
          {attachment ? (
            <Attachment
              kind={kind}
              fileId={message.attachment?.fileId}
              file={attachment.file}
              previewUrl={message.previewUrl}
              label={attachment.caption || `${kind === "video" ? "Video" : "Photo"} from ${isOwn ? "you" : senderName}`}
              caption={attachment.caption}
              from={isOwn ? "You" : senderName}
            >
              {progress !== null ? (
                <div
                  role="progressbar"
                  aria-label="Uploading"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(progress * 100)}
                  className="absolute inset-x-3 bottom-3 h-1 overflow-hidden rounded-full bg-black/30"
                >
                  <div className="h-full bg-white transition-[width] duration-150" style={{ width: `${progress * 100}%` }} />
                </div>
              ) : null}
            </Attachment>
          ) : null}

          {callRecord ? (
            <CallRecord record={callRecord} isOwn={isOwn} />
          ) : isJumbo ? (
            <p className="text-[2.75rem] leading-tight">{text}</p>
          ) : note || text ? (
            // dir="auto": each message picks its own direction (e.g. Urdu is
            // right-to-left). wrap-anywhere keeps long links inside the bubble.
            <p dir="auto" className={cn("text-base leading-[1.4] whitespace-pre-wrap wrap-anywhere", (isMedia || kind) && "px-2 pt-1.5 pb-1", note && !isDeleted && "italic opacity-75")}>
              {isDeleted ? <BanIcon aria-hidden="true" className="mr-1.5 inline size-4 align-[-0.15em]" /> : null}
              {note ?? <RichText>{text}</RichText>}
            </p>
          ) : null}

          {openMenu ? (
            <MessageActions
              open={menuOpen}
              onOpenChange={setMenuOpen}
              anchor={bubbleRef}
              isOwn={isOwn}
              myReaction={myReaction}
              onReact={react}
              onReply={reply}
              onForward={isReady && DELETABLE_TYPES.includes(type) && (!kind || attachment) ? () => actions.forward(message, raw) : undefined}
              onCopy={isReady && text ? copy : undefined}
              onEdit={menuOpen && canAnswer && canEdit(message, myId) ? () => actions.edit(message, raw) : undefined}
              canDeleteForAll={!isDeleted && canDeleteForAll(message, myId, { isAdmin })}
              onDelete={(forEveryone) => actions.delete(message, forEveryone)}
            />
          ) : null}
        </div>
        <Reactions list={reactions} myId={myId} nameOf={nameOf} onRemove={() => actions.react(message, null)} />
        {message.status === "failed" ? (
          <p className="mt-1 flex items-center gap-2 text-sm">
            <CircleAlertIcon aria-hidden="true" className="size-4 text-destructive-foreground" />
            <span className="font-medium text-destructive-foreground">Not sent</span>
            <Button variant="secondary" size="sm" onClick={onRetry}>
              <RotateCwIcon aria-hidden="true" />
              Try again
            </Button>
          </p>
        ) : isLastInGroup || message.editedAt ? (
          <p className="mt-1 flex items-center gap-1 px-1.5 text-xs text-muted-foreground tabular-nums select-none">
            {message.editedAt ? <span>Edited</span> : null}
            {message.editedAt && isLastInGroup ? <span aria-hidden="true">·</span> : null}
            {!isLastInGroup ? null : message.status === "sending" ? (
              "Sending…"
            ) : (
              <>
                {time}
                {status ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span data-receipt={status} className={status === "read" ? "font-semibold text-brand" : undefined}>
                      {RECEIPT_LABELS[status]}
                    </span>
                  </>
                ) : null}
              </>
            )}
          </p>
        ) : null}
        {/* Only the last of a group shows its time; the others say it here. */}
        {isLastInGroup ? null : <span className="sr-only">{time}</span>}
      </div>
    </m.div>
  );
};

// A call in the history: an arrow for its direction (red when I missed it).
const CallRecord = ({ record, isOwn }) => {
  const { text, missed } = describeCall(record, isOwn);
  const [title, detail] = text.split(" · ");
  const Icon = missed ? PhoneMissedIcon : record.media === "video" ? VideoIcon : isOwn ? PhoneOutgoingIcon : record.outcome === "completed" ? PhoneIncomingIcon : PhoneIcon;
  return (
      <span className="flex items-center gap-3 py-1 pr-2">
        <span className={cn("grid size-10 shrink-0 place-items-center rounded-full bg-current/10", missed && "text-destructive-foreground")}>
          <Icon aria-hidden="true" className="size-5" />
        </span>
        <span>
          <span className="block font-semibold">{title}</span>
          <span className="block text-sm opacity-70">{detail ?? (missed ? "You can call back" : "Not answered")}</span>
        </span>
      </span>
  );
};

// The file part of a photo, video, voice or file message; `children` (the
// upload's progress) is drawn on top of it.
const Attachment = ({ kind, fileId, file, previewUrl, from, label, caption, children }) => {
  if (kind === "image") {
    return (
      <EncryptedImage fileId={fileId} file={file} previewUrl={previewUrl} alt={label} from={from} caption={caption}>
        {children}
      </EncryptedImage>
    );
  }
  if (kind === "audio") return <VoiceNote fileId={fileId} file={file} previewUrl={previewUrl} />;
  if (kind === "video") {
    return (
      <VideoAttachment fileId={fileId} file={file} previewUrl={previewUrl} from={from} label={label} caption={caption}>
        {children}
      </VideoAttachment>
    );
  }
  return <FileAttachment fileId={fileId} file={file} previewUrl={previewUrl} />;
};

export default MessageBubble;
