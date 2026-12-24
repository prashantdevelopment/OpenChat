import ChatRow from "./ChatRow.jsx";
import { useConversationKey, useDecryptedText } from "../crypto/hooks.js";
import { describeMessage } from "../lib/messageContent.js";
import { displayName } from "../lib/people.js";
import { receiptStatus } from "../lib/receipts.js";

// A 1:1 chat in the list. Its last message is encrypted too, so it is
// decrypted here.
const ConversationListItem = ({ conversation, currentUserId, onMuteChange }) => {
  const peer = conversation.participants.find((participant) => participant._id !== currentUserId);
  const conversationKey = useConversationKey(conversation._id, peer?.publicKey);
  const { lastMessage, lastMessageAt, receipts } = conversation;
  const { text, failed } = useDecryptedText(conversationKey, lastMessage, lastMessage?.sender);
  const isMine = lastMessage?.sender === currentUserId;

  let preview = "Say hello";
  if (lastMessage?.ciphertext) {
    preview = failed ? "Can't open this message on this device" : text === undefined ? "…" : describeMessage(lastMessage.messageType, text, { isMine });
    if (isMine && lastMessage.messageType !== "call") preview = `You: ${preview}`;
  }
  // Call records say who called instead.
  const hasReceipt = isMine && lastMessage.ciphertext && lastMessage.messageType !== "call";

  return (
    <ChatRow
      chat={conversation}
      name={displayName(peer)}
      avatar={{ avatarId: peer?.avatar, online: peer?.online }}
      preview={preview}
      receipt={hasReceipt ? receiptStatus({ createdAt: lastMessageAt }, receipts) : null}
      onMuteChange={onMuteChange}
    />
  );
};

export default ConversationListItem;
