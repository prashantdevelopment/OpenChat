import api from "../api/api.js";
import { toastManager } from "@/components/ui/toast";

// Pin a chat to the top of my list, or move it to Archived. Only my own list
// changes; the server tells all my tabs ("chatFlagsChanged").
const save = async (chatId, flag, on) => {
  try {
    await api.put(`/conversations/${chatId}/${flag}`, { on });
    return true;
  } catch (error) {
    toastManager.add({
      type: "error",
      title: flag === "pin" ? "Couldn't pin the chat" : "Couldn't archive the chat",
      description: error.response?.data?.message ?? "Check your connection and try again.",
    });
    return false;
  }
};

export const setPinned = (chatId, on) => save(chatId, "pin", on);
export const setArchived = async (chatId, on, name) => {
  if (!(await save(chatId, "archive", on)) || !on) return;
  toastManager.add({ title: `${name} archived`, actionProps: { children: "Undo", onClick: () => save(chatId, "archive", false) } });
};
