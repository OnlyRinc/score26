"use client";
import { useEffect, useRef, useState } from "react";
import { Button, Card, Field, Loading, Modal, Page, PageHeader, cx, inputCls } from "@/components/ui";
import {
  MIN_PASSWORD, cacheAvatar, loadProfile, saveProfile, sendCode, sendPasswordReset, setPassword, signInPassword, signOut, signUpPassword,
  useAuth, validEmail, verifyCode, type Profile,
} from "@/lib/cloud/auth";
import { useHydrated, useStore } from "@/lib/store/store";
import { supabase } from "@/lib/cloud/supabase";
import { displayName } from "@/lib/store/tournamentHelpers";
import { playerHistory } from "@/lib/store/history";
import { clampOffset, displaySize, loadImage, renderAvatar, type Crop } from "@/lib/cloud/avatar";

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
        <SignedIn userId={auth.user.id} email={auth.user.email ?? ""} recovery={auth.recovery} />
      ) : (
        <SignIn />
      )}
    </Page>
  );
}

type Mode = "login" | "signup" | "forgot" | "link" | "sent";

function SignIn() {
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPw] = useState("");
  const [password2, setPw2] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [code, setCode] = useState("");
  const [sentText, setSentText] = useState("");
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

  const go = (m: Mode) => { setMode(m); setError(""); };
  const run = async (fn: () => Promise<void>) => {
    if (!validEmail(email)) { setError("Diese E-Mail-Adresse sieht nicht richtig aus."); return; }
    setBusy(true); setError("");
    try { await fn(); } finally { setBusy(false); }
  };

  const submit = () => run(async () => {
    if (mode === "login") {
      const err = await signInPassword(email, password);
      if (err) setError(err);
    } else if (mode === "signup") {
      if (password.length < MIN_PASSWORD) { setError(`Das Passwort braucht mindestens ${MIN_PASSWORD} Zeichen.`); return; }
      if (password !== password2) { setError("Die beiden Passwörter sind nicht gleich."); return; }
      const r = await signUpPassword(email, password);
      if (r.error) setError(r.error);
      else if (r.needsConfirm) { setSentText("Fast geschafft! Wir haben dir eine E-Mail geschickt. Tippe auf den Link darin, um dein Konto zu bestätigen. Danach kannst du dich mit deinem Passwort anmelden."); go("sent"); }
    } else if (mode === "forgot") {
      const err = await sendPasswordReset(email);
      if (err) setError(err);
      else { setSentText("Wir haben dir eine E-Mail geschickt. Tippe auf den Link darin, dann kannst du ein neues Passwort festlegen."); go("sent"); }
    } else if (mode === "link") {
      const err = await sendCode(email);
      if (err) setError(err);
      else { setSentText("Wir haben dir eine E-Mail geschickt. Tippe auf den Link darin, oder gib den Code ein, falls einer drinsteht."); setCode(""); go("sent"); }
    }
  });

  const verify = async () => {
    setBusy(true); setError("");
    const err = await verifyCode(email, code);
    setBusy(false);
    if (err) setError(err);
  };

  const title = { login: "Anmelden", signup: "Konto erstellen", forgot: "Passwort vergessen", link: "Per E-Mail-Link", sent: "Schau in deine E-Mails" }[mode];
  const pwField = (label: string, value: string, set: (v: string) => void, auto: string) => (
    <Field label={label}>
      <div className="relative">
        <input aria-label={label} className={cx(inputCls, "pr-20")} type={showPw ? "text" : "password"} autoComplete={auto} value={value} onChange={(e) => set(e.target.value)} />
        <button type="button" className="absolute inset-y-0 right-3 text-sm text-muted" aria-label={showPw ? "Passwort verbergen" : "Passwort zeigen"} onClick={() => setShowPw((x) => !x)}>{showPw ? "Verbergen" : "Zeigen"}</button>
      </div>
    </Field>
  );

  return (
    <div className="mx-auto max-w-md space-y-4">
      <Card>
        <h2 className="font-display text-2xl uppercase">{title}</h2>
        {mode === "login" && <p className="mt-1 text-muted">Mit einem Konto sind deine Spiele, Trainings und Statistiken später auf allen Geräten da.</p>}

        {mode === "sent" ? (
          <div className="mt-3 space-y-3">
            <p className="text-sm">{sentText} Die E-Mail geht an <span className="font-semibold text-pink">{email.trim()}</span>. Schau auch im Spam-Ordner nach.</p>
            {sentText.includes("Code") && (
              <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); verify(); }}>
                <Field label="Code aus der E-Mail (falls vorhanden)">
                  <input
                    className={cx(inputCls, "text-center font-display text-3xl tracking-[0.4em] tabular")}
                    inputMode="numeric" autoComplete="one-time-code" maxLength={10} placeholder="––––––"
                    value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  />
                </Field>
                <Button type="submit" variant="primary" className="w-full" disabled={busy || code.length < 6}>{busy ? "Wird geprüft …" : "Anmelden"}</Button>
              </form>
            )}
            <button type="button" className="text-sm text-muted underline" onClick={() => go("login")}>Zurück zur Anmeldung</button>
          </div>
        ) : (
          <form className="mt-4 space-y-3" onSubmit={(e) => { e.preventDefault(); submit(); }}>
            <Field label="E-Mail-Adresse">
              <input className={inputCls} type="email" inputMode="email" autoComplete="email" placeholder="name@beispiel.de" value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            {mode === "login" && pwField("Passwort", password, setPw, "current-password")}
            {mode === "signup" && <>
              {pwField(`Passwort (mindestens ${MIN_PASSWORD} Zeichen)`, password, setPw, "new-password")}
              {pwField("Passwort wiederholen", password2, setPw2, "new-password")}
            </>}
            {mode === "forgot" && <p className="text-sm text-muted">Wir schicken dir einen Link, mit dem du ein neues Passwort festlegen kannst.</p>}
            {mode === "link" && <p className="text-sm text-muted">Ohne Passwort: Wir schicken dir eine E-Mail, mit der du dich anmeldest. Gibt es noch kein Konto, wird eins angelegt.</p>}
            <Button type="submit" variant="primary" className="w-full" disabled={busy || !email.trim() || ((mode === "login" || mode === "signup") && !password)}>
              {busy ? "Einen Moment …" : { login: "Anmelden", signup: "Konto erstellen", forgot: "Link schicken", link: "E-Mail schicken" }[mode]}
            </Button>
            <div className="flex flex-wrap justify-between gap-2 text-sm">
              {mode === "login" ? <>
                <button type="button" className="text-muted underline" onClick={() => go("forgot")}>Passwort vergessen?</button>
                <button type="button" className="text-muted underline" onClick={() => go("link")}>Ohne Passwort per E-Mail</button>
              </> : (
                <button type="button" className="text-muted underline" onClick={() => go("login")}>Zurück zur Anmeldung</button>
              )}
            </div>
          </form>
        )}
        {error && <p role="alert" className="mt-3 rounded-xl border border-live/40 bg-live/10 p-3 text-sm text-live">{error}</p>}
      </Card>
      {mode === "login" && (
        <Card className="text-center">
          <p className="text-muted">Neu bei Score26?</p>
          <Button className="mt-2 w-full" onClick={() => go("signup")}>Konto erstellen</Button>
        </Card>
      )}
      <p className="text-center text-sm text-muted">Mit Google anmelden kommt bald dazu.</p>
    </div>
  );
}

