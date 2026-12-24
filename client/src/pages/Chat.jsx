import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { ArchiveIcon, ArrowLeftIcon, LoaderCircleIcon, MessageCirclePlusIcon, SearchIcon, UsersRoundIcon, WifiOffIcon, XIcon } from "lucide-react";
import api from "../api/api.js";
import socket from "../socket/socket.js";
import { useAuth } from "../auth/AuthContext.js";
import ConversationListItem from "../components/ConversationListItem.jsx";
import ConversationView from "../components/ConversationView.jsx";
import ChatHeader from "../components/ChatHeader.jsx";
import AppFrame from "../components/AppFrame.jsx";
import { Mark } from "../components/Brand.jsx";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toastManager } from "@/components/ui/toast";
import { useIsConnected } from "../socket/useIsConnected.js";
import { useConnectionBanner } from "../socket/useConnectionBanner.js";
import { mergeReceipts } from "../lib/receipts.js";
import { useCall } from "../calls/CallContext.js";
import { titleWithUnread } from "../lib/notifications.js";
import { useConversationKey } from "../crypto/hooks.js";
import { unblockUser } from "../lib/blocks.js";
import { checkPeerKey, trustPeerKey } from "../crypto/keyPins.js";
import { cn } from "@/lib/utils";
import OnlineNow from "../components/OnlineNow.jsx";
import PeopleResults from "../components/PeopleResults.jsx";
import { useMediaQuery } from "../hooks/useMediaQuery.js";
import { useKeyboardSafeHeight } from "../hooks/useKeyboardSafeHeight.js";
import { displayName } from "../lib/people.js";
import { useGroups } from "../hooks/useGroups.js";
import GroupInvites from "../components/GroupInvites.jsx";
import NewGroupSheet from "../components/NewGroupSheet.jsx";
import GroupListItem from "../components/GroupListItem.jsx";
import GroupChatHeader from "../components/GroupChatHeader.jsx";
import NotificationPrompt from "../components/NotificationPrompt.jsx";
import { useGroupCipher } from "../lib/groupCipher.js";
import { useGroupCall } from "../calls/GroupCallContext.js";

const FILTERS = [
  { value: "all", label: "Chats" },
  { value: "unread", label: "Unread" },
  { value: "groups", label: "Groups" },
];

const getConversations = async () => (await api.get("/conversations")).data.conversations;

