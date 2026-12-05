"use client";
// Alpha-Statistik: merkt sich, welche Bereiche genutzt werden (z. B. "Training gestartet"),
// damit Felix sieht, ob Tester dabeibleiben. Es werden keine Würfe, Namen oder Orte gesendet.
// Ohne Internet landen die Ereignisse in einer kleinen Warteliste und werden später geschickt.
import { supabase } from "@/lib/cloud/supabase";

export const APP_VERSION = "0.2.0-alpha";

const DEVICE_KEY = "score26.device";
const QUEUE_KEY = "score26.events";
const MAX_QUEUE = 300;

export type Platform = "ios" | "android" | "desktop";

interface QueuedEvent {
  created_at: string;
  device_id: string;
  name: string;
  props: Record<string, string | number | boolean>;
  platform: Platform;
  standalone: boolean;
  app_version: string;
}

function isBrowser() {
  return typeof window !== "undefined";
}

/** Zufällige Geräte-Nummer, bleibt auf dem Gerät gespeichert */
export function deviceId(): string {
  try {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = (crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`).replace(/-/g, "");
      localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    return "unknown-device";
  }
}

export function platform(): Platform {
  if (!isBrowser()) return "desktop";
  const ua = navigator.userAgent;
  // iPads melden sich seit iPadOS 13 als Mac, haben aber einen Touchscreen
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  if (/Android/.test(ua)) return "android";
  return "desktop";
}

/** Läuft die App vom Home-Bildschirm (oder als echte App) statt im Browser? */
export function isStandalone(): boolean {
  if (!isBrowser()) return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  const w = window as Window & { Capacitor?: { isNativePlatform?: () => boolean } };
  return !!nav.standalone || /Score26App/.test(navigator.userAgent) || window.matchMedia?.("(display-mode: standalone)").matches || !!w.Capacitor?.isNativePlatform?.();
}

function readQueue(): QueuedEvent[] {
  try { return JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]"); } catch { return []; }
}
function writeQueue(q: QueuedEvent[]) {
  try { localStorage.setItem(QUEUE_KEY, JSON.stringify(q.slice(-MAX_QUEUE))); } catch { /* Speicher voll: egal */ }
}

let flushing = false;
let timer: ReturnType<typeof setTimeout> | null = null;

/** Schickt die Warteliste an Supabase */
export async function flushEvents(): Promise<void> {
  if (!isBrowser() || flushing) return;
  const sb = supabase();
  if (!sb || !navigator.onLine) return;
  const q = readQueue();
  if (!q.length) return;
  flushing = true;
  try {
    const { data } = await sb.auth.getSession();
    const userId = data.session?.user?.id ?? null;
    const batch = q.slice(0, 100);
    const { error } = await sb.from("app_events").insert(batch.map((e) => ({ ...e, user_id: userId })));
    if (!error) {
      // Nur die gesendeten entfernen (es könnten inzwischen neue dazugekommen sein)
      writeQueue(readQueue().slice(batch.length));
      if (q.length > batch.length) schedule(1000);
    }
  } catch {
    /* später nochmal */
  } finally {
    flushing = false;
  }
}

function schedule(ms = 3000) {
  if (timer) return;
  timer = setTimeout(() => { timer = null; void flushEvents(); }, ms);
}

/** Ein Ereignis merken, z. B. track("training_start", { mode: "atc" }) */
export function track(name: string, props: Record<string, string | number | boolean> = {}): void {
  if (!isBrowser()) return;
  try {
    const q = readQueue();
    q.push({
      created_at: new Date().toISOString(),
      device_id: deviceId(),
      name,
      props,
      platform: platform(),
      standalone: isStandalone(),
      app_version: APP_VERSION,
    });
    writeQueue(q);
    schedule();
  } catch {
    /* Statistik darf die App nie stören */
  }
}

export interface FeedbackInput {
  mood: number | null;
  kind: "idee" | "fehler" | "lob" | "sonstiges";
  message: string;
  contact: string;
  page: string;
}

/** Feedback direkt senden. Gibt eine Fehlermeldung zurück oder null. */
export async function sendFeedback(f: FeedbackInput): Promise<string | null> {
  const sb = supabase();
  if (!sb) return "Senden ist gerade nicht möglich.";
  if (!navigator.onLine) return "Du bist offline. Bitte versuche es nochmal, wenn du Internet hast.";
  try {
    const { data } = await sb.auth.getSession();
    const { error } = await sb.from("feedback").insert({
      device_id: deviceId(),
      user_id: data.session?.user?.id ?? null,
      mood: f.mood,
      kind: f.kind,
      message: f.message.trim().slice(0, 4000),
      contact: f.contact.trim().slice(0, 200) || null,
      page: f.page.slice(0, 200),
      platform: platform(),
      standalone: isStandalone(),
      app_version: APP_VERSION,
    });
    return error ? "Senden hat nicht geklappt. Bitte versuche es gleich nochmal." : null;
  } catch {
    return "Senden hat nicht geklappt. Bitte versuche es gleich nochmal.";
  }
}
