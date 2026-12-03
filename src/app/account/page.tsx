"use client";
import { useEffect, useRef, useState } from "react";
import { Button, Card, Field, Loading, Page, PageHeader, cx, inputCls } from "@/components/ui";
import { loadProfile, saveProfile, sendCode, signOut, useAuth, validEmail, verifyCode, type Profile } from "@/lib/cloud/auth";
import { useHydrated, useStore } from "@/lib/store/store";
import { displayName } from "@/lib/store/tournamentHelpers";
import { playerHistory } from "@/lib/store/history";
import { makeAvatar } from "@/lib/cloud/avatar";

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

interface Draft { name: string; playerId: string; avatar: string | null; model: string; weight: string }
const toDraft = (p: Profile | null): Draft => ({
  name: p?.display_name ?? "", playerId: p?.player_id ?? "", avatar: p?.avatar ?? null,
  model: p?.darts_model ?? "", weight: p?.darts_weight != null ? String(p.darts_weight) : ""
});
const sameDraft = (a: Draft, b: Draft) => JSON.stringify({ ...a, name: a.name.trim(), model: a.model.trim() }) === JSON.stringify({ ...b, name: b.name.trim(), model: b.model.trim() });

function SignedIn({ userId, email }: { userId: string; email: string }) {
  const players = useStore((s) => s.players);
  const addPlayer = useStore((s) => s.addPlayer);
  const [saved, setSaved] = useState<Draft>(toDraft(null));
  const [d, setD] = useState<Draft>(toDraft(null));
  const [loaded, setLoaded] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    loadProfile(userId).then((p) => {
      if (!alive) return;
      const x = toDraft(p);
      setSaved(x); setD(x); setLoaded(true);
    });
    return () => { alive = false; };
  }, [userId]);

  const set = (patch: Partial<Draft>) => { setD((x) => ({ ...x, ...patch })); setMsg(""); };
  const list = Object.values(players).sort((a, b) => displayName(a).localeCompare(displayName(b)));

  const pickImage = async (f: File | undefined) => {
    if (!f) return;
    try { set({ avatar: await makeAvatar(f) }); } catch { setMsg("Das Bild konnte nicht gelesen werden. Versuch ein anderes."); }
  };

  const weightNum = d.weight.trim() ? Number(d.weight.replace(",", ".")) : null;
  const weightBad = weightNum !== null && (!Number.isFinite(weightNum) || weightNum < 10 || weightNum > 50);

  const save = async () => {
    setBusy(true); setMsg("");
    let pid = d.playerId;
    // Noch kein Spieler auf diesem Gerät? Dann mit dem Namen einen anlegen.
    if (pid === "new") {
      const [first, ...rest] = d.name.trim().split(/\s+/);
      pid = addPlayer({ firstName: first || "Ich", lastName: rest.join(" "), nickname: "" });
    }
    const next: Draft = { ...d, playerId: pid, name: d.name.trim(), model: d.model.trim() };
    const err = await saveProfile(userId, {
      display_name: next.name, player_id: pid || null, avatar: next.avatar,
      darts_model: next.model || null, darts_weight: weightNum,
    });
    setBusy(false);
    setMsg(err ?? "Gespeichert.");
    if (!err) { setSaved(next); setD(next); }
  };

  const changed = loaded && !sameDraft(d, saved);
  const linked = saved.playerId ? players[saved.playerId] : undefined;

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <Card>
        <div className="flex items-center gap-4">
          <button type="button" onClick={() => fileRef.current?.click()} className="group relative shrink-0" aria-label="Profilbild ändern">
            <Avatar src={d.avatar} name={d.name || email} />
            <span className="absolute -bottom-1 -right-1 grid h-8 w-8 place-items-center rounded-full border border-line bg-surface-2 text-sm group-active:border-pink">✎</span>
          </button>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { pickImage(e.target.files?.[0]); e.target.value = ""; }} />
          <div className="min-w-0">
            <div className="truncate font-display text-3xl uppercase">{saved.name || "Ohne Namen"}</div>
            <div className="truncate text-sm text-muted">{email}</div>
            {(saved.model || saved.weight) && (
              <div className="mt-1 truncate text-sm text-pink">🎯 {[saved.model, saved.weight && `${saved.weight} g`].filter(Boolean).join(" · ")}</div>
            )}
          </div>
        </div>
        {d.avatar && <button type="button" className="mt-3 text-sm text-muted underline" onClick={() => set({ avatar: null })}>Profilbild entfernen</button>}
      </Card>

      <ProfileStats playerId={linked?.id ?? null} />

      <Card>
        <h2 className="font-display text-2xl uppercase">Dein Profil</h2>
        {!loaded ? <p className="mt-2 text-muted">Wird geladen …</p> : (
          <form className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); save(); }}>
            <Field label="Dein Name">
              <input className={inputCls} autoComplete="name" placeholder="Vorname Nachname" value={d.name} onChange={(e) => set({ name: e.target.value })} />
            </Field>
            <Field label="Welcher Spieler bist du auf diesem Gerät?" hint="Deine Spiele und Trainings mit diesem Spieler gehören dann zu deinem Konto.">
              <select className={inputCls} value={d.playerId} onChange={(e) => set({ playerId: e.target.value })}>
                <option value="">Noch nicht ausgewählt</option>
                {list.map((p) => <option key={p.id} value={p.id}>{displayName(p)}</option>)}
                <option value="new">Neuen Spieler mit meinem Namen anlegen</option>
              </select>
            </Field>
            <h3 className="pt-2 font-display text-xl uppercase text-pink">Meine Darts</h3>
            <Field label="Marke und Modell">
              <input className={inputCls} placeholder="z. B. Target Phil Taylor Power 9Five" value={d.model} onChange={(e) => set({ model: e.target.value })} />
            </Field>
            <Field label="Gewicht (Gramm)">
              <input className={cx(inputCls, "max-w-40", weightBad && "border-live")} inputMode="decimal" placeholder="z. B. 22" value={d.weight} onChange={(e) => set({ weight: e.target.value.replace(/[^\d.,]/g, "") })} />
            </Field>
            {weightBad && <p className="text-sm text-live">Das Gewicht sollte zwischen 10 und 50 Gramm liegen.</p>}
            <Button type="submit" variant="primary" className="w-full" disabled={busy || !changed || weightBad || (d.playerId === "new" && !d.name.trim())}>{busy ? "Wird gespeichert …" : "Speichern"}</Button>
            {msg && <p className={cx("text-sm", msg === "Gespeichert." ? "text-cyan" : "text-live")}>{msg}</p>}
          </form>
        )}
      </Card>
      <Button className="w-full" onClick={() => signOut()}>Abmelden</Button>
    </div>
  );
}

