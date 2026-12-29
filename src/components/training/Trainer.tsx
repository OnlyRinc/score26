"use client";
import Link from "next/link";
import type { TrainingSession } from "@/lib/store/types";
import { GAME_INFO, summarize, type TrainingGame } from "@/lib/training/training";
import { lastWrongCards } from "@/lib/training/cocards";
import { Button } from "@/components/ui";
import { HistoryList, TOOL_GAMES } from "./Games";
import { SectionTitle, startHref, type Who } from "./shared";

const MORE: Record<string, string> = {
  aimcheck: "Finde heraus, wohin du bei deiner Streuung zielen solltest: T20, T19 oder Richtung Bull.",
  cocards: "Lerne die Checkout-Wege am Dartboard: Zahl sehen, Felder antippen, auschecken. Mit Fehlwürfen wie im echten Spiel. Falsche Karten wiederholst du gezielt.",
};

export function TrainerView({ who, trainings }: { who: Who | null; trainings: TrainingSession[] }) {
  const mine = trainings.filter((t) => TOOL_GAMES.includes(t.settings.game));
  const href = (g: TrainingGame) => (who ? startHref(g, who) : `/training/new/?game=${g}`);
  const last = (g: TrainingGame) => mine.filter((t) => t.finishedAt && t.settings.game === g).sort((a, b) => b.createdAt - a.createdAt)[0];
  const wrong = who ? lastWrongCards(mine) : [];
  return (
    <div>
      <div className="stagger grid gap-4 lg:grid-cols-2">
        {TOOL_GAMES.map((g) => {
          const l = last(g);
          return (
            <div key={g} className="tile flex flex-col rounded-3xl border border-cyan/30 bg-gradient-to-br from-cyan/10 to-surface p-6">
              <Link href={href(g)} className="flex gap-4">
                <div className="grid h-20 w-20 shrink-0 place-items-center rounded-2xl border border-cyan/40 bg-cyan/15 font-display text-3xl font-bold text-cyan">{GAME_INFO[g].short}</div>
                <div className="min-w-0">
                  <div className="font-display text-3xl uppercase">{GAME_INFO[g].name}</div>
                  <div className="text-sm text-muted">{MORE[g]}</div>
                </div>
              </Link>
              <div className="mt-4 flex-1 text-sm">
                {l ? <>Zuletzt: <span className="font-semibold text-white">{summarize(l.settings, l.events).scoreLabel}</span> <span className="text-muted">· {new Date(l.createdAt).toLocaleDateString("de-DE")}</span></> : <span className="text-muted">Noch nicht gemacht.</span>}
                {g === "cocards" && wrong.length > 0 && (
                  <div className="mt-1 text-live">Im Kasten „Falsch“: {wrong.length} {wrong.length === 1 ? "Zahl" : "Zahlen"} ({wrong.slice(0, 8).join(", ")}{wrong.length > 8 ? " …" : ""})</div>
                )}
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="primary" href={href(g)}>Starten</Button>
                {g === "cocards" && wrong.length > 0 && <Button href={`${href(g)}&src=wrong`}>Nur Falsche üben ({wrong.length})</Button>}
              </div>
            </div>
          );
        })}
      </div>
      <SectionTitle>Verlauf</SectionTitle>
      <HistoryList trainings={mine} empty="Noch nichts gemacht. Wähle oben Ziel-Check oder Checkout-Trainer." />
    </div>
  );
}
