// Tick status of one of my messages, from the other person's receipt times
// ({ deliveredAt, readAt } of the conversation, see the server's receiptsFor):
// "read" if they read the chat after it was sent, "delivered" if their app
// received it, "sent" if it is only on the server so far.
export const receiptStatus = (message, receipts) => {
  const sentAt = new Date(message.createdAt);
  if (receipts?.readAt && sentAt <= new Date(receipts.readAt)) return "read";
  if (receipts?.deliveredAt && sentAt <= new Date(receipts.deliveredAt)) return "delivered";
  return "sent";
};

// Said in words under my last message, not with ticks.
export const RECEIPT_LABELS = { sent: "Sent", delivered: "Delivered", read: "Seen" };

// Receipt times only move forward (an older event can arrive late).
const later = (a, b) => (!a ? b : !b ? a : new Date(a) >= new Date(b) ? a : b);
export const mergeReceipts = (current, update) => ({
  deliveredAt: later(current?.deliveredAt ?? null, update.deliveredAt ?? null),
  readAt: later(current?.readAt ?? null, update.readAt ?? null),
});

// What can still be done with a message; the server checks the same.
// Delete for everyone: my own (a group's admins: anyone's), within 2 days.
// Edit: my own text, within 15 minutes.
export const DELETABLE_TYPES = ["text", "image", "video", "audio", "file"];
export const DELETE_WINDOW_MS = 2 * 24 * 60 * 60 * 1000;
export const EDIT_WINDOW_MS = 15 * 60 * 1000;

const ageOf = (message, now) => now - new Date(message.createdAt).getTime();
export const canDeleteForAll = (message, myId, { isAdmin = false, now = Date.now() } = {}) =>
  DELETABLE_TYPES.includes(message.messageType ?? "text") && (message.sender === myId || isAdmin) && ageOf(message, now) <= DELETE_WINDOW_MS;
export const canEdit = (message, myId, now = Date.now()) =>
  (message.messageType ?? "text") === "text" && message.sender === myId && ageOf(message, now) <= EDIT_WINDOW_MS;
