import { describe, expect, it } from "vitest";
import {
  JDC_STEPS, catch40Points, computeBull, computeC201, computeCatch40, computeCountup, computeDrund, computeFdouble,
  computeG167, computeHalveIt, computeJdc, computePriestley, jdcGrade,
} from "./extra";
import { summarize } from "./training";

const e = (v: number, d?: number) => ({ v, d });
const darts = (...v: number[]) => v.map((x) => e(x));

describe("JDC Challenge", () => {
  it("hat 18 + 21 + 18 = 57 Darts", () => {
    expect(JDC_STEPS.length).toBe(57);
  });
  it("Teil 1: Zahl × Ring, Shanghai gibt +100", () => {
    const st = computeJdc({ variant: "standard" }, darts(1, 2, 3)); // S10, D10, T10
    expect(st.part1).toBe(10 + 20 + 30 + 100);
    expect(st.shanghais).toBe(1);
    const st2 = computeJdc({ variant: "standard" }, darts(3, 3, 3));
    expect(st2.part1).toBe(90);
    expect(st2.shanghais).toBe(0);
  });
  it("Teil 2: Doppel 50, Bull 100, Single-Bull zählt nicht", () => {
    const part1 = Array(18).fill(e(0));
    const doubles = [...Array(20).fill(e(1)), e(1)];
    expect(computeJdc({ variant: "standard" }, [...part1, ...doubles]).part2).toBe(1000);
    const withBull = [...Array(20).fill(e(0)), e(2)];
    expect(computeJdc({ variant: "standard" }, [...part1, ...withBull]).part2).toBe(100);
  });
  it("ist nach 57 Darts fertig und vergibt Stufen", () => {
    const st = computeJdc({ variant: "standard" }, Array(57).fill(e(1)));
    expect(st.finished).toBe(true);
    expect(jdcGrade(0).name).toBe("Weiß");
    expect(jdcGrade(150).name).toBe("Lila");
    expect(jdcGrade(849).name).toBe("Rot");
    expect(jdcGrade(850).name).toBe("Schwarz");
  });
});

describe("Doppel-Runde und Lieblingsdoppel", () => {
  it("Doppel-Runde: weiter nur bei Treffer", () => {
    const st = computeDrund({ bull: false }, darts(0, 1, 0, 0, 1));
    expect(st.index).toBe(2);
    expect(st.thrown).toBe(5);
    expect(computeDrund({ bull: false }, Array(20).fill(e(1))).finished).toBe(true);
    expect(computeDrund({ bull: true }, Array(20).fill(e(1))).finished).toBe(false);
  });
  it("Lieblingsdoppel: Quote und längste Serie", () => {
    const st = computeFdouble({ double: 16, darts: 6 }, darts(1, 1, 0, 1, 1, 1, 1));
    expect(st.hits).toBe(5);
    expect(st.bestStreak).toBe(3);
    expect(st.finished).toBe(true);
  });
});

describe("Catch 40", () => {
  it("Punkte nach Darts", () => {
    expect([0, 2, 3, 4, 6, 7].map(catch40Points)).toEqual([0, 3, 2, 1, 1, 0]);
  });
  it("geht von 61 bis 100", () => {
    const st = computeCatch40({ from: 61, to: 100 }, darts(2, 3, 0));
    expect(st.target).toBe(64);
    expect(st.points).toBe(5);
    expect(computeCatch40({ from: 61, to: 100 }, Array(40).fill(e(2))).finished).toBe(true);
  });
});

describe("167", () => {
  it("T20 + T19 + Bull = 167", () => {
    const st = computeG167({ rounds: 1 }, darts(3, 3, 2));
    expect(st.points).toBe(167);
    expect(st.finished).toBe(true);
  });
  it("Single-Bull 25", () => {
    expect(computeG167({ rounds: 2 }, darts(1, 1, 1)).points).toBe(20 + 19 + 25);
  });
});

describe("Priestley, Halve-It, Bull", () => {
  it("Priestley: 11 Triples, max 33", () => {
    const st = computePriestley({ from: 10 }, Array(11).fill(e(3)));
    expect(st.hits).toBe(33);
    expect(st.finished).toBe(true);
  });
  it("Halve-It: Fehlrunde halbiert (abgerundet)", () => {
    const st = computeHalveIt({ start: 40 }, darts(60, 0, 0));
    expect(st.history).toEqual([100, 50, 25]);
    expect(st.halved).toBe(2);
    // Unmögliche Werte werden begrenzt: auf 16 max. 144
    expect(computeHalveIt({ start: 0 }, darts(0, 999)).score).toBe(144);
  });
  it("Bull: 25 und 50 getrennt", () => {
    const st = computeBull({ darts: 4 }, darts(0, 1, 2, 2));
    expect(st).toMatchObject({ bulls: 2, outer: 1, points: 125, finished: true });
  });
});

describe("201 und Count-Up", () => {
  it("201: Darts zählen, Checkout mit Dartanzahl", () => {
    const st = computeC201({ start: 201 }, [e(100), e(61), e(40, 2)]);
    expect(st).toMatchObject({ finished: true, darts: 8, visits: 3 });
  });
  it("201: Überworfen zählt 3 Darts ohne Punkte", () => {
    const st = computeC201({ start: 201 }, [e(180), e(60)]);
    expect(st).toMatchObject({ remaining: 21, darts: 6, finished: false });
  });
  it("Count-Up: Summe von 8 Aufnahmen", () => {
    const st = computeCountup({ visits: 8 }, Array(8).fill(e(180)));
    expect(st.points).toBe(1440);
    expect(st.finished).toBe(true);
  });
});

describe("Zusammenfassung", () => {
  it("funktioniert für alle neuen Spiele über summarize()", () => {
    expect(summarize({ game: "jdc", s: { variant: "standard" } }, []).finished).toBe(false);
    expect(summarize({ game: "c201", s: { start: 201 } }, [e(100), e(61), e(40, 2)]).scoreLabel).toBe("8 Darts");
    expect(summarize({ game: "drund", s: { bull: true } }, []).higherIsBetter).toBe(false);
  });
});
