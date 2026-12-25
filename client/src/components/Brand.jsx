import { Link } from "react-router";
import { cn } from "@/lib/utils";

// OpenChat's mark: a kolam's one unbroken line drawn round its dot. It leaves
// the "O" open and runs out as a speech bubble's tail. Takes the text colour.
// The app icon (public/favicon.svg) is the same drawing on teal. drawn: the
// line draws itself once, then the dot appears (landing and login).
export const Mark = ({ className, drawn = false }) => (
  <svg viewBox="66 58 380 400" aria-hidden="true" className={cn("size-8 shrink-0", className)}>
    <path
      fill="none"
      stroke="currentColor"
      strokeWidth="56"
      strokeLinecap="round"
      pathLength="1"
      className={drawn ? "draw-line" : undefined}
      d="M106 420C188 420 270 408 332 362A142 142 0 1 0 170 350"
    />
    <circle cx="257" cy="240" r="42" fill="currentColor" className={drawn ? "rise [--at:1.1s]" : undefined} />
  </svg>
);

export const Wordmark = ({ to = "/", className }) => (
  <Link to={to} className={cn("flex w-fit items-center gap-2 font-heading text-2xl leading-none font-extrabold text-current no-underline", className)}>
    <Mark className="size-[1.3em]" />
    <span className="translate-y-[0.06em]">OpenChat</span>
  </Link>
);
