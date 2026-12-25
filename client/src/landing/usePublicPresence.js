import { useEffect, useState } from "react";
import api from "../api/api.js";

const REFRESH_MS = 30_000;

// The public online counts ({ states, total }; null = fewer than 5), fetched
// again every 30 seconds while the tab is visible. null while loading,
// "error" if it failed.
export const usePublicPresence = () => {
  const [snapshot, setSnapshot] = useState(null);

  useEffect(() => {
    let controller;
    const load = () => {
      if (document.hidden) return;
      controller?.abort();
      controller = new AbortController();
      api
        .get("/presence/states", { signal: controller.signal })
        .then((response) => setSnapshot({ states: response.data.states, total: response.data.total }))
        .catch((error) => {
          if (error.name !== "CanceledError") setSnapshot((current) => current ?? "error");
        });
    };
    load();
    const timer = setInterval(load, REFRESH_MS);
    document.addEventListener("visibilitychange", load);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
      controller?.abort();
    };
  }, []);

  return snapshot;
};
