"use client";
import Link from "next/link";
import type { TrainingSession } from "@/lib/store/types";
import { GAME_INFO, summarize, type TrainingGame } from "@/lib/training/training";
import { MASTERED, cardStats, standardRoute, weakCards, type CardStat } from "@/lib/training/cocards";
import { Button, Card, cx } from "@/components/ui";
import { HistoryList, TOOL_GAMES } from "./Games";
import { SectionTitle, startHref, type Who } from "./shared";

const MORE: Record<string, string> = {
  aimcheck: "Finde heraus, wohin du bei deiner Streuung zielen solltest: T20, T19 oder Richtung Bull.",
  cocards: "Lerne die Checkout-Wege am Dartboard: Zahl sehen, Felder antippen, auschecken. Mit Fehlwürfen wie im echten Spiel. Der Trainer merkt sich deine Fehler und baut daraus dein nächstes Training.",
};

export function TrainerView({ who, trainings }: { who: Who | null; trainings: TrainingSession[] }) {
  const mine = trainings.filter((t) => TOOL_GAMES.includes(t.settings.game));
  const href = (g: TrainingGame) => (who ? startHref(g, who) : `/training/new/?game=${g}`);
  const last = (g: TrainingGame) => mine.filter((t) => t.finishedAt && t.settings.game === g).sort((a, b) => b.createdAt - a.createdAt)[0];
  const weak = who ? weakCards(cardStats(mine)) : [];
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
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="primary" href={g === "cocards" && weak.length > 0 ? `${href(g)}&src=smart` : href(g)}>Starten</Button>
                {g === "cocards" && weak.length > 0 && <Button href={`${href(g)}&src=wrong`}>Nur Schwächen üben ({weak.length})</Button>}
              </div>
            </div>
          );
        })}
      </div>
      {weak.length > 0 && <Weaknesses list={weak} />}
      <SectionTitle>Verlauf</SectionTitle>
      <HistoryList trainings={mine} empty="Noch nichts gemacht. Wähle oben Ziel-Check oder Checkout-Trainer." />
    </div>
  );
}

const SHOWN = 12;

/** Zahlen, die noch nicht sitzen: wie oft falsch, üblicher Weg und Fortschritt */
function Weaknesses({ list }: { list: CardStat[] }) {
  return (
    <div data-testid="weaknesses" className="mt-8">
      <SectionTitle>Deine Checkout-Schwächen ({list.length})</SectionTitle>
      <Card>
        <p className="text-sm text-muted">Eine Zahl verschwindet hier, sobald du sie in {MASTERED} Trainings hintereinander richtig hast. Nach einem Fehlwurf zählt der neue Rest, deshalb stehen hier auch kleine Zahlen.</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {list.slice(0, SHOWN).map((c) => (
            <div key={c.target} className="flex items-center gap-3 rounded-xl border border-line bg-surface-2 px-3 py-2">
              <span className="w-14 shrink-0 font-display text-3xl font-bold tabular text-pink">{c.target}</span>
              <div className="min-w-0 flex-1 text-sm">
                <div className="font-semibold tabular text-cyan">{standardRoute(c.target)}</div>
                <div className="text-muted">{c.wrong} von {c.seen} falsch</div>
              </div>
              <div className="flex gap-1" role="img" aria-label={`${c.streak} von ${MASTERED} richtig`}>
                {Array.from({ length: MASTERED }, (_, i) => <span key={i} className={cx("h-3 w-3 rounded-full border", i < c.streak ? "border-win bg-win" : "border-muted")} />)}
              </div>
            </div>
          ))}
        </div>
        {list.length > SHOWN && <p className="mt-3 text-sm text-muted">und {list.length - SHOWN} weitere: {list.slice(SHOWN).map((c) => c.target).join(", ")}</p>}
      </Card>
    </div>
  );
}
