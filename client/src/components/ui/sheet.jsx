import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { XIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

// A side sheet on Base UI's Dialog (focus trap, Esc, focus back to the opener,
// the page behind made inert): slides in from the right on wider screens and
// fills the screen on phones, where it slides in like a new page.

export const Sheet = DialogPrimitive.Root;

export function SheetPopup({ className, children, title, ...props }) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/45 transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none max-sm:hidden" />
      <DialogPrimitive.Popup
        data-slot="sheet-popup"
        className={cn(
          "fixed inset-y-0 right-0 z-50 flex w-full flex-col bg-background text-foreground outline-none sm:inset-y-3 sm:right-3 sm:w-105 sm:overflow-hidden sm:rounded-3xl sm:border sm:border-border sm:shadow-[0_12px_40px_-8px_var(--shadow-color)]",
          "transition-[translate,opacity] duration-250 ease-out data-ending-style:translate-x-8 data-ending-style:opacity-0 data-starting-style:translate-x-8 data-starting-style:opacity-0 motion-reduce:transition-none",
          className,
        )}
        {...props}
      >
        <header className="flex shrink-0 items-center gap-1 px-2 pt-[calc(env(safe-area-inset-top)+0.5rem)] pb-1 sm:pt-3">
          <DialogPrimitive.Close render={<Button variant="ghost" size="icon-xl" aria-label="Close" />}>
            <XIcon aria-hidden="true" />
          </DialogPrimitive.Close>
          <p className="font-heading text-lg font-bold">{title}</p>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-safe">{children}</div>
      </DialogPrimitive.Popup>
    </DialogPrimitive.Portal>
  );
}

export function SheetTitle({ className, ...props }) {
  return <DialogPrimitive.Title className={cn("font-heading text-2xl leading-tight", className)} {...props} />;
}
