"use client";
// Anmeldung per E-Mail-Code (Login Schritt 1).
// Supabase schickt eine E-Mail mit Link (und mit eigenem E-Mail-Versand zusätzlich einen Code).
// Tippt man auf den Link oder gibt den Code ein, ist man angemeldet.
// Die Sitzung bleibt im Browser gespeichert (Schlüssel "score26-auth").
import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "./supabase";

export interface Profile {
  id: string;
  display_name: string;
  player_id: string | null;
  avatar: string | null;
  darts_model: string | null;
  darts_weight: number | null;
}
export type ProfileFields = Partial<Omit<Profile, "id">>;
export interface AuthState { ready: boolean; user: User | null; available: boolean; recovery: boolean }

/** Aktueller Anmeldestatus, aktualisiert sich bei An- und Abmeldung */
export function useAuth(): AuthState {
  const [state, setState] = useState<AuthState>({ ready: false, user: null, available: true, recovery: false });
  useEffect(() => {
    const sb = supabase();
    if (!sb) { setState({ ready: true, user: null, available: false, recovery: false }); return; }
    let alive = true;
    sb.auth.getSession().then(({ data }) => { if (alive) setState((x) => ({ ...x, ready: true, user: data.session?.user ?? null, available: true })); });
    const { data } = sb.auth.onAuthStateChange((e, session) => {
      // PASSWORD_RECOVERY: Link aus „Passwort vergessen“ geöffnet, jetzt neues Passwort setzen
      if (alive) setState((x) => ({ ready: true, user: session?.user ?? null, available: true, recovery: e === "PASSWORD_RECOVERY" ? true : e === "SIGNED_OUT" ? false : x.recovery }));
    });
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, []);
  return state;
}

/** Übersetzt Fehlermeldungen von Supabase in einfache Sätze */
export function friendlyError(msg: string | undefined): string {
  const m = (msg || "").toLowerCase();
  if (!m) return "Etwas ist schiefgelaufen. Bitte versuche es nochmal.";
  if (m.includes("invalid login credentials")) return "E-Mail oder Passwort stimmt nicht.";
  if (m.includes("already registered") || m.includes("already exists")) return "Für diese E-Mail gibt es schon ein Konto. Melde dich einfach an.";
  if (m.includes("not confirmed")) return "Bitte bestätige zuerst deine E-Mail-Adresse mit dem Link, den wir dir geschickt haben.";
  if (m.includes("password") && (m.includes("least") || m.includes("short") || m.includes("weak"))) return "Das Passwort ist zu kurz oder zu einfach. Nimm mindestens 8 Zeichen.";
  if (m.includes("same") && m.includes("password")) return "Das neue Passwort muss sich vom alten unterscheiden.";
  if (m.includes("rate") || m.includes("seconds") || m.includes("too many")) return "Zu viele Versuche. Bitte warte kurz und versuche es dann nochmal.";
  if (m.includes("expired") || m.includes("invalid") || m.includes("token")) return "Der Code stimmt nicht oder ist abgelaufen. Lass dir einen neuen schicken.";
  if (m.includes("email")) return "Diese E-Mail-Adresse sieht nicht richtig aus.";
  if (m.includes("fetch") || m.includes("network")) return "Keine Verbindung. Bist du online?";
  return "Etwas ist schiefgelaufen. Bitte versuche es nochmal.";
}

export const MIN_PASSWORD = 8;
const back = () => `${window.location.origin}/account/`;

/** Anmelden mit E-Mail und Passwort */
export async function signInPassword(email: string, password: string): Promise<string | null> {
  const sb = supabase();
  if (!sb) return "Anmeldung ist gerade nicht verfügbar.";
  const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
  return error ? friendlyError(error.message) : null;
}

/** Neues Konto mit Passwort. needsConfirm = Supabase schickt erst eine Bestätigungs-E-Mail. */
export async function signUpPassword(email: string, password: string): Promise<{ error: string | null; needsConfirm: boolean }> {
  const sb = supabase();
  if (!sb) return { error: "Anmeldung ist gerade nicht verfügbar.", needsConfirm: false };
  const { data, error } = await sb.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: back() } });
  if (error) return { error: friendlyError(error.message), needsConfirm: false };
  // Supabase verrät aus Sicherheitsgründen nicht, ob es die E-Mail schon gibt: dann sind keine Identitäten dabei
  if (data.user && data.user.identities && data.user.identities.length === 0) return { error: friendlyError("already registered"), needsConfirm: false };
  return { error: null, needsConfirm: !data.session };
}

