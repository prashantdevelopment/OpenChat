import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { BellIcon, BellOffIcon, EllipsisVerticalIcon, LogOutIcon, PencilIcon, PhoneIcon, SearchIcon, ShieldIcon, Trash2Icon, UserMinusIcon, UserPlusIcon, VideoIcon } from "lucide-react";
import api from "../api/api.js";
import socket from "../socket/socket.js";
import { useAuth } from "../auth/AuthContext.js";
import Avatar from "./Avatar.jsx";
import ConfirmDialog from "./ConfirmDialog.jsx";
import FormField from "./FormField.jsx";
import { ActionRow, ActionTile, ActionTiles, InfoSection, SwitchRow } from "./InfoParts.jsx";
import MuteDialog from "./MuteDialog.jsx";
import PersonRow, { PersonChoice } from "./PersonRow.jsx";
import { useCloseThen } from "../hooks/useCloseThen.js";
import { isMutedNow, mutedUntilText } from "../lib/mute.js";
import { Sheet, SheetPopup, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "@/components/ui/menu";
import { toastManager } from "@/components/ui/toast";
import { cancelInvite, deleteGroup, fetchGroup, leaveGroup, makeAdmin, memberCount, removeMember, updateGroup } from "../lib/groups.js";
import { inviteWithKey, rotateGroupKey } from "../lib/groupKeys.js";
import { displayName } from "../lib/people.js";

const MAX_NAME_LENGTH = 50;
const fail = (title) => (err) =>
  toastManager.add({ type: "error", title, description: err.response?.data?.message ?? err.message ?? "Check your connection and try again." });

// Rename (admins): the name, then Save or Cancel.
const RenameForm = ({ group, onDone }) => {
  const [name, setName] = useState(group.name);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await updateGroup(group._id, { name });
      onDone(true);
    } catch (err) {
      setError(err.response?.data?.errors?.name ?? err.response?.data?.message ?? "Couldn't rename the group. Check your connection and try again.");
      setSaving(false);
    }
  };
  return (
    <form onSubmit={save} noValidate className="mt-4 w-full space-y-3 text-left">
      <FormField id="group-rename" label="Group name" error={error}>
        {(props) => (
          <input {...props} autoFocus type="text" className="field" maxLength={MAX_NAME_LENGTH} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
        )}
      </FormField>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={() => onDone(false)}>
          Cancel
        </Button>
        <Button type="submit" loading={saving}>
          Save
        </Button>
      </div>
    </form>
  );
};

// Invite people from my chats (someone wrote in them, not blocked, not in the
// group already); each gets a copy of the group's key.
const InvitePeople = ({ group, onDone }) => {
  const { currentUser, privateKey } = useAuth();
  const [people, setPeople] = useState(null);
  const [chosen, setChosen] = useState([]);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let ignore = false;
    const inGroup = new Set([...group.members.map((m) => m._id), ...group.invites.filter((i) => i.status === "pending").map((i) => i.to._id)]);
    api
      .get("/conversations")
      .then(({ data }) => {
        if (ignore) return;
        setPeople(
          data.conversations
            .filter((c) => c.lastMessageAt && !c.blockedByMe)
            .map((c) => c.participants.find((p) => p._id !== currentUser._id))
            .filter((person) => person && !inGroup.has(person._id)),
        );
      })
      .catch(() => !ignore && setPeople([]));
    return () => {
      ignore = true;
    };
  }, [group, currentUser._id]);

  const send = async () => {
    setSending(true);
    try {
      const { invited } = await inviteWithKey(currentUser, privateKey, group._id, people.filter((p) => chosen.includes(p._id)));
      toastManager.add({ type: "success", title: invited === 1 ? "1 invite sent" : `${invited} invites sent`, description: "They join when they accept." });
      onDone();
    } catch (err) {
      fail("Couldn't send the invites")(err);
      setSending(false);
    }
  };

  if (!people) return <p role="status" className="mt-3 text-sm text-muted-foreground">Loading your chats...</p>;
  if (people.length === 0) return <p className="mt-3 text-sm text-muted-foreground">Everyone you chat with is in the group or invited already.</p>;
  return (
    <fieldset className="mt-3">
      <legend className="sr-only">Invite people</legend>
      <ul>
        {people.map((person) => (
          <PersonChoice
            key={person._id}
            user={person}
            checked={chosen.includes(person._id)}
            onChange={() => setChosen((prev) => (prev.includes(person._id) ? prev.filter((id) => id !== person._id) : [...prev, person._id]))}
          />
        ))}
      </ul>
      <div className="mt-3 flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="button" disabled={chosen.length === 0} loading={sending} onClick={send}>
          {chosen.length ? `Invite ${chosen.length}` : "Invite"}
        </Button>
      </div>
    </fieldset>
  );
};

