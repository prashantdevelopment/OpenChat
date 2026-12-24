import { useEffect, useEffectEvent, useRef, useState } from "react";
import { AnimatePresence } from "motion/react";
import socket from "../socket/socket.js";
import { useAuth } from "../auth/AuthContext.js";
import { getConversationKey } from "../crypto/hooks.js";
import { decryptMessage, encryptMessage } from "../crypto/messages.js";
import { checkPeerKey } from "../crypto/keyPins.js";
import { CallContext } from "./CallContext.js";
import CallOverlay from "./CallOverlay.jsx";
import { groupCallState, loadIceServers, mayRestart } from "./media.js";
import { MEDIA_PROBLEMS, createLocalMedia } from "./localMedia.js";
import { useRinging } from "./useRinging.js";
import { useWakeLock } from "./useWakeLock.js";
import { displayName } from "../lib/people.js";
import { toastManager } from "@/components/ui/toast";

const ENDED_VISIBLE_MS = 5000; // time for "Call again"
// Nobody answers within 30s: the caller gives up ("No answer", a missed call
// for the other side). The callee stops ringing a bit later by itself, in
// case the caller's tab closed without saying so.
const RING_TIMEOUT_MS = 30_000;
const INCOMING_TIMEOUT_MS = 45_000;
// A connected call whose network drops (the phone put the app in the
// background, WiFi → mobile data) isn't hung up: it says "Reconnecting…" and
// the two browsers look for a new route (ICE restart) again and again. Only a
// person ends the call. (Someone who hung up while the other was offline: the
// server remembers and says so when the other tries to reconnect.)
const RETRY_MS = 8000;
// Answered, but no route was ever found: that call didn't work.
const FIRST_CONNECT_MS = 30_000;
// Nothing is on until it was opened; they say what theirs is.
const START = { muted: false, cameraOff: true, sharing: false, mirrored: true, peerCameraOff: true, peerSharing: false };
// "disconnected" often comes back by itself within a few seconds; "failed" doesn't.
const DISCONNECTED_WAIT_MS = 3000;

// One call at a time, voice or video. The media goes directly between the two
// browsers (WebRTC, encrypted with DTLS-SRTP). The server only relays the
// "signals" (offer, answer, network candidates), and those are encrypted here
// with the conversation key: the server can't read them or swap in its own
// keys. "Muted", "camera off" and "sharing" travel over a WebRTC data channel,
// straight between the browsers too.
// Every call carries a video track (black while no camera is on, see
// localMedia.js), so a voice call becomes a video call when either person
// turns their camera on or shares their screen; nobody else's camera starts.
//
// call: null, or { callId, conversationId, peer, media: "audio" | "video",
// direction: "outgoing" | "incoming", status: "calling" | "ringing" |
// "connecting" | "connected" | "ended", endReason, connectedAt, muted,
// cameraOff, sharing, mirrored, canSwitchCamera, localStream (my picture, null
// without one), peerMuted, peerCameraOff, peerSharing, remoteStream,
// reconnecting }
const isAnswered = (call) => call.status === "connecting" || call.status === "connected";

