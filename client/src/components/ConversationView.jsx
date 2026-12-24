import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { ArrowDownIcon, LockIcon } from "lucide-react";
import socket from "../socket/socket.js";
import api from "../api/api.js";
import { encryptWith, rememberText, useConversationKey } from "../crypto/hooks.js";
import { encryptFile } from "../crypto/files.js";
import { downloadDecrypted, rememberFile } from "../lib/encryptedFiles.js";
import { forwardTo, takeForward } from "../lib/forwarding.js";
import { encodeText, parseAttachmentContent, parseText } from "../lib/messageContent.js";
import { encryptReaction } from "../lib/reactions.js";
import ChatSearch from "./ChatSearch.jsx";
import Composer from "./Composer.jsx";
import ForwardDialog from "./ForwardDialog.jsx";
import MessageBubble from "./MessageBubble.jsx";
import { buildTimeline } from "../lib/timeline.js";
import { useTypingPeople, useTypingSender } from "../socket/useTyping.js";
import { formatDayLabel } from "../lib/time.js";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toastManager } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

// Tells the server the user has seen this conversation, which clears the
// unread badge in all their tabs. Only while this browser tab is actually
// visible: a chat open in a background tab has not been read.
const markRead = (conversationId) => {
  if (document.visibilityState === "visible") {
    socket.emit("markRead", conversationId);
  }
};

// Oldest first; messages with the same timestamp are ordered by _id, the same
// tie-breaker the server uses for pages.
const byTime = (a, b) => a.createdAt.localeCompare(b.createdAt) || a._id.localeCompare(b._id);

// Combines two lists of messages without duplicates, oldest first.
const mergeMessages = (a, b) => {
  const byId = new Map([...a, ...b].map((message) => [message._id, message]));
  return [...byId.values()].sort(byTime);
};

// How long to wait for the server to confirm a message before calling it "Not sent".
const SEND_TIMEOUT_MS = 5000;
// Closer than this to the bottom counts as "at the newest message".
const NEAR_BOTTOM_PX = 80;

// Scrolled this close to the top, the messages before are loaded.
const NEAR_TOP_PX = 300;
// How far back a tapped quote is looked for (pages of older messages).
const JUMP_PAGES = 10;

// A message deleted for everyone: what stays of it here.
const asDeleted = (message, deletedBy) => ({ _id: message._id, conversationId: message.conversationId, clientId: message.clientId, sender: message.sender, createdAt: message.createdAt, messageType: "deleted", deletedBy });

