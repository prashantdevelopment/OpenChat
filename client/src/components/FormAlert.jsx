import { CircleAlertIcon } from "lucide-react";

// What went wrong, for a whole form or list (one field's error: FormField).
const FormAlert = ({ children }) => (
  <p role="alert" className="flex items-start gap-2 rounded-xl bg-destructive/8 px-3.5 py-2.5 text-sm text-destructive-foreground">
    <CircleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
    {children}
  </p>
);

// Something to know before filling in the form.
export const FormNote = ({ children }) => (
  <div role="status" className="rounded-xl bg-muted px-3.5 py-2.5 text-sm">
    {children}
  </div>
);

export default FormAlert;
