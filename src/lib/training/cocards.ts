// Checkout-Karteikarten: Eine Zahl wird gezeigt, der Spieler gibt seinen Weg Dart für Dart ein.
// Richtig ist jeder gültige Weg mit Doppel zum Schluss und der kleinstmöglichen Zahl an Darts.
// Wie bei den anderen Spielen wird alles rein aus den Eingaben berechnet.
import { dartLabel, dartValue, isDouble } from "../game/darts";
import { minDartsToFinish, suggestCheckout } from "../game/checkout";
import type { Dart } from "../game/types";
import type { Summary, TrainingEvent } from "./training";

export interface CocardsSettings {
  /** 2 = 2-Dart-Wege (41–110), 3 = 3-Dart-Wege (99–170), 0 = beide */
  mode: 0 | 2 | 3;
  /** Anzahl Karten, 0 = alle */
  cards: number;
  /** Sekunden pro Karte, 0 = ohne Zeit */
  time: number;
  /** smart = an die Schwächen des Spielers angepasst, all = zufällig, wrong = nur Schwächen */
  source: "smart" | "all" | "wrong";
  /** Wahrscheinlichkeit für einen Fehlwurf pro Dart in Prozent, 0 oder leer = aus */
  miss?: number;
  /** true = der Rest wird während der Aufnahme nicht angezeigt, wie im echten Spiel */
  hideRest?: boolean;
  /** Reihenfolge der Karten, wird beim Start festgelegt */
  deck: number[];
}

export const CO_MODES: { value: 0 | 2 | 3; label: string }[] = [
  { value: 2, label: "2 Darts" },
  { value: 3, label: "3 Darts" },
  { value: 0, label: "Beide" },
];

export const CO_MISS: { value: number; label: string }[] = [
  { value: 0, label: "Aus" },
  { value: 15, label: "Selten" },
  { value: 30, label: "Manchmal" },
  { value: 50, label: "Oft" },
];

/** Alle Zahlen, die genau so viele Darts brauchen wie der Modus verlangt */
export function cardPool(mode: 0 | 2 | 3): number[] {
  const out: number[] = [];
  for (let n = 41; n <= 170; n++) {
    const m = minDartsToFinish(n, "double");
    if (m === null || m < 2) continue;
    if (mode === 0 || m === mode) out.push(n);
  }
  return out;
}

export function shuffle<T>(list: T[], rand = Math.random): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Gehört die Zahl zum gewählten Modus? Anders als cardPool auch unter 41 und einzelne Doppel, denn solche Reste entstehen nach Fehlwürfen. */
const inMode = (n: number, mode: 0 | 2 | 3) => {
  const m = minDartsToFinish(n, "double");
  return m !== null && (mode === 0 || Math.max(m, 2) === mode);
};

/** Höchstens so viel vom persönlichen Stapel sind Schwächen, der Rest ist neu oder zum Auffrischen */
const WEAK_SHARE = 0.6;

/** Stellt den Kartenstapel zusammen. `stats` = Lernstand des Spielers aus cardStats(). */
export function buildDeck(s: CocardsSettings, stats: CardStat[] = [], rand = Math.random): number[] {
  const pool = cardPool(s.mode);
  if (s.source === "all") {
    const deck = shuffle(pool, rand);
    return s.cards > 0 ? deck.slice(0, s.cards) : deck;
  }
  const weak = weakCards(stats).map((c) => c.target).filter((n) => inMode(n, s.mode));
  if (s.source === "wrong") return shuffle(weak, rand);

  const seen = new Set(stats.map((c) => c.target));
  const isWeak = new Set(weak);
  const fresh = shuffle(pool.filter((n) => !seen.has(n)), rand);
  // was sitzt: am längsten nicht geübt zuerst
  const known = stats.filter((c) => !isWeak.has(c.target) && pool.includes(c.target)).sort((a, b) => a.lastAt - b.lastAt).map((c) => c.target);
  const size = s.cards > 0 ? s.cards : weak.length + fresh.length + known.length;
  const deck = weak.slice(0, s.cards > 0 ? Math.ceil(size * WEAK_SHARE) : weak.length);
  const refresh = known.splice(0, Math.floor((size - deck.length) / 3));
  // Reicht eine Gruppe nicht aus, füllen die anderen auf
  deck.push(...refresh, ...[...fresh, ...known, ...weak.slice(deck.length)].slice(0, size - deck.length - refresh.length));
  return shuffle(deck, rand);
}

