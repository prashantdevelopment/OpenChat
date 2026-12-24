import { useEffect, useEffectEvent, useRef, useState } from "react";
import { m } from "motion/react";
import { ChevronDownIcon, Maximize2Icon, MicOffIcon, Minimize2Icon, PhoneIcon, PictureInPicture2Icon, VideoIcon } from "lucide-react";
import { useCall } from "./CallContext.js";
import CallControls from "./CallControls.jsx";
import IncomingCall from "./IncomingCall.jsx";
import MiniCall from "./MiniCall.jsx";
import SelfView from "./SelfView.jsx";
import StreamVideo from "./StreamVideo.jsx";
import { useBackToMinimise } from "./useBackToMinimise.js";
import { miniStart } from "./useFreePosition.js";
import VoiceOrb from "./VoiceOrb.jsx";
import Avatar from "../components/Avatar.jsx";
import { formatDuration } from "../lib/attachments.js";
import { displayName } from "../lib/people.js";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Why a call ended, in words (the key is the reason from CallProvider).
const endMessage = (reason, name) =>
  ({
    "you-ended": "Call ended",
    ended: "Call ended",
    "you-declined": "Call declined",
    declined: `${name} declined the call`,
    cancelled: `${name} cancelled the call`,
    busy: `${name} is on another call`,
    "no-answer": "No answer",
    missed: `Missed call from ${name}`,
    microphone: "The microphone is blocked. Allow it in your browser's site settings.",
    failed: "The call couldn't connect",
    lost: "The connection was lost",
    "key-changed": `${name}'s security key has changed. Open your chat with them to check it.`,
  })[reason] ?? "Call ended";
// Worth trying again at once.
const CALL_AGAIN = ["no-answer", "busy", "failed", "lost", "missed", "cancelled"];
const HIDE_CONTROLS_MS = 4000;

// Seconds since the call connected, updated every second.
const CallTimer = ({ since }) => {
  // The real time from the start: after "Reconnecting…" the timer is drawn
  // again and must not show 0:00 for a second.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return formatDuration((now - since) / 1000);
};

// "Calling…", "0:12", "Reconnecting…": announced when it changes.
const CallStatus = ({ call, className }) => (
  <p role="status" className={className}>
    {call.status === "calling" ? (
      call.ringing ? (
        "Ringing…"
      ) : (
        "Calling…"
      )
    ) : call.status === "connecting" ? (
      "Connecting…"
    ) : call.reconnecting ? (
      "Reconnecting…"
    ) : (
      <>
        <span className="sr-only">Connected, </span>
        <span className="tabular-nums">
          <CallTimer since={call.connectedAt} />
        </span>
      </>
    )}
  </p>
);

// Picture-in-picture: the other person's video in a small window that floats
// over other apps and tabs (Android Chrome, iPhone Safari, desktop browsers).
const canFloat = () => typeof document !== "undefined" && document.pictureInPictureEnabled === true;
const floatVideo = async (video) => {
  try {
    if (document.pictureInPictureElement) await document.exitPictureInPicture();
    else await video?.requestPictureInPicture();
  } catch (error) {
    console.error("Picture-in-picture didn't open:", error);
  }
};

// Leaving the app during a video call: browsers that support it float the
// other person's video by themselves (Media Session "enterpictureinpicture").
const useAutoFloat = (video, showsThem) => {
  useEffect(() => {
    if (!("mediaSession" in navigator) || !showsThem) return;
    try {
      navigator.mediaSession.setActionHandler("enterpictureinpicture", () => floatVideo(video.current));
    } catch {
      return; // not supported here
    }
    return () => navigator.mediaSession.setActionHandler("enterpictureinpicture", null);
  }, [video, showsThem]);
};

const FADE = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.2, ease: "easeOut" } };

// The call made small: both pictures, or a pill in a voice call.
const SmallCall = ({ call, showsThem, position, onPosition, onOpen }) => {
  const { endCall } = useCall();
  const name = displayName(call.peer);
  const video = useRef(null);
  useAutoFloat(video, showsThem);
  return (
    <MiniCall
      label={`Call with ${name}`}
      openLabel={`Open the call with ${name}`}
      onOpen={onOpen}
      endLabel="End call"
      onEnd={endCall}
      position={position}
      onPosition={onPosition}
      them={showsThem ? { stream: call.remoteStream, contain: call.peerSharing } : null}
      videoRef={video}
      me={call.localStream ? { stream: call.localStream, mirrored: call.mirrored, contain: call.sharing } : null}
      face={<Avatar name={name} avatarId={call.peer.avatar} className="size-16" />}
      status={<CallStatus call={call} className="truncate text-sm text-stage-foreground/80" />}
    >
      <Avatar name={name} avatarId={call.peer.avatar} className="size-8" />
      <span className="max-w-32 truncate text-sm font-semibold">{name}</span>
    </MiniCall>
  );
};

