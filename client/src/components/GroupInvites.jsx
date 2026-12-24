import { useState } from "react";
import Avatar from "./Avatar.jsx";
import { Button } from "@/components/ui/button";
import { toastManager } from "@/components/ui/toast";
import { answerInvite, memberCount } from "../lib/groups.js";
import { displayName } from "../lib/people.js";

const expiryDate = (value) => new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" }).format(new Date(value));

// One invite: who wants to add me to which group; Accept joins, Deny doesn't
// (the inviter sees "declined").
const Invite = ({ invite, onAnswered }) => {
  const [busy, setBusy] = useState(null); // "accept" | "decline" | null
  const from = displayName(invite.from);

  const respond = async (accept) => {
    setBusy(accept ? "accept" : "decline");
    try {
      await answerInvite(invite._id, accept);
      toastManager.add(
        accept
          ? { type: "success", title: `You joined “${invite.group.name}”` }
          : { title: "Invite declined", description: `You weren't added to “${invite.group.name}”.` },
      );
      onAnswered(invite._id, accept);
    } catch (error) {
      toastManager.add({ type: "error", title: "Couldn't answer the invite", description: error.response?.data?.message ?? "Check your connection and try again." });
      // Expired, taken back or answered elsewhere: it no longer applies.
      if ([404, 409, 410].includes(error.response?.status)) onAnswered(invite._id, false);
      setBusy(null);
    }
  };

  return (
    <li className="px-4 py-2.5 md:px-5">
      <div className="flex gap-3.5">
        <Avatar name={invite.group.name} className="size-13" square />
        <div className="min-w-0 flex-1">
          <p className="leading-snug">
            <span className="font-semibold">{from}</span> wants to add you to{" "}
            <span className="font-semibold wrap-break-word">{invite.group.name}</span>. Join the group?
          </p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {memberCount(invite.group.memberCount)} · open until {expiryDate(invite.expiresAt)}
          </p>
        </div>
      </div>
      <div className="mt-2.5 flex gap-2 pl-16.5">
        <Button className="h-11 px-5 sm:h-9" loading={busy === "accept"} disabled={busy !== null} onClick={() => respond(true)}>
          Accept
        </Button>
        <Button variant="secondary" className="h-11 px-5 sm:h-9" loading={busy === "decline"} disabled={busy !== null} onClick={() => respond(false)}>
          Deny
        </Button>
      </div>
    </li>
  );
};

// Open group invites, at the top of the chat list.
const GroupInvites = ({ invites, onAnswered }) => {
  if (invites.length === 0) return null;
  return (
    <section aria-labelledby="group-invites-heading">
      <h2 id="group-invites-heading" className="px-4 pt-2 font-sans text-sm font-semibold tracking-normal text-muted-foreground md:px-5">
        Group invites
      </h2>
      <ul>
        {invites.map((invite) => (
          <Invite key={invite._id} invite={invite} onAnswered={onAnswered} />
        ))}
      </ul>
    </section>
  );
};

export default GroupInvites;
