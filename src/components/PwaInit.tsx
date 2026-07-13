"use client";

import { useEffect, useState } from "react";

export default function PwaInit() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    // Register service worker — production only. In dev the shell cache serves
    // stale chunks against the live server (hydration mismatches that survive
    // dev-server restarts), so the worker must stay out of the loop entirely.
    if ("serviceWorker" in navigator) {
      if (process.env.NODE_ENV === "production") {
        navigator.serviceWorker
          .register("/sw.js", { updateViaCache: "none" })
          .then((registration) => registration.update())
          .catch(() => {
            // SW registration failed — app still works, just no offline support
          });
      } else {
        // Clean up any worker a previous dev/prod visit left on localhost.
        navigator.serviceWorker.getRegistrations().then((regs) => {
          regs.forEach((r) => r.unregister());
        });
      }
    }

    // Offline detection
    const frame = requestAnimationFrame(() => setOffline(!navigator.onLine));
    const handleOffline = () => setOffline(true);
    const handleOnline = () => setOffline(false);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, []);

  if (!offline) return null;

  return (
    <div
      role="status"
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        zIndex: 100,
        background: "var(--ff-ocean-50)",
        borderBottom: "0.5px solid var(--ff-ocean-100)",
        padding: "10px 20px",
        fontFamily: "var(--ff-font-body)",
        fontSize: "12px",
        color: "var(--ff-ink-muted)",
        textAlign: "center",
      }}
    >
      You are offline. Your sessions are saved locally.
    </div>
  );
}
