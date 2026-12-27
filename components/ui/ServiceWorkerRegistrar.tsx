"use client";

import { useEffect } from "react";

/** Registers the Plannora PWA service worker without inline scripts in RootLayout. */
export default function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  return null;
}
