import { useRef } from "react";

// For a sheet with actions that lead elsewhere (call, search in the chat):
// close it first, then do it, so the sheet's focus handling is over by then.
//   const { closeThen, runAfterClose } = useCloseThen(onOpenChange);
//   <Sheet onOpenChangeComplete={runAfterClose}> … onClick={closeThen(onSearch)}
export const useCloseThen = (onOpenChange) => {
  const next = useRef(null);
  return {
    closeThen: (action) => () => {
      next.current = action;
      onOpenChange(false);
    },
    runAfterClose: (isOpen) => {
      if (isOpen) return;
      const action = next.current;
      next.current = null;
      // After the sheet has given the focus back to what opened it, so the
      // action can put it elsewhere (the search field).
      if (action) setTimeout(action);
    },
  };
};
