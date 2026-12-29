import { describe, expect, it } from "vitest";
import { emptyStats, finalizeStats, type PlayerStats } from "../game";
import type { PlanItem, TrainingSession } from "../store/types";
import { addDays, dayKey, daysBetween, isPlanDone, parseDay, recommend, weekStart } from "./coach";
import { TIPS, tipOfDay } from "./knowledge";

const TODAY = "2026-12-01"; // Dienstag

function stats(p: Partial<PlayerStats>): PlayerStats {
  return finalizeStats({ ...emptyStats(), ...p });
}
function session(day: string, points = 60): TrainingSession {
  const at = parseDay(day).getTime() + 12 * 3600_000;
  return { id: `${day}-${points}`, settings: { game: "scoring", s: { visits: 1 } }, playerId: "p1", playerName: "Felix", events: [{ v: points }], createdAt: at, finishedAt: at };
}
function plan(p: Partial<PlanItem>): PlanItem {
  return { id: "x", playerKey: "p1", date: TODAY, kind: "game", minutes: 30, createdAt: 0, ...p };
}

describe("Datum", () => {
  it("rechnet Tage und Wochenstart (Montag)", () => {
    expect(addDays(TODAY, 1)).toBe("2026-12-02");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(daysBetween(TODAY, "2026-12-08")).toBe(7);
    expect(weekStart(TODAY)).toBe("2026-11-30");
    expect(weekStart("2026-11-30")).toBe("2026-11-30");
    expect(weekStart("2026-12-06")).toBe("2026-11-30");
    expect(dayKey(parseDay(TODAY))).toBe(TODAY);
  });
});

describe("Plan erledigt", () => {
  it("Spiel-Eintrag ist erledigt, wenn am selben Tag dasselbe Spiel beendet wurde", () => {
    const p = plan({ game: "scoring" });
    expect(isPlanDone(p, [session(TODAY)])).toBe(true);
    expect(isPlanDone(p, [session("2026-11-30")])).toBe(false);
    expect(isPlanDone({ ...p, game: "bobs27" }, [session(TODAY)])).toBe(false);
    expect(isPlanDone({ ...p, playerKey: "p2" }, [session(TODAY)])).toBe(false);
  });
  it("freies Training nur durch Abhaken", () => {
    expect(isPlanDone(plan({ kind: "free" }), [session(TODAY)])).toBe(false);
    expect(isPlanDone(plan({ kind: "free", done: true }), [])).toBe(true);
  });
});

describe("Empfehlungen", () => {
  it("ohne Daten: Starttests", () => {
    const r = recommend({ today: TODAY, stats: null, trainings: [], plans: [] });
    expect(r.map((x) => x.game)).toEqual(["bobs27", "scoring"]);
  });
  it("schwache Doppelquote -> Bob's 27 mit Begründung", () => {
    const s = stats({ darts: 300, points: 5000, first9Darts: 90, first9Points: 1600, dartsAtDouble: 40, checkouts: 6, count100: 20 });
    const r = recommend({ today: TODAY, stats: s, trainings: [session(TODAY)], plans: [] });
    expect(r[0].id).toBe("doubles");
    expect(r[0].reason).toContain("15 %");
  });
  it("First 9 deutlich über Average -> Finish-Training", () => {
    const s = stats({ darts: 300, points: 5000, first9Darts: 90, first9Points: 2100, dartsAtDouble: 20, checkouts: 8, count100: 20 });
    const r = recommend({ today: TODAY, stats: s, trainings: [session(TODAY)], plans: [] });
    expect(r.map((x) => x.id)).toContain("finishing");
    expect(r.map((x) => x.id)).not.toContain("doubles");
  });
  it("wenige 100+ Aufnahmen -> Scoring", () => {
    const s = stats({ darts: 300, points: 4000, first9Darts: 90, first9Points: 1200, dartsAtDouble: 20, checkouts: 8, count100: 5 });
    const r = recommend({ today: TODAY, stats: s, trainings: [session(TODAY)], plans: [] });
    expect(r.map((x) => x.id)).toContain("scoring");
  });
  it("5 Tage Pause -> kurzer Wiedereinstieg", () => {
    const r = recommend({ today: TODAY, stats: null, trainings: [session("2026-11-25")], plans: [] });
    expect(r[0].id).toBe("comeback");
    expect(r[0].reason).toContain("6 Tage");
  });
  it("Turnier in 3 Tagen steht ganz oben", () => {
    const r = recommend({ today: TODAY, stats: null, trainings: [session(TODAY)], plans: [plan({ kind: "event", title: "Liga", date: "2026-12-04" })] });
    expect(r[0].id).toBe("event");
    expect(r[0].title).toBe("Liga in 3 Tagen");
  });
  it("Bestwert seit 3 Wochen nicht verbessert -> anderes Spiel", () => {
    const t = [session("2026-11-01", 100), session("2026-11-20", 50), session("2026-11-25", 60), session(TODAY, 70)];
    const r = recommend({ today: TODAY, stats: null, trainings: t, plans: [] });
    expect(r.find((x) => x.id === "stuck-scoring")?.game).toBe("countup");
  });
  it("ab 3 Checkout-Schwächen -> Checkout-Trainer mit Beispielen", () => {
    const co = (deck: number[]): TrainingSession => ({ ...session(TODAY), settings: { game: "cocards", s: { mode: 2, cards: 0, time: 0, source: "smart", deck } }, events: deck.map(() => ({ v: 0, r: "" })) });
    const rec = (deck: number[]) => recommend({ today: TODAY, stats: null, trainings: [co(deck)], plans: [] }).find((x) => x.id === "weak-checkouts");
    expect(rec([60, 81])).toBeUndefined();
    expect(rec([60, 81, 97])).toMatchObject({ game: "cocards", reason: expect.stringContaining("60, 81, 97") });
  });
  it("höchstens 3 Empfehlungen", () => {
    const s = stats({ darts: 300, points: 3000, first9Darts: 90, first9Points: 1500, dartsAtDouble: 40, checkouts: 4, count100: 2 });
    const r = recommend({ today: TODAY, stats: s, trainings: [session("2026-11-01")], plans: [plan({ kind: "event", date: TODAY })] });
    expect(r.length).toBe(3);
  });
});

describe("Wissensbasis", () => {
  it("jeder Tipp hat eine Quelle mit Link und eine eindeutige ID", () => {
    expect(TIPS.length).toBeGreaterThanOrEqual(30);
    for (const t of TIPS) expect(t.source.url).toMatch(/^https:\/\//);
    expect(new Set(TIPS.map((t) => t.id)).size).toBe(TIPS.length);
  });
  it("Tipp des Tages ist pro Tag fest", () => {
    expect(tipOfDay(TODAY).id).toBe(tipOfDay(TODAY).id);
  });
});
