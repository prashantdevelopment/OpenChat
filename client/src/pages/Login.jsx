import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router";
import { useAuth } from "../auth/AuthContext.js";
import AuthCard, { SubmitButton } from "../components/AuthCard.jsx";
import FormAlert, { FormNote } from "../components/FormAlert.jsx";
import PageMeta from "../components/PageMeta.jsx";
import FormField, { PasswordInput } from "../components/FormField.jsx";
import { SwitchRow } from "../components/InfoParts.jsx";
import GoogleButton from "../components/GoogleButton.jsx";
import { toastManager } from "@/components/ui/toast";

// What the Google sign-in's way back (server: google.controller.js) says.
const GOOGLE_NOTES = {
  link: "This email already has an OpenChat account. Log in with its password once to connect Google; after that, Google logs you in.",
  cancelled: "Google sign-in was cancelled.",
  error: "Couldn't sign in with Google. Please try again.",
  taken: "This email's OpenChat account is connected to a different Google account.",
  full: "OpenChat is full for now: no new accounts. We're making room, please check back soon. (Already have an account? Log in as always.)",
};

const Login = () => {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  // "Keep me logged in": on, like most apps; off on a shared computer.
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState("");
  // Logging in now also unlocks the encryption key (PBKDF2 takes a moment).
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { currentUser, sessionEnded, login } = useAuth();
  const location = useLocation();
  const googleNote = GOOGLE_NOTES[new URLSearchParams(location.search).get("google")];

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const { linkedGoogle } = await login(identifier, password, remember);
      if (linkedGoogle) toastManager.add({ type: "success", title: "Google is connected", description: "Next time, “Continue with Google” logs you in." });
    } catch (error) {
      setError(error.response?.data?.message ?? "Could not reach the server. Please try again.");
      setIsSubmitting(false);
    }
  };

  // Already logged in (or just logged in): go where the user wanted to go.
  if (currentUser) {
    return <Navigate to={location.state?.from ?? "/chat"} replace />;
  }

  return (
    <AuthCard
      title="Log in"
      description="Welcome back."
      footer={
        <>
          New here? <Link to="/register">Create an account</Link>
        </>
      }
    >
      <PageMeta title="Log in" />
      <GoogleButton remember={remember} />
      <form onSubmit={handleLogin} className="space-y-5">
        {googleNote && !error ? (
          <FormNote>
            {googleNote}
          </FormNote>
        ) : null}
        {sessionEnded && !error ? (
          <FormNote>
            Your session ended. Log in again to carry on where you were.
          </FormNote>
        ) : null}
        {error ? (
          <FormAlert>{error}</FormAlert>
        ) : null}

        <FormField id="identifier" label="Email or username">
          {(props) => (
            <input
              {...props}
              type="text"
              className="field"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
            />
          )}
        </FormField>

        <FormField id="login-password" label="Password">
          {(props) => (
            <PasswordInput
              {...props}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          )}
        </FormField>

        <SwitchRow label="Keep me logged in" hint="Turn it off on a shared computer." checked={remember} onChange={(e) => setRemember(e.target.checked)} />

        <SubmitButton loading={isSubmitting}>Log in</SubmitButton>
      </form>
    </AuthCard>
  );
};

export default Login;
