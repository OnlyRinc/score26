"use client";
import { useEffect, useState } from "react";
import { Button, Card, Field, Page, PageHeader, cx, inputCls } from "@/components/ui";
import { sendFeedback, type FeedbackInput } from "@/lib/alpha/track";
import { useAuth } from "@/lib/cloud/auth";

const MOODS = [
  { v: 4, emoji: "😍", label: "Richtig gut" },
  { v: 3, emoji: "🙂", label: "Gut" },
  { v: 2, emoji: "😐", label: "Geht so" },
  { v: 1, emoji: "🙁", label: "Nicht gut" },
];
const KINDS: { v: FeedbackInput["kind"]; label: string }[] = [
  { v: "idee", label: "Idee" },
  { v: "fehler", label: "Fehler" },
  { v: "lob", label: "Lob" },
  { v: "sonstiges", label: "Sonstiges" },
];

export default function FeedbackPage() {
  const auth = useAuth();
  const [mood, setMood] = useState<number | null>(null);
  const [kind, setKind] = useState<FeedbackInput["kind"]>("idee");
  const [message, setMessage] = useState("");
  const [contact, setContact] = useState("");
  const [from, setFrom] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  // Von welcher Seite kam man? (?von=/training/)
  useEffect(() => {
    setFrom(new URLSearchParams(window.location.search).get("von") || document.referrer.replace(window.location.origin, "") || "");
  }, []);

  const submit = async () => {
    if (!message.trim()) { setError("Schreib bitte kurz, worum es geht."); return; }
    setBusy(true); setError("");
    const err = await sendFeedback({ mood, kind, message, contact, page: from });
    setBusy(false);
    if (err) setError(err);
    else setSent(true);
  };

  return (
    <Page>
      <PageHeader title="Feedback" back={true} />
      {sent ? (
        <Card className="text-center">
          <div className="text-6xl">🎯</div>
          <h2 className="mt-3 font-display text-3xl uppercase">Danke!</h2>
          <p className="mt-2 text-lg text-white/80">Dein Feedback ist angekommen. Genau so wird Score26 besser.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button onClick={() => { setSent(false); setMessage(""); setMood(null); }}>Noch etwas schreiben</Button>
            <Button variant="primary" href="/">Zur Startseite</Button>
          </div>
        </Card>
      ) : (
        <Card>
          <p className="text-lg text-white/80">Was gefällt dir, was nervt, was fehlt dir? Jede Kleinigkeit hilft.</p>

          <h2 className="mt-5 mb-2 text-sm font-semibold uppercase tracking-wider text-muted">Wie gefällt dir Score26 bisher?</h2>
          <div className="grid grid-cols-4 gap-2">
            {MOODS.map((m) => (
              <button key={m.v} type="button" onClick={() => setMood(m.v)}
                className={cx("flex flex-col items-center gap-1 rounded-2xl border py-3 transition active:scale-95", mood === m.v ? "border-pink bg-pink/15" : "border-line bg-surface-2")}>
                <span className="text-3xl">{m.emoji}</span>
                <span className="text-xs font-semibold text-white/80">{m.label}</span>
              </button>
            ))}
          </div>

          <h2 className="mt-5 mb-2 text-sm font-semibold uppercase tracking-wider text-muted">Worum geht es?</h2>
          <div className="flex flex-wrap gap-2">
            {KINDS.map((k) => (
              <button key={k.v} type="button" onClick={() => setKind(k.v)}
                className={cx("rounded-full border px-4 py-2 font-semibold transition active:scale-95", kind === k.v ? "btn-primary border-transparent text-white" : "border-line bg-surface-2 text-white/80")}>
                {k.label}
              </button>
            ))}
          </div>

          <div className="mt-5 space-y-3">
            <Field label="Deine Nachricht">
              <textarea className={cx(inputCls, "min-h-36")} maxLength={4000} value={message} onChange={(e) => setMessage(e.target.value)}
                placeholder={kind === "fehler" ? "Was hast du gemacht, und was ist passiert?" : "Schreib einfach drauf los …"} />
            </Field>
            {!auth.user && (
              <Field label="Name oder Kontakt (freiwillig)" hint="Damit wir nachfragen können. Kannst du auch leer lassen.">
                <input className={inputCls} maxLength={200} value={contact} onChange={(e) => setContact(e.target.value)} placeholder="z. B. Tom vom Donnerstagsdart" />
              </Field>
            )}
          </div>

          {error && <p className="mt-3 text-live">{error}</p>}
          <Button variant="primary" size="lg" className="mt-5 w-full" disabled={busy} onClick={submit}>{busy ? "Wird gesendet …" : "Absenden"}</Button>
          {auth.user && <p className="mt-2 text-center text-sm text-muted">Du bist angemeldet, daher sehen wir, von wem das Feedback ist.</p>}
        </Card>
      )}
    </Page>
  );
}
