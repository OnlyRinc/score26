"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { flushEvents, isStandalone, track } from "@/lib/alpha/track";
import { captureInstallPrompt } from "@/lib/alpha/install";

// Läuft unsichtbar auf jeder Seite: zählt App-Starts, merkt sich die besuchten Bereiche
// und schickt die Warteliste, sobald Internet da ist.
export function AlphaTracker() {
  const path = usePathname() || "/";

  useEffect(() => {
    captureInstallPrompt();
    try {
      if (!sessionStorage.getItem("score26.opened")) {
        sessionStorage.setItem("score26.opened", "1");
        track("app_open", { installed: isStandalone() });
      }
    } catch { /* egal */ }
    const online = () => void flushEvents();
    const hidden = () => { if (document.visibilityState === "hidden") void flushEvents(); };
    window.addEventListener("online", online);
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("appinstalled", () => track("app_installed"));
    void flushEvents();
    return () => {
      window.removeEventListener("online", online);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, []);

  // Welche Bereiche werden besucht? Nur der Bereich (z. B. "training"), keine IDs.
  useEffect(() => {
    const area = path.split("/").filter(Boolean)[0] || "start";
    track("view", { area });
  }, [path]);

  return null;
}