// ---------- Weg als Text speichern ("T20 T19 D12") ----------
export function routeToText(darts: Dart[]): string {
  return darts.map(dartLabel).join(" ");
}
export function parseDart(label: string): Dart | null {
  if (label === "0") return { segment: 0, multiplier: 1 };
  if (label === "Bull") return { segment: 25, multiplier: 2 };
  if (label === "25") return { segment: 25, multiplier: 1 };
  const m = /^([TD]?)(\d{1,2})$/.exec(label);
  if (!m) return null;
  const seg = Number(m[2]);
  if (seg < 1 || seg > 20) return null;
  return { segment: seg, multiplier: m[1] === "T" ? 3 : m[1] === "D" ? 2 : 1 };
}
export function parseRoute(text: string): Dart[] {
  return text.trim() ? text.trim().split(/\s+/).map(parseDart).filter((d): d is Dart => !!d) : [];
}

/** Ein Wurf aufs Board: gezielt auf `aim`, gelandet in `hit` (gleich, wenn getroffen) */
export interface Throw { aim: Dart; hit: Dart }
const isMiss = (t: Throw) => dartLabel(t.aim) !== dartLabel(t.hit);

/** Würfe als Text: "9>14 7 D10" heißt auf die 9 gezielt, 14 getroffen, dann 7 und D10 */
export function throwsToText(list: Throw[]): string {
  return list.map((t) => (isMiss(t) ? `${dartLabel(t.aim)}>${dartLabel(t.hit)}` : dartLabel(t.hit))).join(" ");
}
export function parseThrows(text: string): Throw[] {
  return text.trim().split(/\s+/).flatMap((token) => {
    const [a, b] = token.split(">");
    const aim = parseDart(a), hit = b === undefined ? aim : parseDart(b);
    return aim && hit ? [{ aim, hit }] : [];
  });
}
/** Für die Anzeige: "9→14 7 D10" */
export const prettyRoute = (route: string) => route.replace(/>/g, "→");

export function restAfter(target: number, list: Throw[]): number {
  return target - list.reduce((a, t) => a + dartValue(t.hit), 0);
}

/** Aufgabe ab dem letzten Fehlwurf: neuer Rest und die Darts danach */
export function sinceMiss(target: number, list: Throw[]): { missed: boolean; rest: number; darts: Dart[] } {
  const i = list.findLastIndex(isMiss);
  return { missed: i >= 0, rest: restAfter(target, list.slice(0, i + 1)), darts: list.slice(i + 1).map((t) => t.hit) };
}

/** Ist der Spieler mit diesem Dart (falls er trifft) noch auf einem richtigen Weg? Nur dann gibt es Fehlwürfe. */
export function onTrack(target: number, list: Throw[], aim: Dart): boolean {
  const { rest, darts } = sinceMiss(target, list);
  const all = [...darts, aim];
  const need = minDartsToFinish(rest, "double");
  const left = rest - all.reduce((a, d) => a + dartValue(d), 0);
  if (left === 0) return isDouble(aim) && need === all.length;
  return need !== null && minDartsToFinish(left, "double") === need - all.length;
}

/** Prüft Würfe mit Fehlwürfen: Nach einem Fehlwurf zählt der beste Weg für den neuen Rest. */
export function checkThrows(target: number, list: Throw[]): RouteCheck {
  const { missed, rest, darts } = sinceMiss(target, list);
  if (missed && !darts.length) return { ok: false, reason: `Rest ${rest} nicht zu Ende geworfen` };
  return checkRoute(rest, darts);
}

export interface RouteCheck { ok: boolean; reason: string }

/** Prüft einen eingegebenen Weg */
export function checkRoute(target: number, darts: Dart[]): RouteCheck {
  const need = minDartsToFinish(target, "double") ?? 3;
  if (!darts.length) return { ok: false, reason: "Keine Antwort" };
  const sum = darts.reduce((a, d) => a + dartValue(d), 0);
  if (sum !== target) return { ok: false, reason: sum > target ? `Zu viel: ${sum} statt ${target}` : `Zu wenig: ${sum} statt ${target}` };
  if (!isDouble(darts[darts.length - 1])) return { ok: false, reason: "Der letzte Dart muss ein Doppel sein" };
  if (darts.length > need) return { ok: false, reason: `Geht mit ${need} ${need === 1 ? "Dart" : "Darts"}` };
  return { ok: true, reason: "" };
}

