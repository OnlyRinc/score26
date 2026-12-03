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
export interface AuthState { ready: boolean; user: User | null; available: boolean }

/** Aktueller Anmeldestatus, aktualisiert sich bei An- und Abmeldung */
export function useAuth(): AuthState {
  const [state, setState] = useState<AuthState>({ ready: false, user: null, available: true });
  useEffect(() => {
    const sb = supabase();
    if (!sb) { setState({ ready: true, user: null, available: false }); return; }
    let alive = true;
    sb.auth.getSession().then(({ data }) => { if (alive) setState({ ready: true, user: data.session?.user ?? null, available: true }); });
    const { data } = sb.auth.onAuthStateChange((_e, session) => {
      if (alive) setState({ ready: true, user: session?.user ?? null, available: true });
    });
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, []);
  return state;
}

/** Übersetzt Fehlermeldungen von Supabase in einfache Sätze */
export function friendlyError(msg: string | undefined): string {
  const m = (msg || "").toLowerCase();
  if (!m) return "Etwas ist schiefgelaufen. Bitte versuche es nochmal.";
  if (m.includes("rate") || m.includes("seconds") || m.includes("too many")) return "Zu viele Versuche. Bitte warte kurz und versuche es dann nochmal.";
  if (m.includes("expired") || m.includes("invalid") || m.includes("token")) return "Der Code stimmt nicht oder ist abgelaufen. Lass dir einen neuen schicken.";
  if (m.includes("email")) return "Diese E-Mail-Adresse sieht nicht richtig aus.";
  if (m.includes("fetch") || m.includes("network")) return "Keine Verbindung. Bist du online?";
  return "Etwas ist schiefgelaufen. Bitte versuche es nochmal.";
}

export function validEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/** Schickt einen Anmeldecode an die E-Mail-Adresse (legt das Konto beim ersten Mal an) */
export async function sendCode(email: string): Promise<string | null> {
  const sb = supabase();
  if (!sb) return "Anmeldung ist gerade nicht verfügbar.";
  const { error } = await sb.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true, emailRedirectTo: `${window.location.origin}/account/` } });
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
