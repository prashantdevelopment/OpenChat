import { m } from "motion/react";
import { PhoneIcon, PhoneOffIcon, VideoIcon, VideoOffIcon } from "lucide-react";
import Avatar from "../components/Avatar.jsx";
import { cn } from "@/lib/utils";

const Answer = ({ label, Icon, className, onClick }) => (
  <button type="button" data-slot="call-answer" onClick={onClick} className="group flex w-24 cursor-pointer flex-col items-center gap-2 text-sm font-medium outline-none">
    <span
      className={cn(
        "grid size-16 place-items-center rounded-full transition-[background-color,scale] duration-150 group-focus-visible:outline-2 group-focus-visible:outline-offset-3 group-focus-visible:outline-white group-active:scale-94 motion-reduce:transition-none",
        className,
      )}
    >
      <Icon aria-hidden="true" className="size-7" />
    </span>
    {label}
  </button>
);

// Someone calls: the whole screen on a phone, a card in the corner on wider
// ones. onAnswerWithoutCamera (video calls) adds a third choice.
const IncomingCall = ({ title, status, video, avatar, onDecline, declineLabel = "Decline", onAnswer, answerLabel = "Accept", onAnswerWithoutCamera }) => (
  <m.section
    initial={{ opacity: 0, y: 12 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0 }}
    transition={{ duration: 0.2, ease: "easeOut" }}
    aria-label={`${status}, ${title}`}
    className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-stage px-6 pt-[calc(env(safe-area-inset-top)+4.5rem)] pb-[calc(env(safe-area-inset-bottom)+3rem)] text-center text-stage-foreground sm:inset-auto sm:top-6 sm:right-6 sm:w-92 sm:gap-7 sm:rounded-3xl sm:px-6 sm:pt-8 sm:pb-7 sm:shadow-2xl"
  >
    <div className="flex w-full flex-col items-center">
      <span className="relative">
        <span aria-hidden="true" className="absolute inset-0 animate-ping rounded-full bg-white/15 [animation-duration:1.8s] motion-reduce:hidden" />
        <Avatar name={title} className="size-32 sm:size-20" {...avatar} />
      </span>
      <p className="mt-7 max-w-full truncate font-heading text-3xl font-bold sm:mt-5 sm:text-2xl">{title}</p>
      <p role="status" className="mt-1.5 text-stage-foreground/75">
        {status}
      </p>
    </div>
    <div className="flex w-full max-w-84 justify-between">
      <Answer label={declineLabel} Icon={PhoneOffIcon} className="bg-destructive text-white group-hover:bg-destructive/85" onClick={onDecline} />
      {onAnswerWithoutCamera ? <Answer label="No camera" Icon={VideoOffIcon} className="bg-white/14 group-hover:bg-white/22" onClick={onAnswerWithoutCamera} /> : null}
      <Answer label={answerLabel} Icon={video ? VideoIcon : PhoneIcon} className="bg-[#0F766E] text-white group-hover:bg-[#13897F]" onClick={onAnswer} />
    </div>
  </m.section>
);

export default IncomingCall;
