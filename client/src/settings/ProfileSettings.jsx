import { useRef, useState } from "react";
import api from "../api/api.js";
import { useAuth } from "../auth/AuthContext.js";
import FormAlert from "../components/FormAlert.jsx";
import FormField from "../components/FormField.jsx";
import ViewableAvatar from "../components/PhotoViewer.jsx";
import StateSelect from "../components/StateSelect.jsx";
import { makeAvatar } from "../lib/images.js";
import { displayName } from "../lib/people.js";
import { SaveBar, SavedStatus } from "./SettingsForm.jsx";
import { showFieldErrors } from "../lib/showFieldErrors.js";
import { Button } from "@/components/ui/button";

const MAX_BIO_LENGTH = 160; // same limit as the server

// Profile photo: cropped to a small square in the browser, then uploaded.
// Public (everyone who finds you sees it), unlike messages.
const ProfilePhoto = () => {
  const { currentUser, updateCurrentUser } = useAuth();
  const fileInput = useRef(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedMessage, setSavedMessage] = useState("");

  const run = async (action, message) => {
    setIsSaving(true);
    setError("");
    setSavedMessage("");
    try {
      await action();
      setSavedMessage(message);
    } catch (err) {
      setError(err.response?.data?.message ?? err.message ?? "Could not save. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const choose = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    run(async () => {
      const photo = await makeAvatar(file);
      const res = await api.put("/users/me/avatar", photo.small, { headers: { "Content-Type": "image/jpeg" } });
      // The large copy for viewing it full size; without it the small one is shown large.
      await api
        .put(`/users/me/avatar/${res.data.avatar}/large`, photo.large, { headers: { "Content-Type": "image/jpeg" } })
        .catch((error) => console.warn("The large copy of the photo wasn't saved:", error.response?.data?.message ?? error.message));
      updateCurrentUser({ avatar: res.data.avatar });
    }, "Photo saved.");
  };

  const remove = () =>
    run(async () => {
      await api.delete("/users/me/avatar");
      updateCurrentUser({ avatar: "" });
    }, "Photo removed.");

  return (
    <div className="mb-6 flex items-center gap-5">
      <ViewableAvatar name={displayName(currentUser)} avatarId={currentUser.avatar} className="size-24" />
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap gap-2">
          <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={choose} />
          <Button type="button" variant="secondary" loading={isSaving} onClick={() => fileInput.current?.click()}>
            {currentUser.avatar ? "Change photo" : "Add photo"}
          </Button>
          {currentUser.avatar ? (
            <Button type="button" variant="ghost" disabled={isSaving} onClick={remove}>
              Remove<span className="sr-only"> photo</span>
            </Button>
          ) : null}
        </div>
        {error ? <FormAlert>{error}</FormAlert> : <SavedStatus>{savedMessage}</SavedStatus>}
      </div>
    </div>
  );
};

// Field ids match the server's field names, so its errors map straight on.
const PROFILE_ORDER = ["name", "username", "bio", "state"];
const MAX_NAME_LENGTH = 40;

const ProfileSettings = () => {
  const { currentUser, updateCurrentUser } = useAuth();
  // Accounts from before names existed show their username as the name.
  const saved = { name: displayName(currentUser), username: currentUser.username, bio: currentUser.bio ?? "", state: currentUser.state ?? "" };
  const [form, setForm] = useState(saved);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [savedMessage, setSavedMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  // Only what changed is sent.
  const changes = Object.fromEntries(
    Object.entries(form).filter(([field, value]) => value !== saved[field]),
  );
  const hasChanges = Object.keys(changes).length > 0;

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setSavedMessage("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    setFieldErrors({});
    setFormError("");
    try {
      const res = await api.patch("/users/me", changes);
      const { name, username, bio, state } = res.data.updatedUser;
      updateCurrentUser({ name, username, bio, state });
      // The server tidies values (single spaces in the name, lowercase username,
      // trimmed bio): show what was saved.
      setForm({ name: name || username, username, bio, state });
      setSavedMessage("Profile saved.");
    } catch (error) {
      const data = error.response?.data;
      if (data?.errors) showFieldErrors(setFieldErrors, data.errors, PROFILE_ORDER);
      // 409: "Username already exists"
      else if (error.response?.status === 409) showFieldErrors(setFieldErrors, { username: data.message }, PROFILE_ORDER);
      else setFormError(data?.message ?? "Could not reach the server. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <p className="mb-6 text-muted-foreground">People who look you up see all of this.</p>
      <ProfilePhoto />
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {formError ? <FormAlert>{formError}</FormAlert> : null}

        <FormField id="name" label="Name" error={fieldErrors.name}>
          {(props) => (
            <input
              {...props}
              name="name"
              type="text"
              className="field"
              autoComplete="name"
              maxLength={MAX_NAME_LENGTH}
              value={form.name}
              onChange={handleChange}
            />
          )}
        </FormField>

        <FormField
          id="username"
          label="Username"
          hint="People find you by it. Letters, numbers, dots and underscores."
          error={fieldErrors.username}
        >
          {(props) => (
            <input
              {...props}
              name="username"
              type="text"
              className="field"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              value={form.username}
              onChange={handleChange}
            />
          )}
        </FormField>

        <FormField
          id="bio"
          label="Bio"
          hint={`${form.bio.length} of ${MAX_BIO_LENGTH}`}
          error={fieldErrors.bio}
        >
          {(props) => (
            <textarea
              {...props}
              name="bio"
              rows={2}
              maxLength={MAX_BIO_LENGTH}
              className="field h-auto min-h-16 resize-none"
              value={form.bio}
              onChange={handleChange}
            />
          )}
        </FormField>

        <FormField id="state" label="State" error={fieldErrors.state}>
          {(props) => <StateSelect {...props} name="state" value={form.state} onChange={handleChange} />}
        </FormField>

        <SaveBar label="Save changes" saving={isSaving} disabled={!hasChanges} saved={savedMessage} />
      </form>
    </>
  );
};

export default ProfileSettings;
