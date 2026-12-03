"use client";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_URL, liveEnabled } from "../live/config";

// Ein gemeinsamer Zugang zu Supabase für Live-Ansicht und Konto.
// Die Anmeldung wird im Browser gespeichert, damit man am Gerät angemeldet bleibt.
let client: SupabaseClient | null = null;
export function supabase(): SupabaseClient | null {
  if (!liveEnabled() || typeof window === "undefined") return null;
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "implicit", storageKey: "score26-auth" },
    });
  }
  return client;
}
