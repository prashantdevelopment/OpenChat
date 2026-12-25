import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { ArrowLeftIcon, MapPinIcon, MessageCircleIcon, PencilIcon } from "lucide-react";
import api from "../api/api.js";
import { useAuth } from "../auth/AuthContext.js";
import { useSafetyNumber } from "../hooks/useSafetyNumber.js";
import { useStartChat } from "../hooks/useStartChat.js";
import ViewableAvatar from "../components/PhotoViewer.jsx";
import AppFrame from "../components/AppFrame.jsx";
import { InfoSection, SafetyDigits } from "../components/InfoParts.jsx";
import PageMeta from "../components/PageMeta.jsx";
import PersonActions from "../components/PersonActions.jsx";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { displayName, handle, stateName } from "../lib/people.js";

// A person's public page (/u/:username): the same public facts as search
// (name, photo, bio, state), with "Message", the safety number to compare, and
// Block / Report. Never shows whether they are online (that is only for
// people who already chat).
const Profile = () => {
  const { username } = useParams();
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  // { username, user, status }: "loading" | "ready" | "missing" | "error", for this username.
  const [result, setResult] = useState({ username: null, user: null, status: "loading" });
  const { startChat, openingId } = useStartChat();

  useEffect(() => {
    let ignore = false;
    api
      .get(`/users/${encodeURIComponent(username)}`)
      .then((res) => !ignore && setResult({ username, user: res.data.user, status: "ready" }))
      .catch((error) => !ignore && setResult({ username, user: null, status: error.response?.status === 404 ? "missing" : "error" }));
    return () => {
      ignore = true;
    };
  }, [username]);

  const { user, status } = result.username === username ? result : { user: null, status: "loading" };
  const isMe = user?._id === currentUser._id;
  const number = useSafetyNumber(currentUser.publicKey, isMe ? null : user?.publicKey);
  const name = displayName(user);

  // "default": the first page of this visit (a shared link), nothing to go back to.
  const back = () => (location.key === "default" ? navigate("/chat", { replace: true }) : navigate(-1));
  const setBlocked = (blocked) => setResult((current) => ({ ...current, user: { ...current.user, blockedByMe: blocked } }));

  return (
    <AppFrame hideTabs>
      {/* "Riya Nair (@riya_k)"; just the username when there is no other name. */}
      <PageMeta title={status !== "ready" ? "Profile" : user.name && user.name !== user.username ? `${user.name} (${handle(user)})` : user.username} noindex />
      <div className="sticky top-0 z-20 bg-background px-2 pt-[calc(env(safe-area-inset-top)+0.5rem)] pb-1 md:px-4 md:pt-4">
        <Button variant="ghost" size="icon-xl" aria-label="Back" onClick={back}>
          <ArrowLeftIcon aria-hidden="true" />
        </Button>
      </div>
      <main id="main" className="mx-auto max-w-lg px-5 pb-8">
        {status === "loading" ? (
          <div role="status" className="reveal-late flex flex-col items-center gap-4">
            <span className="sr-only">Loading profile…</span>
            <Skeleton className="size-32 rounded-full" />
            <Skeleton className="h-8 w-1/2" />
            <Skeleton className="h-5 w-1/3" />
          </div>
        ) : status !== "ready" ? (
          <div role="alert" className="pt-16 text-center">
            <h1 className="text-2xl wrap-break-word">{status === "missing" ? `Nobody is called @${username}` : "This profile didn't load"}</h1>
            <p className="mt-2 text-muted-foreground">
              {status === "missing" ? "Check the spelling, or search from your chats." : "Check your connection and try again."}
            </p>
            <Button render={<Link to="/chat" />} variant="secondary" size="lg" className="mt-6">
              Go to your chats
            </Button>
          </div>
        ) : (
          <>
            <div className="flex flex-col items-center text-center">
              <ViewableAvatar name={name} avatarId={user.avatar} className="size-32" />
              <h1 className="mt-5 max-w-full text-3xl leading-tight font-extrabold wrap-break-word">{name}</h1>
              <p className="mt-1 text-muted-foreground">{handle(user)}</p>
              {user.bio ? <p className="mt-4 max-w-full text-lg leading-snug wrap-break-word">{user.bio}</p> : null}
              {stateName(user.state) ? (
                <p className="mt-3 flex items-center gap-1.5 text-muted-foreground">
                  <MapPinIcon aria-hidden="true" className="size-4.5" />
                  {stateName(user.state)}
                </p>
              ) : null}
              {isMe ? (
                <Button render={<Link to="/settings/profile" />} variant="secondary" size="lg" className="mt-6 max-sm:w-full">
                  <PencilIcon aria-hidden="true" />
                  Edit profile
                </Button>
              ) : (
                <Button onClick={() => startChat(user)} loading={openingId === user._id} size="lg" className="mt-6 max-sm:w-full sm:min-w-56">
                  <MessageCircleIcon aria-hidden="true" />
                  Message
                </Button>
              )}
              {user.blockedByMe ? (
                <p role="status" className="mt-5 rounded-2xl bg-muted px-4 py-3 text-sm">
                  You blocked {name}. Neither of you can message or call the other until you unblock them.
                </p>
              ) : null}
            </div>

            {isMe ? null : (
              <div className="mt-6">
                {user.publicKey ? (
                  <InfoSection title="Safety number">
                    <p className="mt-1 text-sm text-muted-foreground">
                      Compare it with {name} in person or on a call. The same on both screens means nobody is reading along.
                    </p>
                    <SafetyDigits number={number} className="mt-3" />
                  </InfoSection>
                ) : null}
                <PersonActions user={user} blocked={Boolean(user.blockedByMe)} onBlockedChange={setBlocked} />
              </div>
            )}
          </>
        )}
      </main>
    </AppFrame>
  );
};

export default Profile;
