import { CornerUpLeftIcon, LoaderCircleIcon, LockKeyholeIcon, MicIcon, MonitorUpIcon, PhoneOffIcon, SwitchCameraIcon, VideoIcon } from "lucide-react";
import Avatar from "../components/Avatar.jsx";
import { ColourChoices } from "../components/Choices.jsx";
import { cn } from "@/lib/utils";

const Panel = ({ title, text, className, children }) => (
  <li className={cn("flex flex-col gap-7 rounded-3xl bg-background p-6 md:p-9", className)}>
    <div>
      <h2 className="text-2xl leading-tight font-extrabold text-balance md:text-3xl">{title}</h2>
      <p className="mt-2 max-w-lg text-muted-foreground md:text-lg md:leading-snug">{text}</p>
    </div>
    {children}
  </li>
);

// The same message on my phone and on our server.
const Locked = () => (
  <div aria-hidden="true" className="mt-auto grid gap-4 select-none sm:grid-cols-[1fr_auto_1fr] sm:items-center">
    <div>
      <p className="mb-2 text-sm font-semibold">On your phone</p>
      <p className="w-fit rounded-[1.25rem] rounded-br-md bg-bubble-own px-4 py-2.5 text-bubble-own-foreground">Kal subah 7 baje, station par</p>
    </div>
    <span className="grid size-11 place-items-center rounded-full bg-muted text-brand">
      <LockKeyholeIcon className="size-5" />
    </span>
    <div className="min-w-0">
      <p className="mb-2 text-sm font-semibold">On our server</p>
      <p className="rounded-[1.25rem] bg-muted px-4 py-2.5 font-mono text-sm break-all text-muted-foreground">q8Zf0vXw3nLrT5yK/eJ2hUb91sGdMpQa+7cWx4RkVo6t</p>
    </div>
  </div>
);

// A call that lost its network, still trying. Colours of the real call screen.
const Call = () => (
  <div aria-hidden="true" className="relative mt-auto flex h-72 flex-col items-center justify-between overflow-hidden rounded-3xl bg-stage p-4 text-stage-foreground select-none dark:border dark:border-border">
    <span className="mt-6 flex flex-col items-center gap-3">
      <Avatar name="Meera Iyer" className="size-24" />
      <span className="flex items-center gap-2">
        <LoaderCircleIcon className="size-4 animate-spin motion-reduce:animate-none" />
        Reconnecting…
      </span>
    </span>
    <span className="absolute top-4 right-4 grid h-24 w-16 place-items-center rounded-2xl bg-white/10">
      <Avatar name="Aarav Mehta" className="size-9" />
    </span>
    <span className="flex gap-3">
      {[SwitchCameraIcon, MicIcon, VideoIcon, MonitorUpIcon].map((Icon, i) => (
        <span key={i} className="grid size-11 place-items-center rounded-full bg-white/12">
          <Icon className="size-5" />
        </span>
      ))}
      <span className="grid size-11 place-items-center rounded-full bg-destructive text-white">
        <PhoneOffIcon className="size-5" />
      </span>
    </span>
  </div>
);

const Reply = () => (
  <div aria-hidden="true" className="mt-auto flex flex-col gap-1.5 pb-3 select-none">
    <p className="w-fit max-w-[85%] rounded-[1.25rem] rounded-bl-md bg-bubble px-4 py-2.5">Trek ke liye kaun kaun aa raha hai?</p>
    <div className="relative mt-1.5 w-fit max-w-[85%] self-end rounded-[1.25rem] rounded-br-md bg-bubble-own p-1.5 text-bubble-own-foreground">
      <p className="flex items-center gap-2 rounded-2xl bg-white/14 px-3 py-1.5 text-sm">
        <CornerUpLeftIcon className="size-4 shrink-0" />
        <span className="truncate">Trek ke liye kaun kaun aa raha hai?</span>
      </p>
      <p className="px-2.5 pt-1.5 pb-1">Main aur Kabir, pakka</p>
      <span className="absolute -bottom-3.5 left-3 rounded-full bg-popover px-2 py-1 text-sm leading-none text-popover-foreground shadow-sm">🎉 🙌 3</span>
    </div>
  </div>
);

// What OpenChat does, each shown with a piece of the app itself.
const Features = () => (
  <ul aria-label="What OpenChat does" className="grid gap-2 md:gap-3 lg:grid-cols-12">
    <Panel title="Locked before it leaves" text="Your browser locks every message, photo and file with a key only the people in the chat have. We store what comes out, and can't open it." className="lg:col-span-7">
      <Locked />
    </Panel>
    <Panel title="Make it yours" text="Pick a colour. Go on, this page changes with it." className="lg:col-span-5">
      <ColourChoices className="my-auto" />
    </Panel>
    <Panel title="Everything a chat needs" text="Groups, voice notes, videos and files. Reply, react, edit, forward, or take a message back." className="lg:col-span-5">
      <Reply />
    </Panel>
    <Panel title="Calls that don't give up" text="Lost the network in a tunnel? The call keeps trying until one of you hangs up. Switch cameras, share your screen, or carry on chatting with the call in a corner." className="lg:col-span-7">
      <Call />
    </Panel>
  </ul>
);

export default Features;