// A call in progress, voice or video: the whole screen on phones; on wider
// screens a panel in the corner that can be made as large as the window. With
// their picture on, the names and buttons go away after a few seconds; a tap
// (or the mouse) brings them back.
const LiveCall = ({ call }) => {
  const actions = useCall();
  const name = displayName(call.peer);
  const [minimised, setMinimised] = useState(false);
  const [large, setLarge] = useState(false);
  const [swapped, setSwapped] = useState(false); // me large, them small
  // Where the small picture and the small call were left.
  const [position, setPosition] = useState({ x: 1, y: 1 });
  const [miniPosition, setMiniPosition] = useState(miniStart);
  const [controls, setControls] = useState(true);
  const section = useRef(null);
  const remoteVideo = useRef(null);

  const showsThem = Boolean(call.remoteStream) && (!call.peerCameraOff || call.peerSharing);
  const showsMe = Boolean(call.localStream);
  const meLarge = showsMe && (swapped || (!showsThem && !call.connectedAt)); // while it rings, I see myself
  const canHide = showsThem && call.status === "connected" && !call.reconnecting;
  const visible = controls || !canHide;

  // Hidden after a while, but never while a button has the focus or is under
  // the mouse. `touched` counts what brings them back.
  const [touched, setTouched] = useState(0);
  const hide = useEffectEvent(() => {
    // (After a tap, phones keep :hover on the button; that isn't a mouse.)
    const hover = window.matchMedia("(hover: hover)").matches ? "[data-call-bar]:hover, " : "";
    const isUsed = section.current?.querySelector(`${hover}[data-call-bar] :focus-visible`);
    if (isUsed) setTouched((n) => n + 1);
    else setControls(false);
  });
  useEffect(() => {
    if (!canHide || !controls) return;
    const timer = setTimeout(() => hide(), HIDE_CONTROLS_MS);
    return () => clearTimeout(timer);
  }, [canHide, controls, touched]);
  const show = () => {
    setControls(true);
    setTouched((n) => n + 1);
  };

  useAutoFloat(remoteVideo, showsThem && !minimised);
  useBackToMinimise(!minimised, () => setMinimised(true));

  if (minimised) return <SmallCall call={call} showsThem={showsThem} position={miniPosition} onPosition={setMiniPosition} onOpen={() => setMinimised(false)} />;

  const mirror = call.mirrored && "-scale-x-100";
  const them = (isLarge) =>
    showsThem ? (
      <StreamVideo stream={call.remoteStream} videoRef={remoteVideo} className={cn("size-full", call.peerSharing ? "object-contain" : "object-cover")} />
    ) : isLarge ? (
      <div className="flex size-full flex-col items-center justify-center pb-24">
        {/* The orb moves with their voice. */}
        <span className="relative grid size-64 place-items-center">
          <span className="absolute inset-0">{call.status === "connected" ? <VoiceOrb stream={call.remoteStream} size={256} /> : null}</span>
          <Avatar name={name} avatarId={call.peer.avatar} className="relative size-32" />
        </span>
        {call.media === "video" && call.status === "connected" ? <p className="-mt-3 text-stage-foreground/75">Camera off</p> : null}
      </div>
    ) : (
      <span className="grid size-full place-items-center">
        <Avatar name={name} avatarId={call.peer.avatar} className="size-14" />
      </span>
    );
  const me = () => <StreamVideo stream={call.localStream} className={cn("size-full", call.sharing ? "object-contain" : "object-cover", mirror)} />;
  const bar = cn("transition-opacity duration-200 focus-within:pointer-events-auto focus-within:opacity-100 motion-reduce:transition-none", !visible && "pointer-events-none opacity-0");
  const topButton = "bg-white/14 text-white backdrop-blur-md hover:bg-white/22";

  return (
    <m.section
      ref={section}
      {...FADE}
      aria-label={`${call.media === "video" ? "Video" : "Voice"} call with ${name}`}
      data-controls={visible ? "shown" : "hidden"}
      onClick={(event) => {
        // A tap on the picture shows or hides the buttons.
        if (event.target.closest("[data-call-bar], button")) show();
        else if (visible && canHide) setControls(false);
        else show();
      }}
      onPointerMove={(event) => event.pointerType === "mouse" && !controls && show()}
      className={cn(
        "fixed inset-0 z-40 overflow-hidden bg-stage text-stage-foreground",
        !visible && "cursor-none",
        large
          ? "sm:inset-3 sm:rounded-3xl"
          : cn("sm:inset-auto sm:right-6 sm:bottom-6 sm:h-140 sm:max-h-[calc(100dvh-3rem)] sm:max-w-[calc(100vw-3rem)] sm:rounded-3xl sm:shadow-2xl", call.media === "video" ? "sm:w-180" : "sm:w-96"),
      )}
    >
      <div data-slot="call-large-picture" data-shows={meLarge ? "me" : "them"} className="absolute inset-0">
        {meLarge ? me() : them(true)}
      </div>
      {showsMe && (!meLarge || swapped) ? (
        <SelfView
          position={position}
          onPosition={setPosition}
          raised={visible}
          landscape={swapped ? call.peerSharing : call.sharing}
          onSwap={() => setSwapped((now) => !now)}
          label={swapped ? `${name}'s video` : "Your video"}
        >
          {swapped ? them(false) : me()}
        </SelfView>
      ) : null}

      <header data-call-bar className={cn("absolute inset-x-0 top-0 flex items-start gap-2 bg-linear-to-b from-black/65 to-transparent px-3 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-10", bar)}>
        <Button size="icon-xl" className={topButton} aria-label="Minimise call" onClick={() => setMinimised(true)}>
          <ChevronDownIcon aria-hidden="true" className="size-6" />
        </Button>
        <div className="min-w-0 flex-1 px-1 text-center">
          <p className="truncate font-heading text-xl font-bold">{name}</p>
          <CallStatus call={call} className="text-sm text-stage-foreground/85" />
          {call.peerMuted || call.peerSharing || call.sharing ? (
            <p className="mx-auto mt-1.5 flex w-fit items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-1 text-xs font-medium">
              {call.sharing ? (
                "You're sharing your screen"
              ) : call.peerSharing ? (
                `${name.split(" ")[0]} is sharing their screen`
              ) : (
                <>
                  <MicOffIcon aria-hidden="true" className="size-3.5" />
                  {name.split(" ")[0]} is muted
                </>
              )}
            </p>
          ) : null}
        </div>
        {showsThem && canFloat() ? (
          <Button size="icon-xl" className={topButton} aria-label="Picture in picture" onClick={() => floatVideo(remoteVideo.current)}>
            <PictureInPicture2Icon aria-hidden="true" />
          </Button>
        ) : (
          <span className="w-11 shrink-0 sm:hidden" />
        )}
        <Button size="icon-xl" className={cn(topButton, "max-sm:hidden")} aria-label={large ? "Smaller" : "Larger"} onClick={() => setLarge((now) => !now)}>
          {large ? <Minimize2Icon aria-hidden="true" /> : <Maximize2Icon aria-hidden="true" />}
        </Button>
      </header>

      <div data-call-bar className={cn("absolute inset-x-0 bottom-0 bg-linear-to-t from-black/70 to-transparent px-2 pt-10 pb-[calc(env(safe-area-inset-bottom)+1rem)]", bar)}>
        <CallControls call={call} actions={actions} endLabel="End" onEnd={actions.endCall} />
      </div>
    </m.section>
  );
};

