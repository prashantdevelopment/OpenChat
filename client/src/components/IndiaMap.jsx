import { useState } from "react";
import MAP from "../data/india-map.json";
import { stateFill } from "../lib/indiaMap.js";
import { stateName } from "../lib/people.js";

// The map of India on Discover, drawn in the theme's colours: official Survey of
// India boundaries (data/india-map.json), each state deeper in colour the more
// people are online there. Click or tap a state to choose it; the chosen one
// is filled, with an outline and a pin. For pointer users: the list of states is the
// accessible way to choose, so the drawing itself is described as one image.
const IndiaMap = ({ counts, selected, onSelect, label = "Map of India, each state deeper in colour the more people are online there. Use the list of states to choose one." }) => {
  const [hovered, setHovered] = useState(null);
  const chosen = MAP.states.find((state) => state.code === selected);
  // The outlined states are drawn last, so no neighbour covers their outline.
  const weight = ({ code }) => (code === selected ? 2 : code === hovered ? 1 : 0);
  const ordered = [...MAP.states].sort((a, b) => weight(a) - weight(b));

  return (
    <div className="relative w-full" style={{ aspectRatio: `${MAP.width} / ${MAP.height}` }}>
      <svg
        viewBox={`0 0 ${MAP.width} ${MAP.height}`}
        role="img"
        aria-label={label}
        className="absolute inset-0 size-full overflow-visible"
      >
        {MAP.disputed.map((d, i) => (
          <path key={i} d={d} fill="var(--map-disputed)" stroke="var(--background)" strokeWidth={0.8} vectorEffect="non-scaling-stroke" />
        ))}
        {ordered.map((state) => (
          <path
            key={state.code}
            d={state.d}
            data-state={state.code}
            fillRule="evenodd"
            style={{ fill: state === chosen ? "var(--brand)" : stateFill(counts[state.code]) }}
            stroke={weight(state) ? "var(--foreground)" : "var(--background)"}
            strokeWidth={[1.2, 1.5, 2.4][weight(state)]}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
            className="cursor-pointer transition-[fill] duration-500 ease-(--ease-out-soft)"
            onClick={() => onSelect(state.code)}
            onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(state.code)}
            onPointerLeave={() => setHovered((current) => (current === state.code ? null : current))}
          />
        ))}
        {chosen ? (
          <circle cx={chosen.cx} cy={chosen.cy} r={8} fill="var(--foreground)" stroke="var(--background)" strokeWidth={3} vectorEffect="non-scaling-stroke" pointerEvents="none" />
        ) : null}
      </svg>

      {/* The hovered state's name and count (mouse only; the list says the
          same for everyone). */}
      {hovered ? (
        <p aria-hidden="true" className="pointer-events-none absolute top-0 right-0 rounded-full bg-foreground px-4 py-1.5 text-sm font-semibold text-background">
          {stateName(hovered)}
          {counts[hovered] ? <span className="font-normal opacity-80"> · {counts[hovered]} online</span> : null}
        </p>
      ) : null}
    </div>
  );
};

export default IndiaMap;
