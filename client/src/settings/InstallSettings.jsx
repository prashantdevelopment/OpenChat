import { Button } from "@/components/ui/button";
import { INSTALL_TEXT, promptInstall, useInstallState } from "../lib/pwa.js";

const InstallSettings = () => {
  const state = useInstallState();
  return (
    <>
      <p className="mb-5 text-muted-foreground">OpenChat opens like any other app: from your home screen, in its own window. Nothing to download from a store.</p>
      {state === "prompt" ? (
        <Button size="lg" onClick={promptInstall}>
          Install OpenChat
        </Button>
      ) : (
        <p role="status" className="rounded-2xl bg-muted p-4">
          {INSTALL_TEXT[state]}
        </p>
      )}
    </>
  );
};

export default InstallSettings;
