import { useRef, useState } from "react";
import { AnimatePresence, m } from "motion/react";
import { ChevronDownIcon, Maximize2Icon, MicOffIcon, Minimize2Icon, UsersRoundIcon } from "lucide-react";
import { useAuth } from "../auth/AuthContext.js";
import { useGroupCall } from "./GroupCallContext.js";
import CallControls from "./CallControls.jsx";
import IncomingCall from "./IncomingCall.jsx";
import MiniCall from "./MiniCall.jsx";
import StreamVideo from "./StreamVideo.jsx";
import { useBackToMinimise } from "./useBackToMinimise.js";
import { miniStart } from "./useFreePosition.js";
import { useStream } from "./useStream.js";
import Avatar from "../components/Avatar.jsx";
import { Button } from "@/components/ui/button";
import { displayName } from "../lib/people.js";
import { cn } from "@/lib/utils";

const FADE = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.2, ease: "easeOut" } };

const endMessage = (reason) =>
  ({
    "you-left": "You left the call",
    full: "This call is full (six people at most)",
    microphone: "The microphone is blocked. Allow it in your browser's site settings.",
    elsewhere: "You joined this call on another device",
    lost: "The connection was lost",
    over: "The call has ended",
    deleted: "The group was deleted",
  })[reason] ?? "The call couldn't connect";

const stateText = (peer) =>
  peer.keyChanged ? "Security key changed: not connected" : peer.state === "reconnecting" ? "Reconnecting…" : peer.state === "connected" ? null : "Connecting…";

// Their voice (video elements stay muted, so each voice plays once).
const PeerAudio = ({ stream }) => {
  const ref = useRef(null);
  useStream(ref, stream);
  return <audio ref={ref} autoPlay />;
};

// One person in the call: their picture (or screen), or their initials.
const Tile = ({ name, avatarName, stream, video, sharing, mirrored, muted, note, className }) => (
  <figure className={cn("relative flex min-h-0 min-w-0 items-center justify-center overflow-hidden rounded-2xl bg-white/8", sharing && "order-first col-span-full row-span-2", className)}>
    {video && stream ? (
      <StreamVideo stream={stream} className={cn("absolute inset-0 size-full", sharing ? "object-contain" : "object-cover", mirrored && "-scale-x-100")} />
    ) : (
      <Avatar name={avatarName ?? name} className="size-18 sm:size-20" />
    )}
    <figcaption className="absolute inset-x-2 bottom-2 flex items-center gap-1.5 text-sm font-medium">
      <span className="truncate rounded-full bg-black/55 px-2.5 py-0.5">{sharing ? `${name}: screen` : name}</span>
      {muted ? (
        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-black/55" title="Muted">
          <MicOffIcon aria-hidden="true" className="size-3.5" />
          <span className="sr-only">muted</span>
        </span>
      ) : null}
    </figcaption>
    {note ? <p className="absolute top-2 left-1/2 max-w-[calc(100%-1rem)] -translate-x-1/2 truncate rounded-full bg-black/55 px-2.5 py-0.5 text-sm">{note}</p> : null}
  </figure>
);

