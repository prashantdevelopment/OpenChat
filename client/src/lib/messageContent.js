import { formatDuration } from "./attachments.js";

// What a message holds once decrypted.
// - A plain text message: the text itself.
// - A text that answers another message or was forwarded: TEXT_MARK + JSON
//   ({ text, replyTo, forwarded }). The mark starts with a control character
//   nobody types, so ordinary text is never mistaken for it.
// - Photo, video, voice and file messages: JSON with the caption and the file's
//   key and details ({ caption, file: { key, iv, mime, name, size, width,
//   height, duration, peaks }, replyTo, forwarded }).
// All of it is inside the ciphertext: the server doesn't know what is a reply.
const TEXT_MARK = "\u0001oc1:";
const QUOTE_LENGTH = 120;
const KINDS = ["text", "image", "video", "audio", "file"];

// The message being answered: { id, sender, kind, text } (a short extract, so
// the quote can be shown even if the original isn't loaded).
const parseReplyTo = (value) => {
  if (typeof value?.id !== "string" || typeof value.sender !== "string") return null;
  return {
    id: value.id,
    sender: value.sender,
    kind: KINDS.includes(value.kind) ? value.kind : "text",
    text: typeof value.text === "string" ? value.text.slice(0, QUOTE_LENGTH) : "",
  };
};

export const encodeText = (text, { replyTo, forwarded } = {}) =>
  replyTo || forwarded ? TEXT_MARK + JSON.stringify({ text, ...(replyTo ? { replyTo } : {}), ...(forwarded ? { forwarded: true } : {}) }) : text;

export const parseText = (raw) => {
  if (raw?.startsWith(TEXT_MARK)) {
    try {
      const content = JSON.parse(raw.slice(TEXT_MARK.length));
      if (typeof content?.text === "string") return { text: content.text, replyTo: parseReplyTo(content.replyTo), forwarded: content.forwarded === true };
    } catch {
      // Not ours after all: shown as it is.
    }
  }
  return { text: raw, replyTo: null, forwarded: false };
};

export const parseAttachmentContent = (text) => {
  try {
    const content = JSON.parse(text);
    const { file } = content ?? {};
    if (typeof file?.key !== "string" || typeof file?.iv !== "string") return null;
    return {
      caption: typeof content.caption === "string" ? content.caption : "",
      replyTo: parseReplyTo(content.replyTo),
      forwarded: content.forwarded === true,
      file: {
        key: file.key,
        iv: file.iv,
        mime: typeof file.mime === "string" ? file.mime : "",
        name: typeof file.name === "string" ? file.name : "",
        size: Number(file.size) || 0,
        width: Number(file.width) || 0,
        height: Number(file.height) || 0,
        duration: Number(file.duration) || 0,
        // A voice message's loudness over time, one digit (0-9) per bar.
        peaks: typeof file.peaks === "string" && /^\d{8,64}$/.test(file.peaks) ? file.peaks : "",
      },
    };
  } catch {
    return null;
  }
};

// What a reply to this (decrypted) message quotes.
export const quoteOf = (message, raw) => {
  const kind = KINDS.includes(message.messageType) ? message.messageType : "text";
  const content = kind === "text" ? parseText(raw).text : describeMessage(kind, raw);
  // By characters, not UTF-16 units: an emoji is never cut in half.
  return { id: message._id, sender: message.sender, kind, text: [...content].slice(0, 100).join("").slice(0, QUOTE_LENGTH) };
};

// Call records (messageType "call", saved by the caller when a call ends):
// { media: "audio" | "video", outcome, duration } where outcome is
// "completed", "missed" (no answer), "cancelled", "declined", "busy" or "failed".
const OUTCOMES = ["completed", "missed", "cancelled", "declined", "busy", "failed"];
export const parseCallContent = (text) => {
  try {
    const { media, outcome, duration } = JSON.parse(text) ?? {};
    if (!OUTCOMES.includes(outcome)) return null;
    return { media: media === "video" ? "video" : "audio", outcome, duration: Number(duration) || 0 };
  } catch {
    return null;
  }
};

// How a call record reads for me: as the caller ("Outgoing voice call · 2:31",
// "... · No answer") or as the person called ("Missed video call", in red).
export const describeCall = ({ media, outcome, duration }, isMine) => {
  const kind = media === "video" ? "video call" : "voice call";
  if (isMine) {
    const detail = { completed: formatDuration(duration), missed: "No answer", cancelled: "Cancelled", declined: "Declined", busy: "Busy", failed: "Failed" }[outcome];
    return { text: `Outgoing ${kind} · ${detail}`, missed: false };
  }
  if (outcome === "completed") return { text: `Incoming ${kind} · ${formatDuration(duration)}`, missed: false };
  if (outcome === "declined") return { text: `Declined ${kind}`, missed: false };
  if (outcome === "failed") return { text: `Incoming ${kind} · Failed`, missed: false };
  return { text: `Missed ${kind}`, missed: true }; // no answer, cancelled or busy: I missed it
};

const LABELS = { image: "Photo", video: "Video", audio: "Voice message", file: "File" };

// One line for the chat list and notifications: "Photo", "Video: caption",
// "Voice message (0:12)", "File: report.pdf", "Missed voice call".
// isMine: whether I sent it (call records read differently for each side).
export const describeMessage = (messageType, text, { isMine = false } = {}) => {
  if (messageType === "call") {
    const call = parseCallContent(text);
    return call ? describeCall(call, isMine).text : "Call";
  }
  if (messageType === "text" || !LABELS[messageType]) return parseText(text).text;
  const label = LABELS[messageType];
  const content = parseAttachmentContent(text);
  if (messageType === "audio") return content?.file.duration ? `${label} (${formatDuration(content.file.duration)})` : label;
  const detail = messageType === "file" ? content?.file.name || content?.caption : content?.caption;
  return detail ? `${label}: ${detail}` : label;
};

// What stays in place of a message deleted for everyone. deletedBy: an admin
// removed someone else's message.
export const deletedText = ({ sender, deletedBy }, myId) => {
  if ((deletedBy ?? sender) === myId) return "You deleted this message";
  return deletedBy && deletedBy !== sender ? "An admin deleted this message" : "This message was deleted";
};
