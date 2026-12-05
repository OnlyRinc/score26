"use client";
// Android/Chrome bietet ein eigenes "App installieren"-Fenster an. Das Ereignis kommt einmal
// beim Laden; wir heben es auf, damit der Knopf auf der Anleitungsseite es später öffnen kann.
// iPhone/iPad können das nicht: dort geht es nur über Teilen → "Zum Home-Bildschirm".
import { useEffect, useState } from "react";

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let deferred: InstallPromptEvent | null = null;
const listeners = new Set<(v: boolean) => void>();
let captured = false;

export function captureInstallPrompt() {
  if (captured || typeof window === "undefined") return;
  captured = true;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as InstallPromptEvent;
    listeners.forEach((l) => l(true));
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    listeners.forEach((l) => l(false));
  });
}

/** true, wenn der Browser ein direktes Installieren anbietet (Android/Chrome, Edge) */
export function useCanPromptInstall(): boolean {
  const [can, setCan] = useState(false);
  useEffect(() => {
    setCan(!!deferred);
    listeners.add(setCan);
    return () => { listeners.delete(setCan); };
  }, []);
  return can;
}

/** Öffnet das Installieren-Fenster. Gibt true zurück, wenn installiert wurde. */
export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false;
  const e = deferred;
  await e.prompt();
  const { outcome } = await e.userChoice;
  deferred = null;
  listeners.forEach((l) => l(false));
  return outcome === "accepted";
}
