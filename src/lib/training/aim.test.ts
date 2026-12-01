import { describe, expect, it } from "vitest";
import { BOARD, SEGMENTS, analyzeAim, centerOf, estimateSpread, expectedScore, hitAt, relativeTo, targetPoint } from "./aim";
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

describe("Ziel-Check mit eigenem Zielfeld", () => {
  it("findet die Mitte von T20, D16 und Bull", () => {
    expect(targetPoint("Bull")).toEqual({ x: 0, y: 0 });
    expect(hitAt(targetPoint("T20").x, targetPoint("T20").y).label).toBe("T20");
    expect(hitAt(targetPoint("D16").x, targetPoint("D16").y).label).toBe("D16");
  });
  it("misst Streuung und Abweichung relativ zum Zielfeld", () => {
    const c = targetPoint("T20");
    const pts = [[-10, 0], [10, 0], [0, 10], [0, -10]].map(([dx, dy]) => ({ x: c.x + dx + 5, y: c.y + dy }));
    const sp = estimateSpread(relativeTo(pts, "T20"));
    expect(sp.biasX).toBeCloseTo(5);
    expect(sp.biasY).toBeCloseTo(0);
    // gleiche Streuung wie dieselben Würfe ums Bull
    const bull = estimateSpread(relativeTo(pts.map((p) => ({ x: p.x - c.x, y: p.y - c.y })), "Bull"));
    expect(sp.sigma).toBeCloseTo(bull.sigma);
    expect(analyzeAim(pts, 20, "T20").spread.sigma).toBeCloseTo(sp.sigma);
  });
  it("Zusammenfassung nennt das Zielfeld", () => {
    const c = targetPoint("T19");
    const ev = Array.from({ length: 30 }, (_, i) => ({ v: 57, x: c.x + ((i % 5) - 2) * 3, y: c.y + ((i % 3) - 1) * 3 }));
    const sum = summarize({ game: "aimcheck", s: { darts: 30, target: "T19" } }, ev);
    expect(sum.finished).toBe(true);
    expect(sum.details.some(([k]) => k === "Abweichung von T19")).toBe(true);
  });
});

