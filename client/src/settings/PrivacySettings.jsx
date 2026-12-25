import { useEffect, useState } from "react";
import FormAlert from "../components/FormAlert.jsx";
import { InfoSection } from "../components/InfoParts.jsx";
import PersonRow from "../components/PersonRow.jsx";
import { getBlockedUsers, unblockUser } from "../lib/blocks.js";
import { displayName } from "../lib/people.js";
import AccountSwitch from "./AccountSwitch.jsx";
import { Button } from "@/components/ui/button";
import { toastManager } from "@/components/ui/toast";

// The people the user blocked, each with Unblock. (Blocking happens on a
// person's profile.)
const BlockedPeople = () => {
  const [users, setUsers] = useState(null); // null while loading
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    let ignore = false;
    getBlockedUsers()
      .then((list) => !ignore && setUsers(list))
      .catch(() => !ignore && setError("Couldn't load the people you blocked. Check your connection and reload the page."));
    return () => {
      ignore = true;
    };
  }, []);

  const unblock = async (user) => {
    setBusyId(user._id);
    try {
      await unblockUser(user._id);
      setUsers((list) => list.filter((item) => item._id !== user._id));
      toastManager.add({ type: "success", title: `Unblocked ${displayName(user)}` });
    } catch (err) {
      toastManager.add({ type: "error", title: "Couldn't unblock", description: err.response?.data?.message ?? "Check your connection and try again." });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <InfoSection title="Blocked people">
      <p className="mt-1 text-muted-foreground">They can&apos;t message, call or find you. To block someone, open their profile.</p>
      {error ? (
        <FormAlert>{error}</FormAlert>
      ) : users === null ? (
        <p role="status" className="mt-3 text-muted-foreground">
          Loading…
        </p>
      ) : users.length === 0 ? (
        <p className="mt-3 font-medium">Nobody is blocked.</p>
      ) : (
        <ul aria-label="Blocked people" className="mt-2">
          {users.map((user) => (
            <PersonRow key={user._id} user={user} link>
              <Button variant="secondary" loading={busyId === user._id} onClick={() => unblock(user)}>
                Unblock<span className="sr-only"> {displayName(user)}</span>
              </Button>
            </PersonRow>
          ))}
        </ul>
      )}
    </InfoSection>
  );
};

const PrivacySettings = () => (
  <>
    <AccountSwitch setting="readReceipts" label="Show when I've read messages" hint="If you turn this off, you won't see when others read yours either." />
    <AccountSwitch setting="discoverable" label="Show me in Discover" hint="People from any state can find you there. Off: only those who type your username." />
    <BlockedPeople />
  </>
);

export default PrivacySettings;