function PasswordCard({ recovery }: { recovery: boolean }) {
  const [open, setOpen] = useState(recovery);
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState(false);
  useEffect(() => { if (recovery) setOpen(true); }, [recovery]);

  const save = async () => {
    setOk(false);
    if (pw.length < MIN_PASSWORD) { setMsg(`Das Passwort braucht mindestens ${MIN_PASSWORD} Zeichen.`); return; }
    if (pw !== pw2) { setMsg("Die beiden Passwörter sind nicht gleich."); return; }
    setBusy(true); setMsg("");
    const err = await setPassword(pw);
    setBusy(false);
    if (err) setMsg(err); else { setOk(true); setMsg("Dein neues Passwort ist gespeichert."); setPw(""); setPw2(""); }
  };

  return (
    <Card className={cx(recovery && !ok && "border-pink/60")}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-2xl uppercase">Passwort</h2>
        {!open && <Button size="sm" onClick={() => setOpen(true)}>Ändern</Button>}
      </div>
      {recovery && !ok && <p className="mt-1 text-pink">Lege jetzt dein neues Passwort fest.</p>}
      {!open && <p className="mt-1 text-sm text-muted">Hast du dich bisher per E-Mail-Link angemeldet, kannst du hier ein Passwort festlegen.</p>}
      {open && (
        <form className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); save(); }}>
          <Field label={`Neues Passwort (mindestens ${MIN_PASSWORD} Zeichen)`}>
            <input className={inputCls} type="password" autoComplete="new-password" value={pw} onChange={(e) => { setPw(e.target.value); setMsg(""); }} />
          </Field>
          <Field label="Neues Passwort wiederholen">
            <input className={inputCls} type="password" autoComplete="new-password" value={pw2} onChange={(e) => { setPw2(e.target.value); setMsg(""); }} />
          </Field>
          <Button type="submit" variant="primary" className="w-full" disabled={busy || !pw}>{busy ? "Wird gespeichert …" : "Passwort speichern"}</Button>
        </form>
      )}
      {msg && <p className={cx("mt-2 text-sm", ok ? "text-cyan" : "text-live")}>{msg}</p>}
    </Card>
  );
}

