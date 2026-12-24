import { useEffect, useState } from "react";
import { encryptWith, readEncrypted } from "../crypto/hooks.js";

// Emoji reactions, encrypted like messages. The plain text names the message
// it belongs to (the server can't move a reaction to another message) and is
// padded to one size (the length can't give the emoji away).
export const QUICK_REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🙏"];
const PADDED_BYTES = 64; // the server only takes this size

export const packReaction = (messageId, emoji) => {
  const text = `${messageId}|${emoji}`;
  return text + " ".repeat(Math.max(0, PADDED_BYTES - new TextEncoder().encode(text).length));
};

export const unpackReaction = (messageId, text) => {
  const [id, emoji = ""] = text.split("|");
  return id === messageId && /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20E3/u.test(emoji) ? emoji.trim() : null;
};

export const encryptReaction = (key, messageId, emoji, myId) => encryptWith(key, packReaction(messageId, emoji), myId);

// A message's reactions, decrypted: [{ user, emoji }].
export const useReactions = (key, message) => {
  const { _id: messageId, reactions } = message;
  const [result, setResult] = useState({ source: null, list: [] });
  useEffect(() => {
    if (!key || !reactions?.length) return;
    let ignore = false;
    Promise.all(
      reactions.map((reaction) =>
        readEncrypted(key, reaction, reaction.user)
          .then((text) => ({ user: reaction.user, emoji: unpackReaction(messageId, text) }))
          .catch(() => null),
      ),
    ).then((list) => !ignore && setResult({ source: reactions, list: list.filter((item) => item?.emoji) }));
    return () => {
      ignore = true;
    };
  }, [key, messageId, reactions]);
  // While a change is being decrypted, the reactions before it stay on screen.
  return reactions?.length ? result.list : [];
};

// [{ emoji, users }], the most used first.
export const groupReactions = (list) => {
  const byEmoji = new Map();
  list.forEach(({ user, emoji }) => byEmoji.set(emoji, [...(byEmoji.get(emoji) ?? []), user]));
  return [...byEmoji].map(([emoji, users]) => ({ emoji, users })).sort((a, b) => b.users.length - a.users.length);
};
