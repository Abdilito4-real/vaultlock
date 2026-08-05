"use client";

import { useEffect } from "react";

// Registers the PWA service worker. A standalone component (rather than
// inline in layout.tsx) so it stays a client-only side effect with no
// render output.
export default function ServiceWorkerRegister() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Offline support / push just won't be available — not fatal.
      });
    }
  }, []);

  return null;
}
