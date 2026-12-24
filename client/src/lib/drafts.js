import { useSyncExternalStore } from "react";

// What was typed in a chat but not sent, kept while the app is open (in memory
// only: message text is never written to the device unencrypted).
const drafts = new Map(); // conversationId -> text
const listeners = new Set();

export const getDraft = (conversationId) => drafts.get(conversationId) ?? "";

export const setDraft = (conversationId, text) => {
  if (getDraft(conversationId) === text) return;
  if (text.trim()) drafts.set(conversationId, text);
  else drafts.delete(conversationId);
  listeners.forEach((listener) => listener());
};

// Logging out: the next person on this device starts empty.
export const clearDrafts = () => drafts.clear();

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const useDraft = (conversationId) => useSyncExternalStore(subscribe, () => getDraft(conversationId));
