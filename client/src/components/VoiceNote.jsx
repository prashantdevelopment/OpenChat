import { useEffect, useRef, useState } from "react";
import { PauseIcon, PlayIcon } from "lucide-react";
import { getReadyUrl, loadDecrypted } from "../lib/encryptedFiles.js";
import { formatDuration } from "../lib/attachments.js";
import { Button } from "@/components/ui/button";

const SPEEDS = [1, 1.5, 2];
// Voice messages from before the shape was sent: a calm, even one.
const NO_PEAKS = "3465437658456346547345654376458345643765";
// Only one voice message plays at a time.
let playing = null;

// A voice message: play/pause, its shape to move through (a slider, so the
// arrow keys work too), the time and, while it plays, the speed. Downloaded and
// decrypted on the first play. previewUrl: my own while it is being sent.
const VoiceNote = ({ fileId, file, previewUrl }) => {
  const audioRef = useRef(null);
  const playWhenLoaded = useRef(false);
  const [loadedUrl, setLoadedUrl] = useState(null);
  const [status, setStatus] = useState("idle"); // "idle" | "loading" | "failed"
  const [isPlaying, setIsPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [speed, setSpeed] = useState(1);
  const src = previewUrl ?? loadedUrl ?? getReadyUrl(fileId);
  // From the message: WebM recordings don't carry their own length.
  const duration = file.duration || 1;
  const bars = file.peaks || NO_PEAKS;
  const hasStarted = isPlaying || position > 0;

  // First play: once the decrypted file is in place, start it.
  useEffect(() => {
    if (src && playWhenLoaded.current) {
      playWhenLoaded.current = false;
      audioRef.current?.play().catch(() => {});
    }
  }, [src]);

  const toggle = () => {
    if (!src) {
      setStatus("loading");
      playWhenLoaded.current = true;
      loadDecrypted(fileId, file, "audio")
        .then((url) => {
          setLoadedUrl(url);
          setStatus("idle");
        })
        .catch(() => setStatus("failed"));
      return;
    }
    const audio = audioRef.current;
    if (audio.paused) audio.play().catch(() => {});
    else audio.pause();
  };

  const changeSpeed = () => {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
    setSpeed(next);
    audioRef.current.playbackRate = next;
  };

  return (
    <div className="flex w-66 max-w-full items-center gap-2.5">
      <Button
        size="icon-xl"
        className="bg-current/15 text-current hover:bg-current/25"
        aria-label={isPlaying ? "Pause voice message" : "Play voice message"}
        loading={status === "loading"}
        onClick={toggle}
      >
        {isPlaying ? <PauseIcon aria-hidden="true" className="size-5 fill-current" /> : <PlayIcon aria-hidden="true" className="ml-0.5 size-5 fill-current" />}
      </Button>
      <div className="min-w-0 flex-1">
        <div className="relative flex h-8 items-center gap-[2px] rounded has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring">
          {[...bars].map((level, i) => (
            <span
              key={i}
              aria-hidden="true"
              className="min-w-0 flex-1 rounded-full bg-current"
              style={{ height: `${14 + Number(level) * 9.5}%`, opacity: (i + 0.5) / bars.length <= position / duration ? 1 : 0.35 }}
            />
          ))}
          <input
            type="range"
            min={0}
            max={duration}
            step={0.1}
            value={Math.min(position, duration)}
            disabled={!src}
            aria-label="Position in voice message"
            aria-valuetext={`${formatDuration(position)} of ${formatDuration(duration)}`}
            onChange={(e) => {
              if (audioRef.current) audioRef.current.currentTime = Number(e.target.value);
              setPosition(Number(e.target.value));
            }}
            className="absolute inset-0 m-0 size-full cursor-pointer opacity-0 disabled:cursor-default"
          />
        </div>
        <p className="mt-0.5 text-xs tabular-nums opacity-70">
          {status === "failed" ? <span role="alert">Didn&apos;t load. Press play again.</span> : formatDuration(hasStarted ? position : file.duration)}
        </p>
      </div>
      {hasStarted && src ? (
        <button
          type="button"
          data-slot="speed"
          onClick={changeSpeed}
          aria-label={`Speed ${speed}×. Change`}
          className="relative h-7 w-10 shrink-0 cursor-pointer rounded-full bg-current/12 text-xs font-bold tabular-nums pointer-coarse:after:absolute pointer-coarse:after:-inset-2"
        >
          {speed}×
        </button>
      ) : null}
      {src ? (
        <audio
          ref={audioRef}
          src={src}
          preload="auto"
          onPlay={(e) => {
            if (playing && playing !== e.currentTarget) playing.pause();
            playing = e.currentTarget;
            e.currentTarget.playbackRate = speed;
            setIsPlaying(true);
          }}
          onPause={() => setIsPlaying(false)}
          onEnded={() => {
            setIsPlaying(false);
            setPosition(0);
          }}
          onTimeUpdate={(e) => setPosition(e.currentTarget.currentTime)}
        />
      ) : null}
    </div>
  );
};

export default VoiceNote;
