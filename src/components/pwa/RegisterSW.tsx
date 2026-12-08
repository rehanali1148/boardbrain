"use client";

import { useEffect } from "react";

/** Registers the offline service worker (public/sw.js) in production, so pages and questions open on patchy data. */
export default function RegisterSW() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      /* offline support is optional */
    });
  }, []);
  return null;
}
