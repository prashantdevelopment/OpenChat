import { FileIcon, ImageIcon, MicIcon, VideoIcon } from "lucide-react";
import { nameColour } from "../lib/people.js";
import { cn } from "@/lib/utils";

const ICONS = { image: ImageIcon, video: VideoIcon, audio: MicIcon, file: FileIcon };

// The message being answered, in short: who wrote it and its first words. In a
// bubble it is a button that jumps to that message (onClick). plain: in the
// text's own colour, for my bubbles.
const Quote = ({ quote, name, onClick, plain = false, className }) => {
  const Icon = ICONS[quote.kind];
  const colour = plain ? "currentColor" : nameColour(name);
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      {...(onClick ? { type: "button", "data-slot": "quote", onClick } : {})}
      style={{ borderColor: colour }}
      className={cn("block w-full min-w-0 overflow-hidden rounded-xl border-l-3 bg-current/8 px-2.5 py-1.5 text-left text-sm leading-snug", onClick && "cursor-pointer", className)}
    >
      <span className="block truncate font-semibold" style={{ color: colour }}>
        {name}
      </span>
      <span className="flex items-center gap-1 opacity-75">
        {Icon ? <Icon aria-hidden="true" className="size-3.5 shrink-0" /> : null}
        <span dir="auto" className="truncate">
          {quote.text || "Message"}
        </span>
      </span>
    </Tag>
  );
};

export default Quote;
