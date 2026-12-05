"use client";
import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Button, Card, Page, PageHeader, Segmented } from "@/components/ui";
import { isStandalone, platform, track, type Platform } from "@/lib/alpha/track";
import { promptInstall, useCanPromptInstall } from "@/lib/alpha/install";

const APP_URL = "https://score26-six.vercel.app/";
const APK_URL = "https://github.com/OnlyRinc/score26/releases/download/android-alpha/score26-alpha.apk";

// Kleine Symbole, so wie sie im Browser aussehen
const ShareIcon = () => (
  <svg viewBox="0 0 24 24" className="inline h-6 w-6 -translate-y-0.5 text-cyan" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-label="Teilen-Symbol">
    <path d="M12 3v12M8 7l4-4 4 4" /><path d="M7 10H5.5v10.5h13V10H17" />
  </svg>
);
const PlusBox = () => (
  <svg viewBox="0 0 24 24" className="inline h-6 w-6 -translate-y-0.5 text-cyan" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
    <rect x="4" y="4" width="16" height="16" rx="3.5" /><path d="M12 8.5v7M8.5 12h7" />
  </svg>
);
const Dots = () => <span className="inline-block rounded-md bg-white/10 px-1.5 font-bold text-cyan" aria-label="Menü mit drei Punkten">⋮</span>;

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-4">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-pink/20 font-display text-lg font-semibold text-pink">{n}</span>
      <div className="pt-1 text-lg leading-snug">{children}</div>
    </li>
  );
}

export default function InstallPage() {
  const [os, setOs] = useState<Platform | null>(null);
  const [installed, setInstalled] = useState(false);
  const canPrompt = useCanPromptInstall();

  useEffect(() => {
    const p = platform();
    setOs(p === "desktop" ? "ios" : p);
    setInstalled(isStandalone());
  }, []);

  if (!os) return null;

  return (
    <Page>
      <PageHeader title="Als App installieren" back="/" />

      {installed ? (
        <Card className="mb-4 border-cyan/40">
          <p className="text-lg"><span className="font-semibold text-cyan">Läuft schon als App.</span> Du hast Score26 auf deinem Home-Bildschirm, alles ist bereit.</p>
        </Card>
      ) : (
        <p className="mb-4 text-lg text-white/80">
          Score26 braucht keinen App-Store. Mit diesen Schritten liegt es als Icon auf deinem Home-Bildschirm,
          startet im Vollbild ohne Browserleiste und zählt auch ohne Internet.
        </p>
      )}

      <Segmented<Platform>
        className="mb-4"
        value={os === "desktop" ? "ios" : os}
        onChange={(v) => setOs(v)}
        options={[{ value: "ios", label: "iPhone / iPad" }, { value: "android", label: "Android" }]}
      />

      {os === "ios" ? (
        <Card className="mb-4">
          <ol className="space-y-5">
            <Step n={1}>Öffne <b>{APP_URL.replace("https://", "").replace(/\/$/, "")}</b> in <b>Safari</b> (der Kompass).</Step>
            <Step n={2}>Tippe auf <b>Teilen</b> <ShareIcon />. Beim iPhone ist es unten in der Mitte, beim iPad oben rechts.</Step>
            <Step n={3}>Wische im Menü etwas nach oben und tippe auf <b>Zum Home-Bildschirm</b> <PlusBox />.</Step>
            <Step n={4}>Oben rechts auf <b>Hinzufügen</b> tippen. Fertig! Ab jetzt Score26 über das neue Icon starten.</Step>
          </ol>
          <p className="mt-5 text-sm text-muted">Tipp: Steht da „Als Web-App öffnen“, lass den Schalter an.</p>
        </Card>
      ) : (
        <Card className="mb-4">
          {canPrompt && !installed && (
            <div className="mb-5">
              <Button variant="primary" size="lg" className="w-full" onClick={async () => { const ok = await promptInstall(); track("install_prompt", { accepted: ok }); if (ok) setInstalled(true); }}>
                Jetzt installieren
              </Button>
              <p className="mt-2 text-center text-sm text-muted">Klappt der Knopf nicht, geht es auch so:</p>
            </div>
          )}
          <ol className="space-y-5">
            <Step n={1}>Öffne <b>{APP_URL.replace("https://", "").replace(/\/$/, "")}</b> in <b>Chrome</b>.</Step>
            <Step n={2}>Tippe oben rechts auf die drei Punkte <Dots />.</Step>
            <Step n={3}>Tippe auf <b>App installieren</b> (oder <b>Zum Startbildschirm hinzufügen</b>).</Step>
            <Step n={4}>Mit <b>Installieren</b> bestätigen. Score26 liegt jetzt bei deinen Apps.</Step>
          </ol>
          {!installed && <div className="mt-6 rounded-2xl border border-line bg-surface-2 p-4">
            <div className="font-semibold">Lieber als richtige App-Datei?</div>
            <p className="mt-1 text-sm text-white/70">Die Test-App für Android kannst du auch direkt laden. Android fragt beim ersten Mal, ob Chrome Apps installieren darf: einfach erlauben.</p>
            <Button className="mt-3 w-full" href={APK_URL}>Android-App laden (APK)</Button>
          </div>}
        </Card>
      )}

      <Card className="mb-4">
        <h2 className="font-display text-2xl uppercase">Kollegen einladen</h2>
        <div className="mt-3 flex flex-col items-center gap-4 sm:flex-row">
          <div className="rounded-2xl bg-white p-3"><QRCodeSVG value={APP_URL} size={150} /></div>
          <p className="text-white/80">Lass deine Kollegen diesen Code mit der Handykamera scannen. Dann öffnet sich Score26 und sie folgen den Schritten oben.</p>
        </div>
      </Card>

      <Card>
        <h2 className="font-display text-2xl uppercase">Du testest die Alpha</h2>
        <p className="mt-2 text-white/80">
          Score26 ist noch in Arbeit. Wenn etwas hakt oder dir eine Idee kommt, tippe auf der Startseite auf die
          Sprechblase und schreib es kurz. Die App merkt sich außerdem, welche Bereiche du nutzt
          (z. B. „Training gestartet“), damit wir sehen, was gebraucht wird. Bist du angemeldet, gehört das zu deinem Konto, sonst nur zu einer zufälligen Geräte-Nummer. Würfe und Orte werden dafür nicht gesendet.
        </p>
      </Card>
    </Page>
  );
}
