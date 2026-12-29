"use client";
import type { ReactNode } from "react";
import { HALVE_TARGETS, halveLabel, type ExtraSettings } from "@/lib/training/extra";
import { AIM_TARGETS } from "@/lib/training/aim";
import { CO_MISS, CO_MODES, buildDeck, type CardStat } from "@/lib/training/cocards";
import { Segmented, inputCls } from "@/components/ui";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 py-1.5">
      <div className="w-36 shrink-0 text-sm font-medium text-muted">{label}</div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}
const Note = ({ children }: { children: ReactNode }) => <p className="mt-2 text-sm text-muted">{children}</p>;
const DOUBLES = [...Array.from({ length: 20 }, (_, i) => 20 - i), 25];

export function ExtraSettingsEditor({ value: t, onChange, cardStats }: { value: ExtraSettings; onChange: (t: ExtraSettings) => void; cardStats?: CardStat[] }) {
  switch (t.game) {
    case "jdc":
      return (
        <div className="space-y-2 text-sm text-white/80">
          <p><b>Teil 1:</b> je 3 Darts auf 10 bis 15. Jeder Dart zählt Zahl × Ring.</p>
          <p><b>Teil 2:</b> je 1 Dart auf D1 bis D20 und Bull. Treffer 50 Punkte, Bull 100.</p>
          <p><b>Teil 3:</b> je 3 Darts auf 15 bis 20 wie Teil 1.</p>
          <p>Single, Doppel und Triple derselben Zahl in einer Aufnahme ist ein Shanghai: +100.</p>
          <Note>Stufen: Weiß, Lila (150), Gelb (300), Grün (450), Blau (600), Rot (700), Schwarz (850).</Note>
        </div>
      );
    case "drund":
      return (
        <div>
          <Row label="Bull am Ende"><Segmented value={t.s.bull ? "y" : "n"} options={[{ value: "y", label: "Ja" }, { value: "n", label: "Nein" }]} onChange={(v) => onChange({ game: "drund", s: { bull: v === "y" } })} /></Row>
          <Note>Du bleibst auf einem Doppel, bis du es triffst. Gezählt werden alle Darts.</Note>
        </div>
      );
    case "fdouble":
      return (
        <div>
          <Row label="Doppel">
            <select className={inputCls + " !w-32 !py-2"} value={t.s.double} onChange={(e) => onChange({ game: "fdouble", s: { ...t.s, double: parseInt(e.target.value, 10) } })}>
              {DOUBLES.map((d) => <option key={d} value={d}>{d === 25 ? "Bull" : `D${d}`}</option>)}
            </select>
          </Row>
          <Row label="Anzahl Darts"><Segmented value={t.s.darts} options={[30, 50, 99].map((v) => ({ value: v, label: String(v) }))} onChange={(darts) => onChange({ game: "fdouble", s: { ...t.s, darts } })} /></Row>
          <Note>Profis treffen ihr Lieblingsdoppel in etwa 40 bis 50 % der Versuche.</Note>
        </div>
      );
    case "catch40":
      return <Note>Jede Zahl von 61 bis 100 der Reihe nach, höchstens 6 Darts pro Zahl. In 2 Darts gecheckt = 3 Punkte, in 3 Darts = 2, in 4 bis 6 Darts = 1. Maximal 120 Punkte.</Note>;
    case "g167":
      return (
        <div>
          <Row label="Runden"><Segmented value={t.s.rounds} options={[5, 10, 20].map((v) => ({ value: v, label: String(v) }))} onChange={(rounds) => onChange({ game: "g167", s: { rounds } })} /></Row>
          <Note>Pro Runde je ein Dart auf T20, T19 und Bull. Perfekte Runde = 167 Punkte.</Note>
        </div>
      );
    case "priestley":
      return <Note>Je 3 Darts auf jedes Triple von T10 bis T20. Gezählt werden nur Triples, maximal 33. Benannt nach Weltmeister Dennis Priestley.</Note>;
    case "halveit":
      return (
        <div>
          <Row label="Startpunkte"><Segmented value={t.s.start} options={[0, 40].map((v) => ({ value: v, label: String(v) }))} onChange={(start) => onChange({ game: "halveit", s: { start } })} /></Row>
          <Note>Ziele: {HALVE_TARGETS.map(halveLabel).join(", ")}. Pro Ziel 3 Darts. Kein Dart im Ziel = Punktestand halbiert.</Note>
        </div>
      );
    case "bull":
      return <Row label="Anzahl Darts"><Segmented value={t.s.darts} options={[30, 50, 99].map((v) => ({ value: v, label: String(v) }))} onChange={(darts) => onChange({ game: "bull", s: { darts } })} /></Row>;
    case "c201":
      return (
        <div>
          <Row label="Start"><Segmented value={t.s.start} options={[201, 301, 501].map((v) => ({ value: v, label: String(v) }))} onChange={(start) => onChange({ game: "c201", s: { start } })} /></Row>
          <Note>Double Out. Zählt, wie viele Darts du bis zum Checkout brauchst.</Note>
        </div>
      );
    case "countup":
      return (
        <div>
          <Row label="Aufnahmen"><Segmented value={t.s.visits} options={[8, 16].map((v) => ({ value: v, label: String(v) }))} onChange={(visits) => onChange({ game: "countup", s: { visits } })} /></Row>
          <Note>Alle Punkte zählen, kein Checkout. 8 Aufnahmen: maximal 1.440.</Note>
        </div>
      );
    case "aimcheck":
      return (
        <div>
          <Row label="Zielfeld"><Segmented value={t.s.target ?? "Bull"} options={AIM_TARGETS.map((v) => ({ value: v, label: v }))} onChange={(target) => onChange({ game: "aimcheck", s: { ...t.s, target } })} /></Row>
          <Row label="Anzahl Darts"><Segmented value={t.s.darts} options={[30, 50, 75].map((v) => ({ value: v, label: String(v) }))} onChange={(darts) => onChange({ game: "aimcheck", s: { ...t.s, darts } })} /></Row>
          <Note>Du wirfst alle Darts auf dein Zielfeld und tippst nach jedem Dart auf dem Bildschirm-Board an, wo er steckt. Die App misst, wie weit jeder Dart von der Mitte des Felds entfernt landet, und zeigt dir daraus, wohin du für die meisten Punkte zielen solltest. Am besten nimmst du das Feld, auf das du im Spiel wirklich wirfst, meist T20. Je mehr Darts, desto genauer, 50 sind ein guter Wert.</Note>
        </div>
      );
    case "cocards": {
      const set = (p: Partial<typeof t.s>) => onChange({ game: "cocards", s: { ...t.s, ...p } });
      const weak = cardStats && buildDeck({ ...t.s, source: "wrong" }, cardStats).length;
      return (
        <div>
          <Row label="Wege"><Segmented value={t.s.mode} options={CO_MODES} onChange={(mode) => set({ mode })} /></Row>
          <Row label="Karten">
            <Segmented value={t.s.source} options={[{ value: "smart" as const, label: "Für dich" }, { value: "wrong" as const, label: `Nur Schwächen${weak !== undefined ? ` (${weak})` : ""}` }, { value: "all" as const, label: "Zufällig" }]} onChange={(source) => set({ source })} />
          </Row>
          {t.s.source === "smart" && <Note>{weak ? "Gut die Hälfte sind Zahlen, die du oft falsch hast. Dazu kommen neue Zahlen und welche, die du lange nicht geübt hast." : "Noch keine Schwächen in diesem Bereich. Du bekommst neue Zahlen und welche, die du lange nicht geübt hast."}</Note>}
          {t.s.source !== "wrong" && <Row label="Anzahl"><Segmented value={t.s.cards} options={[10, 20, 30, 0].map((v) => ({ value: v, label: v ? String(v) : "Alle" }))} onChange={(cards) => set({ cards })} /></Row>}
          <Row label="Zeit pro Karte"><Segmented value={t.s.time} options={[0, 10, 15, 30].map((v) => ({ value: v, label: v ? `${v} s` : "Ohne" }))} onChange={(time) => set({ time })} /></Row>
          <Row label="Fehlwürfe"><Segmented value={t.s.miss ?? 0} options={CO_MISS} onChange={(miss) => set({ miss })} /></Row>
          <Row label="Rest anzeigen"><Segmented value={t.s.hideRest ? "n" : "y"} options={[{ value: "y", label: "Ja" }, { value: "n", label: "Nein, wie im Spiel" }]} onChange={(v) => set({ hideRest: v === "n" })} /></Row>
          <Note>Eine Zahl erscheint und du tippst auf dem Board die Felder an, auf die du werfen würdest. Halte den Finger gedrückt, dann siehst du das Feld vergrößert, und beim Loslassen fliegt der Dart. Bei einem Fehlwurf steckt der Dart im Feld daneben und du checkst den neuen Rest mit den übrigen Darts. Das passiert nur, wenn der neue Rest noch zu schaffen ist. Ohne Restanzeige bleibt die Startzahl stehen und du rechnest nach jedem Dart selbst. Richtig ist jeder Weg, der mit einem Doppel endet und so wenige Darts braucht wie möglich. 2-Dart-Wege gehen von 41 bis 110, 3-Dart-Wege von 99 bis 170.</Note>
        </div>
      );
    }
  }
}
