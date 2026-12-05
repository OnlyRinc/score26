import type { TrainingSession } from "@/lib/store/types";
import { randomCheckoutTargets, settingsLabel, summarize, type TrainingGame, type TrainingSettings } from "./training";
import { buildDeck, lastWrongCards } from "./cocards";

/** Bestwert eines Spielers (oder aller) für ein Spiel mit gleichen Einstellungen. */
export function personalBest(trainings: Record<string, TrainingSession>, ref: TrainingSession, excludeSelf = true) {
  const label = settingsLabel(ref.settings);
  let best: { score: number; label: string; at: number } | null = null;
  for (const t of Object.values(trainings)) {
    if (excludeSelf && t.id === ref.id) continue;
    if (!t.finishedAt || t.settings.game !== ref.settings.game) continue;
    if (settingsLabel(t.settings) !== label) continue;
    if ((t.playerId ?? t.playerName) !== (ref.playerId ?? ref.playerName)) continue;
    const s = summarize(t.settings, t.events);
    if (!best || (s.higherIsBetter ? s.score > best.score : s.score < best.score)) best = { score: s.score, label: s.scoreLabel, at: t.finishedAt };
  }
  return best;
}

export function sessionsFor(trainings: Record<string, TrainingSession>, game?: TrainingGame) {
  return Object.values(trainings)
    .filter((t) => !game || t.settings.game === game)
    .sort((a, b) => b.createdAt - a.createdAt);
}

/** Checkout-Karteikarten: Zahlen, die dieser Spieler zuletzt falsch beantwortet hat */
export function cocardsWrongFor(trainings: Record<string, TrainingSession>, playerId: string | undefined, playerName: string) {
  const who = playerId ?? playerName;
  return lastWrongCards(Object.values(trainings).filter((t) => (t.playerId ?? t.playerName) === who));
}

/** Legt beim Start die Reihenfolge fest (Checkout-Training: Ziele, Karteikarten: Kartenstapel) */
export function prepareSettings(s: TrainingSettings, trainings: Record<string, TrainingSession>, playerId: string | undefined, playerName: string): TrainingSettings {
  if (s.game === "checkout") return { game: "checkout", s: { ...s.s, targets: randomCheckoutTargets(s.s.min, s.s.max, s.s.rounds) } };
  if (s.game === "cocards") return { game: "cocards", s: { ...s.s, deck: buildDeck(s.s, cocardsWrongFor(trainings, playerId, playerName)) } };
  return s;
}

