import { MicIcon, MicOffIcon, MonitorUpIcon, MonitorXIcon, PhoneOffIcon, SwitchCameraIcon, VideoIcon, VideoOffIcon } from "lucide-react";
import { canShareScreen } from "./localMedia.js";
import { cn } from "@/lib/utils";

const Control = ({ label, name, Icon, on, className, ...props }) => (
  <button
    type="button"
    data-slot="call-control"
    aria-label={name}
    aria-pressed={on}
    className="group flex w-16 cursor-pointer flex-col items-center gap-1.5 text-xs font-medium text-stage-foreground outline-none disabled:cursor-default disabled:opacity-40"
    {...props}
  >
    <span
      className={cn(
        "grid size-14 place-items-center rounded-full bg-white/14 backdrop-blur-md transition-[background-color,scale] duration-150 group-hover:bg-white/22 group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-white group-active:scale-94 group-aria-pressed:bg-white group-aria-pressed:text-stage motion-reduce:transition-none",
        className,
      )}
    >
      <Icon aria-hidden="true" className="size-6" />
    </span>
    <span aria-hidden="true" className="[text-shadow:0_1px_3px_rgb(0_0_0/0.6)]">
      {label}
    </span>
  </button>
);

// The buttons of a call, 1:1 and group: big enough to hit without looking, each
// with its name. White = pressed (muted, camera off, sharing). The camera button
// is there in voice calls too: it turns them into a video call.
const CallControls = ({ call, actions, endLabel, onEnd }) => {
  const { toggleMute, toggleCamera, switchCamera, toggleScreen } = actions;
  const isOpen = ["connecting", "connected", "in-call"].includes(call.status);
  const cameraOn = !call.cameraOff;
  return (
    <div className="flex justify-center gap-1 sm:gap-3">
      <Control label={call.muted ? "Unmute" : "Mute"} name="Mute microphone" on={call.muted} Icon={call.muted ? MicOffIcon : MicIcon} onClick={toggleMute} />
      <Control
        label={cameraOn ? "Stop video" : "Start video"}
        name="Camera off"
        on={call.media === "video" ? !cameraOn : undefined}
        Icon={cameraOn || call.media !== "video" ? VideoIcon : VideoOffIcon}
        disabled={!isOpen && call.media !== "video"}
        onClick={toggleCamera}
        {...(call.media === "video" ? {} : { "aria-label": "Turn camera on" })}
      />
      {call.canSwitchCamera ? <Control label="Flip" name="Switch camera" Icon={SwitchCameraIcon} onClick={switchCamera} /> : null}
      {canShareScreen() ? (
        <Control label={call.sharing ? "Stop" : "Share"} name="Share screen" on={Boolean(call.sharing)} Icon={call.sharing ? MonitorXIcon : MonitorUpIcon} disabled={!isOpen} onClick={toggleScreen} />
      ) : null}
      <Control label={endLabel} name={endLabel === "Leave" ? "Leave call" : "End call"} Icon={PhoneOffIcon} className="bg-destructive group-hover:bg-destructive/85" onClick={onEnd} />
    </div>
  );
};

export default CallControls;
