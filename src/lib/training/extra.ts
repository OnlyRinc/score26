// Zweite Welle Trainingsspiele (aus der Wissensbasis, Priorität A).
// Wie in training.ts: jeder Stand wird rein aus den Eingaben berechnet.
import { evaluateVisit } from "../game/match";
import type { Summary, TrainingEvent } from "./training";
import { centerOf, estimateSpread, expectedScore, relativeTo } from "./aim";
import { cocardsLabel, summaryCocards, type CocardsSettings } from "./cocards";

export type ExtraGame = "jdc" | "drund" | "fdouble" | "catch40" | "g167" | "priestley" | "halveit" | "bull" | "c201" | "countup" | "aimcheck" | "cocards";

export interface JdcSettings { variant: "standard" }
export interface DrundSettings { bull: boolean }
export interface FdoubleSettings { double: number; darts: number }
export interface Catch40Settings { from: number; to: number }
export interface G167Settings { rounds: number }
export interface PriestleySettings { from: number }
export interface HalveItSettings { start: number }
export interface BullSettings { darts: number }
export interface C201Settings { start: number }
export interface CountupSettings { visits: number }
export interface AimcheckSettings { darts: number; /** Zielfeld, z. B. "Bull", "T20", "D16" (ältere Einträge: Bull) */ target?: string }

export type ExtraSettings =
  | { game: "jdc"; s: JdcSettings }
  | { game: "drund"; s: DrundSettings }
  | { game: "fdouble"; s: FdoubleSettings }
  | { game: "catch40"; s: Catch40Settings }
  | { game: "g167"; s: G167Settings }
  | { game: "priestley"; s: PriestleySettings }
  | { game: "halveit"; s: HalveItSettings }
  | { game: "bull"; s: BullSettings }
  | { game: "c201"; s: C201Settings }
  | { game: "countup"; s: CountupSettings }
  | { game: "aimcheck"; s: AimcheckSettings }
  | { game: "cocards"; s: CocardsSettings };

export const EXTRA_INFO: Record<ExtraGame, { name: string; short: string; desc: string }> = {
  jdc: { name: "JDC Challenge", short: "JDC", desc: "Test der Junior Darts Corporation: Shanghai 10–15, alle Doppel, Shanghai 15–20. Ergebnis mit Stufe." },
  drund: { name: "Doppel-Runde", short: "DR", desc: "D1 bis D20 (und Bull) der Reihe nach. Weiter nur bei Treffer, wenige Darts sind gut." },
  fdouble: { name: "Lieblingsdoppel", short: "LD", desc: "Viele Darts auf ein Doppel deiner Wahl. Zeigt deine echte Trefferquote." },
  catch40: { name: "Catch 40", short: "C40", desc: "Jede Zahl von 61 bis 100 in höchstens 6 Darts checken. Schnell = mehr Punkte." },
  g167: { name: "167", short: "167", desc: "Pro Runde je ein Dart auf T20, T19 und Bull. Trainiert den Zielwechsel." },
  priestley: { name: "Priestley Trebles", short: "PT", desc: "3 Darts auf jedes Triple von T10 bis T20. Maximal 33 Treffer." },
  halveit: { name: "Halve-It", short: "½", desc: "Jede Runde ein Ziel. Triffst du es gar nicht, wird dein Punktestand halbiert." },
  bull: { name: "Bull-Training", short: "B", desc: "Alle Darts aufs Bull. Zählt Single-Bull und Bull getrennt." },
  c201: { name: "201 Challenge", short: "201", desc: "201 mit Doppel-Out in so wenig Darts wie möglich." },
  countup: { name: "Count-Up", short: "CU", desc: "8 Aufnahmen, jeder Punkt zählt. Maximal 1.440." },
  aimcheck: { name: "Ziel-Check", short: "🎯", desc: "Wirf auf ein Feld deiner Wahl und tippe an, wo jeder Dart steckt. Danach zeigt die App, ob du besser auf T20 oder T19 zielst." },
  cocards: { name: "Checkout-Trainer", short: "CT", desc: "Eine Zahl erscheint, du wirfst deinen Weg per Tippen aufs Board. Ab und zu geht ein Dart daneben und du checkst den neuen Rest." },
};

