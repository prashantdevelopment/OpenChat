import { useEffect, useState } from "react";
import { MonitorSmartphoneIcon } from "lucide-react";
import api from "../api/api.js";
import { useAuth } from "../auth/AuthContext.js";
import FormAlert from "../components/FormAlert.jsx";
import FormField, { PasswordInput } from "../components/FormField.jsx";
import { InfoSection } from "../components/InfoParts.jsx";
import { rewrapPrivateKey } from "../crypto/keys.js";
import { formatLastSeen } from "../lib/time.js";
import DeviceRow from "./DeviceRow.jsx";
import PasskeySettings from "./PasskeySettings.jsx";
import { SaveBar } from "./SettingsForm.jsx";
import { showFieldErrors } from "../lib/showFieldErrors.js";
import { Button } from "@/components/ui/button";
import { toastManager } from "@/components/ui/toast";

const PASSWORD_ORDER = ["current-password", "new-password", "confirm-password"];

const PasswordForm = () => {
  const { currentUser, updateCurrentUser } = useAuth();
  const [form, setForm] = useState({ current: "", next: "", confirm: "" });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [savedMessage, setSavedMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setSavedMessage("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFieldErrors({});
    setFormError("");
    if (form.next !== form.confirm) {
      showFieldErrors(setFieldErrors, { "confirm-password": "The new passwords don't match" }, PASSWORD_ORDER);
      return;
    }

    setIsSaving(true);
    try {
      // The private key is locked with the password. Re-lock it with the new
      // one here in the browser; the server only ever sees it locked. Opening
      // it also proves the current password.
      let encryptedPrivateKey;
      try {
        encryptedPrivateKey = await rewrapPrivateKey(currentUser.encryptedPrivateKey, form.current, form.next);
      } catch {
        showFieldErrors(setFieldErrors, { "current-password": "Current password is incorrect" }, PASSWORD_ORDER);
        return;
      }

      await api.patch("/users/me/password", { currentPassword: form.current, newPassword: form.next, encryptedPrivateKey });
      updateCurrentUser({ encryptedPrivateKey });
      setForm({ current: "", next: "", confirm: "" });
      setSavedMessage("Password changed. Use the new one next time you log in.");
    } catch (error) {
      const status = error.response?.status;
      const message = error.response?.data?.message;
      if (status === 401) showFieldErrors(setFieldErrors, { "current-password": message }, PASSWORD_ORDER);
      else if (status === 400 && message) showFieldErrors(setFieldErrors, { "new-password": message }, PASSWORD_ORDER);
      else setFormError(message ?? "Could not reach the server. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <InfoSection title="Password">
      <p className="mt-1 text-muted-foreground">It also unlocks your messages. After a change they stay readable.</p>
      <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-5">
        {formError ? <FormAlert>{formError}</FormAlert> : null}
        {/* Lets password managers link the change to this account. */}
        <input type="text" name="username" autoComplete="username" value={currentUser.username} readOnly hidden />

        <FormField id="current-password" label="Current password" error={fieldErrors["current-password"]}>
          {(props) => <PasswordInput {...props} name="current" autoComplete="current-password" value={form.current} onChange={handleChange} />}
        </FormField>
        <FormField
          id="new-password"
          label="New password"
          hint="At least 8 characters. Don't lose it: nobody can recover it for you."
          error={fieldErrors["new-password"]}
        >
          {(props) => <PasswordInput {...props} name="next" autoComplete="new-password" value={form.next} onChange={handleChange} />}
        </FormField>
        <FormField id="confirm-password" label="Confirm new password" error={fieldErrors["confirm-password"]}>
          {(props) => <PasswordInput {...props} name="confirm" autoComplete="new-password" value={form.confirm} onChange={handleChange} />}
        </FormField>

        <SaveBar label="Change password" saving={isSaving} disabled={!form.current || !form.next || !form.confirm} saved={savedMessage} />
      </form>
    </InfoSection>
  );
};

// "Where you're logged in": every device with a session (like Instagram's
// login activity). Log one out (a lost phone), or all the others at once.
const LoginSessions = () => {
  const [sessions, setSessions] = useState(null); // null while loading
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    let ignore = false;
    api
      .get("/auth/sessions")
      .then((res) => !ignore && setSessions(res.data.sessions))
      .catch(() => !ignore && setError("Couldn't load where you're logged in. Check your connection and reload the page."));
    return () => {
      ignore = true;
    };
  }, []);

  const endOne = async (session) => {
    setBusyId(session._id);
    try {
      await api.delete(`/auth/sessions/${session._id}`);
      setSessions((list) => list.filter((item) => item._id !== session._id));
      toastManager.add({ type: "success", title: `Logged out of ${session.device}` });
    } catch (err) {
      toastManager.add({ type: "error", title: "Couldn't log that device out", description: err.response?.data?.message ?? "Check your connection and try again." });
    } finally {
      setBusyId(null);
    }
  };

  const endOthers = async () => {
    setBusyId("others");
    try {
      const res = await api.post("/auth/sessions/end-others");
      setSessions((list) => list.filter((item) => item.current));
      toastManager.add({ type: "success", title: res.data.ended === 1 ? "Logged out of 1 other device" : `Logged out of ${res.data.ended} other devices` });
    } catch (err) {
      toastManager.add({ type: "error", title: "Couldn't log the other devices out", description: err.response?.data?.message ?? "Check your connection and try again." });
    } finally {
      setBusyId(null);
    }
  };

  const others = sessions?.filter((session) => !session.current) ?? [];
  return (
    <InfoSection title="Where you're logged in">
      <p className="mt-1 text-muted-foreground">Don&apos;t recognise a device? Log it out. After 60 days without use, a device is logged out by itself.</p>
      {error ? (
        <FormAlert>{error}</FormAlert>
      ) : sessions === null ? (
        <p role="status" className="mt-3 text-muted-foreground">
          Loading…
        </p>
      ) : (
        <>
          <ul aria-label="Where you're logged in" className="mt-2">
            {sessions.map((session) => (
              <DeviceRow
                key={session._id}
                Icon={MonitorSmartphoneIcon}
                name={session.device}
                detail={session.current ? "This device" : formatLastSeen(session.lastUsedAt).replace(/^Last seen/, "Last active")}
              >
                {session.current ? null : (
                  <Button variant="secondary" loading={busyId === session._id} onClick={() => endOne(session)}>
                    Log out<span className="sr-only"> of {session.device}</span>
                  </Button>
                )}
              </DeviceRow>
            ))}
          </ul>
          {others.length > 1 ? (
            <Button variant="outline" loading={busyId === "others"} onClick={endOthers} className="mt-3">
              Log out of all other devices
            </Button>
          ) : null}
        </>
      )}
    </InfoSection>
  );
};

const SecuritySettings = () => {
  const { currentUser } = useAuth();
  return (
    <div className="-my-4">
      <InfoSection title="Email">
        <p className="mt-1 break-all text-muted-foreground">{currentUser.email}</p>
      </InfoSection>
      {/* Accounts made with Google have no login password; their encryption
          password never reaches the server, so it can't be changed here yet. */}
      {currentUser.hasPassword === false ? (
        <InfoSection title="Encryption password">
          <p className="mt-1 text-muted-foreground">
            You sign in with Google. Your messages are locked with the encryption password you chose when you joined; a new device asks for it. Keep it
            safe: nobody can recover it for you.
          </p>
        </InfoSection>
      ) : (
        <PasswordForm />
      )}
      <PasskeySettings />
      <LoginSessions />
    </div>
  );
};

export default SecuritySettings;
