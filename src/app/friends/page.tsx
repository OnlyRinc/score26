"use client";
// Freunde-Tab. Erste Version: Oberfläche und Freundescode.
// Anfragen senden und die echte Freundesliste kommen im nächsten Schritt (Supabase-Tabelle „friends“).
import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/lib/cloud/auth";
import { ArtFriends } from "@/components/art";
import { PeopleSwitch } from "@/components/PeopleSwitch";
import { Loading, Page, PageHeader, cx, inputCls } from "@/components/ui";
import { IconCheck, IconTarget, IconTrophy, IconUsers, IconLive } from "@/components/icons";

/** Kurzer, gut vorlesbarer Code aus der Konto-ID, z. B. „7F3A-91C2“ */
function friendCode(userId: string) {
  const hex = userId.replace(/-/g, "").toUpperCase();
  return `${hex.slice(0, 4)}-${hex.slice(4, 8)}`;
}

const SOON = [
  { Icon: IconUsers, title: "Freundesliste und Anfragen", text: "Code eingeben, Anfrage schicken, fertig." },
  { Icon: IconLive, title: "Wer ist gerade online?", text: "Sehen, wer trainiert oder spielt." },
  { Icon: IconTarget, title: "Online gegeneinander", text: "Ein Match über zwei Geräte, jeder an seinem Board." },
  { Icon: IconTrophy, title: "Bestenliste unter Freunden", text: "Average, 180er und Highfinishes im Vergleich." },
];

export default function FriendsPage() {
  const auth = useAuth();
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);
  if (!auth.ready) return <Loading />;
  const mine = auth.user ? friendCode(auth.user.id) : null;

  const share = async () => {
    if (!mine) return;
    const text = `Füge mich in Score26 als Freund hinzu. Mein Code: ${mine}`;
    try {
      if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(mine); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    } catch { /* abgebrochen */ }
  };

  return (
    <Page>
      <PageHeader title="Freunde" />
      <PeopleSwitch active="friends" />

      <div className="stagger grid gap-5 md:grid-cols-2">
        {/* Dein Code */}
        <section className="panel relative overflow-hidden rounded-[28px] p-5 sm:p-6">
          <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-pink/20 blur-3xl" />
          <div className="relative flex items-center gap-4">
            <ArtFriends className="h-24 w-24 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-2xl font-semibold uppercase">Dein Freundescode</h2>
              {mine ? (
                <p className="text-sm text-white/70">Gib den Code an Freunde weiter, damit sie dich finden.</p>
              ) : (
                <p className="text-sm text-white/70">Für Freunde brauchst du ein Konto. So findet ihr euch und eure Spiele sind auf jedem Gerät da.</p>
              )}
            </div>
          </div>
          {mine ? (
            <div className="relative mt-5 flex items-center gap-3">
              <div className="flex-1 rounded-2xl border border-pink/40 bg-black/30 px-4 py-3 text-center font-display text-3xl tracking-[0.2em] tabular text-pink">{mine}</div>
              <button onClick={share} className="btn-primary shine rounded-2xl px-5 py-4 font-semibold text-white transition active:scale-95">
                {copied ? <span className="inline-flex items-center gap-1"><IconCheck className="h-5 w-5" /> Kopiert</span> : "Teilen"}
              </button>
            </div>
          ) : (
            <Link href="/account/" className="btn-primary shine relative mt-5 inline-flex rounded-2xl px-6 py-3.5 font-semibold text-white transition active:scale-95">
              Anmelden oder Konto erstellen
            </Link>
          )}
        </section>

        {/* Freund hinzufügen */}
        <section className="panel rounded-[28px] p-5 sm:p-6">
          <h2 className="font-display text-2xl font-semibold uppercase">Freund hinzufügen</h2>
          <p className="mt-1 text-sm text-white/70">Code von deinem Freund eintippen.</p>
          <div className="mt-4 flex gap-3">
            <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 9))} placeholder="z. B. 7F3A-91C2"
              className={cx(inputCls, "flex-1 font-display text-xl tracking-[0.15em]")} disabled={!mine} />
            <button disabled className="rounded-xl border border-line bg-surface-2 px-4 font-semibold text-white/50">Senden</button>
          </div>
          <p className="mt-3 inline-flex rounded-full border border-cyan/40 bg-cyan/10 px-3 py-1 text-xs font-semibold text-cyan">Kommt im nächsten Schritt</p>
        </section>
      </div>

      {/* Liste */}
      <section className="mt-8">
        <h2 className="mb-3 font-display text-xl uppercase tracking-wide text-muted">Deine Freunde</h2>
        <div className="panel flex flex-col items-center rounded-[28px] px-6 py-10 text-center">
          <ArtFriends className="h-28 w-28 opacity-80" />
          <div className="mt-3 font-display text-2xl uppercase">Noch keine Freunde</div>
          <p className="mt-1 max-w-md text-white/70">Hier siehst du bald deine Freunde mit Average und Status und kannst sie direkt zu einem Match einladen.</p>
        </div>
      </section>

      {/* Ausblick */}
      <section className="mt-8">
        <h2 className="mb-3 font-display text-xl uppercase tracking-wide text-muted">Das kommt hier rein</h2>
        <div className="stagger grid gap-3 sm:grid-cols-2">
          {SOON.map(({ Icon, title, text }) => (
            <div key={title} className="panel flex items-center gap-4 rounded-3xl p-4">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-cyan/15 text-cyan"><Icon className="h-6 w-6" /></span>
              <div className="min-w-0">
                <div className="font-display text-lg uppercase leading-tight">{title}</div>
                <div className="text-sm text-muted">{text}</div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </Page>
  );
}
