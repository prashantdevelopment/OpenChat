import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogPanel, DialogPopup, DialogTitle } from "@/components/ui/dialog";

// "Block Riya?": says what will happen, then Cancel or the action. children:
// more to read before deciding.
const ConfirmDialog = ({ open, onOpenChange, title, description, children, action, destructive = false, busy, onConfirm }) => (
  <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogPopup showCloseButton={false} className="sm:max-w-sm">
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      {children ? <DialogPanel>{children}</DialogPanel> : null}
      <DialogFooter>
        <DialogClose render={<Button variant="secondary" />}>Cancel</DialogClose>
        <Button variant={destructive ? "destructive" : "default"} loading={busy} onClick={onConfirm}>
          {action}
        </Button>
      </DialogFooter>
    </DialogPopup>
  </Dialog>
);

export default ConfirmDialog;
