import { useState } from "react";
import { useNavigate } from "react-router";
import api from "../api/api.js";
import { displayName } from "../lib/people.js";
import { toastManager } from "@/components/ui/toast";

// Opens (or starts) a chat with someone and goes there. openingId: the person
// whose chat is being opened.
export const useStartChat = () => {
  const navigate = useNavigate();
  const [openingId, setOpeningId] = useState(null);
  const startChat = async (user) => {
    setOpeningId(user._id);
    try {
      const res = await api.post("/conversations", { otherUserId: user._id });
      navigate(`/chat/${res.data.conversation._id}`);
    } catch (error) {
      setOpeningId(null);
      toastManager.add({ type: "error", title: `Couldn't open the chat with ${displayName(user)}`, description: error.response?.data?.message ?? "Check your connection and try again." });
    }
  };
  return { startChat, openingId };
};
