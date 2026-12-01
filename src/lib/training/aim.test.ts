import { describe, expect, it } from "vitest";
import { BOARD, SEGMENTS, analyzeAim, centerOf, estimateSpread, expectedScore, hitAt } from "./aim";
import { summarize } from "./training";

describe("Board", () => {
  it("hat 20 Zahlen, jede einmal", () => {
    expect(SEGMENTS.length).toBe(20);
    expect(new Set(SEGMENTS).size).toBe(20);
  });
  it("erkennt Felder an Positionen", () => {
    expect(hitAt(0, 0).label).toBe("Bull");
    expect(hitAt(0, 10).score).toBe(25);
    expect(hitAt(0, 103).label).toBe("T20");
    expect(hitAt(0, 166).label).toBe("D20");
    expect(hitAt(0, 50).label).toBe("S20");
    expect(hitAt(0, 180).score).toBe(0);
    expect(hitAt(103, 0).label).toBe("T6");
    expect(hitAt(-103, 0).label).toBe("T11");
    expect(hitAt(0, -103).label).toBe("T3");
  });
  it("Mittelpunkte liegen im richtigen Feld", () => {
    for (const n of SEGMENTS) {
      const c = centerOf(n, 3);
      expect(hitAt(c.x, c.y).label).toBe(`T${n}`);
      const d = centerOf(n, 2);
      expect(hitAt(d.x, d.y).label).toBe(`D${n}`);
    }
    expect(Math.hypot(centerOf(19, 3).x, centerOf(19, 3).y)).toBeCloseTo((BOARD.trebleIn + BOARD.trebleOut) / 2);
  });
});

describe("Streuung und Zielstelle", () => {
  it("schätzt die Streuung aus Punkten", () => {
    const pts = [{ x: 10, y: 0 }, { x: -10, y: 0 }, { x: 0, y: 10 }, { x: 0, y: -10 }];
    const s = estimateSpread(pts);
    expect(s.biasX).toBe(0);
    expect(s.sigma).toBeCloseTo(Math.sqrt(400 / 6));
  });
  it("ohne Streuung ist T20 das beste Ziel (60 Punkte)", () => {
    const c = centerOf(20, 3);
    expect(expectedScore(c.x, c.y, 0)).toBe(60);
  });
  it("genaue Spieler: T20 ist am besten", () => {
    const r = analyzeAim(Array.from({ length: 40 }, (_, i) => ({ x: Math.cos(i) * 5, y: Math.sin(i * 1.3) * 5 })));
    expect(r.t20).toBeGreaterThan(r.t19);
    expect(r.best.label).toBe("T20");
  });
  it("starke Streuung: Ziel wandert zur Mitte, Bull schlägt T20", () => {
    const big = Array.from({ length: 60 }, (_, i) => ({ x: Math.cos(i * 2.1) * 90, y: Math.sin(i * 1.7) * 90 }));
    const r = analyzeAim(big);
    expect(r.bull).toBeGreaterThan(r.t20);
    expect(Math.hypot(r.best.x, r.best.y)).toBeLessThan(100);
  });
});

describe("Ziel-Check als Training", () => {
  it("ist nach der eingestellten Dartanzahl fertig", () => {
    const ev = Array.from({ length: 10 }, (_, i) => ({ v: 0, x: i - 5, y: 5 - i }));
    const s = summarize({ game: "aimcheck", s: { darts: 10 } }, ev);
    expect(s.finished).toBe(true);
    expect(s.scoreLabel).toMatch(/^Ziel (T20|T19|Bull)/);
  });
});
