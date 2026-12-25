import { useEffect, useState } from "react";
import api from "../api/api.js";
import { Button } from "@/components/ui/button";
import PersonRow from "./PersonRow.jsx";
import { stateName } from "../lib/people.js";

const SEARCH_DELAY_MS = 300;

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
            <PersonRow key={user._id} user={user} detail={[stateName(user.state), user.bio]} link className="px-4 md:px-5">
              <Button size="sm" onClick={() => onMessage(user)}>
                Message
              </Button>
            </PersonRow>
          ))}
        </ul>
      ) : null}
    </section>
  );
};

export default PeopleResults;