const Chat = () => {
  const { currentUser } = useAuth();
  // The open conversation lives in the URL (/chat/:conversationId), so
  // refresh, back/forward and shared links all keep it.
  const { conversationId } = useParams();
  const [conversations, setConversations] = useState([]);
  // "loading" | "ready" | "error". "No conversations yet" only once we know it
  // is true, not while loading or after a failure.
  const [listStatus, setListStatus] = useState("loading");
  // Bumped by "Try again" to run the loading effect once more.
  const [listAttempt, setListAttempt] = useState(0);
  const isConnected = useIsConnected();
  const { isBusy: isInOneToOneCall, startCall } = useCall();
  const { isInGroupCall } = useGroupCall();
  const isInCall = isInOneToOneCall || isInGroupCall;
  // The line about the connection: only when it is really down (see the hook).
  const connectionBanner = useConnectionBanner();
  const navigate = useNavigate();
  const isWide = useMediaQuery("(min-width: 768px)");
  useKeyboardSafeHeight();
  // Phone: one pane at a time. The list is the main content when no
  // conversation is open, and the conversation's name is the page heading.
  const listIsMain = !isWide && !conversationId;
  const ListTag = listIsMain ? "main" : "aside";
  const PeerHeading = isWide ? "h2" : "h1";
  const [photos, setPhotos] = useState([]);
  // Groups: invites on top of the list; groups and 1:1 chats in one list,
  // newest first. A group opens as a chat like any other.
  const searchRef = useRef(null);
  const [searchingId, setSearchingId] = useState(null); // the chat whose search bar is open
  const { groups, setGroups, invites, setInvites } = useGroups();
  const [newGroupOpen, setNewGroupOpen] = useState(false);
  // What the list shows: a search (my chats, then people on OpenChat), one of
  // the filters, or the archived chats.
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [showArchive, setShowArchive] = useState(false);
  // A group just created opens once the "New group" sheet has closed.
  const [createdGroupId, setCreatedGroupId] = useState(null);
  // Who wrote in a group: its members by id (someone who left: "Former member").
  const nameOfIn = (group) => (userId) => {
    const member = group?.members.find((person) => person._id === userId);
    return member ? displayName(member) : "Former member";
  };
  const handleInviteAnswered = (inviteId) => setInvites((prev) => prev.filter((invite) => invite._id !== inviteId));
  const handleGroupCreated = (group) => {
    setNewGroupOpen(false);
    setGroups((prev) => [group, ...prev.filter((g) => g._id !== group._id)]);
    toastManager.add({
      type: "success",
      title: `“${group.name}” created`,
      description: `${group.invites.length === 1 ? "1 invite" : `${group.invites.length} invites`} sent. People join when they accept.`,
    });
    setCreatedGroupId(group._id);
  };

  // Fetch conversations
  useEffect(() => {
    let ignore = false;
    getConversations()
      .then((list) => {
        if (ignore) return;
        setConversations(list);
        setListStatus("ready");
      })
      .catch((error) => {
        console.error("Error fetching conversations:", error);
        if (!ignore) setListStatus("error");
      });
    return () => {
      ignore = true;
    };
  }, [listAttempt]);

  // 1:1 chats and groups in one list: pinned ones on top (the last pinned
  // first), then the newest message first. A new group without messages counts
  // from when it was made; a 1:1 chat nobody wrote in yet goes last.
  const sortTime = (chat) => new Date(chat.lastMessageAt ?? (chat.type === "group" ? chat.createdAt : 0)).getTime();
  const pinTime = (chat) => (chat.pinnedAt ? new Date(chat.pinnedAt).getTime() : 0);
  const allChats = [...conversations, ...groups].sort((a, b) => pinTime(b) - pinTime(a) || sortTime(b) - sortTime(a));
  const archived = allChats.filter((chat) => chat.archivedAt);
  // Unread messages in the tab title, e.g. "(3) OpenChat", seen from other
  // tabs. Archived chats stay quiet.
  const totalUnread = allChats.reduce((sum, chat) => sum + (chat.archivedAt ? 0 : (chat.unreadCount ?? 0)), 0);
  const search = query.trim().toLowerCase();
  const nameIn = (chat) => {
    if (chat.type === "group") return chat.name;
    const person = chat.participants.find((participant) => participant._id !== currentUser._id);
    return `${person?.name ?? ""} ${person?.username ?? ""}`;
  };
  const chats = search
    ? allChats.filter((chat) => nameIn(chat).toLowerCase().includes(search))
    : showArchive
      ? archived
      : allChats.filter((chat) => !chat.archivedAt && (filter === "unread" ? chat.unreadCount > 0 : filter === "groups" ? chat.type === "group" : true));
  // Who I could write to right now, above the list.
  const online = conversations
    .filter((chat) => !chat.archivedAt && !chat.blockedByMe)
    .map((chat) => ({ id: chat._id, person: chat.participants.find((participant) => participant._id !== currentUser._id) }))
    .filter(({ person }) => person?.online);
  const setChatMute = (id) => (mutedUntil) => {
    const withMute = (chat) => (chat._id === id ? { ...chat, mutedUntil } : chat);
    setConversations((prev) => prev.map(withMute));
    setGroups((prev) => prev.map(withMute));
  };

  const retryConversations = () => {
    setListStatus("loading");
    setListAttempt((attempt) => attempt + 1);
  };

  // Live sidebar. For every message in any of our conversations, the server
  // sends { _id, lastMessage, lastMessageAt, unreadCount } to our personal
  // room. (Alerts, notifications and "delivered" for it: MessageAlerts.)
  // useEffectEvent: the listener is added once, but always sees the latest list.
  const onConversationUpdated = useEffectEvent((update) => {
    if (groups.some((group) => group._id === update._id)) {
      setGroups((prev) => prev.map((group) => (group._id === update._id ? { ...group, ...update } : group)));
    } else if (conversations.some((conversation) => conversation._id === update._id)) {
      // Known conversation: new preview, and move it to the top.
      setConversations((prev) => {
        const current = prev.find((conversation) => conversation._id === update._id);
        if (!current) return prev;
        return [{ ...current, ...update }, ...prev.filter((conversation) => conversation !== current)];
      });
    } else {
      // Someone started a conversation with us: the update has no participant
      // names, so reload the list (this only happens on a first message).
      getConversations()
        .then(setConversations)
        .catch((error) => console.error("Error fetching conversations:", error));
    }
  });

  useEffect(() => {
    const handleConversationUpdated = (update) => onConversationUpdated(update);
    // Updates sent while we were offline are lost, so reload after a reconnect.
    // ("reconnect" fires only on reconnection, not on the first connect.)
    const handleReconnect = () => {
      getConversations()
        .then(setConversations)
        .catch((error) => console.error("Error fetching conversations:", error));
    };

    // Read in any of our tabs: clear that conversation's badge (no reordering).
    const handleConversationRead = ({ _id }) => {
      setConversations((prev) =>
        prev.map((conversation) => (conversation._id === _id ? { ...conversation, unreadCount: 0 } : conversation)),
      );
      setGroups((prev) => prev.map((group) => (group._id === _id ? { ...group, unreadCount: 0 } : group)));
    };

    // A contact came online or went offline (the server only tells us about
    // people we share a conversation with).
    const handlePresence = ({ userId, online, lastSeen }) => {
      setConversations((prev) =>
        prev.map((conversation) =>
          conversation.participants.some((participant) => participant._id === userId)
            ? {
                ...conversation,
                participants: conversation.participants.map((participant) =>
                  participant._id === userId ? { ...participant, online, lastSeen: lastSeen ?? participant.lastSeen } : participant,
                ),
              }
            : conversation,
        ),
      );
    };

    // The other person received / read a conversation: new ticks on my messages.
    const handleReceipt = ({ conversationId: id, deliveredAt, readAt }) => {
      const withReceipt = (chat) => (chat._id === id ? { ...chat, receipts: mergeReceipts(chat.receipts, { deliveredAt, readAt }) } : chat);
      setConversations((prev) => prev.map(withReceipt));
      setGroups((prev) => prev.map(withReceipt));
    };

    // Muted or unmuted (here or in another tab).
    const handleMuteChanged = ({ conversationId: id, mutedUntil }) => {
      const withMute = (chat) => (chat._id === id ? { ...chat, mutedUntil } : chat);
      setConversations((prev) => prev.map(withMute));
      setGroups((prev) => prev.map(withMute));
    };

    // Pinned, archived or taken out again (here or in another tab).
    const handleFlags = ({ conversationId: id, pinnedAt, archivedAt }) => {
      const withFlags = (chat) => (chat._id === id ? { ...chat, pinnedAt, archivedAt } : chat);
      setConversations((prev) => prev.map(withFlags));
      setGroups((prev) => prev.map(withFlags));
    };

    // I deleted a message for myself, or someone corrected the last one: a new
    // preview, the order stays.
    const handlePreview = ({ conversationId: id, lastMessage }) => {
      if (lastMessage === undefined) return;
      const withPreview = (chat) => (chat._id === id ? { ...chat, lastMessage } : chat);
      setConversations((prev) => prev.map(withPreview));
      setGroups((prev) => prev.map(withPreview));
    };

    // A message was deleted for everyone: the preview goes back to the one
    // before it (or none) and my unread count drops; the order follows.
    const handleMessageDeleted = ({ conversationId: id, lastMessage, lastMessageAt, unreadCount }) => {
      const withDeletion = (chat) => (chat._id === id ? { ...chat, lastMessage, lastMessageAt, unreadCount } : chat);
      setConversations((prev) => prev.map(withDeletion));
      setGroups((prev) => prev.map(withDeletion));
    };

    socket.on("muteChanged", handleMuteChanged);
    socket.on("chatFlagsChanged", handleFlags);
    socket.on("messageHidden", handlePreview);
    socket.on("messageEdited", handlePreview);
    socket.on("messageDeleted", handleMessageDeleted);
    socket.on("conversationUpdated", handleConversationUpdated);
    socket.on("receipt", handleReceipt);
    socket.on("presence", handlePresence);
    socket.on("conversationRead", handleConversationRead);
    // I blocked or unblocked someone (in any tab): fresh list, with blockedByMe.
    socket.on("blocksChanged", handleReconnect);
    socket.io.on("reconnect", handleReconnect);
    return () => {
      socket.off("muteChanged", handleMuteChanged);
      socket.off("chatFlagsChanged", handleFlags);
      socket.off("messageHidden", handlePreview);
      socket.off("messageEdited", handlePreview);
      socket.off("messageDeleted", handleMessageDeleted);
      socket.off("conversationUpdated", handleConversationUpdated);
      socket.off("receipt", handleReceipt);
      socket.off("presence", handlePresence);
      socket.off("conversationRead", handleConversationRead);
      socket.off("blocksChanged", handleReconnect);
      socket.io.off("reconnect", handleReconnect);
    };
  }, [setGroups]);

  // A group was deleted (by an admin, or its last member left): out of the
  // list, its chat closes if open, and members hear who deleted it.
  const onGroupDeleted = useEffectEvent(({ groupId, name, byId }) => {
    const group = groups.find((g) => g._id === groupId);
    setGroups((prev) => prev.filter((g) => g._id !== groupId));
    if (conversationId === groupId) navigate("/chat");
    if (byId === currentUser._id) toastManager.add({ title: `“${name}” was deleted`, description: "Its messages and files are gone for everyone." });
    else if (byId) toastManager.add({ title: `${group ? nameOfIn(group)(byId) : "An admin"} deleted “${name}”` });
  });
  useEffect(() => {
    const handleGroupDeleted = (event) => onGroupDeleted(event);
    socket.on("groupDeleted", handleGroupDeleted);
    return () => socket.off("groupDeleted", handleGroupDeleted);
  }, []);

  // "Message" on a search result: get (or create) the conversation and open it.
  const handleMessageUser = async (user) => {
    setQuery("");
    try {
      const response = await api.post("/conversations", { otherUserId: user._id });
      const id = response.data.conversation._id;

      // A brand-new conversation isn't in the sidebar yet: reload the list.
      if (!conversations.some((conversation) => conversation._id === id)) {
        setConversations(await getConversations());
      }
      navigate(`/chat/${id}`);
    } catch (error) {
      console.error("Could not start the conversation:", error);
      toastManager.add({
        type: "error",
        title: `Couldn't open the chat with ${displayName(user)}`,
        description: error.response?.data?.message ?? "Check your connection and try again.",
      });
    }
  };

  // The other participant in the open conversation (their public key is needed
  // for encryption). Undefined until the list has loaded, or if the
  // conversation isn't ours.
  const openConversation = conversations.find((conversation) => conversation._id === conversationId);
  const openGroup = groups.find((group) => group._id === conversationId);
  const groupCipher = useGroupCipher(openGroup?._id);
  const peer = openConversation?.participants.find((participant) => participant._id !== currentUser._id);
  const conversationKey = useConversationKey(conversationId, peer?.publicKey);
  // Is this the key this device saw for them before? (crypto/keyPins.js)
  const [keyCheck, setKeyCheck] = useState({ publicKey: null, status: null });
  useEffect(() => {
    if (!peer?.publicKey) return;
    let ignore = false;
    checkPeerKey(currentUser._id, peer._id, peer.publicKey).then((status) => !ignore && setKeyCheck({ publicKey: peer.publicKey, status }));
    return () => {
      ignore = true;
    };
  }, [currentUser._id, peer?._id, peer?.publicKey]);
  const keyChanged = keyCheck.publicKey === peer?.publicKey && keyCheck.status === "changed";
  const trustNewKey = async () => {
    await trustPeerKey(currentUser._id, peer._id, peer.publicKey);
    setKeyCheck({ publicKey: peer.publicKey, status: "same" });
  };

  // Only the blocker is told about a block (server: conversation.service.js).
  const blockedByMe = Boolean(openConversation?.blockedByMe);
  const setBlockedByMe = (id, blocked) =>
    setConversations((prev) => prev.map((conversation) => (conversation._id === id ? { ...conversation, blockedByMe: blocked } : conversation)));
  const handleUnblock = async () => {
    try {
      await unblockUser(peer._id);
      setBlockedByMe(conversationId, false);
      toastManager.add({ type: "success", title: `Unblocked ${displayName(peer)}` });
    } catch (error) {
      toastManager.add({ type: "error", title: "Couldn't unblock", description: error.response?.data?.message ?? "Check your connection and try again." });
    }
  };

  const rows = chats.map((chat) =>
    chat.type === "group" ? (
      <GroupListItem key={chat._id} group={chat} currentUserId={currentUser._id} nameOf={nameOfIn(chat)} onMuteChange={setChatMute(chat._id)} />
    ) : (
      <ConversationListItem key={chat._id} conversation={chat} currentUserId={currentUser._id} onMuteChange={setChatMute(chat._id)} />
    ),
  );

  return (
    // Phones: an open chat gets the whole screen with its own top bar; the tabs
    // are back on the list. The page never scrolls, only the list and the
    // messages do.
    <AppFrame
      fixed
      panels
      hideTabs={Boolean(conversationId)}
      action={
        <Button className="pointer-events-auto size-15 shadow-[0_10px_28px_-8px_var(--shadow-color)] [&_svg]:size-6" aria-label="New chat" onClick={() => searchRef.current.focus()}>
          <MessageCirclePlusIcon aria-hidden="true" />
        </Button>
      }
    >
      {/* React keeps the title in the head (and hands it to the next page). */}
      <title>{titleWithUnread(totalUnread)}</title>
      <meta name="robots" content="noindex" />
      {/* The status region is always there; screen readers announce the text
          when it is added. */}
      <div role="status" className="shrink-0">
        {connectionBanner ? (
          <p className="flex items-center justify-center gap-2 bg-foreground px-4 py-1.5 text-sm font-medium text-background">
            {connectionBanner === "offline" ? (
              <>
                <WifiOffIcon aria-hidden="true" className="size-4" />
                No internet. Messages will go once you&apos;re back online.
              </>
            ) : (
              <>
                <LoaderCircleIcon aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
                Connecting…
              </>
            )}
          </p>
        ) : null}
      </div>
      <div className="grid min-h-0 flex-1 md:gap-3 md:grid-cols-[20rem_minmax(0,1fr)] lg:grid-cols-[25rem_minmax(0,1fr)]">
        {/* The list. Desktop: always visible. Mobile: only when no conversation
            is open (the URL decides, so the phone's back button just works). */}
        <ListTag
          id={listIsMain ? "main" : undefined}
          aria-label="Chats"
          className={cn("min-h-0 min-w-0 flex-col md:flex md:overflow-hidden md:rounded-3xl md:bg-background", conversationId ? "hidden" : "flex")}
        >
          <div className="flex shrink-0 items-center gap-2 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-2 md:pt-4">
            {/* Phones have nothing beside the page to carry the logo. */}
            <Mark className="size-10 text-brand md:hidden" />
            <div className="relative min-w-0 flex-1">
              <SearchIcon aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground" />
              <input
                ref={searchRef}
                type="search"
                aria-label="Search chats and people"
                placeholder="Search or start a chat"
                autoComplete="off"
                maxLength={30}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Escape" && setQuery("")}
                className="h-11 w-full rounded-full border-0 bg-muted pr-11 pl-11 placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
              />
              {query ? (
                <Button variant="ghost" size="icon" className="absolute top-1 right-1" aria-label="Clear search" onClick={() => setQuery("")}>
                  <XIcon aria-hidden="true" />
                </Button>
              ) : null}
            </div>
            <Button variant="ghost" size="icon-xl" className="-mr-1.5" aria-label="New group" title="New group" onClick={() => setNewGroupOpen(true)}>
              <UsersRoundIcon aria-hidden="true" />
            </Button>
          </div>

          <nav aria-label="Conversations" className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-28 md:pb-3">
            <h1 className="sr-only">Chats</h1>
            {showArchive && !search ? (
              <div className="flex items-center gap-1 px-2 pt-2 pb-2">
                <Button variant="ghost" size="icon-lg" aria-label="Back to all chats" onClick={() => setShowArchive(false)}>
                  <ArrowLeftIcon aria-hidden="true" />
                </Button>
                <h2 className="font-heading text-2xl font-extrabold">Archived</h2>
              </div>
            ) : null}
            {search || showArchive ? null : (
              <>
                <OnlineNow people={online} />
                {/* The title is the filter: real radio buttons, so the arrow
                    keys move between them. */}
                <fieldset className="flex items-baseline gap-4 px-4 pt-2 pb-2">
                  <legend className="sr-only">Show</legend>
                  {FILTERS.map(({ value, label }) => (
                    <label
                      key={value}
                      className="relative cursor-pointer rounded-md font-heading text-2xl font-extrabold text-muted-foreground/75 has-checked:text-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-ring"
                    >
                      <input
                        type="radio"
                        name="chat-filter"
                        value={value}
                        checked={filter === value}
                        onChange={() => setFilter(value)}
                        className="absolute inset-x-0 -inset-y-1.5 cursor-pointer appearance-none opacity-0"
                      />
                      {label}
                    </label>
                  ))}
                </fieldset>
                <GroupInvites invites={invites} onAnswered={handleInviteAnswered} />
                {archived.length > 0 && filter === "all" ? (
                  <button
                    type="button"
                    data-slot="archived"
                    onClick={() => setShowArchive(true)}
                    className="flex min-h-11 w-full cursor-pointer items-center gap-2 px-4 text-left text-[0.9375rem] font-medium text-muted-foreground hover:text-foreground focus-visible:-outline-offset-2"
                  >
                    <ArchiveIcon aria-hidden="true" className="size-4.5" />
                    {archived.length} archived
                  </button>
                ) : null}
              </>
            )}
            <h2 className="sr-only">Your chats</h2>
            {listStatus === "loading" ? (
              // Skeletons only if loading takes longer than half a second.
              <div role="status" className="reveal-late">
                <span className="sr-only">Loading your chats...</span>
                {Array.from({ length: 7 }, (_, i) => (
                  <div key={i} className="flex items-center gap-3.5 px-4 py-2.5 md:px-5">
                    <Skeleton className="size-13 rounded-full" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-2/5" />
                      <Skeleton className="h-3.5 w-4/5" />
                    </div>
                  </div>
                ))}
              </div>
            ) : listStatus === "error" ? (
              <div role="alert" className="px-6 py-10 text-center">
                <p className="text-lg font-semibold">Your chats didn&apos;t load</p>
                <p className="mt-1 text-muted-foreground">Check your connection and try again.</p>
                <Button variant="outline" className="mt-4" onClick={retryConversations}>
                  Try again
                </Button>
              </div>
            ) : chats.length > 0 ? (
              <ul>{rows}</ul>
            ) : search ? null : (
              <div className="px-6 py-10 text-center">
                <p className="text-lg font-semibold">
                  {showArchive ? "Nothing archived" : allChats.length === 0 ? "No chats yet" : filter === "unread" ? "All caught up" : "No groups yet"}
                </p>
                <p className="mx-auto mt-1 max-w-64 text-muted-foreground">
                  {showArchive
                    ? "Archived chats wait here, without notifications."
                    : allChats.length === 0
                      ? "Search a friend's username above, or meet someone new in Discover."
                      : filter === "unread"
                        ? "You've read every message."
                        : "Start one with the button beside the search."}
                </p>
              </div>
            )}
            {search ? <PeopleResults query={query.trim()} onMessage={handleMessageUser} /> : null}
          </nav>
        </ListTag>

        {/* Open conversation. Mobile: shown instead of the list. */}
        <main id={listIsMain ? undefined : "main"} className={cn("kolam min-h-0 min-w-0 flex-col md:flex md:overflow-hidden md:rounded-3xl", conversationId ? "flex" : "hidden")}>
          {openGroup ? (
            <>
              <GroupChatHeader
                group={openGroup}
                currentUserId={currentUser._id}
                nameOf={nameOfIn(openGroup)}
                headingLevel={PeerHeading}
                callDisabled={!isConnected || isInCall}
                onSearch={() => setSearchingId(conversationId)}
                onMuteChange={setChatMute(openGroup._id)}
              />
              <ConversationView
                key={conversationId}
                conversationId={conversationId}
                currentUser={currentUser}
                receipts={openGroup.receipts}
                unreadCount={openGroup.unreadCount}
                group={{ name: openGroup.name, cipher: groupCipher, nameOf: nameOfIn(openGroup), isAdmin: openGroup.admins?.includes(currentUser._id) }}
                chats={allChats}
                searching={searchingId === conversationId}
                onSearchClose={() => setSearchingId(null)}
              />
            </>
          ) : conversationId ? (
            <>
              <ChatHeader
                peer={peer}
                currentUser={currentUser}
                conversationId={conversationId}
                conversationKey={conversationKey}
                photos={photos}
                blocked={blockedByMe}
                onBlockedChange={(blocked) => setBlockedByMe(conversationId, blocked)}
                headingLevel={PeerHeading}
                callDisabled={!peer?.publicKey || !isConnected || isInCall || blockedByMe || keyChanged}
                onCall={(media) => startCall({ conversationId, peer, media })}
                mutedUntil={openConversation?.mutedUntil}
                onSearch={() => setSearchingId(conversationId)}
                onMuteChange={setChatMute(conversationId)}
              />
              <ConversationView
                key={conversationId}
                conversationId={conversationId}
                currentUser={currentUser}
                peerPublicKey={peer?.publicKey}
                unreadCount={openConversation?.unreadCount}
                peerName={displayName(peer)}
                receipts={openConversation?.receipts}
                onPhotosChange={setPhotos}
                blocked={blockedByMe}
                onUnblock={handleUnblock}
                keyChanged={keyChanged}
                onTrustKey={trustNewKey}
                chats={allChats}
                searching={searchingId === conversationId}
                onSearchClose={() => setSearchingId(null)}
              />
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <Mark className="size-20 text-brand" />
              <p className="mt-5 font-heading text-2xl">Pick a chat to start</p>
              <p className="mt-1 max-w-80 text-muted-foreground">Everything you write is locked on this device before it leaves. Only the people in the chat can open it.</p>
            </div>
          )}
        </main>
      </div>
      {/* First visit on this device: "Turn on notifications?" */}
      <NotificationPrompt />
      <NewGroupSheet
        open={newGroupOpen}
        onOpenChange={setNewGroupOpen}
        onClosed={() => {
          if (createdGroupId) navigate(`/chat/${createdGroupId}`);
          setCreatedGroupId(null);
        }}
        conversations={conversations}
        currentUserId={currentUser._id}
        onCreated={handleGroupCreated}
      />
    </AppFrame>
  );
};

export default Chat;
