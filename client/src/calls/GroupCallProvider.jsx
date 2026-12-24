import { useEffect, useRef, useState } from "react";
import socket from "../socket/socket.js";
import { useAuth } from "../auth/AuthContext.js";
import { getConversationKey } from "../crypto/hooks.js";
import { decryptMessage, encryptMessage } from "../crypto/messages.js";
import { checkPeerKey } from "../crypto/keyPins.js";
import { fetchGroup } from "../lib/groups.js";
import { useCall } from "./CallContext.js";
import { GroupCallContext } from "./GroupCallContext.js";
import GroupCallOverlay from "./GroupCallOverlay.jsx";
import { groupCallState, loadIceServers, mayRestart } from "./media.js";
import { MEDIA_PROBLEMS, createLocalMedia } from "./localMedia.js";
import { useRinging } from "./useRinging.js";
import { useWakeLock } from "./useWakeLock.js";
import { toastManager } from "@/components/ui/toast";

// Group voice and video calls (step 71), as a mesh: every two people in the
// call have their own WebRTC connection, so the media stays end-to-end
// encrypted (DTLS-SRTP) and never passes the server. The signals between two
// people (offer, answer, network candidates) are encrypted with a key only
// they share: ECDH of their key pairs → HKDF, bound to this call (like the
// 1:1 conversation keys). Whoever joins makes the offers to everyone already
// in the call (so two people never offer to each other at once); that side
// also restarts a connection that drops. Muted / camera off / sharing travel over each
// connection's data channel. At most six people (the server checks).
// Nobody whose security key changed is connected to (crypto/keyPins.js).
//
// call: null or { groupId, groupName, callId, media, status: "joining" |
// "in-call" | "ended", endReason, muted, cameraOff, sharing, mirrored,
// canSwitchCamera, localStream (my picture, null without one),
// peers: { [userId]: { name, stream, state, muted, cameraOff, sharing, keyChanged } } }
const RING_MS = 30_000;
const ENDED_VISIBLE_MS = 2500;
const DISCONNECTED_WAIT_MS = 3000;
const RETRY_MS = 8000; // a lost connection is tried again until it works or someone leaves

