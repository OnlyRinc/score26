// Trainingsplan und Empfehlungen. Feste, nachvollziehbare Regeln (keine KI),
// damit jede Empfehlung erklären kann, warum sie kommt.
import type { PlayerStats } from "../game";
import type { PlanItem, TrainingSession } from "../store/types";
import { cardStats, weakCards } from "./cocards";
import { GAME_INFO, settingsLabel, summarize, type TrainingGame } from "./training";

// ---------- Datum ----------

/** Lokales Datum als JJJJ-MM-TT */
export function dayKey(d: Date | number = new Date()): string {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
}

export function parseDay(day: string): Date {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(day: string, n: number): string {
  const d = parseDay(day);
  d.setDate(d.getDate() + n);
  return dayKey(d);
}

/** Tage von a bis b (b − a) */
export function daysBetween(a: string, b: string): number {
  return Math.round((parseDay(b).getTime() - parseDay(a).getTime()) / 86_400_000);
}

/** Montag der Woche, in der der Tag liegt */
export function weekStart(day: string): string {
  const wd = (parseDay(day).getDay() + 6) % 7; // Mo = 0
  return addDays(day, -wd);
}

// ---------- Plan ----------

export function playerKeyOf(t: { playerId?: string; playerName: string }): string {
  return t.playerId ?? `gast:${t.playerName}`;
}

/** Ein Spiel-Eintrag gilt als erledigt, wenn am selben Tag ein Training dieses Spiels beendet wurde. */
export function isPlanDone(p: PlanItem, trainings: TrainingSession[]): boolean {
  if (p.kind !== "game") return !!p.done;
  if (p.done) return true;
  return trainings.some((t) => t.finishedAt && t.settings.game === p.game && playerKeyOf(t) === p.playerKey && dayKey(t.finishedAt) === p.date);
}

export function planTitle(p: PlanItem): string {
  if (p.kind === "game" && p.game) return GAME_INFO[p.game].name;
  return p.title || (p.kind === "event" ? "Termin" : "Freies Training");
}

// ---------- Empfehlungen ----------

export interface Recommendation {
  id: string;
  title: string;
  reason: string;
  game?: TrainingGame;
  minutes: number;
}

/** Alternative für dieselbe Fähigkeit, wenn ein Spiel nicht mehr weiterbringt */
const ALTERNATIVE: Record<TrainingGame, TrainingGame> = {
  bobs27: "drund", drund: "fdouble", fdouble: "bobs27", atc: "drund", jdc: "bobs27",
  checkout: "catch40", catch40: "c121", c121: "checkout", c201: "catch40",
  d99: "g167", g167: "priestley", priestley: "d99", bull: "g167", halveit: "g167",
  scoring: "countup", countup: "scoring", aimcheck: "g167", cocards: "c121",
};

export const MIN_DARTS_FOR_STATS = 90;
/** Ab so vielen Checkout-Schwächen empfiehlt die App den Checkout-Trainer */
export const MIN_WEAK_CARDS = 3;

export interface CoachInput {
  today: string;
  /** Match-Statistik der letzten 30 Tage (null = keine Matches) */
  stats: PlayerStats | null;
  /** alle Trainings dieses Spielers */
  trainings: TrainingSession[];
  /** alle Plan-Einträge dieses Spielers */
  plans: PlanItem[];
}

const pct = (x: number) => `${Math.round(x * 100)} %`;

export function recommend({ today, stats, trainings, plans }: CoachInput): Recommendation[] {
  const out: Recommendation[] = [];
  const finished = trainings.filter((t) => t.finishedAt).sort((a, b) => a.finishedAt! - b.finishedAt!);

  // Turnier oder Termin in den nächsten 7 Tagen
  const event = plans
    .filter((p) => p.kind === "event" && daysBetween(today, p.date) >= 0 && daysBetween(today, p.date) <= 7)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  if (event) {
    const d = daysBetween(today, event.date);
    out.push({
      id: "event", game: "scoring", minutes: 20,
      title: d === 0 ? `Heute: ${planTitle(event)}` : `${planTitle(event)} in ${d} ${d === 1 ? "Tag" : "Tagen"}`,
      reason: "Vor einem Turnier: kürzere Einheiten und Rhythmus statt neuer Übungen.",
    });
  }

  // Noch gar keine Daten
  if (!finished.length && (!stats || stats.darts < MIN_DARTS_FOR_STATS)) {
    out.push({ id: "start-doubles", game: "bobs27", minutes: 15, title: "Starttest Doppel: Bob's 27", reason: "Erst messen, dann üben. Dieser Test zeigt, wie sicher deine Doppel sind." });
    out.push({ id: "start-scoring", game: "scoring", minutes: 10, title: "Starttest Scoring", reason: "Zeigt deinen Average ohne Gegner. Danach kann die App gezielt empfehlen." });
    return out.slice(0, 3);
  }

  // Lange Pause
  const last = finished.at(-1);
  if (last && daysBetween(dayKey(last.finishedAt!), today) >= 5) {
    const d = daysBetween(dayKey(last.finishedAt!), today);
    out.push({ id: "comeback", game: "scoring", minutes: 15, title: "Kurz wieder einsteigen", reason: `Dein letztes Training ist ${d} Tage her. Lieber 15 Minuten als gar nicht.` });
  }

  // Checkout-Zahlen, die der Spieler im Checkout-Trainer oft falsch hat
  const weak = weakCards(cardStats(trainings));
  if (weak.length >= MIN_WEAK_CARDS) {
    out.push({ id: "weak-checkouts", game: "cocards", minutes: 10, title: "Deine Checkout-Schwächen", reason: `${weak.length} Zahlen sitzen noch nicht, zum Beispiel ${weak.slice(0, 3).map((c) => c.target).join(", ")}. Der Checkout-Trainer baut daraus dein nächstes Training.` });
  }

  // Aus den Match-Statistiken
  if (stats && stats.darts >= MIN_DARTS_FOR_STATS) {
    if (stats.dartsAtDouble >= 10 && stats.checkoutRate < 0.25) {
      out.push({ id: "doubles", game: "bobs27", minutes: 15, title: "Doppel trainieren: Bob's 27", reason: `Deine Doppelquote in Matches liegt bei ${pct(stats.checkoutRate)}. Ab etwa 25 % brauchst du im Schnitt höchstens 4 Darts pro Doppel.` });
    }
    if (stats.first9Average - stats.average >= 8) {
      out.push({ id: "finishing", game: "c121", minutes: 15, title: "Finish-Bereich: 121 Checkout", reason: `Dein First-9-Average (${stats.first9Average.toFixed(1)}) liegt deutlich über dem Average (${stats.average.toFixed(1)}). Du verlierst Punkte zwischen Scoring und Finish.` });
    }
    const visits = stats.darts / 3;
    const tonRate = (stats.count100 + stats.count140 + stats.count180) / visits;
    if (tonRate < 0.1) {
      out.push({ id: "scoring", game: "d99", minutes: 15, title: "Scoring: 99 Darts auf T20", reason: `Nur ${pct(tonRate)} deiner Aufnahmen sind 100 oder mehr. Mehr Triple-Treffer heben den Average am schnellsten.` });
    }
  }

  // Stagnation: Bestwert seit 3 Wochen nicht verbessert, mindestens 3 Versuche seitdem
  const groups = new Map<string, TrainingSession[]>();
  for (const t of finished) {
    // Stapel aus Schwächen sind absichtlich schwer, ihre Quote sagt nichts über Stillstand
    if (t.settings.game === "cocards" && t.settings.s.source !== "all") continue;
    const k = `${t.settings.game}|${settingsLabel(t.settings)}`;
    groups.set(k, [...(groups.get(k) ?? []), t]);
  }
  for (const list of groups.values()) {
    if (list.length < 4) continue;
    let bestIdx = 0;
    let best = summarize(list[0].settings, list[0].events);
    list.forEach((t, i) => {
      const s = summarize(t.settings, t.events);
      if (s.higherIsBetter ? s.score > best.score : s.score < best.score) { best = s; bestIdx = i; }
    });
    const since = list.length - 1 - bestIdx;
    const bestDay = dayKey(list[bestIdx].finishedAt!);
    const game = list[0].settings.game;
    if (since >= 3 && daysBetween(bestDay, today) >= 21 && !out.some((r) => r.id === `stuck-${game}`)) {
      const alt = ALTERNATIVE[game];
      out.push({ id: `stuck-${game}`, game: alt, minutes: 20, title: `Abwechslung: ${GAME_INFO[alt].name}`, reason: `In ${GAME_INFO[game].name} hast du deinen Bestwert seit ${daysBetween(bestDay, today)} Tagen nicht verbessert. Ein anderes Spiel für dieselbe Fähigkeit hilft oft weiter.` });
    }
  }

  if (!out.length) {
    out.push({ id: "keep", game: "checkout", minutes: 30, title: "Weiter so: 30-Minuten-Einheit", reason: "Keine klare Schwäche gefunden. Aufwärmen, Scoring, Finishing und zum Schluss ein Finish unter Druck." });
  }
  return out.slice(0, 3);
}