function Avatar({ src, name }: { src: string | null; name: string }) {
  if (src) return <img src={src} alt="Profilbild" className="h-24 w-24 rounded-full border-2 border-pink/60 object-cover shadow-[0_0_24px_rgba(214,60,224,0.35)]" />;
  const initials = name.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
  return <div className="grid h-24 w-24 place-items-center rounded-full border-2 border-pink/60 bg-pink/15 font-display text-4xl text-pink">{initials || "?"}</div>;
}

function ProfileStats({ playerId }: { playerId: string | null }) {
  const matches = useStore((s) => s.matches);
  const trainings = useStore((s) => s.trainings);
  if (!playerId) {
    return <Card><h2 className="font-display text-2xl uppercase">Statistiken</h2><p className="mt-1 text-muted">Wähle unten aus, welcher Spieler du bist. Dann siehst du hier deine Zahlen.</p></Card>;
  }
  const h = playerHistory(matches)[playerId];
  const st = h?.stats;
  const done = Object.values(trainings).filter((t) => t.playerId === playerId && t.finishedAt).length;
  const tiles: [string, string][] = [
    ["Average", st && st.darts ? st.average.toFixed(1) : "–"],
    ["Checkout", st && st.dartsAtDouble ? `${Math.round(st.checkoutRate * 100)} %` : "–"],
    ["180er", String(st?.count180 ?? 0)],
    ["Höchstes Finish", st?.highestFinish ? String(st.highestFinish) : "–"],
    ["Bestes Leg", st?.bestLeg ? `${st.bestLeg} Darts` : "–"],
    ["Spiele", String(h?.matches ?? 0)],
    ["Siege", String(h?.wins ?? 0)],
    ["Trainings", String(done)],
  ];
  return (
    <Card>
      <h2 className="font-display text-2xl uppercase">Statistiken</h2>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {tiles.map(([k, v]) => (
          <div key={k} className="rounded-xl border border-line bg-surface-2/60 p-3">
            <div className="text-xs uppercase tracking-widest text-muted">{k}</div>
            <div className="mt-1 font-display text-2xl tabular">{v}</div>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">Alle Spiele auf diesem Gerät. Mit dem Abgleich zwischen Geräten (nächster Schritt) kommen die anderen dazu.</p>
    </Card>
  );
}
