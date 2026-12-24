// A message being forwarded: chosen in one chat, sent by the chat it goes to
// (which has that chat's key). Kept in memory for the moment in between.
// { conversationId, text } and for a file also `file` (as the composer makes it)
let waiting = null;

export const forwardTo = (forward) => {
  waiting = forward;
};
export const takeForward = (conversationId) => {
  if (waiting?.conversationId !== conversationId) return null;
  const forward = waiting;
  waiting = null;
  return forward;
};
