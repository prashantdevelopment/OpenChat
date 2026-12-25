import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useLocation, useSearchParams } from "react-router";
import { ArrowLeftIcon, ChevronRightIcon, SearchIcon } from "lucide-react";
import api from "../api/api.js";
import { INDIAN_STATES } from "../../../shared/indian-states.js";
import { useBackTo } from "../hooks/useBackTo.js";
import { useMediaQuery } from "../hooks/useMediaQuery.js";
import { useStartChat } from "../hooks/useStartChat.js";
import { useStatePresence } from "../hooks/useStatePresence.js";
import AppFrame from "../components/AppFrame.jsx";
import PageMeta from "../components/PageMeta.jsx";
import PersonRow from "../components/PersonRow.jsx";
import { stateName } from "../lib/people.js";
import { Button } from "@/components/ui/button";
import { toastManager } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

// The map's drawing (~60 kB) is loaded only here, after the page itself.
const IndiaMap = lazy(() => import("../components/IndiaMap.jsx"));

const HOME = "/discover";
const SEARCH_DELAY_MS = 300;

const SearchField = ({ label, value, onChange }) => (
  <div className="relative">
    <SearchIcon aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground" />
    <input
      type="search"
      aria-label={label}
      placeholder={label}
      autoComplete="off"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-11 w-full rounded-full border-0 bg-muted pr-4 pl-11 placeholder:text-muted-foreground"
    />
  </div>
);

// Every state and union territory, busiest first. counts: null (fewer than 5
// online) is not shown, so nobody can be picked out.
const StateList = ({ counts, onChoose, className }) => {
  const [filter, setFilter] = useState("");
  const query = filter.trim().toLowerCase();
  const states = INDIAN_STATES.filter((state) => state.name.toLowerCase().includes(query)).sort(
    (a, b) => (counts[b.code] ?? -1) - (counts[a.code] ?? -1) || a.name.localeCompare(b.name),
  );

  return (
    <div className={className}>
      <SearchField label="Search states" value={filter} onChange={setFilter} />
      <ul aria-label="States and union territories" className="mt-2">
        {states.map(({ code, name }) => (
          <li key={code}>
            <button
              type="button"
              data-slot="state-option"
              onClick={() => onChoose(code)}
              className="-mx-3 flex min-h-12 w-[calc(100%+1.5rem)] cursor-pointer items-center gap-3 rounded-2xl px-3 text-left hover:bg-accent focus-visible:-outline-offset-2"
            >
              <span className="min-w-0 flex-1 truncate font-medium">{name}</span>
              {counts[code] ? (
                <span className="shrink-0 text-sm font-semibold text-brand tabular-nums">{counts[code]} online</span>
              ) : (
                <span className="sr-only">fewer than 5 online</span>
              )}
              <ChevronRightIcon aria-hidden="true" className="size-4.5 shrink-0 text-muted-foreground" />
            </button>
          </li>
        ))}
      </ul>
      {states.length === 0 ? <p className="py-4 text-muted-foreground">No state or union territory with that name.</p> : null}
      <p className="pt-4 text-sm text-muted-foreground">Numbers show from 5 people online. Boundaries: Survey of India.</p>
    </div>
  );
};

