import { KeyRoundIcon } from "lucide-react";

// The password is also the key to the messages: said before it is chosen.
const PasswordWarning = ({ title, children }) => (
  <div className="flex gap-3 rounded-2xl bg-muted p-4 text-sm">
    <KeyRoundIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-brand" />
    <p>
      <strong className="font-semibold">{title}</strong> {children}
    </p>
  </div>
);

export default PasswordWarning;