const CallProvider = ({ children }) => {
  const { currentUser, privateKey } = useAuth();
  const [call, setCall] = useState(null);
  const callRef = useRef(null); // the same call, for socket and WebRTC handlers
  const peerConnection = useRef(null);
  const stateChannel = useRef(null);
  const localMedia = useRef(null); // my microphone, camera and screen (localMedia.js)
  const senders = useRef({}); // { audio, video }: what sends my voice and my picture
  const remoteAudio = useRef(null);
  const pendingCandidates = useRef([]);
  const incomingOffer = useRef(null);
  // For an incoming call: is the caller's key the one this device knows?
  // (crypto/keyPins.js) A promise, started when it rings.
  const peerKeyCheck = useRef(null);
  const endedTimer = useRef(null);
  const ringTimer = useRef(null);
  const offerSent = useRef(false); // the other side was really called: worth a call record
  const firstConnectTimer = useRef(null); // gives up after FIRST_CONNECT_MS
  const restartTimer = useRef(null); // the next ICE restart
  const lastRestart = useRef({}); // see mayRestart

  const update = (changes) => {
    callRef.current = changes === null ? null : { ...callRef.current, ...changes };
    setCall(callRef.current);
  };

  const keyFor = (current) => getConversationKey(privateKey, current.peer.publicKey, current.conversationId);
  const seal = async (current, value) => encryptMessage(await keyFor(current), JSON.stringify(value), currentUser._id);
  // Throws if the signal was changed on the way (AES-GCM checks it).
  const open = async (current, signal) => JSON.parse(await decryptMessage(await keyFor(current), signal, current.peer._id));

  // Tell the other browser whether I'm muted, my camera is off or I share.
  const shareState = () => {
    const current = callRef.current;
    if (stateChannel.current?.readyState === "open" && current) {
      stateChannel.current.send(JSON.stringify({ muted: current.muted, cameraOff: current.cameraOff, sharing: current.sharing }));
    }
  };

  const attachStateChannel = (channel) => {
    stateChannel.current = channel;
    channel.onopen = shareState;
    channel.onmessage = (event) => {
      try {
        const { muted, cameraOff, sharing } = JSON.parse(event.data);
        update({
          peerMuted: Boolean(muted),
          peerCameraOff: Boolean(cameraOff),
          peerSharing: Boolean(sharing),
          // Their picture turns a voice call into a video call.
          ...(cameraOff && !sharing ? {} : { media: "video" }),
        });
      } catch {
        // Ignore anything that isn't our small state message.
      }
    };
  };

  const cleanUp = () => {
    clearTimeout(ringTimer.current);
    clearTimeout(firstConnectTimer.current);
    clearTimeout(restartTimer.current);
    stateChannel.current?.close();
    stateChannel.current = null;
    peerConnection.current?.close();
    peerConnection.current = null;
    localMedia.current?.close(); // mic and camera lights off
    localMedia.current = null;
    senders.current = {};
    if (remoteAudio.current) remoteAudio.current.srcObject = null;
    pendingCandidates.current = [];
    incomingOffer.current = null;
  };

  // The caller saves one record of the call in the chat (encrypted like any
  // message): voice/video, answered or not, how long. Only the caller, so
  // there is exactly one.
  const outcomeOf = (current, reason) =>
    current.connectedAt
      ? "completed"
      : ({ "no-answer": "missed", "you-ended": "cancelled", declined: "declined", busy: "busy" }[reason] ?? "failed");

  const saveCallRecord = async (current, reason) => {
    const record = {
      media: current.media,
      outcome: outcomeOf(current, reason),
      duration: current.connectedAt ? (Date.now() - current.connectedAt) / 1000 : 0,
    };
    try {
      const encrypted = await seal(current, record);
      socket.emit("sendMessage", { conversationId: current.conversationId, clientId: crypto.randomUUID(), ...encrypted, messageType: "call" });
    } catch (error) {
      console.error("Could not save the call record:", error);
    }
  };

  // Shows "Call ended" (or why) for a moment, then the overlay goes away.
  const finish = (endReason) => {
    cleanUp();
    if (!callRef.current) return;
    if (callRef.current.direction === "outgoing" && offerSent.current && callRef.current.status !== "ended") {
      saveCallRecord(callRef.current, endReason);
    }
    offerSent.current = false;
    update({ status: "ended", endReason, localStream: null, remoteStream: null });
    clearTimeout(endedTimer.current);
    endedTimer.current = setTimeout(() => {
      if (callRef.current?.status === "ended") update(null);
    }, ENDED_VISIBLE_MS);
  };

  // Tell the other side, then finish here. The promise settles when the
  // server passed it on (blocking someone waits for it: after the block, no
  // call signal would reach them).
  const hangUp = (reason, shownReason = reason) => {
    const current = callRef.current;
    let told = Promise.resolve();
    if (current && current.status !== "ended") {
      told = socket
        .timeout(3000)
        .emitWithAck("endCall", { conversationId: current.conversationId, callId: current.callId, reason })
        // Offline: said as soon as the connection is back.
        .catch(() => void socket.emit("endCall", { conversationId: current.conversationId, callId: current.callId, reason }));
    }
    finish(shownReason);
    return told;
  };

  // Opens my microphone (and camera). Resolves to false if the
  // call ended meanwhile (everything just opened is closed again).
  const openMedia = async (video) => {
    const media = createLocalMedia({
      onTrack: (track) => senders.current[track?.kind ?? "video"]?.replaceTrack(track),
      onChange: (changes) => {
        if (localMedia.current !== media) return;
        update({ ...changes, ...(changes.cameraOff && !changes.sharing ? {} : { media: "video" }) });
        shareState();
      },
      onProblem: (kind) => toastManager.add({ type: "error", ...MEDIA_PROBLEMS[kind] }),
    });
    localMedia.current = media;
    return media.open({ video });
  };

  const createPeerConnection = (current, iceServers) => {
    const pc = new RTCPeerConnection({ iceServers });
    pc.onicecandidate = async (event) => {
      if (!event.candidate) return;
      const candidate = await seal(current, event.candidate.toJSON());
      socket.emit("iceCandidate", { conversationId: current.conversationId, callId: current.callId, candidate });
    };
    pc.ontrack = (event) => {
      const [stream] = event.streams;
      if (remoteAudio.current) remoteAudio.current.srcObject = stream; // the voice (video elements stay muted)
      update({ remoteStream: stream });
    };
    pc.ondatachannel = (event) => attachStateChannel(event.channel);
    pc.onconnectionstatechange = () => {
      if (pc !== peerConnection.current) return;
      const state = pc.connectionState;
      if (state === "connected") {
        clearTimeout(ringTimer.current);
        clearTimeout(firstConnectTimer.current);
        clearTimeout(restartTimer.current);
        const now = callRef.current;
        if (now && (now.status !== "connected" || now.reconnecting)) {
          update({ status: "connected", connectedAt: now.connectedAt ?? Date.now(), reconnecting: false });
        }
      } else if (state === "disconnected" || state === "failed") {
        connectionLost(pc);
      }
    };
    const { stream, audio, video } = localMedia.current.tracks();
    senders.current = { audio: pc.addTrack(audio, stream), video: video ? pc.addTrack(video, stream) : null };
    peerConnection.current = pc;
    return pc;
  };

  // A new route for an answered call (ICE restart). Only the caller makes the
  // new offer (both doing it at once would clash); the callee asks the caller
  // to. Tried again until the call is connected or someone ends it.
  const restartConnection = async () => {
    clearTimeout(restartTimer.current);
    const current = callRef.current;
    const pc = peerConnection.current;
    if (!current || !pc || pc.connectionState === "connected" || !isAnswered(current)) return;
    restartTimer.current = setTimeout(restartConnection, RETRY_MS);
    if (!socket.connected || !mayRestart(lastRestart.current)) return; // offline: resume() goes on
    const target = { conversationId: current.conversationId, callId: current.callId };
    if (current.direction !== "outgoing") {
      socket.emit("callRestart", { ...target, request: true });
      return;
    }
    try {
      // Relay credentials run out: a long call needs new ones.
      const iceServers = await loadIceServers(pc.getConfiguration().iceServers);
      if (pc !== peerConnection.current) return; // ended meanwhile
      pc.setConfiguration({ iceServers });
      const offer = await pc.createOffer({ iceRestart: true });
      await pc.setLocalDescription(offer);
      socket.emit("callRestart", { ...target, description: await seal(current, { type: offer.type, sdp: offer.sdp }) });
    } catch (error) {
      console.error("Could not restart the call's connection:", error);
    }
  };

  // The network under a call dropped: keep the call and look for a new route.
  const connectionLost = (pc) => {
    const current = callRef.current;
    if (!current || !isAnswered(current)) return;
    if (current.connectedAt && !current.reconnecting) update({ reconnecting: true });
    clearTimeout(restartTimer.current);
    restartTimer.current = setTimeout(restartConnection, pc.connectionState === "failed" ? 0 : DISCONNECTED_WAIT_MS);
  };
  // Answered: now the two browsers have to find each other.
  const limitFirstConnect = (callId) => {
    clearTimeout(firstConnectTimer.current);
    firstConnectTimer.current = setTimeout(() => {
      const now = callRef.current;
      if (now?.callId === callId && isAnswered(now) && !now.connectedAt) hangUp("failed");
    }, FIRST_CONNECT_MS);
  };

  const addCandidate = async (candidate) => {
    const pc = peerConnection.current;
    if (pc?.remoteDescription) await pc.addIceCandidate(candidate);
    else pendingCandidates.current.push(candidate); // arrived before the offer/answer
  };

  const flushCandidates = async () => {
    const waiting = pendingCandidates.current.splice(0);
    for (const candidate of waiting) await peerConnection.current?.addIceCandidate(candidate);
  };

  // A blocked microphone or a signal that doesn't decrypt ends the call with a reason.
  const failWith = (error) => {
    console.error("Call failed:", error);
    const blocked = error?.name === "NotAllowedError";
    hangUp("failed", blocked ? "microphone" : "failed");
  };

  const startCall = async ({ conversationId, peer, media = "audio" }) => {
    if (callRef.current && callRef.current.status !== "ended") return;
    clearTimeout(endedTimer.current);
    offerSent.current = false;
    update(null);
    update({
      callId: crypto.randomUUID(),
      conversationId,
      peer,
      media,
      direction: "outgoing",
      status: "calling",
      ...START,
    });
    const current = callRef.current;
    try {
      // No call with a key this device doesn't know for them (the chat explains).
      if ((await checkPeerKey(currentUser._id, peer._id, peer.publicKey)) === "changed") {
        finish("key-changed");
        return;
      }
      // Both at once: the relay credentials while the microphone opens.
      const [iceServers, isOpen] = await Promise.all([loadIceServers(), openMedia(media === "video")]);
      if (!isOpen || callRef.current?.callId !== current.callId || callRef.current.status === "ended") return; // hung up meanwhile
      const pc = createPeerConnection(current, iceServers);
      attachStateChannel(pc.createDataChannel("call-state"));
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      const encryptedOffer = await seal(current, { type: offer.type, sdp: offer.sdp });
      const response = await socket
        .timeout(5000)
        .emitWithAck("callUser", { conversationId, callId: current.callId, media, offer: encryptedOffer });
      if (!response.success) throw new Error(response.message);
      offerSent.current = true;
      update({ ringing: response.ringing }); // "Ringing..." when their app is open
      ringTimer.current = setTimeout(() => {
        const now = callRef.current;
        if (now?.callId === current.callId && !now.connectedAt && now.status !== "ended") hangUp("missed", "no-answer");
      }, RING_TIMEOUT_MS);
    } catch (error) {
      if (callRef.current?.callId === current.callId) failWith(error);
    }
  };

  // camera: false answers a video call with my camera off.
  const acceptCall = async ({ camera = true } = {}) => {
    const current = callRef.current;
    // The offer is taken now: the call can end while the browser asks for the
    // microphone (the caller hangs up), and ending clears it.
    const offer = incomingOffer.current;
    if (current?.status !== "ringing" || !offer) return;
    clearTimeout(ringTimer.current);
    if ((await peerKeyCheck.current) === "changed") return; // already ended (see handleIncoming)
    update({ status: "connecting" });
    try {
      const [iceServers, isOpen] = await Promise.all([loadIceServers(), openMedia(current.media === "video" && camera)]);
      if (!isOpen || callRef.current?.callId !== current.callId || callRef.current.status === "ended") return; // ended meanwhile
      const pc = createPeerConnection(current, iceServers);
      await pc.setRemoteDescription(await open(current, offer));
      await flushCandidates();
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      const encryptedAnswer = await seal(current, { type: answer.type, sdp: answer.sdp });
      socket.emit("answerCall", { conversationId: current.conversationId, callId: current.callId, answer: encryptedAnswer });
      limitFirstConnect(current.callId);
    } catch (error) {
      failWith(error);
    }
  };

  const declineCall = () => hangUp("declined", "you-declined");

  const endCall = () => {
    const current = callRef.current;
    if (!current) return;
    if (current.status === "ended") {
      clearTimeout(endedTimer.current);
      update(null);
      return;
    }
    return hangUp(current.direction === "outgoing" && current.status === "calling" ? "cancelled" : "ended", "you-ended");
  };

  const toggleMute = () => {
    const muted = !callRef.current?.muted;
    localMedia.current?.setMuted(muted);
    update({ muted });
    shareState();
  };

  const toggleCamera = () => localMedia.current?.toggleCamera();
  const switchCamera = () => localMedia.current?.switchCamera();
  const toggleScreen = () => localMedia.current?.toggleScreen();

  useRinging(call?.status === "ringing" ? "incoming" : call?.status === "calling" && call.ringing ? "outgoing" : null);
  useWakeLock(Boolean(call) && call.status !== "ended" && call.status !== "ringing");

  // Signals from the other side.
  useEffect(() => {
    const isThisCall = (callId) => callRef.current?.callId === callId && callRef.current.status !== "ended";

    // ringsForMs: set when the server hands over a call that was already
    // ringing (this app just opened, e.g. from the call notification).
    const handleIncoming = ({ callId, conversationId, from, media, offer, ringsForMs }) => {
      if (callRef.current?.callId === callId) return; // this call again, after a reconnect
      if ((callRef.current && callRef.current.status !== "ended") || groupCallState.active) {
        socket.emit("endCall", { conversationId, callId, reason: "busy" }); // already in a call (1:1 or group)
        return;
      }
      clearTimeout(endedTimer.current);
      incomingOffer.current = offer;
      callRef.current = null;
      update({ callId, conversationId, peer: from, media, direction: "incoming", status: "ringing", ...START });
      // A key this device doesn't know for them: the call ends with that reason.
      peerKeyCheck.current = checkPeerKey(currentUser._id, from._id, from.publicKey).then((status) => {
        if (status === "changed" && isThisCall(callId)) hangUp("failed", "key-changed");
        return status;
      });
      ringTimer.current = setTimeout(() => {
        if (callRef.current?.callId === callId && callRef.current.status === "ringing") {
          cleanUp();
          update(null);
        }
      }, ringsForMs === undefined ? INCOMING_TIMEOUT_MS : Math.min(INCOMING_TIMEOUT_MS, ringsForMs + INCOMING_TIMEOUT_MS - RING_TIMEOUT_MS));
    };

    const handleAnswered = async ({ callId, answer }) => {
      if (!isThisCall(callId) || callRef.current.direction !== "outgoing") return;
      clearTimeout(ringTimer.current);
      update({ status: "connecting" });
      limitFirstConnect(callId);
      try {
        await peerConnection.current.setRemoteDescription(await open(callRef.current, answer));
        await flushCandidates();
      } catch (error) {
        failWith(error);
      }
    };

    const handleCandidate = async ({ callId, candidate }) => {
      if (!isThisCall(callId)) return;
      // Incoming: wait for the key check (a changed key ends the call instead).
      if (callRef.current.direction === "incoming" && (await peerKeyCheck.current) === "changed") return;
      if (!isThisCall(callId)) return;
      try {
        await addCandidate(await open(callRef.current, candidate));
      } catch (error) {
        failWith(error);
      }
    };

    const handleEnded = ({ callId, reason }) => {
      if (!isThisCall(callId)) return;
      // A call that was connected and then failed lost its connection (the
      // other side gave up reconnecting); it didn't fail to connect.
      finish(reason === "failed" && callRef.current.connectedAt ? "lost" : reason);
    };

    // The other browser set the connection up again (see restartConnection).
    const handleRestart = async ({ callId, description, request }) => {
      const current = callRef.current;
      const pc = peerConnection.current;
      if (!isThisCall(callId) || !pc || !isAnswered(current)) return;
      try {
        if (request) {
          if (current.direction === "outgoing") restartConnection();
          return;
        }
        const signal = await open(current, description);
        if (signal.type === "offer" && current.direction === "incoming") {
          await pc.setRemoteDescription(signal);
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          socket.emit("callRestart", {
            conversationId: current.conversationId,
            callId,
            description: await seal(current, { type: answer.type, sdp: answer.sdp }),
          });
        } else if (signal.type === "answer" && current.direction === "outgoing" && pc.signalingState === "have-local-offer") {
          await pc.setRemoteDescription(signal);
        }
      } catch (error) {
        // The next try may still work.
        console.error("Could not restart the call's connection:", error);
      }
    };

    // Back from the background, or the server connection is back: if the call
    // lost its route meanwhile, set it up again at once.
    const resume = () => {
      const current = callRef.current;
      const state = peerConnection.current?.connectionState;
      if (!current?.connectedAt || current.status === "ended") return;
      if (remoteAudio.current?.paused) remoteAudio.current.play().catch(() => {}); // phones pause it
      if (current.reconnecting || state === "disconnected" || state === "failed") restartConnection();
    };

    // Answered or declined in another of my tabs: stop ringing here.
    const handleElsewhere = ({ callId }) => {
      if (isThisCall(callId) && callRef.current.status === "ringing") {
        cleanUp();
        update(null);
      }
    };

    socket.on("incomingCall", handleIncoming);
    socket.on("callAnswered", handleAnswered);
    socket.on("iceCandidate", handleCandidate);
    socket.on("callEnded", handleEnded);
    socket.on("callHandledElsewhere", handleElsewhere);
    socket.on("callRestart", handleRestart);
    socket.on("connect", resume);
    document.addEventListener("visibilitychange", resume);
    return () => {
      socket.off("callRestart", handleRestart);
      socket.off("connect", resume);
      document.removeEventListener("visibilitychange", resume);
      socket.off("incomingCall", handleIncoming);
      socket.off("callAnswered", handleAnswered);
      socket.off("iceCandidate", handleCandidate);
      socket.off("callEnded", handleEnded);
      socket.off("callHandledElsewhere", handleElsewhere);
    };
  }); // re-subscribed each render so handlers see the latest helpers

  // Logging out, or closing the page, during a call ends it (the other side
  // would otherwise wait for a reconnection that can't come). Going to another
  // app doesn't: that only hides the page. While it only rings here, closing
  // this page says nothing: another device may still answer.
  useEffect(() => {
    const timer = endedTimer;
    const tellThem = () => {
      const current = callRef.current;
      if (current && current.status !== "ended" && current.status !== "ringing") {
        socket.emit("endCall", { conversationId: current.conversationId, callId: current.callId, reason: "ended" });
      }
    };
    window.addEventListener("pagehide", tellThem);
    return () => {
      window.removeEventListener("pagehide", tellThem);
      clearTimeout(timer.current);
      tellThem();
      peerConnection.current?.close();
      localMedia.current?.close();
    };
  }, []);

  // The phone's lock screen / notification shade and the browser's call
  // controls (Media Session): who the call is with, mute, camera, hang up.
  // Browsers that don't know an action simply skip it.
  const onHangUp = useEffectEvent(() => endCall());
  const onToggleMute = useEffectEvent(() => toggleMute());
  const onToggleCamera = useEffectEvent(() => toggleCamera());
  const live = call?.status === "connected" ? call : null;
  const livePeer = live ? displayName(live.peer) : null;
  useEffect(() => {
    const session = "mediaSession" in navigator ? navigator.mediaSession : null;
    if (!session || !livePeer) return;
    const set = (action, handler) => {
      try {
        session.setActionHandler(action, handler);
      } catch {
        // Not supported here.
      }
    };
    session.metadata = new MediaMetadata({ title: livePeer, artist: live.media === "video" ? "OpenChat video call" : "OpenChat voice call" });
    set("hangup", () => onHangUp());
    set("togglemicrophone", () => onToggleMute());
    if (live.media === "video") set("togglecamera", () => onToggleCamera());
    return () => {
      set("hangup", null);
      set("togglemicrophone", null);
      set("togglecamera", null);
      session.metadata = null;
    };
  }, [livePeer, live?.media]);
  useEffect(() => {
    const session = navigator.mediaSession;
    if (!livePeer || !session) return;
    session.setMicrophoneActive?.(!live.muted);
    if (live.media === "video") session.setCameraActive?.(!live.cameraOff);
  }, [livePeer, live?.muted, live?.cameraOff, live?.media]);

  const isBusy = Boolean(call && call.status !== "ended");

  return (
    <CallContext value={{ call, isBusy, startCall, acceptCall, declineCall, endCall, toggleMute, toggleCamera, switchCamera, toggleScreen }}>
      {children}
      {/* The other person's voice (for video calls too: video elements are muted). */}
      <audio ref={remoteAudio} autoPlay hidden />
      <AnimatePresence>{call ? <CallOverlay key="call" call={call} /> : null}</AnimatePresence>
    </CallContext>
  );
};

export default CallProvider;