// People from one state (only those who chose to be listed), with a username
// search and "Load more". Never shows who is online.
const StatePeople = ({ state, online, onBack }) => {
  const headingRef = useRef(null);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState({ query: null, users: [], hasMore: false, error: false });
  const [loadingMore, setLoadingMore] = useState(false);
  const { startChat, openingId } = useStartChat();
  const trimmed = query.trim();
  const name = stateName(state);

  // Screen readers and the keyboard go on from the state's name.
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  // First page for the current search (debounced while typing).
  useEffect(() => {
    let ignore = false;
    const timer = setTimeout(async () => {
      try {
        const res = await api.get("/users/discover", { params: { state, q: trimmed || undefined } });
        if (!ignore) setPage({ query: trimmed, users: res.data.users, hasMore: res.data.hasMore, error: false });
      } catch {
        if (!ignore) setPage({ query: trimmed, users: [], hasMore: false, error: true });
      }
    }, trimmed ? SEARCH_DELAY_MS : 0);
    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [state, trimmed]);

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const res = await api.get("/users/discover", { params: { state, q: trimmed || undefined, after: page.users.at(-1).username } });
      setPage((prev) => ({ ...prev, users: [...prev.users, ...res.data.users], hasMore: res.data.hasMore }));
    } catch {
      toastManager.add({ type: "error", title: "Couldn't load more people", description: "Check your connection and try again." });
    } finally {
      setLoadingMore(false);
    }
  };

  const isLoading = page.query !== trimmed;
  const nobody = !isLoading && page.users.length === 0;

  return (
    <>
      <header className="flex shrink-0 items-center gap-1 px-2 pt-[calc(env(safe-area-inset-top)+0.5rem)] pb-2 md:pt-4">
        <Button variant="ghost" size="icon-xl" aria-label="Back to all states" onClick={onBack}>
          <ArrowLeftIcon aria-hidden="true" />
        </Button>
        <div className="min-w-0">
          <h1 ref={headingRef} tabIndex={-1} className="truncate text-2xl leading-tight font-extrabold outline-none">
            {name}
          </h1>
          <p className="text-sm text-muted-foreground">{online ? `${online} online now` : "Fewer than 5 online now"}</p>
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-1 pb-[calc(env(safe-area-inset-bottom)+1.5rem)]">
        <SearchField label="Search by username" value={query} onChange={setQuery} />
        <p role="status" className={nobody ? "py-8 text-center" : "sr-only"}>
          {isLoading ? "Loading…" : page.error ? "Couldn't load people. Check your connection and try again." : !nobody ? null : trimmed ? "Nobody here has that username." : `Nobody from ${name} is listed yet.`}
        </p>
        {page.users.length > 0 ? (
          <ul aria-label={`People from ${name}`} aria-busy={isLoading} className={cn("mt-2", isLoading && "opacity-60")}>
            {page.users.map((user) => (
              <PersonRow key={user._id} user={user} detail={[user.bio]} link>
                <Button size="sm" loading={openingId === user._id} onClick={() => startChat(user)}>
                  Message<span className="sr-only"> {user.name || user.username}</span>
                </Button>
              </PersonRow>
            ))}
          </ul>
        ) : null}
        {page.hasMore && !isLoading ? (
          <Button variant="secondary" className="mt-4 w-full" loading={loadingMore} onClick={loadMore}>
            Load more
          </Button>
        ) : null}
      </div>
    </>
  );
};

// Discover: how many people are online in each state (counts only), a map of
// India to choose a state, and who is from there. The chosen state is in the
// URL (?state=kerala), so links to it work. Wide screens: the states or their
// people on the left, the map beside them. Phones: the map and the states,
// then the people as a page of their own.
const Discover = () => {
  const [params, setParams] = useSearchParams();
  const { state: history } = useLocation();
  const back = useBackTo(HOME);
  const snapshot = useStatePresence();
  const isWide = useMediaQuery("(min-width: 768px)");
  const selected = stateName(params.get("state")) ? params.get("state") : null;
  const counts = Object.fromEntries((snapshot?.states ?? []).map((state) => [state.code, state.online]));

  // From one state to another: it takes its place, so Back goes to all states.
  const choose = (code) => setParams({ state: code }, { replace: Boolean(selected), state: selected ? history : { from: HOME } });

  const intro = (
    <header className="px-5 pt-[calc(env(safe-area-inset-top)+1rem)] pb-3 md:pt-5">
      <h1 className="text-2xl font-extrabold">Discover</h1>
      <p className="mt-0.5 text-muted-foreground">
        Pick a state and write to someone new.
        {snapshot?.total ? <span className="font-semibold text-foreground"> {snapshot.total} online now.</span> : null}
      </p>
    </header>
  );
  const map = (
    <Suspense fallback={<div className="aspect-[900/1031] w-full" />}>
      <IndiaMap counts={counts} selected={selected} onSelect={choose} />
    </Suspense>
  );

  return (
    <AppFrame fixed panels hideTabs={Boolean(selected)}>
      <PageMeta title={selected ? `${stateName(selected)} · Discover` : "Discover"} noindex />
      <div className="grid min-h-0 flex-1 md:grid-cols-[20rem_minmax(0,1fr)] md:gap-3 lg:grid-cols-[25rem_minmax(0,1fr)]">
        <main id="main" className="flex min-h-0 min-w-0 flex-col md:overflow-hidden md:rounded-3xl md:bg-background">
          {selected ? (
            <StatePeople key={selected} state={selected} online={counts[selected]} onBack={back} />
          ) : (
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-28 md:pb-5">
              {intro}
              {isWide ? null : <div className="mx-auto max-w-md px-6 pb-6">{map}</div>}
              <StateList counts={counts} onChoose={choose} className="px-5" />
            </div>
          )}
        </main>
        {isWide ? (
          // container-type: size, so the map can be as big as fits both ways
          // (cqw / cqh: the width and height of this area).
          <div className="min-h-0 min-w-0 rounded-3xl bg-background p-6 lg:p-9">
            <div className="grid size-full place-items-center [container-type:size]">
              <div className="w-[min(100cqw,calc(100cqh*900/1031))]">{map}</div>
            </div>
          </div>
        ) : null}
      </div>
    </AppFrame>
  );
};

export default Discover;
