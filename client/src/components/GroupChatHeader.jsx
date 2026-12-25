import { useEffect, useState } from "react";
import { Link } from "react-router";
import { ArrowLeftIcon, PhoneIcon, SearchIcon, VideoIcon } from "lucide-react";
import Avatar from "./Avatar.jsx";
import GroupSheet from "./GroupSheet.jsx";
import { Button } from "@/components/ui/button";
import { useTypingPeople } from "../socket/useTyping.js";
import { memberCount } from "../lib/groups.js";
import { useGroupCall } from "../calls/GroupCallContext.js";

// An open group chat's top bar, like the 1:1 one: back (on phones), the
// group's initial and name, and one small line under it (how many members, or
// who is typing), then voice and video call. Tapping the name opens the
// group info. A call going on shows as a bar under it ("Join").
// callDisabled: no calls now (offline, or in a call already).
const GroupChatHeader = ({ group, currentUserId, nameOf, headingLevel: Heading = "h2", callDisabled, onSearch, onMuteChange }) => {
  const [infoOpen, setInfoOpen] = useState(false);
  const typing = useTypingPeople(group._id, currentUserId);
  const { activeCalls, call, joinGroupCall, watchGroupCall } = useGroupCall();
  const ongoing = activeCalls[group._id]?.active ? activeCalls[group._id] : null;
  const inThisCall = call && call.status !== "ended" && call.groupId === group._id;
  useEffect(() => {
    watchGroupCall(group._id);
  }, [group._id]); // eslint-disable-line react-hooks/exhaustive-deps

  const cannotCall = callDisabled || Boolean(ongoing);
  const startCall = (media) => joinGroupCall({ groupId: group._id, media });

  const status = typing.length ? (
    <span data-typing className="font-medium text-brand">
      {typing.length === 1 ? `${nameOf(typing[0])} is typing…` : `${typing.length} people are typing…`}
    </span>
  ) : (
    memberCount(group.members.length)
  );

  return (
    <>
    <header className="flex shrink-0 items-center gap-0.5 px-1.5 pt-[calc(env(safe-area-inset-top)+0.375rem)] pb-1.5 md:h-18 md:gap-1 md:px-5 md:py-0">
      <Button render={<Link to="/chat" />} variant="ghost" size="icon-lg" className="md:hidden" aria-label="Back to conversations">
        <ArrowLeftIcon aria-hidden="true" />
      </Button>
      <div className="relative flex min-h-12 min-w-0 flex-1 items-center gap-3 pr-2">
        <Avatar name={group.name} className="size-10" square />
        <span className="min-w-0">
          <Heading className="font-sans text-[1.0625rem] leading-snug font-semibold tracking-normal [font-stretch:100%]">
            <button
              type="button"
              data-slot="contact-trigger"
              aria-haspopup="dialog"
              onClick={() => setInfoOpen(true)}
              className="block w-full cursor-pointer truncate text-left after:absolute after:inset-0 after:rounded-lg"
            >
              {group.name}
            </button>
          </Heading>
          <p data-status className="truncate text-sm leading-snug text-muted-foreground">
            {status}
          </p>
        </span>
      </div>
      {/* The two ways to call, in one piece. */}
      <div className="flex shrink-0 rounded-full bg-muted">
        <Button variant="ghost" size="icon-lg" aria-label={`Group voice call ${group.name}`} disabled={cannotCall} onClick={() => startCall("audio")}>
          <PhoneIcon aria-hidden="true" />
        </Button>
        <Button variant="ghost" size="icon-lg" aria-label={`Group video call ${group.name}`} disabled={cannotCall} onClick={() => startCall("video")}>
          <VideoIcon aria-hidden="true" />
        </Button>
      </div>
      <Button variant="ghost" size="icon-lg" aria-label="Search in chat" title="Search in chat" onClick={onSearch}>
        <SearchIcon aria-hidden="true" />
      </Button>
      <GroupSheet
        open={infoOpen}
        onOpenChange={setInfoOpen}
        groupId={group._id}
        currentUserId={currentUserId}
        onCall={startCall}
        callDisabled={cannotCall}
        onSearch={onSearch}
        mutedUntil={group.mutedUntil}
        onMuteChange={onMuteChange}
      />
    </header>
    {ongoing && !inThisCall ? (
      <div role="status" className="flex shrink-0 items-center gap-3 bg-muted px-4 py-2 md:px-6">
        <span aria-hidden="true" className="size-2 shrink-0 animate-pulse rounded-full bg-brand motion-reduce:animate-none" />
        <p className="min-w-0 flex-1 truncate text-sm">
          {ongoing.media === "video" ? "Video call" : "Voice call"} in progress · {ongoing.participants.length} in it
        </p>
        <Button size="sm" disabled={callDisabled} onClick={() => joinGroupCall({ groupId: group._id, media: ongoing.media })}>
          Join
        </Button>
      </div>
    ) : null}
    </>
  );
};

export default GroupChatHeader;
