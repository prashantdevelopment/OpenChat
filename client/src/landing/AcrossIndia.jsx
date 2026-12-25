import { lazy, Suspense, useRef } from "react";
import { useNavigate } from "react-router";
import { useInView } from "motion/react";
import { stateName } from "../lib/people.js";
import { usePublicPresence } from "./usePublicPresence.js";

// ~60 kB, so only once the visitor scrolls near it.
const IndiaMap = lazy(() => import("../components/IndiaMap.jsx"));
const TOP = 5;
const formatCount = (n) => n.toLocaleString("en-IN");

// How many people are online in each state, on the map. Counts only, never
// who; counts under 5 are hidden by the server. A tap on a state goes there in
// Discover (after logging in).
const AcrossIndia = () => {
  const mapRef = useRef(null);
  const isNear = useInView(mapRef, { once: true, margin: "400px" });
  const navigate = useNavigate();
  const snapshot = usePublicPresence();
  const states = snapshot?.states ?? [];
  const counts = Object.fromEntries(states.map((state) => [state.code, state.online]));
  const busiest = states
    .filter((state) => state.online !== null)
    .sort((a, b) => b.online - a.online)
    .slice(0, TOP);

  return (
    <section aria-labelledby="india-heading" className="grid items-center gap-8 rounded-3xl bg-background p-6 md:p-9 lg:grid-cols-2 lg:gap-14 lg:p-14">
      <div>
        <h2 id="india-heading" className="text-3xl leading-tight font-extrabold text-balance md:text-5xl md:leading-[1.05]">
          Someone to talk to, from Kashmir to Kanyakumari
        </h2>
        <p className="mt-4 max-w-lg text-muted-foreground md:text-lg md:leading-snug">
          Pick a state in Discover and write to someone from there. You see how many people are online, never who. And you can keep yourself off the list.
        </p>
        <div aria-live="polite" className="mt-6">
          {snapshot?.total ? <p className="text-lg font-semibold">{formatCount(snapshot.total)} people online now</p> : null}
          {busiest.length ? (
            <ul aria-label="Busiest states" className="mt-3 max-w-sm">
              {busiest.map((state) => (
                <li key={state.code} className="flex min-h-10 items-center justify-between gap-4">
                  {stateName(state.code)}
                  <span className="font-semibold text-brand tabular-nums">{formatCount(state.online)}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
      <div ref={mapRef} className="mx-auto w-full max-w-md lg:max-w-lg">
        <Suspense fallback={<div className="aspect-[900/1031]" />}>
          {isNear ? (
            <IndiaMap
              label="Map of India, each state deeper in colour the more people are online there."
              counts={counts}
              onSelect={(code) => navigate(`/discover?state=${code}`)}
            />
          ) : (
            <div className="aspect-[900/1031]" />
          )}
        </Suspense>
      </div>
    </section>
  );
};

export default AcrossIndia;