export function extraDefaults(game: ExtraGame): ExtraSettings {
  switch (game) {
    case "jdc": return { game, s: { variant: "standard" } };
    case "drund": return { game, s: { bull: true } };
    case "fdouble": return { game, s: { double: 16, darts: 50 } };
    case "catch40": return { game, s: { from: 61, to: 100 } };
    case "g167": return { game, s: { rounds: 10 } };
    case "priestley": return { game, s: { from: 10 } };
    case "halveit": return { game, s: { start: 40 } };
    case "bull": return { game, s: { darts: 30 } };
    case "c201": return { game, s: { start: 201 } };
    case "countup": return { game, s: { visits: 8 } };
    case "aimcheck": return { game, s: { darts: 50, target: "T20" } };
    case "cocards": return { game, s: { mode: 2, cards: 20, time: 30, source: "smart", miss: 30, deck: [] } };
  }
}

const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)} %` : "–");
const segName = (n: number) => (n === 25 ? "Bull" : String(n));
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v | 0));

// ---------------- JDC Challenge ----------------
// Teil 1: Shanghai 10–15 (je 3 Darts, Punkte = Zahl × Ring, Shanghai = S+D+T in einer Aufnahme: +100)
// Teil 2: je 1 Dart auf D1–D20 und Bull (Treffer 50 Punkte, Bull 100 Punkte)
// Teil 3: Shanghai 15–20 wie Teil 1
export type JdcStep = { part: 1 | 2 | 3; target: number; dart: number };
export const JDC_STEPS: JdcStep[] = [
  ...[10, 11, 12, 13, 14, 15].flatMap((t) => [0, 1, 2].map((d) => ({ part: 1 as const, target: t, dart: d }))),
  ...[...Array.from({ length: 20 }, (_, i) => i + 1), 25].map((t) => ({ part: 2 as const, target: t, dart: 0 })),
  ...[15, 16, 17, 18, 19, 20].flatMap((t) => [0, 1, 2].map((d) => ({ part: 3 as const, target: t, dart: d }))),
];
export const JDC_GRADES: { min: number; name: string; color: string }[] = [
  { min: 850, name: "Schwarz", color: "#111" },
  { min: 700, name: "Rot", color: "#ef3340" },
  { min: 600, name: "Blau", color: "#3b82f6" },
  { min: 450, name: "Grün", color: "#3ddc84" },
  { min: 300, name: "Gelb", color: "#facc15" },
  { min: 150, name: "Lila", color: "#a855f7" },
  { min: 0, name: "Weiß", color: "#f5f5f5" },
];
export function jdcGrade(score: number) {
  return JDC_GRADES.find((g) => score >= g.min)!;
}
export interface JdcState { index: number; step: JdcStep | null; part1: number; part2: number; part3: number; total: number; shanghais: number; doublesHit: number; finished: boolean; visit: number[] }

export function computeJdc(_s: JdcSettings, events: TrainingEvent[]): JdcState {
  const st: JdcState = { index: 0, step: JDC_STEPS[0], part1: 0, part2: 0, part3: 0, total: 0, shanghais: 0, doublesHit: 0, finished: false, visit: [] };
  let visit: number[] = [];
  for (const e of events) {
    if (st.index >= JDC_STEPS.length) break;
    const step = JDC_STEPS[st.index];
    if (step.part === 2) {
      const hit = step.target === 25 ? e.v >= 2 : e.v >= 1;
      if (hit) { st.part2 += step.target === 25 ? 100 : 50; st.doublesHit++; }
    } else {
      const m = clamp(e.v, 0, 3);
      visit.push(m);
      const pts = step.target * m;
      if (step.part === 1) st.part1 += pts; else st.part3 += pts;
      if (step.dart === 2) {
        if (visit.includes(1) && visit.includes(2) && visit.includes(3)) {
          st.shanghais++;
          if (step.part === 1) st.part1 += 100; else st.part3 += 100;
        }
        visit = [];
      }
    }
    st.index++;
  }
  st.visit = visit;
  st.step = JDC_STEPS[st.index] ?? null;
  st.total = st.part1 + st.part2 + st.part3;
  st.finished = st.index >= JDC_STEPS.length;
  return st;
}
function summaryJdc(s: JdcSettings, ev: TrainingEvent[]): Summary {
  const st = computeJdc(s, ev);
  return {
    finished: st.finished, score: st.total, scoreLabel: `${st.total} · ${jdcGrade(st.total).name}`, higherIsBetter: true,
    details: [
      ["Punkte", String(st.total)],
      ["Stufe", jdcGrade(st.total).name],
      ["Teil 1 / 2 / 3", `${st.part1} / ${st.part2} / ${st.part3}`],
      ["Doppel getroffen", `${st.doublesHit} von 21`],
      ["Shanghais", String(st.shanghais)],
    ],
  };
}

// ---------------- Doppel-Runde ----------------
export interface DrundState { index: number; sequence: number[]; thrown: number; finished: boolean }
export function drundSequence(s: DrundSettings) {
  return [...Array.from({ length: 20 }, (_, i) => i + 1), ...(s.bull ? [25] : [])];
}
export function computeDrund(s: DrundSettings, events: TrainingEvent[]): DrundState {
  const sequence = drundSequence(s);
  let index = 0, thrown = 0;
  for (const e of events) {
    if (index >= sequence.length) break;
    thrown++;
    if (e.v > 0) index++;
  }
  return { index, sequence, thrown, finished: index >= sequence.length };
}
function summaryDrund(s: DrundSettings, ev: TrainingEvent[]): Summary {
  const st = computeDrund(s, ev);
  return {
    finished: st.finished, score: st.thrown, scoreLabel: `${st.thrown} Darts`, higherIsBetter: false,
    details: [
      ["Benötigte Darts", String(st.thrown)],
      ["Doppelquote", pct(st.index, st.thrown)],
      ["Ø Darts pro Doppel", st.index ? (st.thrown / st.index).toFixed(1) : "–"],
    ],
  };
}

// ---------------- Lieblingsdoppel ----------------
export interface FdoubleState { thrown: number; hits: number; streak: number; bestStreak: number; finished: boolean }
export function computeFdouble(s: FdoubleSettings, events: TrainingEvent[]): FdoubleState {
  const st: FdoubleState = { thrown: 0, hits: 0, streak: 0, bestStreak: 0, finished: false };
  for (const e of events.slice(0, s.darts)) {
    st.thrown++;
    if (e.v > 0) { st.hits++; st.streak++; st.bestStreak = Math.max(st.bestStreak, st.streak); } else st.streak = 0;
  }
  st.finished = st.thrown >= s.darts;
  return st;
}
function summaryFdouble(s: FdoubleSettings, ev: TrainingEvent[]): Summary {
  const st = computeFdouble(s, ev);
  return {
    finished: st.finished, score: st.hits, scoreLabel: `${st.hits} Treffer (${pct(st.hits, st.thrown)})`, higherIsBetter: true,
    details: [
      ["Treffer", `${st.hits} von ${st.thrown}`],
      ["Quote", pct(st.hits, st.thrown)],
      ["Längste Serie", String(st.bestStreak)],
    ],
  };
}

// ---------------- Catch 40 ----------------
// Pro Zahl max. 6 Darts. 2 Darts = 3 Punkte, 3 Darts = 2 Punkte, 4–6 Darts = 1 Punkt.
export function catch40Points(darts: number) {
  if (darts <= 0) return 0;
  if (darts <= 2) return 3;
  if (darts === 3) return 2;
  return darts <= 6 ? 1 : 0;
}
export interface Catch40State { target: number | null; done: number; total: number; points: number; checked: number; finished: boolean }
export function computeCatch40(s: Catch40Settings, events: TrainingEvent[]): Catch40State {
  const total = s.to - s.from + 1;
  const ev = events.slice(0, total);
  const points = ev.reduce((a, e) => a + catch40Points(e.v), 0);
  return { target: ev.length < total ? s.from + ev.length : null, done: ev.length, total, points, checked: ev.filter((e) => e.v > 0).length, finished: ev.length >= total };
}
function summaryCatch40(s: Catch40Settings, ev: TrainingEvent[]): Summary {
  const st = computeCatch40(s, ev);
  return {
    finished: st.finished, score: st.points, scoreLabel: `${st.points} Punkte`, higherIsBetter: true,
    details: [
      ["Punkte", `${st.points} von ${st.total * 3}`],
      ["Gecheckt", `${st.checked} von ${st.done} (${pct(st.checked, st.done)})`],
      ["In 2 Darts", String(ev.slice(0, st.total).filter((e) => e.v > 0 && e.v <= 2).length)],
    ],
  };
}

// ---------------- 167 ----------------
export const G167_TARGETS = [20, 19, 25];
export interface G167State { round: number; dart: number; points: number; t20: number; t19: number; bulls: number; outer: number; finished: boolean }
export function computeG167(s: G167Settings, events: TrainingEvent[]): G167State {
  const st: G167State = { round: 0, dart: 0, points: 0, t20: 0, t19: 0, bulls: 0, outer: 0, finished: false };
  for (const e of events.slice(0, s.rounds * 3)) {
    const target = G167_TARGETS[st.dart];
    if (target === 25) {
      const m = clamp(e.v, 0, 2);
      st.points += m * 25;
      if (m === 2) st.bulls++; else if (m === 1) st.outer++;
    } else {
      const m = clamp(e.v, 0, 3);
      st.points += m * target;
      if (m === 3) { if (target === 20) st.t20++; else st.t19++; }
    }
    st.dart++;
    if (st.dart === 3) { st.dart = 0; st.round++; }
  }
  st.finished = st.round >= s.rounds;
  return st;
}
function summaryG167(s: G167Settings, ev: TrainingEvent[]): Summary {
  const st = computeG167(s, ev);
  return {
    finished: st.finished, score: st.points, scoreLabel: `${st.points} Punkte`, higherIsBetter: true,
    details: [
      ["Punkte", `${st.points} von ${s.rounds * 167}`],
      ["T20 / T19 getroffen", `${st.t20} / ${st.t19} von ${s.rounds}`],
      ["Bull / Single-Bull", `${st.bulls} / ${st.outer}`],
    ],
  };
}

// ---------------- Priestley Trebles ----------------
export interface PriestleyState { index: number; targets: number[]; hits: number; perTarget: number[]; finished: boolean }
export function computePriestley(s: PriestleySettings, events: TrainingEvent[]): PriestleyState {
  const targets = Array.from({ length: 21 - s.from }, (_, i) => s.from + i);
  const perTarget = events.slice(0, targets.length).map((e) => clamp(e.v, 0, 3));
  return { index: perTarget.length, targets, hits: perTarget.reduce((a, b) => a + b, 0), perTarget, finished: perTarget.length >= targets.length };
}
function summaryPriestley(s: PriestleySettings, ev: TrainingEvent[]): Summary {
  const st = computePriestley(s, ev);
  const max = st.targets.length * 3;
  const best = st.perTarget.reduce((b, h, i) => (h > b.h ? { h, t: st.targets[i] } : b), { h: 0, t: 0 });
  return {
    finished: st.finished, score: st.hits, scoreLabel: `${st.hits}/${max} Trebles`, higherIsBetter: true,
    details: [
      ["Trebles", `${st.hits} von ${max} (${pct(st.hits, max)})`],
      ["Bestes Triple", best.h ? `T${best.t} (${best.h}×)` : "–"],
      ["Ohne Treffer", st.targets.filter((_, i) => st.perTarget[i] === 0).map((t) => `T${t}`).join(", ") || "keins"],
    ],
  };
}

// ---------------- Halve-It ----------------
export type HalveTarget = { kind: "num"; n: number } | { kind: "double" } | { kind: "triple" } | { kind: "bull" };
export const HALVE_TARGETS: HalveTarget[] = [
  { kind: "num", n: 20 }, { kind: "num", n: 16 }, { kind: "double" }, { kind: "num", n: 17 },
  { kind: "num", n: 18 }, { kind: "triple" }, { kind: "num", n: 19 }, { kind: "bull" },
];
export function halveLabel(t: HalveTarget) {
  return t.kind === "num" ? String(t.n) : t.kind === "double" ? "Doppel" : t.kind === "triple" ? "Triple" : "Bull";
}
/** Höchste mögliche Punkte auf diesem Ziel mit 3 Darts */
export function halveMax(t: HalveTarget) {
  return t.kind === "num" ? t.n * 9 : t.kind === "double" ? 120 : t.kind === "triple" ? 180 : 150;
}
export interface HalveState { round: number; score: number; halved: number; finished: boolean; history: number[] }
export function computeHalveIt(s: HalveItSettings, events: TrainingEvent[]): HalveState {
  let score = s.start, halved = 0;
  const history: number[] = [];
  for (const [i, e] of events.slice(0, HALVE_TARGETS.length).entries()) {
    const v = clamp(e.v, 0, halveMax(HALVE_TARGETS[i]));
    if (v === 0) { score = Math.floor(score / 2); halved++; } else score += v;
    history.push(score);
  }
  return { round: history.length, score, halved, finished: history.length >= HALVE_TARGETS.length, history };
}
function summaryHalveIt(s: HalveItSettings, ev: TrainingEvent[]): Summary {
  const st = computeHalveIt(s, ev);
  return {
    finished: st.finished, score: st.score, scoreLabel: `${st.score} Punkte`, higherIsBetter: true,
    details: [
      ["Endstand", String(st.score)],
      ["Halbiert", `${st.halved}× von ${HALVE_TARGETS.length} Runden`],
      ["Startwert", String(s.start)],
    ],
  };
}

// ---------------- Bull-Training ----------------
export interface BullState { thrown: number; bulls: number; outer: number; points: number; finished: boolean }
export function computeBull(s: BullSettings, events: TrainingEvent[]): BullState {
  const st: BullState = { thrown: 0, bulls: 0, outer: 0, points: 0, finished: false };
  for (const e of events.slice(0, s.darts)) {
    st.thrown++;
    if (e.v >= 2) { st.bulls++; st.points += 50; } else if (e.v === 1) { st.outer++; st.points += 25; }
  }
  st.finished = st.thrown >= s.darts;
  return st;
}
function summaryBull(s: BullSettings, ev: TrainingEvent[]): Summary {
  const st = computeBull(s, ev);
  const any = st.bulls + st.outer;
  return {
    finished: st.finished, score: any, scoreLabel: `${any} Treffer (${pct(any, st.thrown)})`, higherIsBetter: true,
    details: [
      ["Bull-Bereich getroffen", `${any} von ${st.thrown} (${pct(any, st.thrown)})`],
      ["Bull (50)", String(st.bulls)],
      ["Single-Bull (25)", String(st.outer)],
      ["Punkte", String(st.points)],
    ],
  };
}

// ---------------- 201 Challenge ----------------
export interface C201State { remaining: number; darts: number; visits: number; finished: boolean }
export function computeC201(s: C201Settings, events: TrainingEvent[]): C201State {
  const rules = { startScore: s.start, inRule: "straight" as const, outRule: "double" as const };
  let remaining = s.start, darts = 0, visits = 0, finished = false;
  for (const e of events) {
    if (finished) break;
    visits++;
    const res = evaluateVisit(remaining, true, rules, { total: e.v, dartsThrown: e.d ?? 3, dartsAtDouble: 0 });
    if (res.checkout) { darts += e.d ?? 3; remaining = 0; finished = true; } else { darts += 3; if (!res.bust) remaining -= res.scored; }
  }
  return { remaining, darts, visits, finished };
}
function summaryC201(s: C201Settings, ev: TrainingEvent[]): Summary {
  const st = computeC201(s, ev);
  return {
    finished: st.finished, score: st.darts, scoreLabel: `${st.darts} Darts`, higherIsBetter: false,
    details: [
      ["Benötigte Darts", String(st.darts)],
      ["Aufnahmen", String(st.visits)],
      ["Ø pro Aufnahme", st.darts ? ((s.start / st.darts) * 3).toFixed(1) : "–"],
    ],
  };
}

// ---------------- Count-Up ----------------
export interface CountupState { visits: number; points: number; highest: number; finished: boolean }
export function computeCountup(s: CountupSettings, events: TrainingEvent[]): CountupState {
  const ev = events.slice(0, s.visits);
  return { visits: ev.length, points: ev.reduce((a, e) => a + e.v, 0), highest: ev.reduce((m, e) => Math.max(m, e.v), 0), finished: ev.length >= s.visits };
}
function summaryCountup(s: CountupSettings, ev: TrainingEvent[]): Summary {
  const st = computeCountup(s, ev);
  return {
    finished: st.finished, score: st.points, scoreLabel: `${st.points} Punkte`, higherIsBetter: true,
    details: [
      ["Punkte", `${st.points} von ${s.visits * 180}`],
      ["Ø pro Aufnahme", st.visits ? (st.points / st.visits).toFixed(1) : "–"],
      ["Höchste Aufnahme", String(st.highest)],
    ],
  };
}

// ---------------- Ziel-Check ----------------
export interface AimcheckState { thrown: number; points: { x: number; y: number }[]; finished: boolean }
export function computeAimcheck(s: AimcheckSettings, events: TrainingEvent[]): AimcheckState {
  const points = events.slice(0, s.darts).map((e) => ({ x: e.x ?? 0, y: e.y ?? 0 }));
  return { thrown: points.length, points, finished: points.length >= s.darts };
}
/** Schnelle Auswertung nur für T20, T19 und Bull (die Wärmekarte rechnet die Ergebnisseite) */
export function aimQuick(points: { x: number; y: number }[], target = "Bull") {
  const sp = estimateSpread(relativeTo(points, target));
  const t20 = centerOf(20, 3), t19 = centerOf(19, 3);
  const opts = [
    { name: "T20", e: expectedScore(t20.x, t20.y, sp.sigma) },
    { name: "T19", e: expectedScore(t19.x, t19.y, sp.sigma) },
    { name: "Bull", e: expectedScore(0, 0, sp.sigma) },
  ].sort((a, b) => b.e - a.e);
  return { spread: sp, best: opts[0], opts };
}
function summaryAimcheck(s: AimcheckSettings, ev: TrainingEvent[]): Summary {
  const st = computeAimcheck(s, ev);
  const q = aimQuick(st.points, s.target ?? "Bull");
  const avg = q.best.e * 3;
  return {
    finished: st.finished, score: Math.round(avg * 10) / 10, scoreLabel: `Ziel ${q.best.name} · Ø ${avg.toFixed(1)}`, higherIsBetter: true,
    details: [
      ["Bestes Ziel", q.best.name],
      ["Erwarteter Average", q.opts.map((o) => `${o.name} ${(o.e * 3).toFixed(1)}`).join(" · ")],
      ["Streuung", `${q.spread.sigma.toFixed(1)} mm`],
      [`Abweichung von ${s.target ?? "Bull"}`, `${Math.abs(q.spread.biasX).toFixed(0)} mm ${q.spread.biasX >= 0 ? "rechts" : "links"}, ${Math.abs(q.spread.biasY).toFixed(0)} mm ${q.spread.biasY >= 0 ? "hoch" : "tief"}`],
    ],
  };
}

// ---------------- Verteiler ----------------
export function summarizeExtra(t: ExtraSettings, ev: TrainingEvent[]): Summary {
  switch (t.game) {
    case "jdc": return summaryJdc(t.s, ev);
    case "drund": return summaryDrund(t.s, ev);
    case "fdouble": return summaryFdouble(t.s, ev);
    case "catch40": return summaryCatch40(t.s, ev);
    case "g167": return summaryG167(t.s, ev);
    case "priestley": return summaryPriestley(t.s, ev);
    case "halveit": return summaryHalveIt(t.s, ev);
    case "bull": return summaryBull(t.s, ev);
    case "c201": return summaryC201(t.s, ev);
    case "countup": return summaryCountup(t.s, ev);
    case "aimcheck": return summaryAimcheck(t.s, ev);
    case "cocards": return summaryCocards(t.s, ev);
  }
}

export function extraSettingsLabel(t: ExtraSettings): string {
  switch (t.game) {
    case "jdc": return "Standard";
    case "drund": return t.s.bull ? "D1–D20 + Bull" : "D1–D20";
    case "fdouble": return `${t.s.darts} Darts auf D${segName(t.s.double)}`;
    case "catch40": return `${t.s.from}–${t.s.to}`;
    case "g167": return `${t.s.rounds} Runden`;
    case "priestley": return `T${t.s.from}–T20`;
    case "halveit": return `Start ${t.s.start}`;
    case "bull": return `${t.s.darts} Darts`;
    case "c201": return `${t.s.start} Double Out`;
    case "countup": return `${t.s.visits} Aufnahmen`;
    case "aimcheck": return `${t.s.darts} Darts auf ${t.s.target ?? "Bull"}`;
    case "cocards": return cocardsLabel(t.s);
  }
}