const GroupCallProvider = ({ children }) => {
  const { currentUser, privateKey } = useAuth();
  const { isBusy: inOneToOneCall } = useCall();
  const [call, setCall] = useState(null);
  const callRef = useRef(null);
  const [ring, setRing] = useState(null); // { groupId, groupName, callId, media, from }
  const [activeCalls, setActiveCalls] = useState({}); // groupId -> { active, callId, media, participants }
  const links = useRef(new Map()); // userId -> { pc, pending: [], channel, offerer, restartTimer, senders: { audio, video } }
  const members = useRef(new Map()); // userId -> { _id, name, username, publicKey }
  const localMedia = useRef(null); // my microphone, camera and screen (localMedia.js)
  const iceServers = useRef(null);
  const ringTimer = useRef(null);
  const endedTimer = useRef(null);

  const update = (changes) => {
    callRef.current = changes === null ? null : { ...callRef.current, ...changes };
    groupCallState.active = Boolean(callRef.current && callRef.current.status !== "ended");
    setCall(callRef.current);
  };
  const updatePeer = (userId, changes) => {
    const current = callRef.current;
    if (!current) return;
    update({ peers: { ...current.peers, [userId]: { ...current.peers?.[userId], ...changes } } });
  };
  const nameOf = (userId) => {
    const member = members.current.get(userId);
    return member?.name || member?.username || "Someone";
  };

  // The key for my signals with one other person in this call.
  const pairKey = (userId) => {
    const current = callRef.current;
    const pair = [currentUser._id, userId].sort().join("-");
    return getConversationKey(privateKey, members.current.get(userId).publicKey, `groupcall/${current.callId}/${pair}`);
  };
  const sendSignal = async (userId, kind, value) => {
    const current = callRef.current;
    if (!current) return;
    const data = await encryptMessage(await pairKey(userId), JSON.stringify(value), currentUser._id);
    socket.emit("groupCallSignal", { groupId: current.groupId, callId: current.callId, to: userId, kind, data });
  };
  // Throws if the signal was changed on the way (AES-GCM checks it).
  const openSignal = async (userId, data) => JSON.parse(await decryptMessage(await pairKey(userId), data, userId));

  const loadMembers = async (groupId) => {
    const group = await fetchGroup(groupId);
    group.members.forEach((member) => members.current.set(member._id, member));
    return group;
  };
  // Is this person's key the one this device saw before?
  const trusted = async (userId) => {
    const member = members.current.get(userId);
    if (!member?.publicKey) return false;
    const ok = (await checkPeerKey(currentUser._id, userId, member.publicKey)) !== "changed";
    if (!ok) updatePeer(userId, { name: nameOf(userId), keyChanged: true, state: "failed" });
    return ok;
  };

  const shareState = (channel) => {
    const current = callRef.current;
    if (channel?.readyState === "open" && current) channel.send(JSON.stringify({ muted: current.muted, cameraOff: current.cameraOff, sharing: current.sharing }));
  };
  const shareStateWithAll = () => links.current.forEach((link) => shareState(link.channel));
  const attachChannel = (userId, channel) => {
    const link = links.current.get(userId);
    if (link) link.channel = channel;
    channel.onopen = () => shareState(channel);
    channel.onmessage = (event) => {
      try {
        const { muted, cameraOff, sharing } = JSON.parse(event.data);
        updatePeer(userId, { muted: Boolean(muted), cameraOff: Boolean(cameraOff), sharing: Boolean(sharing) });
        // Their picture turns a voice call into a video call.
        if (!cameraOff || sharing) update({ media: "video" });
      } catch {
        // Ignore anything that isn't our small state message.
      }
    };
  };

  const closeLink = (userId) => {
    const link = links.current.get(userId);
    clearTimeout(link?.restartTimer);
    link?.channel?.close();
    link?.pc.close();
    links.current.delete(userId);
  };

  // The one who made the offer sends a new one on new routes (ICE restart).
  const restart = async (userId) => {
    const link = links.current.get(userId);
    clearTimeout(link?.restartTimer);
    if (!link?.offerer || !callRef.current || link.pc.connectionState === "connected") return;
    link.restartTimer = setTimeout(() => restart(userId), RETRY_MS);
    if (!socket.connected || !mayRestart(link)) return; // offline: rejoin() goes on
    try {
      // Relay credentials run out: a long call needs new ones.
      const servers = await loadIceServers(link.pc.getConfiguration().iceServers);
      if (links.current.get(userId) !== link) return; // they left meanwhile
      link.pc.setConfiguration({ iceServers: servers });
      const offer = await link.pc.createOffer({ iceRestart: true });
      await link.pc.setLocalDescription(offer);
      await sendSignal(userId, "offer", { type: offer.type, sdp: offer.sdp });
    } catch (error) {
      console.error("Could not restart a group call connection:", error);
    }
  };

  const connect = (userId, { offerer }) => {
    const pc = new RTCPeerConnection({ iceServers: iceServers.current });
    const link = { pc, pending: [], channel: null, offerer, restartTimer: null };
    links.current.set(userId, link);
    updatePeer(userId, { name: nameOf(userId), state: "connecting", cameraOff: true });
    pc.onicecandidate = (event) => {
      if (event.candidate) sendSignal(userId, "candidate", event.candidate.toJSON()).catch(() => {});
    };
    pc.ontrack = (event) => updatePeer(userId, { stream: event.streams[0] });
    pc.ondatachannel = (event) => attachChannel(userId, event.channel);
    pc.onconnectionstatechange = () => {
      if (links.current.get(userId)?.pc !== pc) return;
      const state = pc.connectionState;
      updatePeer(userId, { state: state === "connected" ? "connected" : state === "failed" || state === "disconnected" ? "reconnecting" : "connecting" });
      clearTimeout(link.restartTimer);
      if (state === "failed" || state === "disconnected") link.restartTimer = setTimeout(() => restart(userId), state === "failed" ? 0 : DISCONNECTED_WAIT_MS);
    };
    const { stream, audio, video } = localMedia.current.tracks();
    link.senders = { audio: pc.addTrack(audio, stream), video: video ? pc.addTrack(video, stream) : null };
    if (offerer) attachChannel(userId, pc.createDataChannel("call-state"));
    return link;
  };

  const flush = async (link) => {
    for (const candidate of link.pending.splice(0)) await link.pc.addIceCandidate(candidate);
  };

  const offerTo = async (userId) => {
    if (!(await trusted(userId))) return;
    const link = connect(userId, { offerer: true });
    const offer = await link.pc.createOffer();
    await link.pc.setLocalDescription(offer);
    await sendSignal(userId, "offer", { type: offer.type, sdp: offer.sdp });
  };

  // My server connection is back (the app was in the background, WiFi → mobile
  // data). The server kept my place for a while (see groupCalls.js) and the
  // browsers may still be connected; `back: false` means the others already
  // let go, so every connection is made again.
  const rejoin = async () => {
    const { groupId, callId, media } = callRef.current;
    const isStillIn = () => callRef.current?.callId === callId && callRef.current.status === "in-call";
    let response;
    try {
      response = await socket.timeout(5000).emitWithAck("groupCallJoin", { groupId, callId, media, rejoin: true });
    } catch {
      return; // dropped again: the next connection tries again
    }
    if (!isStillIn()) return;
    if (!response.success) {
      finish(["elsewhere", "full", "over"].includes(response.reason) ? response.reason : "lost");
      return;
    }
    const here = new Set(response.participants);
    const gone = [...links.current.keys()].filter((userId) => !response.back || !here.has(userId));
    gone.forEach(closeLink);
    update({ peers: Object.fromEntries(Object.entries(callRef.current.peers).filter(([userId]) => here.has(userId))) });
    if (response.back) [...links.current.keys()].forEach(restart);
    else for (const userId of here) offerTo(userId).catch((error) => console.error("Group call: could not connect to someone:", error));
  };

  const stopLocal = () => {
    localMedia.current?.close(); // mic and camera lights off
    localMedia.current = null;
  };

  const finish = (endReason) => {
    [...links.current.keys()].forEach(closeLink);
    stopLocal();
    if (!callRef.current) return;
    update({ status: "ended", endReason, localStream: null, peers: {} });
    clearTimeout(endedTimer.current);
    endedTimer.current = setTimeout(() => {
      if (callRef.current?.status === "ended") update(null);
    }, ENDED_VISIBLE_MS);
  };

  const leaveCall = () => {
    const current = callRef.current;
    if (current && current.status !== "ended") socket.emit("groupCallLeave", { groupId: current.groupId, callId: current.callId });
    finish("you-left");
  };

  // Start a call in a group, or join the one going on (its media is used).
  const joinGroupCall = async ({ groupId, media: wantedMedia }) => {
    if ((callRef.current && callRef.current.status !== "ended") || inOneToOneCall) return;
    clearTimeout(endedTimer.current);
    setRing(null);
    const joining = activeCalls[groupId]?.active ? activeCalls[groupId] : null;
    const useMedia = joining?.media ?? wantedMedia;
    update(null);
    update({ groupId, groupName: "", callId: joining?.callId ?? crypto.randomUUID(), media: useMedia, status: "joining", muted: false, cameraOff: true, sharing: false, mirrored: true, peers: {} });
    try {
      const [group, servers] = await Promise.all([loadMembers(groupId), loadIceServers()]);
      iceServers.current = servers;
      update({ groupName: group.name });
      const media = createLocalMedia({
        size: "group",
        onTrack: (track) => Promise.all([...links.current.values()].map((link) => link.senders[track?.kind ?? "video"]?.replaceTrack(track))),
        onChange: (changes) => {
          if (localMedia.current !== media) return;
          update({ ...changes, ...(changes.cameraOff && !changes.sharing ? {} : { media: "video" }) });
          shareStateWithAll();
        },
        onProblem: (kind) => toastManager.add({ type: "error", ...MEDIA_PROBLEMS[kind] }),
      });
      if (callRef.current?.groupId !== groupId || callRef.current.status === "ended") return; // left meanwhile
      localMedia.current = media;
      if (!(await media.open({ video: useMedia === "video" }))) return;
      const response = await socket.timeout(5000).emitWithAck("groupCallJoin", { groupId, callId: callRef.current.callId, media: useMedia });
      if (!response.success) {
        finish(response.reason === "full" ? "full" : "failed");
        return;
      }
      update({ callId: response.callId, status: "in-call" });
      for (const userId of response.participants) offerTo(userId).catch((error) => console.error("Group call: could not connect to someone:", error));
    } catch (error) {
      console.error("Group call failed:", error);
      finish(error?.name === "NotAllowedError" ? "microphone" : "failed");
    }
  };

  const toggleMute = () => {
    const muted = !callRef.current?.muted;
    localMedia.current?.setMuted(muted);
    update({ muted });
    shareStateWithAll();
  };
  const toggleCamera = () => localMedia.current?.toggleCamera();
  const switchCamera = () => localMedia.current?.switchCamera();
  const toggleScreen = () => localMedia.current?.toggleScreen();

  const isInGroupCall = Boolean(call && call.status !== "ended");
  useRinging(ring && !call && !inOneToOneCall ? "incoming" : null);
  useWakeLock(isInGroupCall);

  // Signals and news from the server.
  useEffect(() => {
    const inThisCall = ({ groupId, callId }) => callRef.current?.groupId === groupId && callRef.current.callId === callId && callRef.current.status === "in-call";

    const openAndApply = async ({ groupId, callId, from, kind, data }) => {
      if (!inThisCall({ groupId, callId })) return;
      try {
        if (!members.current.has(from)) await loadMembers(groupId);
        const value = await openSignal(from, data);
        if (kind === "offer") {
          let link = links.current.get(from);
          if (!link) {
            if (!(await trusted(from))) return;
            link = connect(from, { offerer: false });
          }
          await link.pc.setRemoteDescription(value);
          await flush(link);
          const answer = await link.pc.createAnswer();
          await link.pc.setLocalDescription(answer);
          await sendSignal(from, "answer", { type: answer.type, sdp: answer.sdp });
        } else if (kind === "answer") {
          const link = links.current.get(from);
          if (link?.pc.signalingState !== "have-local-offer") return; // to an older offer
          await link.pc.setRemoteDescription(value);
          await flush(link);
        } else if (kind === "candidate") {
          const link = links.current.get(from);
          if (link?.pc.remoteDescription) await link.pc.addIceCandidate(value);
          else link?.pending.push(value);
        }
      } catch (error) {
        console.error("Group call signal failed:", error);
      }
    };

    // One after the other, in the order they came: two offers handled at the
    // same time would trip over each other.
    let signals = Promise.resolve();
    const handleSignal = (event) => {
      signals = signals.then(() => openAndApply(event));
    };

    const handlePeerJoined = ({ groupId, callId, userId, back }) => {
      if (!inThisCall({ groupId, callId })) return;
      if (back && links.current.has(userId)) {
        restart(userId); // they missed my signals meanwhile
        return;
      }
      closeLink(userId); // from another device, or before a longer break
      if (!members.current.has(userId)) loadMembers(groupId).then(() => updatePeer(userId, { name: nameOf(userId) })).catch(() => {});
      updatePeer(userId, { name: nameOf(userId), state: "connecting" }); // they send the offer
    };

    const handlePeerLeft = ({ groupId, callId, userId }) => {
      if (!inThisCall({ groupId, callId })) return;
      closeLink(userId);
      update({ peers: Object.fromEntries(Object.entries(callRef.current.peers ?? {}).filter(([id]) => id !== userId)) });
    };

    const handleElsewhere = ({ groupId, callId }) => {
      if (callRef.current?.groupId === groupId && callRef.current.callId === callId) finish("elsewhere");
    };

    const handleRinging = (event) => {
      if ((callRef.current && callRef.current.status !== "ended") || groupCallState.active) return;
      setRing(event);
      clearTimeout(ringTimer.current);
      ringTimer.current = setTimeout(() => setRing((now) => (now?.callId === event.callId ? null : now)), RING_MS);
    };

    const handleUpdated = (state) => {
      setActiveCalls((prev) => ({ ...prev, [state.groupId]: state }));
      if (!state.active) setRing((now) => (now?.groupId === state.groupId ? null : now));
    };

    // The group was deleted: its call is over.
    const handleGroupDeleted = ({ groupId }) => {
      setRing((now) => (now?.groupId === groupId ? null : now));
      if (callRef.current?.groupId === groupId && callRef.current.status !== "ended") finish("deleted");
    };

    const handleConnect = () => {
      if (callRef.current?.status === "in-call") rejoin();
    };
    // Back on screen: connections lost meanwhile are set up again at once.
    const handleVisible = () => {
      if (document.visibilityState !== "visible") return;
      links.current.forEach(({ pc }, userId) => ["disconnected", "failed"].includes(pc.connectionState) && restart(userId));
    };
    // The page is closed: don't keep the others waiting for me.
    const handlePageHide = () => {
      const current = callRef.current;
      if (current && current.status !== "ended") socket.emit("groupCallLeave", { groupId: current.groupId });
    };

    socket.on("groupCallSignal", handleSignal);
    socket.on("groupCallPeerJoined", handlePeerJoined);
    socket.on("groupCallPeerLeft", handlePeerLeft);
    socket.on("groupCallHandledElsewhere", handleElsewhere);
    socket.on("groupCallRinging", handleRinging);
    socket.on("groupCallUpdated", handleUpdated);
    socket.on("groupDeleted", handleGroupDeleted);
    socket.on("connect", handleConnect);
    document.addEventListener("visibilitychange", handleVisible);
    window.addEventListener("pagehide", handlePageHide);
    return () => {
      socket.off("groupCallSignal", handleSignal);
      socket.off("groupCallPeerJoined", handlePeerJoined);
      socket.off("groupCallPeerLeft", handlePeerLeft);
      socket.off("groupCallHandledElsewhere", handleElsewhere);
      socket.off("groupCallRinging", handleRinging);
      socket.off("groupCallUpdated", handleUpdated);
      socket.off("groupDeleted", handleGroupDeleted);
      socket.off("connect", handleConnect);
      document.removeEventListener("visibilitychange", handleVisible);
      window.removeEventListener("pagehide", handlePageHide);
    };
    // The handlers only use refs and stable setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Is a call going on in this group? (Opening a group chat asks.)
  const watchGroupCall = (groupId) =>
    socket
      .timeout(3000)
      .emitWithAck("groupCallState", { groupId })
      .then((state) => state.success && setActiveCalls((prev) => ({ ...prev, [groupId]: state })))
      .catch(() => {});

  // Logging out (the provider goes away): leave the call.
  useEffect(() => () => leaveCall(), []); // eslint-disable-line react-hooks/exhaustive-deps

  const value = { call, ring, activeCalls, isInGroupCall, joinGroupCall, leaveCall, toggleMute, toggleCamera, switchCamera, toggleScreen, watchGroupCall, dismissRing: () => setRing(null) };
  return (
    <GroupCallContext value={value}>
      {children}
      <GroupCallOverlay />
    </GroupCallContext>
  );
};

export default GroupCallProvider;
