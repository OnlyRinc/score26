import { describe, expect, it } from "vitest";
import { dartLabel, dartValue } from "../game/darts";
import { minDartsToFinish } from "../game/checkout";
import { centerOf, hitAt } from "./aim";
import { aimAt, neighbours, rollMiss, type Aim } from "./throwing";
import type { Dart } from "../game/types";

const at = (seg: number, mult: 1 | 2 | 3): Aim => { const c = centerOf(seg, mult); return aimAt(c.x, c.y)!; };
/** Feld, in dem ein Punkt nach echten Board-Maßen liegt */
const field = (p: { x: number; y: number }) => { const h = hitAt(p.x, p.y); return h.segment ? dartLabel({ segment: h.segment, multiplier: h.mult as Dart["multiplier"] }) : "0"; };
// einfacher, wiederholbarer Zufall
const rng = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

describe("Tippen aufs Board", () => {
  it("jeder Tipp steckt sichtbar in dem Feld, das gezählt wird", () => {
    for (let x = -190; x <= 190; x += 3.7) for (let y = -190; y <= 190; y += 3.7) {
      const a = aimAt(x, y);
      if (a) expect(field(a), `${x}/${y}`).toBe(dartLabel(a.dart));
    }
  });
  it("knapp neben dem Doppel zählt als Doppel, weit draußen als kein Wurf", () => {
    expect(dartLabel(aimAt(0, 157)!.dart)).toBe("D20");
    expect(dartLabel(aimAt(0, 180)!.dart)).toBe("D20");
    expect(aimAt(0, 215)).toBeNull();
  });
});

describe("Fehlwurf", () => {
  it("Nachbarn der 9 sind 14 und 12", () => {
    const n = neighbours(at(9, 1)).map((o) => dartLabel(o.dart));
    expect(n).toEqual(expect.arrayContaining(["14", "12"]));
    expect(n).not.toContain("11");
  });
  it("landet sichtbar im gezählten Nachbarfeld und bleibt immer lösbar", () => {
    const r = rng(42);
    let misses = 0;
    for (const target of [41, 60, 81, 100, 121, 167]) for (const [s, m] of [[9, 1], [20, 1], [20, 3], [19, 3], [16, 2], [20, 2], [25, 1], [25, 2], [10, 1]] as [number, 1 | 2 | 3][]) for (let i = 0; i < 40; i++) {
      const aim = at(s, m === 1 && s === 25 ? 1 : m);
      const real = s === 25 && m === 1 ? aimAt(12, 0)! : aim;
      const hit = rollMiss(target, 3, real, 100, r);
      if (!hit) continue;
      misses++;
      expect(field(hit)).toBe(dartLabel(hit.dart));
      expect(dartLabel(hit.dart)).not.toBe(dartLabel(real.dart));
      expect(minDartsToFinish(target - dartValue(hit.dart), "double")!).toBeLessThanOrEqual(2);
    }
    expect(misses).toBeGreaterThan(500);
  });
  it("nie beim dritten Dart, nie wenn ausgeschaltet", () => {
    expect(rollMiss(32, 1, at(16, 2), 100, rng(1))).toBeNull();
    expect(rollMiss(41, 3, at(9, 1), 0, rng(1))).toBeNull();
  });
  it("trifft ungefähr die eingestellte Häufigkeit", () => {
    const r = rng(7);
    let n = 0;
    for (let i = 0; i < 4000; i++) if (rollMiss(41, 3, at(9, 1), 30, r)) n++;
    expect(n / 4000).toBeGreaterThan(0.27);
    expect(n / 4000).toBeLessThan(0.33);
  });
});
