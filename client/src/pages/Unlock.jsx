import { useEffect, useState } from "react";
import { FingerprintIcon } from "lucide-react";
import { useAuth } from "../auth/AuthContext.js";
import AuthCard, { Or, SubmitButton } from "../components/AuthCard.jsx";
import FormAlert from "../components/FormAlert.jsx";
import PageMeta from "../components/PageMeta.jsx";
import FormField, { PasswordInput } from "../components/FormField.jsx";
import { Button } from "@/components/ui/button";
import { displayName } from "../lib/people.js";
import { canUsePasskeys } from "../crypto/passkeys.js";
import { fetchPasskeys, passkeyProblem } from "../lib/passkeys.js";

// Shown instead of the app when the user is logged in (valid cookie) but the
// private key is not available on this device, e.g. after clearing site data.
// Only the password can unlock it (or a passkey made for it on one of the
// user's devices, step 79): the server cannot, by design.
const Unlock = () => {
  const { currentUser, unlock, unlockWithPasskey, logout } = useAuth();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isUnlocking, setIsUnlocking] = useState(false);
  // This account's passkey copies (none: only the password is offered).
  const [passkeys, setPasskeys] = useState([]);
  const [isUsingPasskey, setIsUsingPasskey] = useState(false);
  // Accounts made with Google lock their key with a separate encryption password.
  const passwordName = currentUser.hasPassword === false ? "encryption password" : "password";

  useEffect(() => {
    if (!canUsePasskeys() || !currentUser.encryptedPrivateKey) return;
    let ignore = false;
    fetchPasskeys()
      .then((list) => !ignore && setPasskeys(list))
      .catch(() => {}); // the password still works
    return () => {
      ignore = true;
    };
  }, [currentUser.encryptedPrivateKey]);

  // Accounts created before end-to-end encryption existed have no keys.
  if (!currentUser.encryptedPrivateKey) {
    return (
      <AuthCard title="Encryption is not set up">
        <PageMeta title="Unlock" noindex />
        <p role="alert" className="text-sm">
          This account was created before OpenChat had end-to-end encryption, so it has no keys.
          Please log out and create a new account.
        </p>
        <Button size="lg" className="mt-6 w-full" onClick={logout}>
          Log out
        </Button>
      </AuthCard>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setIsUnlocking(true);
    try {
      await unlock(password);
    } catch {
      // AES-GCM refuses to open the key with a wrong password.
      setError(`Incorrect ${passwordName}. Please try again.`);
      setIsUnlocking(false);
    }
  };

  const handlePasskey = async () => {
    setError("");
    setIsUsingPasskey(true);
    try {
      await unlockWithPasskey(passkeys);
    } catch (passkeyError) {
      setError(passkeyProblem(passkeyError.reason, passwordName));
      setIsUsingPasskey(false);
    }
  };

  return (
    <AuthCard
      title="Unlock your messages"
      description={`Hi ${displayName(currentUser)}, your messages are locked. ${passkeys.length ? `Use your fingerprint, face or ${passwordName}` : `Enter your ${passwordName}`} to unlock them on this device.`}
      footer={
        <>
          Not you?{" "}
          <Button variant="link" className="h-auto p-0 underline" onClick={logout}>
            Log out
          </Button>
        </>
      }
    >
      <PageMeta title="Unlock" noindex />
      {error ? (
        <div className="mb-5"><FormAlert>{error}</FormAlert></div>
      ) : null}
      {passkeys.length ? (
        <>
          <Button size="lg" className="w-full" loading={isUsingPasskey} onClick={handlePasskey}>
            <FingerprintIcon aria-hidden="true" />
            Unlock with fingerprint or face
          </Button>
          <Or>or with your {passwordName}</Or>
        </>
      ) : null}
      <form onSubmit={handleSubmit} className="space-y-5">
        <FormField id="unlock-password" label={passwordName === "password" ? "Password" : "Encryption password"}>
          {(props) => (
            <PasswordInput
              {...props}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          )}
        </FormField>

        <SubmitButton loading={isUnlocking}>Unlock</SubmitButton>
      </form>

      <p className="mt-6 text-sm text-muted-foreground">
        <strong className="font-semibold text-foreground">Forgot your {passwordName}?</strong> Nobody can open your messages without it, not even OpenChat. You can
        log out and create a new account, but the old messages stay locked.
      </p>
    </AuthCard>
  );
};

export default Unlock;
