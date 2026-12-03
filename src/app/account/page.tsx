"use client";
import { useEffect, useState } from "react";
import { Button, Card, Field, Loading, Page, PageHeader, cx, inputCls } from "@/components/ui";
import { loadProfile, saveProfile, sendCode, signOut, useAuth, validEmail, verifyCode, type Profile } from "@/lib/cloud/auth";
import { useHydrated, useStore } from "@/lib/store/store";
import { displayName } from "@/lib/store/tournamentHelpers";

export default function AccountPage() {
  const hydrated = useHydrated();
  const auth = useAuth();
  if (!hydrated || !auth.ready) return <Loading />;
  return (
    <Page>
      <PageHeader title="Mein Konto" back="/" />
      {!auth.available ? (
        <Card><p className="text-muted">Die Anmeldung ist gerade nicht verfügbar.</p></Card>
      ) : auth.user ? (
        <SignedIn userId={auth.user.id} email={auth.user.email ?? ""} />
      ) : (
        <SignIn />
      )}
    </Page>
  );
}

function SignIn() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Abgelaufener oder schon benutzter Link aus der E-Mail
  useEffect(() => {
    const h = new URLSearchParams(window.location.hash.slice(1));
    if (h.get("error")) {
      setError("Der Link in der E-Mail ist abgelaufen oder wurde schon benutzt. Lass dir eine neue E-Mail schicken.");
      history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  const send = async () => {
    if (!validEmail(email)) { setError("Diese E-Mail-Adresse sieht nicht richtig aus."); return; }
    setBusy(true); setError("");
    const err = await sendCode(email);
    setBusy(false);
    if (err) setError(err); else { setStep("code"); setCode(""); }
  };
  const verify = async () => {
    setBusy(true); setError("");
    const err = await verifyCode(email, code);
    setBusy(false);
    if (err) setError(err);
  };

  return (
    <div className="mx-auto max-w-md space-y-4">
      <Card>
        <h2 className="font-display text-2xl uppercase">Anmelden</h2>
        <p className="mt-1 text-muted">
          Mit einem Konto sind deine Spiele, Trainings und Statistiken später auf allen Geräten da. Ein Passwort brauchst du nicht: Wir schicken dir eine E-Mail zum Anmelden.
        </p>
        {step === "email" ? (
          <form className="mt-4 space-y-3" onSubmit={(e) => { e.preventDefault(); send(); }}>
            <Field label="E-Mail-Adresse">
              <input className={inputCls} type="email" inputMode="email" autoComplete="email" placeholder="name@beispiel.de" value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            <Button type="submit" variant="primary" className="w-full" disabled={busy || !email.trim()}>{busy ? "Wird gesendet …" : "E-Mail schicken"}</Button>
          </form>
        ) : (
          <form className="mt-4 space-y-3" onSubmit={(e) => { e.preventDefault(); verify(); }}>
            <p className="text-sm">Wir haben eine E-Mail an <span className="font-semibold text-pink">{email.trim()}</span> geschickt. Tippe auf den Link darin, oder gib den Code ein, falls einer drinsteht. Schau auch im Spam-Ordner nach.</p>
            <Field label="Code aus der E-Mail (falls vorhanden)">
              <input
                className={cx(inputCls, "text-center font-display text-3xl tracking-[0.4em] tabular")}
                inputMode="numeric" autoComplete="one-time-code" maxLength={10} placeholder="––––––"
                value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              />
            </Field>
            <Button type="submit" variant="primary" className="w-full" disabled={busy || code.length < 6}>{busy ? "Wird geprüft …" : "Anmelden"}</Button>
            <div className="flex justify-between text-sm">
              <button type="button" className="text-muted underline" onClick={() => { setStep("email"); setError(""); }}>Andere E-Mail</button>
              <button type="button" className="text-muted underline" disabled={busy} onClick={send}>Nochmal schicken</button>
            </div>
          </form>
        )}
        {error && <p role="alert" className="mt-3 rounded-xl border border-live/40 bg-live/10 p-3 text-sm text-live">{error}</p>}
      </Card>
      <p className="text-center text-sm text-muted">Mit Google anmelden kommt bald dazu.</p>
    </div>
  );
}

function SignedIn({ userId, email }: { userId: string; email: string }) {
  const players = useStore((s) => s.players);
  const addPlayer = useStore((s) => s.addPlayer);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [name, setName] = useState("");
  const [playerId, setPlayerId] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    loadProfile(userId).then((p) => {
      if (!alive) return;
      setProfile(p); setLoaded(true);
      setName(p?.display_name ?? ""); setPlayerId(p?.player_id ?? "");
    });
    return () => { alive = false; };
  }, [userId]);

  const list = Object.values(players).sort((a, b) => displayName(a).localeCompare(displayName(b)));

  const save = async () => {
    setBusy(true); setMsg("");
    let pid = playerId;
    // Noch kein Spieler auf diesem Gerät? Dann mit dem Namen einen anlegen.
    if (pid === "new") {
      const [first, ...rest] = name.trim().split(/\s+/);
      pid = addPlayer({ firstName: first || "Ich", lastName: rest.join(" "), nickname: "" });
      setPlayerId(pid);
    }
    const err = await saveProfile(userId, { display_name: name.trim(), player_id: pid || null });
    setBusy(false);
    setMsg(err ?? "Gespeichert.");
    if (!err) setProfile({ id: userId, display_name: name.trim(), player_id: pid || null });
  };

  const changed = loaded && (name.trim() !== (profile?.display_name ?? "") || (playerId || "") !== (profile?.player_id ?? ""));

  return (
    <div className="mx-auto max-w-md space-y-4">
      <Card>
        <div className="text-xs uppercase tracking-widest text-muted">Angemeldet als</div>
        <div className="mt-1 truncate text-lg font-semibold text-pink">{email}</div>
      </Card>
      <Card>
        <h2 className="font-display text-2xl uppercase">Dein Profil</h2>
        {!loaded ? <p className="mt-2 text-muted">Wird geladen …</p> : (
          <form className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); save(); }}>
            <Field label="Dein Name">
              <input className={inputCls} autoComplete="name" placeholder="Vorname Nachname" value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Welcher Spieler bist du auf diesem Gerät?" hint="Deine Spiele und Trainings mit diesem Spieler gehören dann zu deinem Konto.">
              <select className={inputCls} value={playerId} onChange={(e) => setPlayerId(e.target.value)}>
                <option value="">Noch nicht ausgewählt</option>
                {list.map((p) => <option key={p.id} value={p.id}>{displayName(p)}</option>)}
                <option value="new">Neuen Spieler mit meinem Namen anlegen</option>
              </select>
            </Field>
            <Button type="submit" variant="primary" className="w-full" disabled={busy || !changed || (playerId === "new" && !name.trim())}>{busy ? "Wird gespeichert …" : "Speichern"}</Button>
            {msg && <p className={cx("text-sm", msg === "Gespeichert." ? "text-cyan" : "text-live")}>{msg}</p>}
          </form>
        )}
      </Card>
      <Button className="w-full" onClick={() => signOut()}>Abmelden</Button>
    </div>
  );
}
