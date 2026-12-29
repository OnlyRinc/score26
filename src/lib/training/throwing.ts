// Checkout-Trainer: Tippen aufs Board. Übersetzt eine Tippstelle in ein Feld und
// würfelt Fehlwürfe aus, die in einem direkt angrenzenden Feld landen.
// Alles ohne React und mit austauschbarem Zufall, damit es testbar bleibt.
import { minDartsToFinish } from "../game/checkout";
import { dartValue } from "../game/darts";
import type { Dart } from "../game/types";
import { BOARD, SEGMENTS, segmentAt } from "./aim";

export interface Point { x: number; y: number }
export interface Aim extends Point { dart: Dart }

const rad = Math.PI / 180;
const polar = (r: number, deg: number): Point => ({ x: r * Math.sin(deg * rad), y: r * Math.cos(deg * rad) });
const angleOf = (p: Point) => Math.atan2(p.x, p.y) / rad;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/**
 * Welches Feld meint der Spieler mit diesem Tipp? Doppel, Triple und Bull sind auf dem Handy
 * nur wenige Pixel breit, deshalb ist ihre Tippfläche größer als das gezeichnete Feld.
 * Der Dart steckt danach immer sichtbar im echten Feld. Außerhalb des Boards: null (kein Wurf).
 */
export function aimAt(x: number, y: number): Aim | null {
  const r = Math.hypot(x, y), a = angleOf({ x, y });
  const at = (segment: number, multiplier: 1 | 2 | 3, lo: number, hi: number): Aim => ({ dart: { segment, multiplier }, ...polar(clamp(r, lo, hi), a) });
  if (r <= 10) return at(25, 2, 0, 4);
  if (r <= 24) return at(25, 1, 9, 13);
  if (r > 190) return null;
  const seg = segmentAt(a);
  if (r >= 154) return at(seg, 2, BOARD.doubleIn + 2, BOARD.doubleOut - 2);
  if (r >= 92 && r <= 114) return at(seg, 3, BOARD.trebleIn + 2, BOARD.trebleOut - 2);
  return at(seg, 1, 0, 999);
}

interface Option { dart: Dart; weight: number }
const sideways = (seg: number): [number, number] => {
  const i = SEGMENTS.indexOf(seg);
  return [SEGMENTS[(i + 19) % 20], SEGMENTS[(i + 1) % 20]];
};

/** Direkt angrenzende Felder, häufigere Fehlwürfe mit höherem Gewicht */
export function neighbours(aim: Aim): Option[] {
  const { segment: seg, multiplier: mult } = aim.dart;
  const o = (segment: number, multiplier: 1 | 2 | 3, weight: number): Option => ({ dart: { segment, multiplier }, weight });
  if (seg === 0) return [];
  if (seg === 25) {
    if (mult === 2) return [o(25, 1, 1)];
    const n = segmentAt(angleOf(aim));
    return [o(25, 2, 1), o(n, 1, 3), ...sideways(n).map((s) => o(s, 1, 1))];
  }
  const side = sideways(seg);
  if (mult === 3) return [o(seg, 1, 5), ...side.map((s) => o(s, 3, 1))];
  if (mult === 2) return [o(seg, 1, 3), o(0, 1, 3), ...side.map((s) => o(s, 2, 1))];
  const r = Math.hypot(aim.x, aim.y);
  return [...side.map((s) => o(s, 1, 4)), o(seg, 3, 1), ...(r > BOARD.trebleOut ? [o(seg, 2, 1)] : r < 40 ? [o(25, 1, 1)] : [])];
}

/** Stelle, an der ein Fehlwurf steckt: im Nachbarfeld, nah an der Tippstelle */
export function missPoint(aim: Aim, landed: Dart, rand = Math.random): Point {
  const r = Math.hypot(aim.x, aim.y), a = angleOf(aim);
  const { segment, multiplier } = landed;
  if (segment === 0) return polar(174 + rand() * 4, a);
  if (segment === 25) return multiplier === 2 ? polar(3, a) : polar(11 + rand() * 2, a);
  if (aim.dart.segment === 25) return polar(20 + rand() * 6, SEGMENTS.indexOf(segment) * 18 + (rand() - 0.5) * 8);
  if (segment === aim.dart.segment) {
    if (multiplier === 3) return polar(103, a);
    if (multiplier === 2) return polar(166, a);
    if (aim.dart.multiplier === 2) return polar(153 + rand() * 6, a);
    return polar(rand() < 0.5 ? 91 + rand() * 5 : 110 + rand() * 5, a);
  }
  // Nachbarzahl: gleicher Ring, knapp hinter dem Draht
  const from = SEGMENTS.indexOf(aim.dart.segment);
  const dir = SEGMENTS[(from + 1) % 20] === segment ? 1 : -1;
  return polar(r, from * 18 + dir * (9 + 2 + rand() * 4));
}

/**
 * Würfelt aus, ob der Dart danebengeht. Gibt null zurück, wenn er trifft.
 * Ein Fehlwurf kommt nur, wenn der neue Rest mit den übrigen Darts noch zu checken ist.
 */
export function rollMiss(rest: number, dartsLeft: number, aim: Aim, chance: number, rand = Math.random): Aim | null {
  if (rand() * 100 >= chance) return null;
  const options = neighbours(aim).filter(({ dart }) => {
    const need = minDartsToFinish(rest - dartValue(dart), "double");
    return need !== null && need <= dartsLeft - 1;
  });
  let pick = rand() * options.reduce((a, o) => a + o.weight, 0);
  for (const o of options) {
    pick -= o.weight;
    if (pick < 0) return { dart: o.dart, ...missPoint(aim, o.dart, rand) };
  }
  return null;
}
