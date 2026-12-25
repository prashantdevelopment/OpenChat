import { CircleCheckIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

// The save button of a settings form, with "Saved" beside it. role="status":
// screen readers announce it politely.
export const SavedStatus = ({ children }) => (
  <p role="status" className="flex items-center gap-1.5 text-sm font-medium text-success-foreground">
    {children ? <CircleCheckIcon aria-hidden="true" className="size-4.5 shrink-0" /> : null}
    {children}
  </p>
);

export const SaveBar = ({ label, saving, disabled, saved }) => (
  <div className="flex flex-wrap items-center gap-3">
    <Button type="submit" size="lg" className="max-sm:w-full" loading={saving} disabled={disabled}>
      {label}
    </Button>
    <SavedStatus>{saved}</SavedStatus>
  </div>
);
