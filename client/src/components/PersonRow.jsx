import { Link } from "react-router";
import Avatar from "./Avatar.jsx";
import { displayName, handle } from "../lib/people.js";
import { cn } from "@/lib/utils";

const Names = ({ user, detail, link }) => (
  <span className="min-w-0 flex-1">
    {link ? (
      <Link to={`/u/${user.username}`} className="block truncate font-semibold no-underline hover:underline">
        {displayName(user)}
      </Link>
    ) : (
      <span className="block truncate font-semibold">{displayName(user)}</span>
    )}
    {/* "@riya_k · Kerala · bio" on one line, cut off with … when too long. */}
    <span className="block truncate text-sm text-muted-foreground">{[handle(user), ...detail].filter(Boolean).join(" · ")}</span>
  </span>
);

// A person in a list: photo, name (link: to their profile), @username and
// more facts (detail), and what can be done with them (children).
const PersonRow = ({ user, detail = [], link = false, className, children }) => (
  <li className={cn("flex min-h-14 items-center gap-3.5 py-2", className)}>
    <Avatar name={displayName(user)} avatarId={user.avatar} className="size-11" />
    <Names user={user} detail={detail} link={link} />
    {children}
  </li>
);

// A person who can be ticked (new group, invite).
export const PersonChoice = ({ user, ...props }) => (
  <li>
    <label className="-mx-3 flex min-h-14 cursor-pointer items-center gap-3.5 rounded-2xl px-3 py-1.5 hover:bg-accent">
      <Avatar name={displayName(user)} avatarId={user.avatar} className="size-11" />
      <Names user={user} detail={[]} />
      <input type="checkbox" className="size-5 shrink-0 accent-brand" {...props} />
    </label>
  </li>
);

export default PersonRow;
