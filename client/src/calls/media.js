import api from "../api/api.js";

// Shared by 1:1 calls (CallProvider) and group calls (GroupCallProvider).

// How the browsers find each other: the server hands out STUN (each
// browser's public address) and, when configured, TURN relay credentials for
// networks that can't connect directly (server: iceServers.service.js). If
// the server can't be asked, public STUN alone still works on many networks.
// fallback: for a call that already has some (reconnecting while offline).
const FALLBACK_ICE_SERVERS = [{ urls: "stun:stun.l.google.com:19302" }];
export const loadIceServers = (fallback = FALLBACK_ICE_SERVERS) =>
  api
    .get("/calls/ice-servers")
    .then((res) => res.data.iceServers)
    .catch(() => fallback);

// One call at a time, 1:1 or group: a group call in progress makes an
// incoming 1:1 call "busy" (the 1:1 side is known through useCall()).
export const groupCallState = { active: false };

// Several things ask for a new connection at the same moment (a timer, being
// back online, the other side). Two offers at once would cross each other, so
// only the first within this time counts. holder: remembers when that was.
const RESTART_GAP_MS = 2000;
export const mayRestart = (holder) => {
  const now = Date.now();
  if (now - (holder.restartedAt ?? 0) < RESTART_GAP_MS) return false;
  holder.restartedAt = now;
  return true;
};
