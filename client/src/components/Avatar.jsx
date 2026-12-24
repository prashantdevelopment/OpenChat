import { useState } from "react";
import { API_URL } from "../api/api.js";
import { avatarColour, initials } from "../lib/people.js";
import { cn } from "@/lib/utils";

// A person's photo, or their initials on a colour of their own (also if the
// photo fails to load). Round with one corner drawn out, like the logo's tail.
// square: a group, told apart by its shape. Decorative:
// the name is always next to it, so screen readers skip it. online: a green
// dot; the text next to it says it in words.
const Avatar = ({ name, avatarId, online = false, square = false, className }) => {
  const [failedId, setFailedId] = useState(null);
  const showPhoto = Boolean(avatarId) && failedId !== avatarId;
  const shape = square ? "rounded-[32%]" : "rounded-full rounded-bl-[18%]";

  return (
    <span
      aria-hidden="true"
      style={showPhoto ? undefined : { backgroundColor: avatarColour(name) }}
      className={cn("@container relative flex size-10 shrink-0 items-center justify-center bg-muted font-semibold text-white select-none", shape, className)}
    >
      {showPhoto ? (
        <img
          src={`${API_URL}/api/avatars/${avatarId}`}
          alt=""
          loading="lazy"
          className={cn("size-full object-cover", shape)}
          onError={() => setFailedId(avatarId)}
        />
      ) : (
        <span className="text-[38cqw] leading-none">{initials(name)}</span>
      )}
      {online ? (
        <span data-online className="absolute right-0 bottom-0 size-[28%] max-w-4 min-w-2.5 rounded-full border-2 border-background bg-success" />
      ) : null}
    </span>
  );
};

export default Avatar;