// The group call I'm in, the ring of one starting, or why mine ended.
// Full screen on phones, a panel on bigger screens (as large as the window if
// wanted); minimised it is a small window while the rest of the app is used.
const GroupCallOverlay = () => {
  const { currentUser } = useAuth();
  const { call, ring, joinGroupCall, leaveCall, dismissRing, ...actions } = useGroupCall();
  const [minimised, setMinimised] = useState(false);
  const [large, setLarge] = useState(false);
  const [miniPosition, setMiniPosition] = useState(miniStart);
  if (!call && minimised) setMinimised(false);
  useBackToMinimise(Boolean(call) && call.status !== "ended" && !minimised, () => setMinimised(true));

  const peers = Object.entries(call?.peers ?? {});
  const kind = call?.media === "video" ? "Group video call" : "Group voice call";
  const count = peers.length + 1;
  // In the small window: a shared screen first, else someone with their camera on.
  const withPicture = peers.map(([, peer]) => peer).filter((peer) => peer.stream && (peer.sharing || !peer.cameraOff));
  const shown = withPicture.find((peer) => peer.sharing) ?? withPicture[0];
  const myName = displayName(currentUser);

  return (
    <>
      {/* Voices of everyone connected, also while minimised. */}
      {peers.map(([userId, peer]) => (peer.stream ? <PeerAudio key={userId} stream={peer.stream} /> : null))}
      {/* One at a time: the panel goes before the small pill comes (never two Leave buttons). */}
      <AnimatePresence mode="wait">
        {ring && !call ? (
          <IncomingCall
            key="ring"
            title={ring.groupName}
            status={`${displayName(ring.from)} started a ${ring.media === "video" ? "video" : "voice"} call`}
            video={ring.media === "video"}
            avatar={{ square: true }}
            onDecline={dismissRing}
            declineLabel="Not now"
            onAnswer={() => joinGroupCall({ groupId: ring.groupId, media: ring.media })}
            answerLabel="Join"
          />
        ) : null}

        {call?.status === "ended" ? (
          <m.section key="ended" {...FADE} aria-label="Group call" className="fixed inset-x-3 top-[calc(env(safe-area-inset-top)+0.75rem)] z-50 flex items-center gap-3 rounded-3xl bg-stage p-3 pr-4 text-stage-foreground shadow-2xl sm:right-6 sm:left-auto sm:w-96">
            <Avatar name={call.groupName || "Group"} square className="size-11" />
            <div className="min-w-0">
              <p className="truncate font-semibold">{call.groupName || "Group call"}</p>
              <p role="status" className="text-sm leading-snug text-stage-foreground/80">
                {endMessage(call.endReason)}
              </p>
            </div>
          </m.section>
        ) : call && minimised ? (
          <MiniCall
            key="mini"
            label={`${kind} in ${call.groupName}`}
            openLabel="Open the call"
            onOpen={() => setMinimised(false)}
            endLabel="Leave call"
            onEnd={leaveCall}
            position={miniPosition}
            onPosition={setMiniPosition}
            them={shown ? { stream: shown.stream, contain: shown.sharing } : null}
            me={call.localStream ? { stream: call.localStream, mirrored: call.mirrored, contain: call.sharing } : null}
            face={<Avatar name={call.groupName || "Group"} square className="size-16" />}
            status={
              <span className="flex items-center gap-1.5 text-sm text-stage-foreground/80">
                <UsersRoundIcon aria-hidden="true" className="size-4" />
                {count}
                <span className="sr-only">in the call</span>
              </span>
            }
          >
            <Avatar name={call.groupName || "Group"} square className="size-8" />
            <span className="max-w-32 truncate text-sm font-semibold">{call.groupName}</span>
          </MiniCall>
        ) : call ? (
          <m.section
            key="call"
            {...FADE}
            aria-label={`${kind} in ${call.groupName || "the group"}`}
            className={cn(
              "fixed inset-0 z-40 flex flex-col bg-stage text-stage-foreground sm:overflow-hidden sm:rounded-3xl",
              large ? "sm:inset-3" : "sm:inset-auto sm:right-6 sm:bottom-6 sm:h-150 sm:max-h-[calc(100dvh-3rem)] sm:w-200 sm:max-w-[calc(100vw-3rem)] sm:shadow-2xl",
            )}
          >
            <header className="flex shrink-0 items-center gap-2 px-3 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-3">
              <Button size="icon-xl" className="bg-white/14 text-white hover:bg-white/22" aria-label="Minimise call" onClick={() => setMinimised(true)}>
                <ChevronDownIcon aria-hidden="true" className="size-6" />
              </Button>
              <div className="min-w-0 flex-1 text-center">
                <p className="truncate font-heading text-xl font-bold">{call.groupName || "…"}</p>
                <p role="status" className="text-sm text-stage-foreground/80">
                  {call.status === "joining" ? "Joining…" : peers.length === 0 ? "Waiting for others to join…" : `${count} in the call`}
                </p>
              </div>
              <span className="w-11 shrink-0 sm:hidden" />
              <Button size="icon-xl" className="bg-white/14 text-white hover:bg-white/22 max-sm:hidden" aria-label={large ? "Smaller" : "Larger"} onClick={() => setLarge((now) => !now)}>
                {large ? <Minimize2Icon aria-hidden="true" /> : <Maximize2Icon aria-hidden="true" />}
              </Button>
            </header>
            <div className={cn("grid min-h-0 flex-1 auto-rows-fr gap-2 px-2 sm:px-3", count === 1 ? "grid-cols-1" : count === 2 ? "grid-cols-1 sm:grid-cols-2" : count <= 4 ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3")}>
              {peers.map(([userId, peer]) => (
                <Tile
                  key={userId}
                  name={peer.name ?? "Someone"}
                  stream={peer.stream}
                  video={!peer.cameraOff || peer.sharing}
                  sharing={peer.sharing}
                  muted={peer.muted}
                  note={stateText(peer)}
                />
              ))}
              <Tile name="You" avatarName={myName} stream={call.localStream} video={Boolean(call.localStream)} sharing={call.sharing} mirrored={call.mirrored} muted={call.muted} className={count === 3 ? "col-span-full" : count === 5 ? "max-sm:col-span-full" : undefined} />
            </div>
            <div className="shrink-0 px-2 pt-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
              <CallControls call={call} actions={actions} endLabel="Leave" onEnd={leaveCall} />
            </div>
          </m.section>
        ) : null}
      </AnimatePresence>
    </>
  );
};

export default GroupCallOverlay;
