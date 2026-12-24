import { useEffect, useState } from "react";
import { Link } from "react-router";
import api from "../api/api.js";
import { Button } from "@/components/ui/button";
import Avatar from "./Avatar.jsx";
import { INDIAN_STATES } from "../../../shared/indian-states.js";
import { displayName, handle } from "../lib/people.js";

const SEARCH_DELAY_MS = 300;

const stateName = (code) => INDIAN_STATES.find((state) => state.code === code)?.name;

// People whose username matches the search in the chat list, under the chats
// that match. onMessage(user) opens (or starts) the chat with them.
const PeopleResults = ({ query, onMessage }) => {
  // The last finished search, with the query it belongs to. Results are only
  // shown when they match what is in the box right now.
  const [search, setSearch] = useState({ query: "", users: [], error: null });

  useEffect(() => {
    // Debounce: wait until typing pauses, so "rahul" sends 1 request, not 5.
    // ignore: a slow answer for an older query must not replace a newer one.
    let ignore = false;
    const timer = setTimeout(async () => {
      try {
        const res = await api.get("/users/search", { params: { q: query } });
        if (!ignore) setSearch({ query, users: res.data.users, error: null });
      } catch {
        if (!ignore) setSearch({ query, users: [], error: "Search didn't work. Check your connection." });
      }
    }, SEARCH_DELAY_MS);
    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [query]);

  const isDone = search.query === query;
  const status = !isDone ? "Searching…" : (search.error ?? (search.users.length === 0 ? "Nobody has this username" : null));

  return (
    <section aria-labelledby="people-results-heading" className="pt-2 pb-4">
      <h2 id="people-results-heading" className="px-4 py-2 text-sm font-semibold text-muted-foreground md:px-5">
        People on OpenChat
      </h2>
      {/* aria-live: screen readers announce "Nobody has this username" etc. */}
      <p aria-live="polite" className={isDone && search.error ? "px-4 text-sm text-destructive-foreground md:px-5" : "px-4 text-sm text-muted-foreground md:px-5"}>
        {status}
      </p>
      {isDone && search.users.length > 0 ? (
        <ul>
          {search.users.map((user) => (
            <li key={user._id} className="flex items-center gap-3.5 px-4 py-2 md:px-5">
              <Avatar name={displayName(user)} avatarId={user.avatar} className="size-11" />
              <span className="min-w-0 flex-1">
                <Link to={`/u/${user.username}`} className="block truncate font-semibold no-underline hover:underline">
                  {displayName(user)}
                </Link>
                {/* "@riya_k · Kerala · bio" on one line, cut off with … when too long. */}
                <span className="block truncate text-sm text-muted-foreground">{[handle(user), stateName(user.state), user.bio].filter(Boolean).join(" · ")}</span>
              </span>
              <Button size="sm" onClick={() => onMessage(user)}>
                Message
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
};

export default PeopleResults;
