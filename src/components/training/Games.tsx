"use client";
import Link from "next/link";
import { useStore } from "@/lib/store/store";
import type { TrainingSession } from "@/lib/store/types";
import { PLANNED_GAMES } from "@/lib/training/knowledge";
import { GAME_INFO, settingsLabel, summarize, type TrainingGame } from "@/lib/training/training";
import { Empty, cx } from "@/components/ui";
import { Pill, SectionTitle, startHref, type Who } from "./shared";

/** Ziel-Check und Checkout-Trainer haben einen eigenen Reiter */
export const TOOL_GAMES: TrainingGame[] = ["aimcheck", "cocards"];
const GAMES = (Object.keys(GAME_INFO) as TrainingGame[]).filter((g) => !TOOL_GAMES.includes(g));

export function GamesView({ who, trainings }: { who: Who | null; trainings: TrainingSession[] }) {
  const games = trainings.filter((t) => !TOOL_GAMES.includes(t.settings.game));
  return (
    <div>
      <div className="stagger grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {GAMES.map((g) => {
          const count = games.filter((t) => t.finishedAt && t.settings.game === g).length;
          return (
            <Link key={g} href={who ? startHref(g, who) : `/training/new/?game=${g}`} className="tile group flex gap-4 rounded-3xl border border-line bg-gradient-to-br from-pink-dark/25 to-surface p-5">
              <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl border border-pink/30 bg-pink/20 font-display text-2xl font-bold text-pink neon-text">{GAME_INFO[g].short}</div>
              <div className="min-w-0">
                <div className="font-display text-2xl uppercase">{GAME_INFO[g].name}</div>
                <div className="text-sm text-muted">{GAME_INFO[g].desc}</div>
                {count > 0 && <div className="mt-1 text-xs text-cyan">{count}× gespielt</div>}
              </div>
            </Link>
          );
        })}
      </div>

      <SectionTitle>Bald verfügbar</SectionTitle>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {PLANNED_GAMES.filter((g) => g.prio !== "C").map((g) => (
          <div key={g.name} className="rounded-2xl border border-dashed border-line bg-surface/60 p-3 opacity-80">
            <div className="flex items-center gap-2">
              <span className="flex-1 font-display text-lg uppercase">{g.name}</span>
              <Pill className={cx(g.prio === "A" && "border-pink/40 text-pink")}>{g.skill}</Pill>
            </div>
            <div className="mt-0.5 text-xs text-muted">{g.rules}</div>
          </div>
        ))}
      </div>

      <SectionTitle>Verlauf</SectionTitle>
      <HistoryList trainings={games} empty="Noch keine Trainings. Wähle oben ein Spiel." />
    </div>
  );
}

/** Letzte Trainings mit Ergebnis, antippen öffnet sie */
export function HistoryList({ trainings, empty }: { trainings: TrainingSession[]; empty: string }) {
  const deleteTraining = useStore((s) => s.deleteTraining);
  const recent = [...trainings].sort((a, b) => b.createdAt - a.createdAt).slice(0, 30);
  return (
    <>
      {recent.length === 0 ? <Empty>{empty}</Empty> : (
        <div className="space-y-2">
          {recent.map((t) => {
            const s = summarize(t.settings, t.events);
            return (
              <div key={t.id} className="flex items-center gap-2 rounded-xl border border-line bg-surface p-2 pl-4">
                <Link href={`/training/play/?id=${t.id}`} className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-0.5 py-1.5">
                  <span className="w-40 font-display text-lg uppercase">{GAME_INFO[t.settings.game].name}</span>
                  <span className="w-28 truncate font-display text-lg uppercase text-pink">{t.playerName}</span>
                  <span className={cx("font-semibold tabular", !t.finishedAt && "text-muted")}>{t.finishedAt ? s.scoreLabel : "läuft noch …"}</span>
                  <span className="text-xs text-muted">{settingsLabel(t.settings)} · {new Date(t.createdAt).toLocaleDateString("de-DE")}</span>
                </Link>
                <button aria-label="Training löschen" onClick={() => { if (confirm("Training löschen?")) deleteTraining(t.id); }}
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-muted active:bg-live/30">🗑</button>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
