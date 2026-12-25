import { useState } from "react";
import { DownloadIcon, ShareIcon, SquarePlusIcon } from "lucide-react";
import { INSTALL_TEXT, promptInstall, useInstallState } from "../lib/pwa.js";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogPanel, DialogPopup, DialogTitle } from "@/components/ui/dialog";

// "Install the app" on the landing page (step 82), so nobody has to look for
// it. Where the browser offers its install prompt (Chrome, Edge, Android) it
// opens that; on iPhone/iPad, and where there is no prompt (yet), it shows
// how to install by hand. Hidden once installed or opened as the app.
const InstallAppButton = ({ size, className }) => {
  const state = useInstallState();
  const [helpOpen, setHelpOpen] = useState(false);
  if (state === "standalone" || state === "installed") return null;

  const install = () => (state === "prompt" ? promptInstall() : setHelpOpen(true));

  return (
    <>
      <Button variant="outline" size={size} onClick={install} className={className}>
        <DownloadIcon aria-hidden="true" />
        Install the app
      </Button>

      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogPopup>
          <DialogHeader>
            <DialogTitle>Install OpenChat</DialogTitle>
            <DialogDescription>It opens like an app, in its own window, from your home screen. Nothing to download from a store.</DialogDescription>
          </DialogHeader>
          <DialogPanel>
            {state === "ios" ? (
              <ol className="space-y-3">
                <li className="flex items-center gap-3">
                  <ShareIcon aria-hidden="true" className="size-5 shrink-0 text-brand" />
                  <span>
                    In Safari, tap <strong className="font-semibold">Share</strong> (the square with an arrow).
                  </span>
                </li>
                <li className="flex items-center gap-3">
                  <SquarePlusIcon aria-hidden="true" className="size-5 shrink-0 text-brand" />
                  <span>
                    Choose <strong className="font-semibold">Add to Home Screen</strong>, then Add.
                  </span>
                </li>
              </ol>
            ) : (
              <p>{INSTALL_TEXT.unavailable}</p>
            )}
          </DialogPanel>
          <DialogFooter>
            <DialogClose render={<Button />}>Got it</DialogClose>
          </DialogFooter>
        </DialogPopup>
      </Dialog>
    </>
  );
};

export default InstallAppButton;