// One open conversation: its messages, real-time updates and the input.
// Chat.jsx renders it with key={conversationId}, so switching conversation
// mounts a fresh instance and all of this state starts empty.
// peerPublicKey: the other participant's public key, needed to derive the
// conversation's encryption key (undefined until the conversation list loads).
// onPhotosChange(messages): the photo messages loaded so far (for the contact sheet).
// blocked: the user blocked this person (the composer gives way to a note
// with Unblock); onUnblock unblocks them. keyChanged: their public key isn't
// the one this device saw before (crypto/keyPins.js); onTrustKey accepts it.
// A group chat instead gets `group`: { name, cipher (lib/groupCipher.js),
// nameOf(userId), isAdmin }; messages then show who wrote them, and the lines
// the server adds ("Riya joined").
// chats: my chat list, to forward to. unreadCount: how many of these messages
// were unread on opening ("3 unread messages" goes above them).
// searching / onSearchClose: the search bar over the messages.
const ConversationView = ({
  conversationId,
  currentUser,
  peerPublicKey,
  peerName,
  receipts,
  onPhotosChange,
  blocked = false,
  onUnblock,
  keyChanged = false,
  onTrustKey,
  group,
  chats,
  unreadCount = 0,
  searching = false,
  onSearchClose,
}) => {
  const navigate = useNavigate();
  // The loaded messages and whether older ones exist on the server. Kept in
  // one state object because they always change together.
  const [history, setHistory] = useState({ messages: [], hasOlder: false });
  // First load of the history: "loading" | "ready" | "error".
  const [historyStatus, setHistoryStatus] = useState("loading");
  const unreadOnOpen = useRef(unreadCount);
  const [firstUnread] = useState(unreadCount);
  const [firstUnreadId, setFirstUnreadId] = useState(null);
  // Bumped by "Try again" to join and load once more.
  const [historyAttempt, setHistoryAttempt] = useState(0);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);
  // My messages that the server has not confirmed yet ("sending" or "failed"),
  // shown at the end of the chat. Each has a clientId: sending it again after
  // a failure can never create a second copy (the server checks the id).
  const [outbox, setOutbox] = useState([]);
  // Messages that arrived or were sent while this chat was open: only these
  // animate in (never the history loaded when opening or scrolling up).
  const [freshKeys, setFreshKeys] = useState(() => new Set());
  const markFresh = (key) => setFreshKeys((keys) => new Set(keys).add(key));
  // My messages being deleted: hidden at once, back if the server refuses.
  const [deletingIds, setDeletingIds] = useState(() => new Set());
  const composerRef = useRef(null);
  // The message being answered ({ quote, name }) or corrected ({ message, raw,
  // id, text }), and the one being forwarded ({ message, raw }).
  const [replyTo, setReplyTo] = useState(null);
  const [editing, setEditing] = useState(null);
  const [forwarding, setForwarding] = useState(null);
  const [highlightedId, setHighlightedId] = useState(null);
  const [isDropTarget, setIsDropTarget] = useState(false);

  // Scrolling. While the user is at the bottom, the chat follows new content
  // (new messages, text appearing after decryption, a taller composer). Once
  // they scroll up to read, it stays put and counts what arrives instead.
  const logRef = useRef(null);
  const contentRef = useRef(null);
  const isAtBottom = useRef(true); // true at first: a chat opens at the newest message
  const [unseenCount, setUnseenCount] = useState(0);
  const [isAway, setIsAway] = useState(false); // scrolled up: shows the way back down
  // Distance from the bottom saved before older messages are added on top.
  const distanceFromBottom = useRef(null);
  // The item at the top of the view when older messages were asked for, and
  // where it was: it is put back exactly there (see the layout effect).
  const scrollAnchor = useRef(null);
  const lastScrollTop = useRef(0);
  // The id comes from the URL now, so it can be wrong or belong to someone else.
  const [joinError, setJoinError] = useState(null);
  const currentUserId = currentUser._id;
  // AES key shared with the other participant (null while being derived), or
  // the group's cipher. Either one encrypts what is sent and decrypts what comes.
  const directKey = useConversationKey(conversationId, group ? undefined : peerPublicKey);
  const conversationKey = group ? group.cipher : directKey;
  const encryptText = (text) => encryptWith(conversationKey, text, currentUserId);
  const typing = useTypingSender(conversationId);
  const typingPeople = useTypingPeople(conversationId, currentUserId);
  const isPeerTyping = typingPeople.length > 0;
  const chatName = group ? group.name : peerName;
  const nameOf = useCallback((userId) => (group ? group.nameOf(userId) : (peerName ?? "")), [group, peerName]);

  // Receive real-time messages
  useEffect(() => {
    const handleNewMessage = (message) => {
      // Only messages of the chat on screen.
      if (message.conversationId === conversationId) {
        markFresh(message.clientId ?? message._id);
        setHistory((prev) => ({ ...prev, messages: mergeMessages(prev.messages, [message]) }));
        if (message.sender !== currentUserId && !isAtBottom.current) {
          setUnseenCount((count) => count + 1);
        }
        // Seen as it arrives (our own messages are never unread).
        if (message.sender !== currentUserId) {
          markRead(conversationId);
        }
      }
    };

    const change = (id, messageId, update) => {
      if (id !== conversationId) return;
      setHistory((prev) => ({ ...prev, messages: prev.messages.map((message) => (message._id === messageId ? update(message) : message)) }));
    };
    // Deleted for everyone (by its sender or an admin): a note stays in its place.
    const handleMessageDeleted = ({ conversationId: id, messageId, deletedBy }) => change(id, messageId, (message) => asDeleted(message, deletedBy));
    const handleMessageEdited = ({ conversationId: id, messageId, ciphertext, iv, epoch, editedAt }) =>
      change(id, messageId, (message) => ({ ...message, ciphertext, iv, epoch, editedAt }));
    const handleReactions = ({ conversationId: id, messageId, reactions }) => change(id, messageId, (message) => ({ ...message, reactions }));
    // Deleted for me, maybe in another tab.
    const handleMessageHidden = ({ conversationId: id, messageId }) => {
      if (id !== conversationId) return;
      setHistory((prev) => ({ ...prev, messages: prev.messages.filter((message) => message._id !== messageId) }));
    };

    const listeners = {
      newMessage: handleNewMessage,
      messageDeleted: handleMessageDeleted,
      messageEdited: handleMessageEdited,
      messageReactions: handleReactions,
      messageHidden: handleMessageHidden,
    };
    Object.entries(listeners).forEach(([event, listener]) => socket.on(event, listener));
    return () => Object.entries(listeners).forEach(([event, listener]) => socket.off(event, listener));
  }, [conversationId, currentUserId]);

  // Coming back to this browser tab with the chat open counts as reading it.
  useEffect(() => {
    const handleVisibilityChange = () => markRead(conversationId);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [conversationId]);

  // Join the conversation room, then load its history.
  useEffect(() => {
    // Set to true when the user switches conversation (or leaves the page),
    // so a slow response for the old conversation is thrown away.
    let ignore = false;

    // Join first, fetch second: anything sent after the join arrives through
    // the socket, anything before it is in the newest page. Merging by _id
    // removes the overlap.
    const joinAndLoadMessages = () => {
      socket.emit("joinConversation", conversationId, async (response) => {
        if (ignore) return;
        if (!response.success) {
          setJoinError(response.message);
          return;
        }

        try {
          const res = await api.get(`/conversations/${conversationId}/messages`);
          if (ignore) return;

          const { messages: newest, hasMore } = res.data;
          setHistory((prev) => {
            const newestIds = new Set(newest.map((message) => message._id));
            // After a reconnect we may have missed more than one page: then the
            // newest page doesn't touch what we have, and merging would hide
            // the gap. Start again from the newest page instead.
            const hasGap = hasMore && !prev.messages.some((message) => newestIds.has(message._id));
            if (prev.messages.length === 0 || hasGap) {
              return { messages: newest, hasOlder: hasMore };
            }
            // Overlap: keep the older pages already loaded (and hasOlder).
            return { ...prev, messages: mergeMessages(prev.messages, newest) };
          });
          setHistoryStatus("ready");
          // Where the unread ones start: fixed on opening, it doesn't move on.
          if (unreadOnOpen.current > 0) {
            const theirs = newest.filter((message) => message.sender !== currentUserId && !["system", "deleted"].includes(message.messageType));
            setFirstUnreadId(theirs.at(-unreadOnOpen.current)?._id ?? null);
            unreadOnOpen.current = 0;
          }
          markRead(conversationId);
        } catch (error) {
          console.error("Error fetching messages:", error);
          // Messages already on screen stay (a refetch after a reconnect failed);
          // otherwise there is nothing to show but the error.
          if (!ignore) setHistoryStatus((status) => (status === "ready" ? status : "error"));
        }
      });
    };

    // After a reconnect the server sees a brand-new socket with no rooms,
    // so join again (and refetch to fill the gap) on every "connect".
    if (socket.connected) {
      joinAndLoadMessages();
    }
    socket.on("connect", joinAndLoadMessages);

    return () => {
      ignore = true;
      socket.off("connect", joinAndLoadMessages);
      if (socket.connected) {
        socket.emit("leaveConversation", conversationId);
      }
    };
  }, [conversationId, currentUserId, historyAttempt, blocked]);

  const retryHistory = () => {
    setHistoryStatus("loading");
    setHistoryAttempt((attempt) => attempt + 1);
  };

  // Follow the content while at the bottom. ResizeObserver catches every size
  // change of the messages (and of the visible area), whatever caused it.
  useEffect(() => {
    const log = logRef.current;
    const observer = new ResizeObserver(() => {
      if (isAtBottom.current) log.scrollTop = log.scrollHeight;
    });
    observer.observe(log);
    observer.observe(contentRef.current);
    return () => observer.disconnect();
  }, []);

  // Older messages were added above: the message being read stays exactly
  // where it was instead of jumping down. React keeps each item's element, so
  // it is moved back by however far it moved (a day heading or the grouping
  // above it may change too, e.g. around midnight). If it is gone, the same
  // distance from the bottom is kept instead.
  useLayoutEffect(() => {
    if (distanceFromBottom.current === null) return;
    const log = logRef.current;
    const anchor = scrollAnchor.current;
    if (anchor?.element.isConnected) log.scrollTop += anchor.element.getBoundingClientRect().top - anchor.top;
    else log.scrollTop = log.scrollHeight - distanceFromBottom.current;
    distanceFromBottom.current = null;
    scrollAnchor.current = null;
  }, [history.messages]);

  // Only scrolling UP leaves the bottom. The browser also scrolls on its own
  // (scroll anchoring: when messages above grow, e.g. once decrypted, it
  // scrolls down to keep the view steady); that must not count as leaving.
  const handleScroll = () => {
    const log = logRef.current;
    if (log.scrollHeight - log.scrollTop - log.clientHeight < NEAR_BOTTOM_PX) {
      isAtBottom.current = true;
      setUnseenCount(0);
      setIsAway(false);
    } else if (log.scrollTop < lastScrollTop.current) {
      isAtBottom.current = false;
      setIsAway(true);
      if (log.scrollTop < NEAR_TOP_PX && history.hasOlder && !isLoadingOlder) loadOlderMessages();
    }
    lastScrollTop.current = log.scrollTop;
  };

  const scrollToBottom = ({ smooth = false } = {}) => {
    const log = logRef.current;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    isAtBottom.current = true;
    setUnseenCount(0);
    setIsAway(false);
    log.scrollTo({ top: log.scrollHeight, behavior: smooth && !reduceMotion ? "smooth" : "auto" });
  };

  // The page right before `before` (the oldest loaded message), added on top.
  // Resolves to that page's messages, or null if it couldn't be loaded.
  const loadPageBefore = async (before) => {
    const res = await api.get(`/conversations/${conversationId}/messages`, { params: { before } });
    const log = logRef.current;
    distanceFromBottom.current = log.scrollHeight - log.scrollTop;
    // The first message still (partly) in view. Not a day heading: when the
    // older messages are of the same day, its heading moves up above them.
    const viewTop = log.getBoundingClientRect().top;
    const element = [...contentRef.current.children].find(
      (child) => !["H2", "H3"].includes(child.tagName) && !child.hasAttribute("data-older") && child.getBoundingClientRect().bottom > viewTop,
    );
    scrollAnchor.current = element ? { element, top: element.getBoundingClientRect().top } : null;
    setHistory((prev) => ({ messages: mergeMessages(res.data.messages, prev.messages), hasOlder: res.data.hasMore }));
    return res.data;
  };
  const loadOlderMessages = async () => {
    setIsLoadingOlder(true);
    try {
      await loadPageBefore(history.messages[0]._id);
    } catch (error) {
      console.error("Error loading older messages:", error);
      toastManager.add({ type: "error", title: "Couldn't load older messages", description: "Check your connection and try again." });
    } finally {
      setIsLoadingOlder(false);
    }
  };

  // Scrolls to a message (a tapped quote, a search match) and lights it up. One
  // from long ago is loaded first.
  const jumpTo = async (messageId) => {
    let known = history.messages.some((message) => message._id === messageId);
    if (!known && history.hasOlder) {
      setIsLoadingOlder(true);
      try {
        let oldest = history.messages[0]._id;
        for (let page = 0; page < JUMP_PAGES && !known; page += 1) {
          const { messages, hasMore } = await loadPageBefore(oldest);
          known = messages.some((message) => message._id === messageId);
          if (!hasMore || !messages.length) break;
          oldest = messages[0]._id;
        }
      } catch (error) {
        console.error("Error looking for a message:", error);
      } finally {
        setIsLoadingOlder(false);
      }
    }
    if (!known) {
      toastManager.add({ title: "That message isn't here any more" });
      return;
    }
    isAtBottom.current = false;
    setIsAway(true);
    setHighlightedId(messageId);
  };
  useEffect(() => {
    if (!highlightedId) return;
    contentRef.current.querySelector(`[data-message-id="${highlightedId}"]`)?.scrollIntoView({ block: "center" });
    const timer = setTimeout(() => setHighlightedId(null), 1600);
    return () => clearTimeout(timer);
  }, [highlightedId]);

  const updateOutboxItem = (clientId, changes) =>
    setOutbox((prev) => prev.map((item) => (item.clientId === clientId ? { ...item, ...changes } : item)));
  const setOutboxStatus = (clientId, status) => updateOutboxItem(clientId, { status });

  // Sends one outbox message and waits for the server's confirmation. A photo,
  // video or file is uploaded first (encrypted, with progress); a retry skips
  // the upload if it already worked (fileId is kept on the item).
  const deliver = async (item) => {
    const { clientId } = item;
    let payload = item.encrypted;
    // While disconnected, Socket.IO would hold the message and send it later,
    // after it was already shown as "Not sent". Fail now; Retry sends it once
    // the connection is back.
    if (!socket.connected) {
      setOutboxStatus(clientId, "failed");
      return;
    }
    setOutboxStatus(clientId, "sending");

    if (item.attachmentContent) {
      let fileId = item.fileId;
      if (!fileId) {
        try {
          const res = await api.post(`/conversations/${conversationId}/uploads`, item.fileBytes, {
            params: { kind: item.messageType },
            headers: { "Content-Type": "application/octet-stream" },
            onUploadProgress: (e) => e.total && updateOutboxItem(clientId, { progress: e.loaded / e.total }),
          });
          fileId = res.data.fileId;
        } catch (error) {
          console.error("Attachment not sent:", error.response?.data?.message ?? error.message);
          setOutboxStatus(clientId, "failed");
          return;
        }
        // My own file: shown from the local copy, never downloaded again.
        rememberFile(fileId, item.previewUrl);
        updateOutboxItem(clientId, { fileId, progress: 1 });
      }
      payload = { ...item.encrypted, messageType: item.messageType, attachment: { fileId } };
    }

    // timeout(): if the server never answers, the callback still runs with an error.
    socket
      .timeout(SEND_TIMEOUT_MS)
      .emit("sendMessage", { conversationId, clientId, ...payload }, async (err, response) => {
        // A group whose key just changed (or must change: someone left): get
        // the new key, encrypt the message again and send it once more.
        if (!err && response.reason && conversationKey.refresh && !item.encryptedAgain) {
          try {
            await conversationKey.refresh(response.reason);
            const plain = item.attachmentContent ? JSON.stringify(item.attachmentContent) : item.text;
            const encrypted = await conversationKey.encrypt(plain);
            rememberText(conversationKey, encrypted, currentUserId, plain);
            updateOutboxItem(clientId, { encrypted, encryptedAgain: true });
            deliver({ ...item, encrypted, encryptedAgain: true, fileId: payload.attachment?.fileId ?? item.fileId });
            return;
          } catch (error) {
            console.error("Message not sent: the group's key could not be updated", error);
          }
        }
        if (err || !response.success) {
          console.error("Message not sent:", err ? "Server did not respond" : response.message);
          setOutboxStatus(clientId, "failed");
          return;
        }
        // Usually "newMessage" already added it; after a retry of a message
        // that was saved the first time, the confirmation is the only copy.
        setHistory((prev) => ({ ...prev, messages: mergeMessages(prev.messages, [response.message]) }));
        setOutbox((prev) => prev.filter((item) => item.clientId !== clientId));
      });
  };

  // Asks the server for a change to a message; resolves to its answer. Says why
  // when it refuses (or can't be reached), under `title`.
  const request = (event, payload, title) =>
    new Promise((resolve) => {
      const refuse = (description) => {
        toastManager.add({ type: "error", title, description });
        resolve({ success: false });
      };
      if (!socket.connected) {
        refuse("You're offline. Try again when you're back online.");
        return;
      }
      socket.timeout(SEND_TIMEOUT_MS).emit(event, { conversationId, ...payload }, (error, response) => {
        if (error) refuse("Check your connection and try again.");
        else if (response.success) resolve(response);
        else if (response.reason === "epoch" || response.reason === "rotate") resolve(response);
        else refuse(response.message);
      });
    });
  // The same for something encrypted (a reaction, a corrected text): in a group
  // whose key just changed it is encrypted again with the new one.
  const requestEncrypted = async (event, encrypt, payloadFor, title) => {
    try {
      let response = await request(event, payloadFor(await encrypt()), title);
      if (response.reason && conversationKey.refresh) {
        await conversationKey.refresh(response.reason);
        response = await request(event, payloadFor(await encrypt()), title);
      }
      return response.success;
    } catch (error) {
      console.error(title, error);
      toastManager.add({ type: "error", title, description: "Please try again." });
      return false;
    }
  };

  // Hidden at once; back if the server refuses.
  const deleteMessage = async (message, forEveryone) => {
    setDeletingIds((ids) => new Set(ids).add(message._id));
    composerRef.current?.focus();
    const { success } = await request(forEveryone ? "deleteMessage" : "hideMessage", { messageId: message._id }, "Couldn't delete the message");
    if (success) {
      setHistory((prev) => ({
        ...prev,
        messages: forEveryone
          ? prev.messages.map((item) => (item._id === message._id ? asDeleted(item, currentUserId) : item))
          : prev.messages.filter((item) => item._id !== message._id),
      }));
    }
    setDeletingIds((ids) => {
      const next = new Set(ids);
      next.delete(message._id);
      return next;
    });
  };

  const reactTo = (message, emoji) =>
    requestEncrypted(
      "reactMessage",
      () => (emoji === null ? null : encryptReaction(conversationKey, message._id, emoji, currentUserId)),
      (reaction) => ({ messageId: message._id, reaction }),
      "Couldn't react",
    );

  // The corrected text keeps what the message answered.
  const saveEdit = async (text) => {
    const { message, raw } = editing;
    setEditing(null);
    const { text: before, ...rest } = parseText(raw);
    if (text === before) return;
    const next = encodeText(text, rest);
    await requestEncrypted(
      "editMessage",
      async () => {
        const encrypted = await encryptText(next);
        rememberText(conversationKey, encrypted, currentUserId, next);
        return encrypted;
      },
      (encrypted) => ({ messageId: message._id, ...encrypted }),
      "Couldn't edit the message",
    );
  };

  // Puts a message on its way: shown at once, then delivered.
  const enqueue = (details) => {
    const clientId = crypto.randomUUID();
    const item = { _id: `pending-${clientId}`, clientId, sender: currentUserId, createdAt: new Date().toISOString(), status: "sending", ...details };
    markFresh(clientId);
    setOutbox((prev) => [...prev, item]);
    // Sending means you want to see your message, even if you had scrolled up.
    scrollToBottom();
    deliver(item);
  };

  // A text, encrypted in the browser; the server only gets ciphertext.
  // Resolves to false if it couldn't be encrypted (nothing was sent).
  const sendText = async (text, extra = { replyTo: replyTo?.quote }) => {
    setReplyTo(null);
    const plain = encodeText(text, extra);
    try {
      const encrypted = await encryptText(plain);
      // The server's copy of this message then shows without decrypting again.
      rememberText(conversationKey, encrypted, currentUserId, plain);
      enqueue({ messageType: "text", text: plain, encrypted });
      return true;
    } catch (error) {
      console.error("Message not sent: could not encrypt it", error);
      return false;
    }
  };

  // Photos, videos, files or a voice message; the caption goes with the first.
  // Each file gets its own key (see crypto/files.js); that key, its details and
  // the caption travel in the message, encrypted like any text.
  const sendFiles = async (files, caption, extra = { replyTo: replyTo?.quote }) => {
    setReplyTo(null);
    try {
      const ready = await Promise.all(
        files.map(async (file, i) => {
          const { ciphertext, key, iv } = await encryptFile(await file.blob.arrayBuffer());
          const { mime, name, width, height, duration, peaks } = file;
          const content = {
            caption: i === 0 ? caption : "",
            file: { key, iv, mime, name, size: file.blob.size, width, height, duration, ...(peaks ? { peaks } : {}) },
            ...(i === 0 ? extra : {}),
          };
          const plain = JSON.stringify(content);
          const encrypted = await encryptText(plain);
          rememberText(conversationKey, encrypted, currentUserId, plain);
          return { messageType: file.kind, attachmentContent: content, previewUrl: file.previewUrl, fileBytes: ciphertext, fileId: null, progress: 0, encrypted };
        }),
      );
      ready.forEach(enqueue);
      return true;
    } catch (error) {
      console.error("Not sent: could not encrypt it", error);
      return false;
    }
  };

  // Forwarding: this chat's message is opened here and sent again, with a new
  // key, by the chat it goes to (it has that chat's key; lib/forwarding.js).
  const forward = async (targetId) => {
    const { message, raw } = forwarding;
    setForwarding(null);
    let item = { conversationId: targetId, text: parseText(raw).text };
    if (message.attachment) {
      const { caption, file } = parseAttachmentContent(raw);
      try {
        const blob = await downloadDecrypted(message.attachment.fileId, file, message.messageType);
        item = { conversationId: targetId, text: caption, file: { ...file, kind: message.messageType, blob, previewUrl: URL.createObjectURL(blob) } };
      } catch (error) {
        console.error("Could not forward the file:", error);
        toastManager.add({ type: "error", title: "Couldn't forward it", description: "Check your connection and try again." });
        return;
      }
    }
    forwardTo(item);
    if (targetId === conversationId) sendForwarded();
    else navigate(`/chat/${targetId}`);
  };
  const sendForwarded = () => {
    const item = takeForward(conversationId);
    if (!item) return;
    if (item.file) sendFiles([item.file], item.text, { forwarded: true });
    else sendText(item.text, { forwarded: true });
  };
  const sendWaiting = useEffectEvent(sendForwarded);
  const isReady = Boolean(conversationKey) && historyStatus === "ready";
  useEffect(() => {
    if (isReady) sendWaiting();
  }, [isReady]);

  const canWrite = Boolean(conversationKey) && !blocked && !keyChanged;
  const actions = {
    react: reactTo,
    reply: (quote) => {
      setEditing(null);
      setReplyTo({ quote, name: quote.sender === currentUserId ? "You" : nameOf(quote.sender) });
    },
    edit: (message, raw) => {
      setReplyTo(null);
      setEditing({ message, raw, id: message._id, text: parseText(raw).text });
    },
    forward: (message, raw) => setForwarding({ message, raw }),
    delete: deleteMessage,
    jumpTo,
  };

  // A message is confirmed once the server's copy (same clientId) is in the
  // history, even if its confirmation got lost (e.g. it came in a refetch).
  const confirmedClientIds = new Set(history.messages.map((message) => message.clientId));

  useEffect(() => {
    onPhotosChange?.(history.messages.filter((message) => message.messageType === "image"));
  }, [history.messages, onPhotosChange]);
  const pending = outbox.filter((item) => !confirmedClientIds.has(item.clientId));

  const shown = useMemo(() => history.messages.filter((message) => !deletingIds.has(message._id)), [history.messages, deletingIds]);

  if (joinError) {
    return (
      <div role="alert" className="m-auto p-8 text-center">
        <p className="text-lg font-semibold">This chat can&apos;t be opened</p>
        <p className="mt-1 text-muted-foreground">{joinError}</p>
      </div>
    );
  }

  return (
    // Fills the space under the chat header: messages scroll, the composer stays
    // at the bottom. Files dropped anywhere on it are added to the composer.
    <div
      className="relative flex min-h-0 flex-1 flex-col"
      onDragOver={(e) => {
        if (!canWrite || editing || !e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setIsDropTarget(true);
      }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget) && setIsDropTarget(false)}
      onDrop={(e) => {
        if (!isDropTarget) return;
        e.preventDefault();
        setIsDropTarget(false);
        composerRef.current?.addFiles(e.dataTransfer.files);
      }}
    >
      {isDropTarget ? (
        <div className="pointer-events-none absolute inset-3 z-20 grid place-items-center rounded-3xl border-2 border-dashed border-brand bg-background/85">
          <p className="font-heading text-2xl">Drop to send in this chat</p>
        </div>
      ) : null}
      {searching ? (
        <ChatSearch
          messages={shown}
          conversationKey={conversationKey}
          onShow={jumpTo}
          hasOlder={history.hasOlder}
          onLoadOlder={loadOlderMessages}
          isLoadingOlder={isLoadingOlder}
          onClose={onSearchClose}
        />
      ) : null}
      <div className="relative flex min-h-0 flex-1 flex-col">
        {/* role="log": the ARIA role for chat history; screen readers announce
            new messages added to it. */}
        <div ref={logRef} role="log" aria-label="Messages" onScroll={handleScroll} className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain">
          <div ref={contentRef} className="mx-auto max-w-5xl px-3 pt-3 pb-4 md:px-6 lg:px-10">
            <h2 className="sr-only">Messages</h2>

            {/* Older ones load on their own when you scroll up; the button is for
                keyboards. */}
            {history.hasOlder ? (
              <div data-older className="mb-3 flex justify-center">
                <Button variant="secondary" size="sm" className="bg-bubble" onClick={loadOlderMessages} loading={isLoadingOlder}>
                  Older messages
                </Button>
              </div>
            ) : null}

            {historyStatus === "loading" ? (
              // Skeletons only if loading takes longer than half a second.
              <div role="status" className="reveal-late">
                <span className="sr-only">Loading messages...</span>
                {["w-40", "w-56", "w-32", "w-48", "w-36"].map((width, i) => (
                  <div key={width} className={cn("mt-3 flex", i % 2 ? "justify-end" : "justify-start")}>
                    <Skeleton className={cn("h-10 max-w-[70%] rounded-2xl bg-bubble", width)} />
                  </div>
                ))}
              </div>
            ) : historyStatus === "error" ? (
              <div role="alert" className="flex flex-col items-center px-6 py-16 text-center">
                <p className="text-lg font-semibold">Messages didn&apos;t load</p>
                <p className="mt-1 text-muted-foreground">Check your connection and try again.</p>
                <Button className="mt-4" onClick={retryHistory}>
                  Try again
                </Button>
              </div>
            ) : (
              <p className="mx-auto mt-2 mb-3 flex w-fit max-w-lg items-start gap-1.5 px-3 text-center text-[0.8125rem] leading-snug text-muted-foreground">
                <LockIcon aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                Only people in this chat can read or listen to it. Not even OpenChat.
              </p>
            )}
            {historyStatus === "ready" && shown.length === 0 && pending.length === 0 && canWrite ? (
              <div className="flex flex-col items-center px-6 py-12 text-center">
                <Button variant="secondary" size="lg" className="bg-bubble" onClick={() => sendText("👋")}>
                  <span aria-hidden="true" className="text-2xl">
                    👋
                  </span>
                  Wave at {group ? "everyone" : (chatName?.split(" ")[0] ?? "them")}
                </Button>
              </div>
            ) : null}

            {buildTimeline([...shown, ...pending]).flatMap((item) => {
              if (item.type === "day") {
                return (
                  // A heading per day, so screen-reader users can jump between days.
                  <h3 key={item.key} className="mt-6 mb-1 text-center font-sans text-[0.8125rem] font-semibold tracking-normal text-muted-foreground">
                    <time dateTime={item.date}>{formatDayLabel(item.date)}</time>
                  </h3>
                );
              }
              const { message } = item;
              const row =
                message.messageType === "system" ? (
                  <SystemLine key={item.key} message={message} currentUserId={currentUserId} />
                ) : (
                  <MessageBubble
                    key={item.key}
                    message={message}
                    conversationKey={conversationKey}
                    myId={currentUserId}
                    nameOf={nameOf}
                    inGroup={Boolean(group)}
                    isFirstInGroup={item.isFirstInGroup}
                    isLastInGroup={item.isLastInGroup}
                    receipts={receipts}
                    isAdmin={group?.isAdmin}
                    canWrite={canWrite}
                    actions={actions}
                    onRetry={message.status ? () => deliver(message) : undefined}
                    animateIn={freshKeys.has(item.key)}
                    isHighlighted={highlightedId === message._id}
                  />
                );
              return message._id === firstUnreadId
                ? [
                    <p key="unread" className="mt-5 mb-1 flex items-center gap-3 text-[0.8125rem] font-semibold text-brand before:h-px before:flex-1 before:bg-brand/30 after:h-px after:flex-1 after:bg-brand/30">
                      {firstUnread} unread {firstUnread === 1 ? "message" : "messages"}
                    </p>,
                    row,
                  ]
                : row;
            })}

            {isPeerTyping ? (
              <div aria-hidden="true" data-typing-bubble className="mt-2.5 flex h-10 w-fit items-center gap-1 rounded-[1.375rem] rounded-bl-md bg-bubble px-4">
                {[0, 1, 2].map((dot) => (
                  <span key={dot} className="size-2 animate-bounce rounded-full bg-muted-foreground/60" style={{ animationDelay: `${dot * 140}ms`, animationDuration: "900ms" }} />
                ))}
              </div>
            ) : null}
          </div>
        </div>

        {/* The dots above are for the eyes; this says it to screen readers.
            Always present, so they announce the text when it appears. */}
        <p role="status" className="sr-only">
          {!isPeerTyping ? "" : `${typingPeople.map((id) => nameOf(id) || "The other person").join(", ")} ${typingPeople.length > 1 ? "are" : "is"} typing`}
        </p>

        {isAway ? (
          <Button
            size="icon-xl"
            variant="secondary"
            className="absolute right-3 bottom-3 bg-bubble shadow-md hover:bg-bubble md:right-6"
            aria-label={unseenCount ? `${unseenCount} new ${unseenCount === 1 ? "message" : "messages"}. Go to the newest` : "Go to the newest message"}
            onClick={() => scrollToBottom({ smooth: true })}
          >
            <ArrowDownIcon aria-hidden="true" />
            {unseenCount ? (
              <span aria-hidden="true" className="absolute -top-1.5 left-1/2 grid h-5 min-w-5 -translate-x-1/2 place-items-center rounded-full bg-primary px-1.5 text-xs font-bold text-primary-foreground tabular-nums">
                {unseenCount}
              </span>
            ) : null}
          </Button>
        ) : null}
      </div>
      {blocked ? (
        <BlockedNote peerName={peerName} onUnblock={onUnblock} />
      ) : keyChanged ? (
        <KeyChangedNote peerName={peerName} onTrust={onTrustKey} />
      ) : (
        <Composer
          ref={composerRef}
          conversationId={conversationId}
          disabled={!conversationKey}
          typing={typing}
          replyTo={replyTo}
          onCancelReply={() => setReplyTo(null)}
          editing={editing}
          onCancelEdit={() => setEditing(null)}
          onSendText={(text) => sendText(text)}
          onSendFiles={(files, caption) => sendFiles(files, caption)}
          onSaveEdit={saveEdit}
        />
      )}
      <ForwardDialog open={Boolean(forwarding)} onOpenChange={(open) => !open && setForwarding(null)} chats={chats} myId={currentUserId} onChoose={forward} />
    </div>
  );
};

