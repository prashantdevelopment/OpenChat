import { useState } from "react";
import api from "../api/api.js";
import { useAuth } from "../auth/AuthContext.js";
import FormAlert from "../components/FormAlert.jsx";
import { SwitchRow } from "../components/InfoParts.jsx";

// An on/off setting of the account, saved as soon as it is switched (no Save
// button). The switch moves at once and moves back if saving fails.
const AccountSwitch = ({ setting, label, hint }) => {
  const { currentUser, updateCurrentUser } = useAuth();
  const [isOn, setIsOn] = useState(currentUser[setting] !== false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  const handleChange = async (e) => {
    const value = e.target.checked;
    setIsOn(value);
    setIsSaving(true);
    setError("");
    try {
      await api.patch("/users/me", { [setting]: value });
      updateCurrentUser({ [setting]: value });
    } catch (err) {
      setIsOn(!value);
      setError(err.response?.data?.message ?? "Could not save. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <SwitchRow label={label} hint={hint} checked={isOn} disabled={isSaving} onChange={handleChange} />
      {error ? <FormAlert>{error}</FormAlert> : null}
    </>
  );
};

export default AccountSwitch;
