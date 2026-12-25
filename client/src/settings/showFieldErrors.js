import { flushSync } from "react-dom";

// Renders the messages now, then moves focus to the first field that has one,
// so a screen reader reads that field with its error.
export const showFieldErrors = (setFieldErrors, errors, order) => {
  flushSync(() => setFieldErrors(errors));
  const first = order.find((field) => errors[field]);
  if (first) document.getElementById(first)?.focus();
};
