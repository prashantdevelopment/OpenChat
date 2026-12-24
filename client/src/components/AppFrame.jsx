import { useContext } from "react";
import { Link, NavLink } from "react-router";
import { CompassIcon, MessageCircleIcon, SettingsIcon } from "lucide-react";
import ThemeToggle from "./ThemeToggle.jsx";
import Avatar from "./Avatar.jsx";
import { Mark } from "./Brand.jsx";
import { useAuth } from "../auth/AuthContext.js";
import { useMediaQuery } from "../hooks/useMediaQuery.js";
import { displayName } from "../lib/people.js";
import { UnreadContext } from "../notifications/UnreadContext.js";
import { cn } from "@/lib/utils";

const PLACES = [
  { to: "/chat", label: "Chats", Icon: MessageCircleIcon },
  { to: "/discover", label: "Discover", Icon: CompassIcon },
  { to: "/settings", label: "Settings", Icon: SettingsIcon },
];

// Beside the page on wide screens (vertical), in the floating bar on phones,
// where only the place you are in shows its name.
const Place = ({ to, label, Icon, unread, vertical }) => (
  <NavLink
    to={to}
    className={cn(
      "group relative flex items-center justify-center no-underline outline-none focus-visible:outline-2 focus-visible:outline-offset-2",
      vertical
        ? "w-full flex-col gap-1 rounded-2xl py-2.5 text-xs font-medium text-muted-foreground outline-ring hover:text-foreground aria-[current=page]:bg-background aria-[current=page]:font-semibold aria-[current=page]:text-brand"
        : "h-12 min-w-12 gap-2.5 rounded-full px-3.5 text-[0.9375rem] font-semibold text-background/75 outline-background aria-[current=page]:bg-primary aria-[current=page]:px-4.5 aria-[current=page]:text-primary-foreground",
    )}
  >
    <span className="relative">
      <Icon aria-hidden="true" className="size-6" strokeWidth={2} />
      {unread > 0 ? (
        <span
          className={cn(
            "absolute -top-2 left-3 grid h-4.5 min-w-4.5 place-items-center rounded-full px-1 text-[0.6875rem] leading-none font-bold tabular-nums",
            vertical ? "bg-primary text-primary-foreground" : "bg-background text-foreground outline-2 outline-foreground group-aria-[current=page]:outline-primary",
          )}
        >
          <span>
            {unread > 99 ? "99+" : unread}
            <span className="sr-only"> unread</span>
          </span>
        </span>
      ) : null}
    </span>
    <span className={vertical ? undefined : "group-[:not([aria-current=page])]:sr-only"}>{label}</span>
  </NavLink>
);

// The frame of every page behind the login: where you can go, and the page.
// Wide screens: the page is a panel lying on a tinted desk. Phones: the places
// float over the page's end, within the thumb's reach, with the page's own
// main action beside them (`action`). hideTabs: an open chat on a phone gets
// the whole screen. fixed: the page fits the screen and scrolls inside itself.
// panels: it brings its own panels (chats).
const AppFrame = ({ children, hideTabs = false, fixed = false, panels = false, action }) => {
  const { currentUser } = useAuth();
  const unread = useContext(UnreadContext);
  const isWide = useMediaQuery("(min-width: 768px)");
  const name = displayName(currentUser);
  const places = PLACES.map((place) => <Place key={place.to} {...place} vertical={isWide} unread={place.to === "/chat" ? unread : 0} />);

  return (
    <div className="flex h-[var(--app-height,100dvh)] flex-col overflow-hidden bg-background md:flex-row md:gap-3 md:bg-desk md:p-3">
      {/* Every page in this frame has its main content at #main. */}
      <a
        href="#main"
        className="sr-only z-50 rounded-full bg-primary px-4 py-2 text-primary-foreground no-underline focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      {isWide ? (
        <div className="flex w-19 shrink-0 flex-col items-center gap-6 overflow-y-auto py-2">
          <Link to="/chat" aria-label="OpenChat" className="grid size-12 place-items-center text-brand">
            <Mark className="size-10" />
          </Link>
          <nav aria-label="Main" className="flex w-full flex-1 flex-col gap-1.5">
            {places}
          </nav>
          <ThemeToggle />
          <Link to={`/u/${currentUser.username}`} aria-label={`Your profile, ${name}`} title={name} className="rounded-full no-underline">
            <Avatar name={name} avatarId={currentUser.avatar} />
          </Link>
        </div>
      ) : null}
      <div
        className={cn(
          "relative min-h-0 min-w-0 flex-1",
          fixed ? "flex flex-col" : "overflow-y-auto max-md:pb-24",
          !panels && "md:rounded-3xl md:bg-background",
          !panels && fixed && "md:overflow-hidden",
        )}
      >
        {children}
      </div>
      {!isWide && !hideTabs ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center gap-2 px-4 pb-[calc(env(safe-area-inset-bottom)+0.875rem)]">
          <nav aria-label="Main" className="pointer-events-auto flex gap-1 rounded-full bg-foreground p-1.5 shadow-[0_10px_28px_-8px_var(--shadow-color)]">
            {places}
          </nav>
          {action}
        </div>
      ) : null}
    </div>
  );
};

export default AppFrame;
