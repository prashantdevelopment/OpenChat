import ChatRow from "./ChatRow.jsx";
import { useDecryptedText } from "../crypto/hooks.js";
import { useGroupCipher } from "../lib/groupCipher.js";
import { describeMessage } from "../lib/messageContent.js";
import { memberCount } from "../lib/groups.js";
import { receiptStatus } from "../lib/receipts.js";

// A group in the chat list: like a 1:1 chat, with who wrote the last message
// ("Riya: Photo"). Decrypted here with the group's key.
const GroupListItem = ({ group, currentUserId, nameOf, onMuteChange }) => {
  const cipher = useGroupCipher(group._id);
  const { lastMessage, lastMessageAt, receipts } = group;
  const { text, failed } = useDecryptedText(cipher, lastMessage, lastMessage?.sender);
  const isMine = lastMessage?.sender === currentUserId;

  let preview = memberCount(group.members.length);
  if (lastMessage?.ciphertext) {
    const body = failed ? "Can't open this message on this device" : text === undefined ? "…" : describeMessage(lastMessage.messageType, text, { isMine });
    preview = isMine ? `You: ${body}` : `${nameOf(lastMessage.sender).split(" ")[0]}: ${body}`;
  }

  return (
    <ChatRow
      chat={group}
      name={group.name}
      avatar={{ square: true }}
      preview={preview}
      receipt={isMine && lastMessage.ciphertext ? receiptStatus({ createdAt: lastMessageAt }, receipts) : null}
      onMuteChange={onMuteChange}
    />
  );
};

export default GroupListItem;
