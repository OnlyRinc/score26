"use client";
import type { StoredMatch, TrainingSession } from "@/lib/store/types";
import { computeMatch, matchStats } from "@/lib/game";
import { GAME_INFO, settingsLabel, summarize, type TrainingGame } from "@/lib/training/training";
import { Card, Empty } from "@/components/ui";
import { SectionTitle, Sparkline, type Who } from "./shared";

export function ProgressView({ who, matches, trainings }: { who: Who; matches: StoredMatch[]; trainings: TrainingSession[] }) {
  // Matches des Spielers, älteste zuerst
  const matchRows = matches
    .filter((m) => m.finishedAt)
    .sort((a, b) => a.createdAt - b.createdAt)
    .map((m) => {
      const idx = m.setup.players.findIndex((p) => p.playerId === who.playerId);
      if (idx < 0) return null;
      const s = matchStats(computeMatch(m.setup, m.visits), idx);
      return s.darts ? s : null;
    })
    .filter((x) => x !== null);

  // Trainings gruppiert nach Spiel + Einstellungen
  const groups = new Map<string, { game: TrainingGame; label: string; list: TrainingSession[] }>();
  for (const t of trainings.filter((t) => t.finishedAt).sort((a, b) => a.finishedAt! - b.finishedAt!)) {
    const label = settingsLabel(t.settings);
    const k = `${t.settings.game}|${label}`;
    const g = groups.get(k) ?? { game: t.settings.game, label, list: [] };
    g.list.push(t);
    groups.set(k, g);
  }
  const trainingCards = [...groups.values()].sort((a, b) => b.list.length - a.list.length);

  return (
    <div>
      <SectionTitle>Matches</SectionTitle>
      {!who.playerId ? <Empty>Match-Statistiken gibt es nur für angelegte Spieler.</Empty> : matchRows.length === 0 ? (
        <Empty>Noch keine beendeten Matches.</Empty>
      ) : (
        <div className="grid gap-3 sm:grid-cols-3">
          <StatCard title="Average" values={matchRows.map((s) => s.average)} fmt={(v) => v.toFixed(1)} />
          <StatCard title="First 9" values={matchRows.map((s) => s.first9Average)} fmt={(v) => v.toFixed(1)} />
          <StatCard title="Doppelquote" values={matchRows.filter((s) => s.dartsAtDouble).map((s) => s.checkoutRate * 100)} fmt={(v) => `${Math.round(v)} %`} />
        </div>
      )}

      <SectionTitle>Trainings</SectionTitle>
      {trainingCards.length === 0 ? <Empty>Noch keine beendeten Trainings.</Empty> : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {trainingCards.map((g) => {
            const sums = g.list.map((t) => summarize(t.settings, t.events));
            const scores = sums.map((s) => s.score);
            const hib = sums[0].higherIsBetter;
            const best = hib ? Math.max(...scores) : Math.min(...scores);
            const bestLabel = sums[scores.indexOf(best)].scoreLabel;
            return (
              <Card key={`${g.game}|${g.label}`}>
                <div className="font-display text-xl uppercase leading-tight">{GAME_INFO[g.game].name}</div>
                <div className="mb-2 text-xs text-muted">{g.label} · {g.list.length}× gespielt</div>
                <Sparkline values={hib ? scores : scores.map((s) => -s)} />
                <div className="mt-2 flex justify-between text-sm">
                  <span><span className="text-muted">Letztes: </span>{sums.at(-1)!.scoreLabel}</span>
                  <span><span className="text-muted">Bestes: </span><span className="text-cyan">{bestLabel}</span></span>
                </div>
              </Card>
            );
          })}
        </div>
      )}
      <p className="mt-4 text-xs text-muted">Die Kurven zeigen nach oben, wenn du besser wirst, auch bei Spielen, in denen weniger Darts besser sind.</p>
    </div>
  );
}

function StatCard({ title, values, fmt }: { title: string; values: number[]; fmt: (v: number) => string }) {
  const last10 = values.slice(-10);
  const avg = last10.length ? last10.reduce((a, b) => a + b, 0) / last10.length : 0;
  return (
    <Card>
      <div className="text-sm text-muted">{title}</div>
      <div className="font-display text-3xl">{values.length ? fmt(avg) : "–"}</div>
      <div className="mb-1 text-xs text-muted">Schnitt der letzten {last10.length} Matches</div>
      <Sparkline values={values.slice(-30)} />
    </Card>
  );
}
