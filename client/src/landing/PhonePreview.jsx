import { ArrowLeftIcon, MicIcon, PhoneIcon, PlayIcon, PlusIcon, SmileIcon, VideoIcon } from "lucide-react";
import Avatar from "../components/Avatar.jsx";
import { cn } from "@/lib/utils";

const WAVE = [5, 9, 14, 8, 12, 18, 10, 15, 7, 12, 17, 9, 6, 13, 16, 8, 11, 6, 9, 5];

const Bubble = ({ mine, at, className, children }) => (
  <div
    style={{ "--at": `${at}s` }}
    className={cn("rise w-fit max-w-[82%] rounded-[1.25rem] px-3.5 py-2 leading-snug", mine ? "self-end rounded-br-md bg-bubble-own text-bubble-own-foreground" : "self-start rounded-bl-md bg-bubble", className)}
  >
    {children}
  </div>
);

// An open chat on a phone, drawn with the app's own colours (nothing to
// download); its messages come in one after another. Decorative.
const PhonePreview = ({ className }) => (
  <div aria-hidden="true" className={cn("flex flex-col overflow-hidden rounded-[2.75rem] border-8 border-[#0B0E0D] bg-canvas text-foreground select-none", className)}>
    <div className="flex items-center gap-2.5 px-3 pt-4 pb-2">
      <ArrowLeftIcon className="size-5" />
      <Avatar name="Riya Nair" online />
      <div className="min-w-0 flex-1">
        <p className="truncate leading-tight font-semibold">Riya Nair</p>
        <p className="text-sm leading-tight text-muted-foreground">Online</p>
      </div>
      <span className="flex gap-4 rounded-full bg-muted px-3.5 py-2.5">
        <PhoneIcon className="size-5" />
        <VideoIcon className="size-5" />
      </span>
    </div>
    <div className="flex flex-1 flex-col gap-1 px-3 pt-4">
      <Bubble at={0.5}>घर पहुँच गए?</Bubble>
      <Bubble mine at={1.1} className="mt-2 rounded-br-[1.25rem]">
        Haan, abhi abhi
      </Bubble>
      <Bubble mine at={1.5}>Raaste mein itni baarish! 🌧️</Bubble>
      <Bubble at={2.3} className="mt-2 flex items-center gap-2.5">
        <span className="grid size-9 place-items-center rounded-full bg-brand text-brand-foreground">
          <PlayIcon className="size-4.5 fill-current" />
        </span>
        <span className="flex h-5 items-center gap-0.5">
          {WAVE.map((height, i) => (
            <span key={i} className={cn("w-0.75 rounded-full", i < 8 ? "bg-brand" : "bg-foreground/30")} style={{ height }} />
          ))}
        </span>
        <span className="text-sm text-muted-foreground tabular-nums">0:12</span>
      </Bubble>
      <Bubble mine at={3.1} className="relative mt-2">
        Kal station par milte hain
        <span className="rise absolute -bottom-3.5 left-2 rounded-full bg-popover px-1.5 py-0.5 text-sm leading-none shadow-sm [--at:3.9s]">❤️</span>
      </Bubble>
      <p className="rise mt-1 self-end pr-1.5 text-xs text-muted-foreground [--at:3.6s]">
        7:02 pm · <span className="font-semibold text-brand">Seen</span>
      </p>
      <Bubble at={4.6} className="mt-2">
        Done. Chai meri taraf se ☕
      </Bubble>
    </div>
    <div className="m-2.5 flex items-center gap-2.5 rounded-full bg-muted py-1.5 pr-1.5 pl-3.5 text-muted-foreground">
      <SmileIcon className="size-5.5" />
      <span className="flex-1">Message</span>
      <PlusIcon className="size-5.5" />
      <span className="grid size-10 place-items-center rounded-full bg-primary text-primary-foreground">
        <MicIcon className="size-5" />
      </span>
    </div>
  </div>
);

export default PhonePreview;