// What each confirm says (removing someone, leaving, deleting the group).
const CONFIRM = {
  remove: {
    title: (person) => `Remove ${displayName(person)}?`,
    description: "They won't get new messages. The group gets a new key, so they can't read what comes next.",
    action: "Remove",
    failed: "Couldn't remove them",
  },
  leave: {
    title: (_person, name) => `Leave “${name}”?`,
    description: "You won't get its messages any more. To come back, someone has to invite you again.",
    action: "Leave",
    failed: "Couldn't leave the group",
  },
  delete: {
    title: (_person, name) => `Delete “${name}”?`,
    description: "It goes for everyone in it, with all its messages, photos, videos and files. This can't be undone.",
    action: "Delete group",
    failed: "Couldn't delete the group",
  },
};

// Group info: members (admins marked), invites, and what each person may do.
// Admins: rename, invite, make admin, remove someone (the group then gets a
// new key at once, made here), let all members invite, delete the group for
// everyone. Everyone: leave.
// Reloads while open when something changes.
// Calling and searching happen after the sheet has closed.
// mutedUntil / onMuteChange: my notifications for this group (MuteDialog).
const GroupSheet = ({ open, onOpenChange, groupId, currentUserId, onCall, callDisabled, onSearch, mutedUntil, onMuteChange }) => {
  const { closeThen, runAfterClose } = useCloseThen(onOpenChange);
  const [muteOpen, setMuteOpen] = useState(false);
  const { currentUser, privateKey } = useAuth();
  const navigate = useNavigate();
  const [group, setGroup] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null); // what is in progress: an invite id, "switch", "confirm"
  const [renaming, setRenaming] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [confirm, setConfirm] = useState(null); // { kind: "remove", person } | { kind: "leave" } | { kind: "delete" }
  const [reloads, setReloads] = useState(0);

  useEffect(() => {
    if (!open || !groupId) return;
    let ignore = false;
    const load = () =>
      fetchGroup(groupId)
        .then((next) => {
          if (ignore) return;
          setGroup(next);
          setError(null);
        })
        .catch(() => !ignore && setError("Couldn't load the group. Check your connection and try again."));
    load();
    socket.on("groupsChanged", load);
    return () => {
      ignore = true;
      socket.off("groupsChanged", load);
    };
  }, [open, groupId, reloads]);
  const reload = () => setReloads((n) => n + 1);

  const shown = group?._id === groupId ? group : null;
  const muted = isMutedNow(mutedUntil);
  const isAdmin = Boolean(shown?.admins.includes(currentUserId));
  const canInvite = isAdmin || Boolean(shown?.membersCanInvite);

  const act = async (key, action) => {
    setBusy(key);
    try {
      await action();
    } finally {
      setBusy(null);
    }
  };

  const handleCancel = (invite) =>
    act(invite._id, async () => {
      await cancelInvite(invite._id);
      setGroup((prev) => ({ ...prev, invites: prev.invites.filter((i) => i._id !== invite._id) }));
      toastManager.add({ title: `Invite to ${displayName(invite.to)} taken back` });
    }).catch(fail("Couldn't take the invite back"));

  const handleMakeAdmin = (person) =>
    makeAdmin(groupId, person._id)
      .then(() => {
        toastManager.add({ type: "success", title: `${displayName(person)} is now an admin` });
        reload();
      })
      .catch(fail("Couldn't make them an admin"));

  // The switch moves at once; back again if the server says no.
  const handleSwitch = (membersCanInvite) => {
    setGroup((prev) => ({ ...prev, membersCanInvite }));
    act("switch", async () => setGroup(await updateGroup(groupId, { membersCanInvite }))).catch((err) => {
      setGroup((prev) => ({ ...prev, membersCanInvite: !membersCanInvite }));
      fail("Couldn't change the setting")(err);
    });
  };

  const handleConfirm = () =>
    act("confirm", async () => {
      if (confirm.kind === "remove") {
        await removeMember(groupId, confirm.person._id);
        setConfirm(null);
        toastManager.add({ title: `${displayName(confirm.person)} was removed`, description: "The group has a new key: they can't read what comes next." });
        // They held the group key: a new one at once (else the next message makes it).
        await rotateGroupKey(currentUser, privateKey, groupId).catch((err) => console.error("New group key not made yet:", err));
        reload();
      } else if (confirm.kind === "delete") {
        // The chat closes and the toast shows when "groupDeleted" arrives (Chat.jsx).
        await deleteGroup(groupId);
        setConfirm(null);
        onOpenChange(false);
      } else {
        await leaveGroup(groupId);
        setConfirm(null);
        onOpenChange(false);
        toastManager.add({ title: `You left “${shown.name}”` });
        navigate("/chat");
      }
    }).catch(fail(CONFIRM[confirm.kind].failed));

  return (
    <Sheet open={open} onOpenChange={onOpenChange} onOpenChangeComplete={runAfterClose}>
      <SheetPopup title="Group info">
        {error && !shown ? (
          <p role="alert" className="px-5 py-8">
            {error}
          </p>
        ) : !shown ? (
          <p role="status" className="px-5 py-8 text-muted-foreground">
            Loading...
          </p>
        ) : (
          <>
            <div className="flex flex-col items-center px-5 pt-3 pb-4 text-center">
              <Avatar name={shown.name} square className="size-28" />
              {renaming ? (
                <RenameForm
                  group={shown}
                  onDone={(saved) => {
                    setRenaming(false);
                    if (saved) reload();
                  }}
                />
              ) : (
                <>
                  <SheetTitle className="mt-4 max-w-full wrap-break-word">{shown.name}</SheetTitle>
                  <p className="mt-0.5 text-muted-foreground">Group · {memberCount(shown.members.length)}</p>
                </>
              )}
              <ActionTiles>
                <ActionTile Icon={PhoneIcon} label="Voice" aria-label="Group voice call" disabled={callDisabled} onClick={closeThen(() => onCall("audio"))} />
                <ActionTile Icon={VideoIcon} label="Video" aria-label="Group video call" disabled={callDisabled} onClick={closeThen(() => onCall("video"))} />
                <ActionTile Icon={SearchIcon} label="Search" aria-label="Search in chat" onClick={closeThen(onSearch)} />
                <ActionTile Icon={muted ? BellIcon : BellOffIcon} label={muted ? "Unmute" : "Mute"} onClick={() => setMuteOpen(true)} />
              </ActionTiles>
              {muted ? <p className="mt-3 text-sm text-muted-foreground">{mutedUntilText(mutedUntil)}</p> : null}
            </div>

            <div className="px-5 pb-4">
              <InfoSection title="Members" aside={shown.members.length}>
                {canInvite ? (
                  inviting ? (
                    <InvitePeople
                      group={shown}
                      onDone={() => {
                        setInviting(false);
                        reload();
                      }}
                    />
                  ) : (
                    <ActionRow Icon={UserPlusIcon} label="Invite people" onClick={() => setInviting(true)} />
                  )
                ) : null}
                <ul aria-label="Members">
                  {shown.members.map((member) => {
                    const memberIsAdmin = shown.admins.includes(member._id);
                    const isMe = member._id === currentUserId;
                    return (
                      <PersonRow key={member._id} user={member} link>
                        {isMe || memberIsAdmin ? (
                          <span className="shrink-0 text-sm text-muted-foreground">{[isMe && "You", memberIsAdmin && "Admin"].filter(Boolean).join(" · ")}</span>
                        ) : null}
                        {isAdmin && !isMe ? (
                          <Menu>
                            <MenuTrigger render={<Button variant="ghost" size="icon-xl" className="-mr-2.5" aria-label={`Options for ${displayName(member)}`} />}>
                              <EllipsisVerticalIcon aria-hidden="true" />
                            </MenuTrigger>
                            <MenuPopup>
                              {!memberIsAdmin ? (
                                <MenuItem onClick={() => handleMakeAdmin(member)}>
                                  <ShieldIcon aria-hidden="true" />
                                  Make admin
                                </MenuItem>
                              ) : null}
                              <MenuItem destructive onClick={() => setConfirm({ kind: "remove", person: member })}>
                                <UserMinusIcon aria-hidden="true" />
                                Remove from group
                              </MenuItem>
                            </MenuPopup>
                          </Menu>
                        ) : null}
                      </PersonRow>
                    );
                  })}
                </ul>
              </InfoSection>

              {shown.invites.length ? (
                <InfoSection title="Invited" aside={shown.invites.length}>
                  <ul aria-label="Invited">
                    {shown.invites.map((invite) => (
                      <PersonRow key={invite._id} user={invite.to}>
                        {invite.status === "declined" ? (
                          <span className="text-sm text-muted-foreground">Declined</span>
                        ) : isAdmin || invite.from._id === currentUserId ? (
                          <Button variant="secondary" size="sm" loading={busy === invite._id} onClick={() => handleCancel(invite)} aria-label={`Take back the invite to ${displayName(invite.to)}`}>
                            Take back
                          </Button>
                        ) : (
                          <span className="text-sm text-muted-foreground">Invited</span>
                        )}
                      </PersonRow>
                    ))}
                  </ul>
                </InfoSection>
              ) : null}

              <InfoSection title="Group settings">
                {isAdmin ? (
                  <>
                    <SwitchRow
                      label="All members can invite"
                      hint="Off: only admins invite people."
                      checked={shown.membersCanInvite}
                      onChange={(e) => handleSwitch(e.target.checked)}
                    />
                    <ActionRow Icon={PencilIcon} label="Rename group" onClick={() => setRenaming(true)} />
                  </>
                ) : null}
                <ActionRow
                  Icon={LogOutIcon}
                  label="Leave group"
                  hint={isAdmin && shown.admins.length === 1 && shown.members.length > 1 ? "The member here longest becomes admin." : undefined}
                  destructive
                  onClick={() => setConfirm({ kind: "leave" })}
                />
                {isAdmin ? <ActionRow Icon={Trash2Icon} label="Delete group for everyone" destructive onClick={() => setConfirm({ kind: "delete" })} /> : null}
              </InfoSection>
            </div>
          </>
        )}
      </SheetPopup>

      {shown ? (
        <MuteDialog open={muteOpen} onOpenChange={setMuteOpen} conversationId={groupId} name={shown.name} mutedUntil={mutedUntil} onChanged={(until) => onMuteChange?.(until)} />
      ) : null}
      {confirm ? (
        <ConfirmDialog
          open
          onOpenChange={(next) => !next && setConfirm(null)}
          title={CONFIRM[confirm.kind].title(confirm.person, shown?.name ?? "this group")}
          description={CONFIRM[confirm.kind].description}
          action={CONFIRM[confirm.kind].action}
          destructive
          busy={busy === "confirm"}
          onConfirm={handleConfirm}
        />
      ) : null}
    </Sheet>
  );
};

export default GroupSheet;
