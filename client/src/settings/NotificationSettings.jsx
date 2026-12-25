import { useEffect, useState } from "react";
import { SwitchRow } from "../components/InfoParts.jsx";
import { getNotificationPrefs, setNotificationPrefs } from "../lib/notifications.js";
import { currentSubscription, getPushConfig, needsHomeScreen, pushSupported, sendTestPush, subscribeToPush, unsubscribeFromPush } from "../lib/push.js";
import AccountSwitch from "./AccountSwitch.jsx";
import { Button } from "@/components/ui/button";

// Notifications while OpenChat is closed (Web Push), for this browser. Shown
// only if the server has it set up.
const ClosedNotifications = () => {
  const supported = pushSupported();
  const homeScreenFirst = supported && needsHomeScreen();
  const [config, setConfig] = useState(null); // null while asking
  const [isOn, setIsOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!supported) return;
    let ignore = false;
    Promise.all([getPushConfig(), currentSubscription()])
      .then(([pushConfig, subscription]) => {
        if (ignore) return;
        setConfig(pushConfig);
        setIsOn(Boolean(subscription));
      })
      .catch(() => !ignore && setConfig({ enabled: false }));
    return () => {
      ignore = true;
    };
  }, [supported]);

  if (!supported) {
    return <p className="py-2 text-sm text-muted-foreground">This browser can&apos;t notify you while OpenChat is closed.</p>;
  }
  if (!config?.enabled) return null;

  const toggle = async () => {
    setBusy(true);
    setNote("");
    try {
      if (isOn) {
        await unsubscribeFromPush();
        setIsOn(false);
      } else {
        const permission = await subscribeToPush(config.publicKey);
        setIsOn(permission === "granted");
        if (permission === "denied") setNote("Notifications are blocked for this site. Allow them in your browser's site settings, then try again.");
      }
    } catch (error) {
      console.error("Push subscription failed:", error);
      setNote("Couldn't turn it on in this browser. Try again, or use another browser.");
    } finally {
      setBusy(false);
    }
  };

  const test = async () => {
    setBusy(true);
    try {
      const sent = await sendTestPush();
      setNote(sent > 0 ? "Sent. It should appear in a moment, also with OpenChat closed." : "Nothing was sent: turn it off and on again.");
    } catch (error) {
      setNote(error.response?.data?.message ?? "Couldn't send a test. Check your connection.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <SwitchRow
        label="When OpenChat is closed"
        hint={
          homeScreenFirst
            ? "On iPhone and iPad: first add OpenChat to your Home Screen (Share, then Add to Home Screen), then turn this on from there."
            : "New messages and calls on this device. They never contain what was written."
        }
        checked={isOn}
        disabled={busy || homeScreenFirst}
        onChange={toggle}
      />
      {isOn ? (
        <>
          <AccountSwitch setting="pushShowSender" label="Show who it's from" hint={'Off: they only say "New message". Applies to all your devices.'} />
          <Button variant="secondary" loading={busy} onClick={test} className="my-2">
            Send a test notification
          </Button>
        </>
      ) : null}
      {note ? (
        <p role="status" className="py-2 text-sm text-muted-foreground">
          {note}
        </p>
      ) : null}
    </>
  );
};

const NotificationSettings = () => {
  const isSupported = "Notification" in window;
  const [prefs, setPrefs] = useState(getNotificationPrefs);
  const [permission, setPermission] = useState(isSupported ? Notification.permission : "unsupported");
  const isOn = prefs.enabled && permission === "granted";

  const save = (changes) => {
    setNotificationPrefs(changes);
    setPrefs((current) => ({ ...current, ...changes }));
  };

  // The browser asks for permission only now, after the user chose this
  // (never on page load).
  const handleToggle = async (e) => {
    if (!e.target.checked) {
      save({ enabled: false });
      return;
    }
    const result = permission === "granted" ? "granted" : await Notification.requestPermission();
    setPermission(result);
    save({ enabled: result === "granted" });
  };

  return (
    <>
      <SwitchRow label="Sound" hint="A soft chime for a new message in another chat." checked={prefs.sound} onChange={(e) => save({ sound: e.target.checked })} />
      <SwitchRow
        label="Show message text"
        hint={'Turn this off if others can see your screen: alerts then only say "New message".'}
        checked={prefs.preview}
        onChange={(e) => save({ preview: e.target.checked })}
      />
      {isSupported ? (
        <SwitchRow
          label="When OpenChat is in the background"
          hint={permission === "denied" ? "Blocked for this site. Allow notifications in your browser's site settings, then reload." : "While it is open in another tab or window."}
          checked={isOn}
          disabled={permission === "denied"}
          onChange={handleToggle}
        />
      ) : (
        <p className="py-2 text-sm text-muted-foreground">This browser can&apos;t show notifications while OpenChat is in the background.</p>
      )}
      <ClosedNotifications />
    </>
  );
};

export default NotificationSettings;