// A line the server adds to a group's history: who joined, left or was
// removed, a new name, a new admin.
const SYSTEM_TEXT = {
  created: (who) => `${who} created the group`,
  joined: (who) => `${who} joined`,
  left: (who) => `${who} left`,
  removed: (who, by) => `${by} removed ${who}`,
  renamed: (who, _by, name) => `${who} renamed the group to “${name}”`,
  admin: (who, by) => `${by} made ${who} an admin`,
};
const SystemLine = ({ message, currentUserId }) => {
  // "You" when I did it, "you" when it was done to me ("Riya made you an admin").
  const name = (person, { done: isObject = false } = {}) =>
    !person ? "someone" : person._id === currentUserId ? (isObject ? "you" : "You") : person.name || person.username;
  const { kind, user, by, name: groupName } = message.system ?? {};
  const doneTo = kind === "removed" || kind === "admin";
  const text = (SYSTEM_TEXT[kind] ?? SYSTEM_TEXT.joined)(name(user, { done: doneTo }), name(by), groupName);
  return (
    <p className="mx-auto mt-3 w-fit max-w-[85%] text-center text-[0.8125rem] text-muted-foreground">{text}</p>
  );
};

// In place of the composer while the other person's key looks different from
// the one this device saw before: nothing is sent until the user trusts it.
const KeyChangedNote = ({ peerName, onTrust }) => (
  <div role="alert" className="shrink-0 border-t border-border bg-background px-5 pt-4 pb-5 md:px-8 md:pb-6">
    <p className="text-lg font-semibold">{peerName}&apos;s security key has changed</p>
    <p className="mt-1 max-w-2xl text-muted-foreground">
      Someone may be trying to read this chat. Open the menu (⋮) above, choose &ldquo;Safety number&rdquo; and compare it with {peerName} in
      person or on another app. Only if it matches, trust the new key. (Older messages may no longer open.)
    </p>
    <Button variant="outline" onClick={onTrust} className="mt-3 max-sm:h-auto max-sm:py-2 max-sm:whitespace-normal">
      The numbers match: trust the new key
    </Button>
  </div>
);

// In place of the composer while the user has blocked this person.
const BlockedNote = ({ peerName, onUnblock }) => {
  const [busy, setBusy] = useState(false);
  const unblock = async () => {
    setBusy(true);
    try {
      await onUnblock();
    } finally {
      setBusy(false);
    }
  };
  return (
    <div role="status" className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-border bg-background px-5 pt-4 pb-5 md:px-8">
      <p className="max-w-md">
        <span className="font-semibold">You blocked {peerName}.</span>{" "}
        <span className="text-muted-foreground">Neither of you can message or call the other.</span>
      </p>
      <Button variant="outline" loading={busy} onClick={unblock}>
        Unblock {peerName}
      </Button>
    </div>
  );
};

export default ConversationView;
