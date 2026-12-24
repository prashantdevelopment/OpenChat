import { Link } from "react-router";
import Avatar from "./Avatar.jsx";
import { displayName } from "../lib/people.js";

// The people I chat with who are online now, in a row above the chat list: one
// tap opens the chat. people: [{ id: the chat's id, person }].
const OnlineNow = ({ people }) => {
  if (people.length === 0) return null;
  return (
    <section aria-label="Online now">
      <ul className="flex gap-1 overflow-x-auto px-2 pt-2 pb-2 [scrollbar-width:none]">
        {people.map(({ id, person }) => (
          <li key={id} className="shrink-0">
            <Link to={`/chat/${id}`} className="flex w-19 flex-col items-center gap-1.5 rounded-2xl py-1.5 text-foreground no-underline hover:bg-accent">
              <Avatar name={displayName(person)} avatarId={person.avatar} className="size-15" online />
              <span className="w-full truncate px-1 text-center text-[0.8125rem] font-medium">{displayName(person).split(" ")[0]}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default OnlineNow;
