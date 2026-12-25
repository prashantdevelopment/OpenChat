import { useEffect, useState } from "react";
import { FingerprintIcon } from "lucide-react";
import { useAuth } from "../auth/AuthContext.js";
import { unlockPrivateKey } from "../crypto/keys.js";
import { canUsePasskeys, createPasskeyCopy, forgetPasskey } from "../crypto/passkeys.js";
import { deletePasskey, fetchPasskeys, passkeyProblem, savePasskey } from "../lib/passkeys.js";
import { formatFullDateTime } from "../lib/time.js";
import FormAlert from "../components/FormAlert.jsx";
import FormField, { PasswordInput } from "../components/FormField.jsx";
import { InfoSection } from "../components/InfoParts.jsx";
import DeviceRow from "./DeviceRow.jsx";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogPanel, DialogPopup, DialogTitle } from "@/components/ui/dialog";
import { toastManager } from "@/components/ui/toast";

// Settings: "Unlock with fingerprint or face" (step 79). The devices that can
// unlock this account's messages with a passkey, adding this one (after the
// password, which opens the key once to lock a passkey copy of it), removing
// one. The password always works too.
const PasskeySettings = () => {
  const { currentUser } = useAuth();
  const passwordName = currentUser.hasPassword === false ? "encryption password" : "password";
  const [passkeys, setPasskeys] = useState(null); // null while loading
  const [loadError, setLoadError] = useState(null);
  const [adding, setAdding] = useState(false);
  const [password, setPassword] = useState("");
  const [addError, setAddError] = useState("");
  const [busy, setBusy] = useState(null); // "add" or a passkey id

  useEffect(() => {
    let ignore = false;
    fetchPasskeys()
      .then((list) => !ignore && setPasskeys(list))
      .catch(() => !ignore && setLoadError("Couldn't load your devices. Check your connection and reload the page."));
    return () => {
      ignore = true;
    };
  }, []);

  const openAdding = (open) => {
    setAdding(open);
    setPassword("");
    setAddError("");
  };

  const add = async (e) => {
    e.preventDefault();
    setAddError("");
    setBusy("add");
    try {
      // The password first: no passkey is made on the device for nothing.
      try {
        await unlockPrivateKey(currentUser.encryptedPrivateKey, password);
      } catch {
        setAddError(`Incorrect ${passwordName}. Please try again.`);
        return;
      }
      let copy;
      try {
        copy = await createPasskeyCopy({ user: currentUser, encryptedPrivateKey: currentUser.encryptedPrivateKey, password, existing: passkeys });
      } catch (error) {
        setAddError(passkeyProblem(error.reason, passwordName));
        return;
      }
      try {
        const saved = await savePasskey(copy);
        setPasskeys((list) => [...list, saved]);
      } catch (error) {
        forgetPasskey(copy.credentialId);
        setAddError(error.response?.data?.message ?? "Could not reach the server. Please try again.");
        return;
      }
      openAdding(false);
      toastManager.add({ type: "success", title: "Done: this device unlocks with fingerprint or face", description: `Your ${passwordName} still works everywhere.` });
    } finally {
      setBusy(null);
    }
  };

  const remove = async (passkey) => {
    setBusy(passkey._id);
    try {
      await deletePasskey(passkey._id);
      forgetPasskey(passkey.credentialId);
      setPasskeys((list) => list.filter((item) => item._id !== passkey._id));
      toastManager.add({ title: `${passkey.name} removed`, description: `It unlocks with the ${passwordName} again.` });
    } catch (error) {
      toastManager.add({ type: "error", title: "Couldn't remove it", description: error.response?.data?.message ?? "Check your connection and try again." });
    } finally {
      setBusy(null);
    }
  };

  return (
    <InfoSection title="Fingerprint or face">
      <p className="mt-1 text-muted-foreground">
        Unlock your messages on this device without typing your {passwordName}. The secret stays in the device: OpenChat never sees it.
      </p>
      {loadError ? (
        <FormAlert>{loadError}</FormAlert>
      ) : passkeys === null ? (
        <p role="status" className="mt-3 text-muted-foreground">
          Loading…
        </p>
      ) : (
        <>
          {passkeys.length ? (
            <ul aria-label="Devices that unlock with a passkey" className="mt-2">
              {passkeys.map((passkey) => (
                <DeviceRow key={passkey._id} Icon={FingerprintIcon} name={passkey.name} detail={`Added ${formatFullDateTime(passkey.createdAt)}`}>
                  <Button variant="secondary" loading={busy === passkey._id} onClick={() => remove(passkey)}>
                    Remove<span className="sr-only"> {passkey.name}</span>
                  </Button>
                </DeviceRow>
              ))}
            </ul>
          ) : null}
          {canUsePasskeys() ? (
            <Button variant="secondary" onClick={() => openAdding(true)} className="mt-3">
              <FingerprintIcon aria-hidden="true" />
              Add this device
            </Button>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">This browser can&apos;t use passkeys.</p>
          )}
        </>
      )}

      <Dialog open={adding} onOpenChange={openAdding}>
        <DialogPopup>
          <form onSubmit={add} className="contents">
            <DialogHeader>
              <DialogTitle>Unlock with fingerprint or face</DialogTitle>
              <DialogDescription>
                Enter your {passwordName} once. Then your device asks for your fingerprint, face or screen lock to make a passkey for OpenChat.
              </DialogDescription>
            </DialogHeader>
            <DialogPanel className="space-y-4">
              {addError ? <FormAlert>{addError}</FormAlert> : null}
              <input type="text" name="username" autoComplete="username" value={currentUser.username} readOnly hidden />
              <FormField id="passkey-password" label={passwordName === "password" ? "Password" : "Encryption password"}>
                {(props) => <PasswordInput {...props} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />}
              </FormField>
            </DialogPanel>
            <DialogFooter>
              <DialogClose render={<Button variant="secondary" />}>Cancel</DialogClose>
              <Button type="submit" loading={busy === "add"} disabled={!password}>
                Continue
              </Button>
            </DialogFooter>
          </form>
        </DialogPopup>
      </Dialog>
    </InfoSection>
  );
};

export default PasskeySettings;
