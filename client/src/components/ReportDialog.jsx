import { useId, useState } from "react";
import { MAX_REPORT_DETAILS, REPORT_REASONS, reportUser } from "../lib/blocks.js";
import FormAlert from "./FormAlert.jsx";
import { RadioRow, SwitchRow } from "./InfoParts.jsx";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogPanel, DialogPopup, DialogTitle } from "@/components/ui/dialog";
import { toastManager } from "@/components/ui/toast";
import { displayName } from "../lib/people.js";

// Report someone: a reason, the reporter's own words (we can't read their
// messages, they are end-to-end encrypted), and "Also block" (on by default).
// Controlled: the parent opens it. canBlock: not blocked yet (else no switch).
// onBlocked runs if they were blocked too.
const ReportDialog = ({ user, conversationId, open, onOpenChange, canBlock, beforeBlock, onBlocked }) => {
  const detailsId = useId();
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [alsoBlock, setAlsoBlock] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    if (!reason) {
      setError("Choose a reason.");
      return;
    }
    setSending(true);
    setError(null);
    try {
      // A call with them ends first (a block stops call signals).
      const block = canBlock && alsoBlock;
      if (block) await beforeBlock?.();
      const { blocked } = await reportUser({ userId: user._id, reason, details, conversationId, alsoBlock: block });
      toastManager.add({ type: "success", title: blocked ? `Reported and blocked ${displayName(user)}` : `Reported ${displayName(user)}`, description: "Thank you. We'll look into it." });
      onOpenChange(false);
      setReason("");
      setDetails("");
      if (blocked) onBlocked?.();
    } catch (err) {
      setError(err.response?.data?.message ?? "Couldn't send the report. Check your connection and try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup>
        {/* contents: the popup lays out header, panel and footer itself. */}
        <form onSubmit={submit} noValidate className="contents">
          <DialogHeader>
            <DialogTitle>Report {displayName(user)}</DialogTitle>
            <DialogDescription>
              Your messages are end-to-end encrypted, so we can&apos;t read them. Tell us what happened. {displayName(user)} won&apos;t be told who reported them.
            </DialogDescription>
          </DialogHeader>
          <DialogPanel className="space-y-5">
            <fieldset>
              <legend className="mb-1 text-sm font-semibold">Reason</legend>
              {REPORT_REASONS.map(({ value, label }) => (
                <RadioRow
                  key={value}
                  label={label}
                  name="report-reason"
                  value={value}
                  checked={reason === value}
                  onChange={() => {
                    setReason(value);
                    setError(null);
                  }}
                />
              ))}
            </fieldset>
            <div>
              <label htmlFor={detailsId} className="mb-1.5 block text-sm font-semibold">
                What happened? (optional)
              </label>
              <textarea
                id={detailsId}
                value={details}
                maxLength={MAX_REPORT_DETAILS}
                onChange={(e) => setDetails(e.target.value)}
                rows={3}
                className="field h-auto resize-none"
              />
              <p className="mt-1 text-right text-sm text-muted-foreground">
                {details.length} of {MAX_REPORT_DETAILS}
              </p>
            </div>
            {canBlock ? (
              <SwitchRow label={`Also block ${displayName(user)}`} hint="You won't be able to message or call each other." checked={alsoBlock} onChange={(e) => setAlsoBlock(e.target.checked)} />
            ) : null}
            {error ? <FormAlert>{error}</FormAlert> : null}
          </DialogPanel>
          <DialogFooter>
            <DialogClose render={<Button variant="secondary" />}>Cancel</DialogClose>
            <Button type="submit" loading={sending}>
              Send report
            </Button>
          </DialogFooter>
        </form>
      </DialogPopup>
    </Dialog>
  );
};

export default ReportDialog;