// Why it ended, for a moment, and another try if that makes sense.
const EndedCall = ({ call }) => {
  const { startCall, endCall } = useCall();
  const name = displayName(call.peer);
  const Icon = call.media === "video" ? VideoIcon : PhoneIcon;
  return (
    <m.section {...FADE} aria-label={`Call with ${name}`} className="fixed inset-x-3 top-[calc(env(safe-area-inset-top)+0.75rem)] z-50 flex items-center gap-3 rounded-3xl bg-stage p-3 pr-4 text-stage-foreground shadow-2xl sm:right-6 sm:left-auto sm:w-96">
      <Avatar name={name} avatarId={call.peer.avatar} className="size-11" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{name}</p>
        <p role="status" className="text-sm leading-snug text-stage-foreground/80">
          {endMessage(call.endReason, name)}
        </p>
      </div>
      {CALL_AGAIN.includes(call.endReason) ? (
        <Button size="sm" className="bg-white/14 text-white hover:bg-white/22" onClick={() => startCall({ conversationId: call.conversationId, peer: call.peer, media: call.media })}>
          <Icon aria-hidden="true" />
          {call.direction === "outgoing" ? "Call again" : "Call back"}
        </Button>
      ) : (
        <Button size="sm" className="bg-white/14 text-white hover:bg-white/22" onClick={endCall}>
          Close
        </Button>
      )}
    </m.section>
  );
};

// The call, over whatever page is open (it survives moving between chats and
// settings). `call` comes as a prop: while it fades away after the call, it
// keeps showing the call that just ended.
const CallOverlay = ({ call }) => {
  const { acceptCall, declineCall } = useCall();
  const isVideo = call.media === "video";
  if (call.status === "ended") return <EndedCall call={call} />;
  if (call.status !== "ringing") return <LiveCall call={call} />;
  return (
    <IncomingCall
      title={displayName(call.peer)}
      status={isVideo ? "Incoming video call" : "Incoming voice call"}
      video={isVideo}
      avatar={{ avatarId: call.peer.avatar }}
      onDecline={declineCall}
      onAnswer={() => acceptCall()}
      onAnswerWithoutCamera={isVideo ? () => acceptCall({ camera: false }) : undefined}
    />
  );
};

export default CallOverlay;
