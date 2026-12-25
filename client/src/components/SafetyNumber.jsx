import { useSafetyNumber } from "../hooks/useSafetyNumber.js";
import { SafetyDigits } from "./InfoParts.jsx";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogPanel, DialogPopup, DialogTitle } from "@/components/ui/dialog";

// The safety number dialog, to be compared with the other person (see
// crypto/safetyNumber.js). Opened from the chat header's menu.
const SafetyNumber = ({ myPublicKey, peerPublicKey, peerName, open, onOpenChange }) => {
  const number = useSafetyNumber(myPublicKey, peerPublicKey);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup>
        <DialogHeader>
          <DialogTitle>Safety number with {peerName}</DialogTitle>
          <DialogDescription>
            Compare it with {peerName} in person or on a call. The same on both screens means nobody is reading along.
          </DialogDescription>
        </DialogHeader>
        <DialogPanel>
          <SafetyDigits number={number} />
          <p className="mt-3 text-sm text-muted-foreground">If the numbers are different, don&apos;t share anything private in this chat.</p>
        </DialogPanel>
        <DialogFooter>
          <DialogClose render={<Button />}>Done</DialogClose>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
};

export default SafetyNumber;