/** „Passwort vergessen“: schickt einen Link zum Zurücksetzen */
export async function sendPasswordReset(email: string): Promise<string | null> {
  const sb = supabase();
  if (!sb) return "Anmeldung ist gerade nicht verfügbar.";
  const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: back() });
  return error ? friendlyError(error.message) : null;
}

/** Passwort festlegen oder ändern (angemeldet) */
export async function setPassword(password: string): Promise<string | null> {
  const sb = supabase();
  if (!sb) return "Anmeldung ist gerade nicht verfügbar.";
  const { error } = await sb.auth.updateUser({ password });
  return error ? friendlyError(error.message) : null;
}

export function validEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/** Schickt einen Anmeldecode an die E-Mail-Adresse (legt das Konto beim ersten Mal an) */
export async function sendCode(email: string): Promise<string | null> {
  const sb = supabase();
  if (!sb) return "Anmeldung ist gerade nicht verfügbar.";
  const { error } = await sb.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true, emailRedirectTo: back() } });
  return error ? friendlyError(error.message) : null;
}

/** Prüft den Code aus der E-Mail */
export async function verifyCode(email: string, code: string): Promise<string | null> {
  const sb = supabase();
  if (!sb) return "Anmeldung ist gerade nicht verfügbar.";
  const { error } = await sb.auth.verifyOtp({ email: email.trim(), token: code.replace(/\s/g, ""), type: "email" });
  return error ? friendlyError(error.message) : null;
}

export async function signOut(): Promise<void> {
  await supabase()?.auth.signOut();
}

export async function loadProfile(userId: string): Promise<Profile | null> {
  const sb = supabase();
  if (!sb) return null;
  const { data } = await sb.from("profiles").select("id, display_name, player_id, avatar, darts_model, darts_weight").eq("id", userId).maybeSingle();
  return (data as Profile | null) ?? null;
}

export async function saveProfile(userId: string, p: ProfileFields): Promise<string | null> {
  const sb = supabase();
  if (!sb) return "Anmeldung ist gerade nicht verfügbar.";
  const { error } = await sb.from("profiles").upsert({ id: userId, ...p, updated_at: new Date().toISOString() });
  return error ? "Speichern hat nicht geklappt. Bitte versuche es nochmal." : null;
}

// ---------- Profilbild klein anzeigen (Startseite) ----------
const AVATAR_KEY = "score26.avatar";
const avatarListeners = new Set<(v: string | null) => void>();

/** Merkt sich das Profilbild auf dem Gerät, damit es sofort ohne Laden angezeigt wird */
export function cacheAvatar(v: string | null) {
  try { if (v) localStorage.setItem(AVATAR_KEY, v); else localStorage.removeItem(AVATAR_KEY); } catch { /* egal */ }
  avatarListeners.forEach((f) => f(v));
}

/** Profilbild der angemeldeten Person, oder null (nicht angemeldet / kein Bild) */
export function useMyAvatar(): string | null {
  const auth = useAuth();
  const [avatar, setAvatar] = useState<string | null>(null);
  useEffect(() => {
    try { setAvatar(localStorage.getItem(AVATAR_KEY)); } catch { /* egal */ }
    avatarListeners.add(setAvatar);
    return () => { avatarListeners.delete(setAvatar); };
  }, []);
  const userId = auth.user?.id;
  useEffect(() => {
    if (!auth.ready) return;
    if (!userId) { if (auth.available) cacheAvatar(null); return; }
    loadProfile(userId).then((p) => { if (p) cacheAvatar(p.avatar ?? null); });
  }, [auth.ready, auth.available, userId]);
  return userId ? avatar : null;
}
