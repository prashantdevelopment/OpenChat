import { useEffect, useEffectEvent, useState } from "react";
import { ChevronDownIcon, ChevronUpIcon, XIcon } from "lucide-react";
import { readEncrypted } from "../crypto/hooks.js";
import { describeMessage } from "../lib/messageContent.js";
import { Button } from "@/components/ui/button";

const SEARCH_DELAY_MS = 250;

// Search inside a chat. The server can't read messages, so the ones on this
// device are decrypted and searched here; "Search older" loads more of the
// chat. Goes from the newest match up. onShow(messageId) scrolls to one.
const ChatSearch = ({ messages, conversationKey, onShow, hasOlder, onLoadOlder, isLoadingOlder, onClose }) => {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState({ query: "", ids: [] });
  const [current, setCurrent] = useState(null); // the id shown now
  const search = query.trim().toLocaleLowerCase();

  // Stays on the match shown now if it is still one, else goes to the newest.
  const onFound = useEffectEvent((ids) => {
    setResult({ query: search, ids });
    if (ids.includes(current)) return;
    setCurrent(ids[0] ?? null);
    if (ids.length) onShow(ids[0]);
  });
  useEffect(() => {
    if (!search || !conversationKey) return;
    let ignore = false;
    const timer = setTimeout(async () => {
      const found = await Promise.all(
        messages.map((message) =>
          message.ciphertext && message.messageType !== "call"
            ? readEncrypted(conversationKey, message, message.sender)
                .then((text) => (describeMessage(message.messageType, text).toLocaleLowerCase().includes(search) ? message._id : null))
                .catch(() => null)
            : null,
        ),
      );
      if (ignore) return;
      onFound(found.filter(Boolean).reverse()); // newest first
    }, SEARCH_DELAY_MS);
    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [search, messages, conversationKey]);

  const isDone = search && result.query === search;
  const index = result.ids.indexOf(current);
  const go = (step) => {
    const next = result.ids[index + step];
    if (!next) return;
    setCurrent(next);
    onShow(next);
  };

  return (
    <div role="search" className="flex shrink-0 items-center gap-1 border-b border-border bg-background px-2 py-1.5 md:px-4" onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <input
        type="search"
        aria-label="Search in this chat"
        placeholder="Search in this chat"
        autoComplete="off"
        autoFocus
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && go(e.shiftKey ? -1 : 1)}
        className="h-10 min-w-0 flex-1 rounded-full border-0 bg-muted px-4 [&::-webkit-search-cancel-button]:hidden"
      />
      <p role="status" className="px-2 text-sm whitespace-nowrap text-muted-foreground tabular-nums">
        {!isDone ? "" : result.ids.length ? `${index + 1} of ${result.ids.length}` : hasOlder ? "" : "Not found"}
      </p>
      {isDone && hasOlder && index === result.ids.length - 1 ? (
        <Button variant="secondary" size="sm" loading={isLoadingOlder} onClick={onLoadOlder}>
          Search older
        </Button>
      ) : null}
      <Button variant="ghost" size="icon" aria-label="Older match" disabled={!isDone || index >= result.ids.length - 1} onClick={() => go(1)}>
        <ChevronUpIcon aria-hidden="true" />
      </Button>
      <Button variant="ghost" size="icon" aria-label="Newer match" disabled={!isDone || index <= 0} onClick={() => go(-1)}>
        <ChevronDownIcon aria-hidden="true" />
      </Button>
      <Button variant="ghost" size="icon" aria-label="Close search" onClick={onClose}>
        <XIcon aria-hidden="true" />
      </Button>
    </div>
  );
};

export default ChatSearch;
