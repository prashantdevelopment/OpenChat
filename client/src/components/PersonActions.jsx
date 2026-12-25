import { useState } from "react";
import { BanIcon, FlagIcon } from "lucide-react";
import { useCall } from "../calls/CallContext.js";
import { blockUser, unblockUser } from "../lib/blocks.js";
import ConfirmDialog from "./ConfirmDialog.jsx";
import { ActionRow } from "./InfoParts.jsx";
import ReportDialog from "./ReportDialog.jsx";
import { toastManager } from "@/components/ui/toast";
import { displayName } from "../lib/people.js";

// Block / Unblock and Report for one person, as rows. Blocking asks first and
// says what it does; unblocking doesn't need to.
// onBlockedChange(blocked) after either changes.
const PersonActions = ({ user, blocked, conversationId, onBlockedChange }) => {
  const { call, endCall } = useCall();
  const [confirming, setConfirming] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [busy, setBusy] = useState(false);
  const name = displayName(user);

  // A call with them is peer to peer: end it before the block stops its signals.
  const endCallWithThem = async () => {
    if (call && call.peer._id === user._id && call.status !== "ended") await endCall();
  };

  const setBlocked = async (block) => {
    setBusy(true);
    try {
      if (block) {
        await endCallWithThem();
        await blockUser(user._id);
      } else {
        await unblockUser(user._id);
      }
      setConfirming(false);
      toastManager.add({ type: "success", title: block ? `Blocked ${name}` : `Unblocked ${name}` });
      onBlockedChange?.(block);
    } catch (error) {
      toastManager.add({ type: "error", title: block ? "Couldn't block" : "Couldn't unblock", description: error.response?.data?.message ?? "Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {blocked ? (
        <ActionRow Icon={BanIcon} label={`Unblock ${name}`} disabled={busy} onClick={() => setBlocked(false)} />
      ) : (
        <ActionRow Icon={BanIcon} label={`Block ${name}`} destructive onClick={() => setConfirming(true)} />
      )}
      <ActionRow Icon={FlagIcon} label={`Report ${name}`} destructive onClick={() => setReporting(true)} />

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Block ${name}?`}
        description="They won't be told."
        action="Block"
        destructive
        busy={busy}
        onConfirm={() => setBlocked(true)}
      >
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Neither of you can message or call the other.</li>
          <li>You won&apos;t find each other in search or Discover, and they can&apos;t open your profile.</li>
          <li>You stop seeing each other online, typing or reading.</li>
          <li>Your old messages stay. You can unblock them any time.</li>
        </ul>
      </ConfirmDialog>

      <ReportDialog
        user={user}
        conversationId={conversationId}
        open={reporting}
        onOpenChange={setReporting}
        canBlock={!blocked}
        beforeBlock={endCallWithThem}
        onBlocked={() => onBlockedChange?.(true)}
      />
    </>
  );
};

export default PersonActions;
