import { Mark, Wordmark } from "./Brand.jsx";
import { Button } from "@/components/ui/button";

// Frame for the pages outside the chat (login, register, unlock, 404). Wide
// screens: two panels like the app's, OpenChat on the left, the form on the
// right. Phones and tablets: just the form, under the logo.
const AuthCard = ({ title, description, children, footer }) => (
  <div className="grid min-h-dvh bg-background lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-3 lg:bg-desk lg:p-3">
    <div className="sticky top-3 hidden h-[calc(100dvh-1.5rem)] flex-col justify-between overflow-hidden rounded-3xl bg-bubble-own p-10 text-bubble-own-foreground lg:flex">
      <span aria-hidden="true" className="kolam-lines [--canvas-line:rgb(255_255_255/0.09)]" />
      <Wordmark className="relative text-3xl" />
      <Mark drawn className="relative mx-auto h-[38dvh] w-auto" />
      <p className="relative max-w-sm font-heading text-3xl leading-tight font-extrabold text-balance">Only the people in the chat can read it.</p>
    </div>

    <main id="main" className="px-5 pt-[calc(env(safe-area-inset-top)+1.25rem)] pb-10 lg:flex lg:flex-col lg:justify-center lg:rounded-3xl lg:bg-background lg:py-16">
      <div className="mx-auto w-full max-w-md">
        <Wordmark className="mb-10 text-2xl text-brand lg:hidden" />
        <h1 className="text-3xl leading-tight font-extrabold">{title}</h1>
        {description ? <p className="mt-2 text-muted-foreground">{description}</p> : null}
        <div className="mt-7">{children}</div>
        {footer ? <div className="mt-7 text-muted-foreground">{footer}</div> : null}
      </div>
    </main>
  </div>
);

// The form's main button, over the full width.
export const SubmitButton = ({ children, loading }) => (
  <Button type="submit" size="lg" loading={loading} className="w-full">
    {children}
  </Button>
);

// "or" between two ways to go on.
export const Or = ({ children = "or" }) => (
  <p className="my-6 flex items-center gap-4 text-sm text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">{children}</p>
);

export default AuthCard;