/** Übliche Wege nach gängigen Checkout-Tabellen (Profi-Standard, Doppel-Out) */
export const STANDARD_ROUTES: Record<number, string> = {
  170: "T20 T20 Bull",
  167: "T20 T19 Bull",
  164: "T20 T18 Bull",
  161: "T20 T17 Bull",
  160: "T20 T20 D20",
  158: "T20 T20 D19",
  157: "T20 T19 D20",
  156: "T20 T20 D18",
  155: "T20 T19 D19",
  154: "T20 T18 D20",
  153: "T20 T19 D18",
  152: "T20 T20 D16",
  151: "T20 T17 D20",
  150: "T20 T18 D18",
  149: "T20 T19 D16",
  148: "T20 T16 D20",
  147: "T20 T17 D18",
  146: "T20 T18 D16",
  145: "T20 T15 D20",
  144: "T20 T20 D12",
  143: "T20 T17 D16",
  142: "T20 T14 D20",
  141: "T20 T19 D12",
  140: "T20 T20 D10",
  139: "T20 T13 D20",
  138: "T20 T18 D12",
  137: "T20 T19 D10",
  136: "T20 T20 D8",
  135: "T20 T17 D12",
  134: "T20 T14 D16",
  133: "T20 T19 D8",
  132: "T20 T16 D12",
  131: "T20 T13 D16",
  130: "T20 T20 D5",
  129: "T19 T16 D12",
  128: "T18 T14 D16",
  127: "T20 T17 D8",
  126: "T19 T19 D6",
  125: "25 T20 D20",
  124: "T20 T16 D8",
  123: "T19 T16 D9",
  122: "T18 T20 D4",
  121: "T20 T11 D14",
  120: "T20 20 D20",
  119: "T19 T12 D13",
  118: "T20 18 D20",
  117: "T20 17 D20",
  116: "T20 16 D20",
  115: "T20 15 D20",
  114: "T20 14 D20",
  113: "T20 13 D20",
  112: "T20 12 D20",
  111: "T20 19 D16",
  110: "T20 Bull",
  109: "T20 9 D20",
  108: "T20 16 D16",
  107: "T19 Bull",
  106: "T20 14 D16",
  105: "T20 13 D16",
  104: "T18 Bull",
  103: "T19 6 D20",
  102: "T20 10 D16",
  101: "T17 Bull",
  100: "T20 D20",
  99: "T19 10 D16",
  98: "T20 D19",
  97: "T19 D20",
  96: "T20 D18",
  95: "T19 D19",
  94: "T18 D20",
  93: "T19 D18",
  92: "T20 D16",
  91: "T17 D20",
  90: "T20 D15",
  89: "T19 D16",
  88: "T16 D20",
  87: "T17 D18",
  86: "T18 D16",
  85: "T15 D20",
  84: "T20 D12",
  83: "T17 D16",
  82: "Bull D16",
  81: "T19 D12",
  80: "T20 D10",
  79: "T19 D11",
  78: "T18 D12",
  77: "T19 D10",
  76: "T20 D8",
  75: "T17 D12",
  74: "T14 D16",
  73: "T19 D8",
  72: "T16 D12",
  71: "T13 D16",
  70: "T18 D8",
  69: "T19 D6",
  68: "T20 D4",
  67: "T17 D8",
  66: "T10 D18",
  65: "T19 D4",
  64: "T16 D8",
  63: "T13 D12",
  62: "T10 D16",
  61: "T15 D8",
  60: "20 D20",
  59: "19 D20",
  58: "18 D20",
  57: "17 D20",
  56: "16 D20",
  55: "15 D20",
  54: "14 D20",
  53: "13 D20",
  52: "12 D20",
  51: "11 D20",
  49: "9 D20",
  48: "16 D16",
  47: "15 D16",
  46: "6 D20",
  45: "13 D16",
  44: "12 D16",
  43: "3 D20",
  42: "10 D16",
  41: "9 D16",
};

/** Üblicher Weg zum Vergleich */
export function standardRoute(target: number): string {
  if (STANDARD_ROUTES[target]) return STANDARD_ROUTES[target];
  const r = suggestCheckout(target, "double", 3);
  return r ? routeToText(r) : "–";
}

/** Üblicher Weg, nach einem Fehlwurf ab dem neuen Rest */
export function solutionFor(target: number, route: string): { rest: number; missed: boolean; route: string } {
  const { rest, missed } = sinceMiss(target, parseThrows(route));
  return { rest, missed, route: standardRoute(rest) };
}

export interface CardResult { target: number; route: string; ok: boolean; timeout: boolean; reason: string }
/**
 * Die Zahl, an der eine falsche Antwort gescheitert ist. Fehlwürfe gibt es nur auf richtigem Weg, also war
 * die Startzahl bis dahin richtig und der Fehler gehört zum neuen Rest (109, T20 landet in der 20: die 89).
 */
export function failedNumber(r: { target: number; route: string }): number {
  const { missed, rest } = sinceMiss(r.target, parseThrows(r.route));
  return missed && minDartsToFinish(rest, "double") !== null ? rest : r.target;
}
/** Alle Zahlen, an denen der Spieler gescheitert ist, jede einmal und sortiert */
export const failedNumbers = (results: CardResult[]): number[] =>
  [...new Set(results.filter((r) => !r.ok).map(failedNumber))].sort((a, b) => a - b);