interface Draft { name: string; playerId: string; avatar: string | null; model: string; weight: string }
const toDraft = (p: Profile | null): Draft => ({
  name: p?.display_name ?? "", playerId: p?.player_id ?? "", avatar: p?.avatar ?? null,
  model: p?.darts_model ?? "", weight: p?.darts_weight != null ? String(p.darts_weight) : ""
});
const sameDraft = (a: Draft, b: Draft) => JSON.stringify({ ...a, name: a.name.trim(), model: a.model.trim() }) === JSON.stringify({ ...b, name: b.name.trim(), model: b.model.trim() });

function SignedIn({ userId, email, recovery }: { userId: string; email: string; recovery: boolean }) {
  const players = useStore((s) => s.players);
  const addPlayer = useStore((s) => s.addPlayer);
  const [saved, setSaved] = useState<Draft>(toDraft(null));
  const [d, setD] = useState<Draft>(toDraft(null));
  const [loaded, setLoaded] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<{ img: HTMLImageElement; url: string } | null>(null);
  const closePicked = () => { if (picked) URL.revokeObjectURL(picked.url); setPicked(null); };
  const [avatarMsg, setAvatarMsg] = useState("");

  // Profilbild sofort speichern, ohne extra auf „Speichern“ zu drücken
  const saveAvatar = async (v: string | null) => {
    setD((x) => ({ ...x, avatar: v }));
    setAvatarMsg("Wird gespeichert …");
    const err = await saveProfile(userId, { avatar: v });
    if (err) { setAvatarMsg(err); setD((x) => ({ ...x, avatar: saved.avatar })); return; }
    setSaved((x) => ({ ...x, avatar: v }));
    cacheAvatar(v);
    setAvatarMsg(v ? "Profilbild gespeichert." : "Profilbild entfernt.");
  };

  useEffect(() => {
    let alive = true;
    loadProfile(userId).then((p) => {
      if (!alive) return;
      const x = toDraft(p);
      setSaved(x); setD(x); setLoaded(true);
      if (p) cacheAvatar(p.avatar ?? null);
    });
    return () => { alive = false; };
  }, [userId]);

  const set = (patch: Partial<Draft>) => { setD((x) => ({ ...x, ...patch })); setMsg(""); };
  const list = Object.values(players).sort((a, b) => displayName(a).localeCompare(displayName(b)));

  const pickImage = async (f: File | undefined) => {
    if (!f) return;
    try { setPicked(await loadImage(f)); } catch { setMsg("Das Bild konnte nicht gelesen werden. Versuch ein anderes."); }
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
    if (!err) { setSaved(next); setD(next); cacheAvatar(next.avatar); }
  };

  const changed = loaded && !sameDraft(d, saved);
  const linked = saved.playerId ? players[saved.playerId] : undefined;

  return (
    <div className="mx-auto max-w-xl space-y-4">
      {picked && <AvatarCropper img={picked.img} url={picked.url} onCancel={closePicked} onDone={(v) => { closePicked(); saveAvatar(v); }} />}
      {recovery && <PasswordCard recovery />}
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
        {(d.avatar || avatarMsg) && <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          {d.avatar && <button type="button" className="text-muted underline" onClick={() => saveAvatar(null)}>Profilbild entfernen</button>}
          {avatarMsg && <span className={avatarMsg.startsWith("Profilbild") || avatarMsg.startsWith("Wird") ? "text-cyan" : "text-live"}>{avatarMsg}</span>}
        </div>}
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
      {!recovery && <PasswordCard recovery={false} />}
      <AlphaLinks />
      <Button className="w-full" onClick={() => signOut()}>Abmelden</Button>
    </div>
  );
}

const VIEW = 260;

/** Profilbild ausrichten: mit dem Finger verschieben, mit dem Regler zoomen */
function AvatarCropper({ img, url, onCancel, onDone }: { img: HTMLImageElement; url: string; onCancel: () => void; onDone: (v: string) => void }) {
  const iw = img.naturalWidth, ih = img.naturalHeight;
  const [c, setC] = useState<Crop>({ view: VIEW, zoom: 1, dx: 0, dy: 0 });
  const drag = useRef<{ x: number; y: number; dx: number; dy: number } | null>(null);
  const { w, h } = displaySize(iw, ih, VIEW, c.zoom);
  const update = (patch: Partial<Crop>) => setC((x) => clampOffset(iw, ih, { ...x, ...patch }));

  return (
    <Modal open onClose={onCancel} title="Profilbild ausrichten">
      <div className="flex flex-col items-center gap-4">
        <div
          className="relative touch-none select-none overflow-hidden rounded-full border-2 border-pink/70 bg-black shadow-[0_0_30px_rgba(214,60,224,0.35)]"
          style={{ width: VIEW, height: VIEW, cursor: drag.current ? "grabbing" : "grab" }}
          onPointerDown={(e) => { (e.target as Element).setPointerCapture?.(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, dx: c.dx, dy: c.dy }; }}
          onPointerMove={(e) => { const d = drag.current; if (d) update({ dx: d.dx + e.clientX - d.x, dy: d.dy + e.clientY - d.y }); }}
          onPointerUp={() => { drag.current = null; }}
          onPointerCancel={() => { drag.current = null; }}
          onWheel={(e) => update({ zoom: Math.min(4, Math.max(1, c.zoom - e.deltaY / 500)) })}
          data-testid="cropper"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt="" draggable={false} className="pointer-events-none absolute max-w-none"
            style={{ width: w, height: h, left: VIEW / 2 - w / 2 + c.dx, top: VIEW / 2 - h / 2 + c.dy }} />
        </div>
        <p className="text-center text-sm text-muted">Bild mit dem Finger verschieben, mit dem Regler größer oder kleiner machen.</p>
        <label className="flex w-full items-center gap-3">
          <span className="text-lg text-muted">−</span>
          <input type="range" min={1} max={4} step={0.01} value={c.zoom} aria-label="Zoom" className="flex-1 accent-[#d63ce0]" onChange={(e) => update({ zoom: Number(e.target.value) })} />
          <span className="text-lg text-muted">+</span>
        </label>
        <div className="grid w-full grid-cols-2 gap-3">
          <Button onClick={onCancel}>Abbrechen</Button>
          <Button variant="primary" onClick={() => onDone(renderAvatar(img, c))}>Übernehmen</Button>
        </div>
      </div>
    </Modal>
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

/** Links für die Testphase: installieren, Feedback und (nur für Admins) die Übersicht */
function AlphaLinks() {
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    supabase()?.rpc("is_alpha_admin").then(({ data }) => setAdmin(data === true), () => {});
  }, []);
  return (
    <Card>
      <h2 className="font-display text-2xl uppercase">Alpha-Test</h2>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <Button href="/feedback/?von=/account/">Feedback geben</Button>
        <Button href="/install/">Als App installieren</Button>
        {admin && <Button href="/alpha/" variant="primary" className="sm:col-span-2">Alpha-Übersicht (nur du)</Button>}
      </div>
    </Card>
  );
}