export interface CocardsState { index: number; target: number | null; results: CardResult[]; right: number; finished: boolean }

/** Eingabe: v = 1 richtig / 0 falsch, r = eingegebener Weg ("" = Zeit abgelaufen oder übersprungen) */
export function computeCocards(s: CocardsSettings, events: TrainingEvent[]): CocardsState {
  const results: CardResult[] = [];
  for (const e of events) {
    if (results.length >= s.deck.length) break;
    const target = s.deck[results.length];
    const route = e.r ?? "";
    const c = route ? checkThrows(target, parseThrows(route)) : { ok: false, reason: "Zeit abgelaufen oder übersprungen" };
    results.push({ target, route, ok: c.ok, timeout: !route, reason: c.reason });
  }
  const index = results.length;
  return {
    index,
    target: index < s.deck.length ? s.deck[index] : null,
    results,
    right: results.filter((r) => r.ok).length,
    finished: s.deck.length > 0 && index >= s.deck.length,
  };
}

export function summaryCocards(s: CocardsSettings, ev: TrainingEvent[]): Summary {
  const st = computeCocards(s, ev);
  const n = st.results.length;
  const wrong = st.results.filter((r) => !r.ok);
  return {
    finished: st.finished,
    score: n ? Math.round((st.right / n) * 100) : 0,
    scoreLabel: `${st.right}/${n} richtig`,
    higherIsBetter: true,
    details: [
      ["Quote", n ? `${Math.round((st.right / n) * 100)} %` : "–"],
      ["Falsch", wrong.length ? failedNumbers(wrong).join(", ") : "keine"],
      ["Zeit abgelaufen", String(st.results.filter((r) => r.timeout).length)],
    ],
  };
}

export function cocardsLabel(s: CocardsSettings): string {
  const mode = s.mode === 2 ? "2-Dart-Wege" : s.mode === 3 ? "3-Dart-Wege" : "2- und 3-Dart-Wege";
  return `${mode} · ${s.cards ? `${s.cards} Karten` : "alle Karten"} · ${s.time ? `${s.time} s` : "ohne Zeit"}${s.miss ? ` · Fehlwürfe ${(CO_MISS.find((m) => m.value === s.miss)?.label ?? `${s.miss} %`).toLowerCase()}` : ""}${s.hideRest ? " · ohne Rest" : ""}${s.source === "wrong" ? " · nur Schwächen" : s.source === "smart" ? " · für dich" : ""}`;
}

// ---------- Lernstand pro Zahl ----------
/** So viele Trainings hintereinander muss eine Schwäche richtig sein, bis sie wieder sitzt */
export const MASTERED = 2;

export interface CardStat {
  target: number;
  seen: number;
  wrong: number;
  /** Trainings hintereinander richtig seit dem letzten Fehler */
  streak: number;
  /** Zeitpunkt des letzten Trainings mit dieser Zahl */
  lastAt: number;
}

interface SessionLike { settings: { game: string; s: unknown }; events: TrainingEvent[]; createdAt: number }

/** Lernstand eines Spielers aus allen bisherigen Checkout-Trainings */
export function cardStats(sessions: SessionLike[]): CardStat[] {
  const map = new Map<number, CardStat>();
  for (const t of [...sessions].sort((a, b) => a.createdAt - b.createdAt)) {
    if (t.settings.game !== "cocards") continue;
    const counted = new Set<number>(); // pro Training höchstens ein Schritt Richtung "sitzt"
    for (const r of computeCocards(t.settings.s as CocardsSettings, t.events).results) {
      // richtig nach Fehlwurf: Startzahl und neuer Rest saßen beide
      for (const n of r.ok ? new Set([r.target, failedNumber(r)]) : [failedNumber(r)]) {
        const c = map.get(n) ?? { target: n, seen: 0, wrong: 0, streak: 0, lastAt: 0 };
        c.seen++;
        c.lastAt = t.createdAt;
        if (!r.ok) { c.wrong++; c.streak = 0; }
        else if (!counted.has(n)) c.streak++;
        counted.add(n);
        map.set(n, c);
      }
    }
  }
  return [...map.values()];
}

/** Schwächen: schon falsch gewesen und seitdem noch nicht oft genug richtig. Die schlimmsten zuerst. */
export function weakCards(stats: CardStat[]): CardStat[] {
  return stats
    .filter((c) => c.wrong > 0 && c.streak < MASTERED)
    .sort((a, b) => a.streak - b.streak || b.wrong - a.wrong || b.lastAt - a.lastAt || a.target - b.target);
}
