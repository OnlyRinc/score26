import { describe, expect, it } from "vitest";
import {
  STANDARD_ROUTES, buildDeck, cardPool, cocardsLabel, checkRoute, computeCocards, cardStats, failedNumbers, weakCards, checkThrows, onTrack, parseRoute, parseThrows, routeToText, solutionFor, standardRoute, throwsToText,
  type CardStat, type CocardsSettings,
} from "./cocards";
import { summarize } from "./training";

const base: CocardsSettings = { mode: 2, cards: 0, time: 0, source: "all", deck: [] };
const stat = (target: number, wrong: number, streak = 0, lastAt = 0): CardStat => ({ target, seen: wrong + streak, wrong, streak, lastAt });
const route = (t: string) => parseRoute(t);

describe("Kartenstapel", () => {
  it("2-Dart-Wege: 41–110 ohne 50 und ohne 99, 102, 103 …", () => {
    const p = cardPool(2);
    expect(p[0]).toBe(41);
    expect(p).toContain(110);
    expect(p).toContain(100);
    expect(p).not.toContain(50); // geht mit einem Dart (Bull)
    expect(p).not.toContain(99);
    expect(p).not.toContain(109);
    expect(Math.max(...p)).toBe(110);
  });
  it("3-Dart-Wege: 99 bis 170 ohne Bogey-Zahlen", () => {
    const p = cardPool(3);
    expect(p).toContain(99);
    expect(p).toContain(170);
    for (const n of [159, 162, 163, 165, 166, 168, 169]) expect(p).not.toContain(n);
    expect(p).not.toContain(100);
  });
  it("Beide = 2 + 3", () => {
    expect(cardPool(0).length).toBe(cardPool(2).length + cardPool(3).length);
  });
  it("mischt und begrenzt die Anzahl", () => {
    const d = buildDeck({ ...base, cards: 10 }, []);
    expect(d.length).toBe(10);
    expect(new Set(d).size).toBe(10);
    expect(buildDeck(base, []).length).toBe(cardPool(2).length);
  });
  it("Nur Falsche: nur Zahlen aus dem Modus", () => {
    const d = buildDeck({ ...base, source: "wrong" }, [60, 121, 77, 27].map((n) => stat(n, 1)));
    expect(d.sort()).toEqual([27, 60, 77]);
  });
  it("Für dich ohne Lernstand: voller Stapel aus neuen Zahlen", () => {
    const d = buildDeck({ ...base, source: "smart", cards: 20 }, []);
    expect(new Set(d).size).toBe(20);
  });
  it("Für dich: höchstens 60 % Schwächen, dazu Auffrischen und Neues", () => {
    const weak = cardPool(2).slice(0, 30).map((n) => stat(n, 1));
    const known = cardPool(2).slice(30, 40).map((n, i) => stat(n, 0, 2, i));
    const d = buildDeck({ ...base, source: "smart", cards: 20 }, [...weak, ...known]);
    expect(new Set(d).size).toBe(20);
    expect(d.filter((n) => weak.some((w) => w.target === n)).length).toBe(12);
    const refreshed = d.filter((n) => known.some((w) => w.target === n)).sort((a, b) => a - b);
    expect(refreshed).toEqual(known.slice(0, 2).map((k) => k.target)); // die ältesten zuerst
  });
  it("Für dich: wenige Schwächen sind alle dabei", () => {
    const d = buildDeck({ ...base, source: "smart", cards: 10 }, [stat(60, 3), stat(27, 1), stat(121, 5)]);
    expect(d).toEqual(expect.arrayContaining([60, 27]));
    expect(d).not.toContain(121);
    expect(d.length).toBe(10);
  });
  it("Für dich mit allen Karten: jede Zahl genau einmal", () => {
    const all = cardPool(2).map((n, i) => stat(n, i % 2, i % 2 ? 0 : 2));
    const d = buildDeck({ ...base, source: "smart" }, all);
    expect(d.sort((a, b) => a - b)).toEqual(cardPool(2));
    // auch wenn schon alles geübt ist, wird der Stapel voll
    expect(buildDeck({ ...base, source: "smart", cards: 30 }, all.map((c) => ({ ...c, wrong: 1, streak: 0 }))).length).toBe(30);
  });
});

describe("Wege prüfen", () => {
  it("richtige Wege", () => {
    expect(checkRoute(100, route("T20 D20")).ok).toBe(true);
    expect(checkRoute(170, route("T20 T20 Bull")).ok).toBe(true);
    expect(checkRoute(81, route("T19 D12")).ok).toBe(true);
    expect(checkRoute(81, route("T15 D18")).ok).toBe(true); // anderer gültiger Weg zählt auch
  });
  it("falsche Wege mit Grund", () => {
    expect(checkRoute(100, route("T20 20 20")).reason).toMatch(/Doppel/);
    expect(checkRoute(100, route("T20 D19"))).toMatchObject({ ok: false, reason: "Zu wenig: 98 statt 100" });
    expect(checkRoute(100, route("T20 20 D10")).reason).toBe("Geht mit 2 Darts");
    expect(checkRoute(100, []).ok).toBe(false);
  });
  it("Text hin und zurück", () => {
    expect(routeToText(route("T20 25 Bull D16 0 7"))).toBe("T20 25 Bull D16 0 7");
    expect(standardRoute(170)).toBe("T20 T20 Bull");
  });
});

describe("Spielstand und Karteikasten", () => {
  const s = { ...base, deck: [100, 81, 60] };
  const ev = [{ v: 1, r: "T20 D20" }, { v: 0, r: "" }, { v: 0, r: "20 20 20" }];
  it("zählt richtig und falsch", () => {
    const st = computeCocards(s, ev);
    expect(st.right).toBe(1);
    expect(st.finished).toBe(true);
    expect(st.results[1]).toMatchObject({ target: 81, ok: false, timeout: true });
    expect(summarize({ game: "cocards", s }, ev).scoreLabel).toBe("1/3 richtig");
  });
  const play = (at: number, deck: number[], routes: string[]) => ({ settings: { game: "cocards", s: { ...base, deck } }, events: routes.map((r) => ({ v: 0, r })), createdAt: at });
  const weakOf = (l: ReturnType<typeof play>[]) => weakCards(cardStats(l)).map((c) => c.target);
  it("Schwäche verschwindet erst nach zwei richtigen Trainings hintereinander", () => {
    const one = play(1, [81], [""]), ok = (at: number) => play(at, [81], ["T19 D12"]);
    expect(weakOf([one])).toEqual([81]);
    expect(weakOf([ok(2), one])).toEqual([81]); // Reihenfolge nach Zeit, nicht nach Liste
    expect(weakOf([one, ok(2), ok(3)])).toEqual([]);
    expect(weakOf([one, ok(2), play(3, [81], [""]), ok(4)])).toEqual([81]);
  });
  it("immer richtig ist keine Schwäche, die schlimmsten stehen vorne", () => {
    expect(weakOf([play(1, [100, 81, 60], ["T20 D20", "", ""]), play(2, [60], [""])])).toEqual([60, 81]);
  });
  it("falsch nach Fehlwurf: gemerkt wird der neue Rest, nicht die Startzahl", () => {
    expect(weakOf([play(1, [41], ["9>14 7 D16"])])).toEqual([27]);
    expect(weakOf([play(1, [41], ["9>14"])])).toEqual([27]);
    expect(cardStats([play(1, [41], ["9>14 7 D10"])]).map((c) => [c.target, c.wrong])).toEqual([[41, 0], [27, 0]]);
    // auch wenn der Rest nur noch ein einzelnes Doppel ist
    expect(weakOf([play(1, [41], ["9 D16>16 16"])])).toEqual([16]);
    expect(buildDeck({ ...base, source: "wrong" }, [stat(16, 1)])).toEqual([16]);
  });
  it("Felix' Beispiel: 109, T20 landet in der 20, dann falsch: überall zählt die 89", () => {
    const t = play(1, [109, 60], ["T20>20 T19 D10", "20 D20>0 D19"]);
    expect(weakOf([t])).toEqual([40, 89]);
    expect(failedNumbers(computeCocards(t.settings.s, t.events).results)).toEqual([40, 89]);
    expect(summarize({ game: "cocards", s: t.settings.s }, t.events).details).toContainEqual(["Falsch", "40, 89"]);
    // eigener Fehler ohne Fehlwurf bleibt bei der Startzahl
    expect(weakOf([play(1, [109], ["T20 20 D20"])])).toEqual([109]);
  });
});

describe("Tabelle der üblichen Wege", () => {
  it("hat für jede Karte einen gültigen Weg mit der richtigen Dart-Zahl", () => {
    for (const n of cardPool(0)) {
      const r = STANDARD_ROUTES[n];
      expect(r, `Weg für ${n}`).toBeTruthy();
      expect(checkRoute(n, parseRoute(r)), `${n}: ${r}`).toEqual({ ok: true, reason: "" });
      expect(routeToText(parseRoute(r))).toBe(r);
    }
  });
});

describe("Bezeichnung der Einstellungen", () => {
  it("ohne Rest zählt als eigene Einstellung für Bestwerte", () => {
    expect(cocardsLabel({ ...base, hideRest: true })).toContain("ohne Rest");
    expect(cocardsLabel(base)).not.toContain("ohne Rest");
  });
});

describe("Fehlwürfe", () => {
  const th = parseThrows;
  it("Beispiel 41: auf die 9 gezielt, 14 getroffen, Rest 27", () => {
    expect(checkThrows(41, th("9>14 7 D10")).ok).toBe(true);
    expect(checkThrows(41, th("9>14 3 D12")).ok).toBe(true);
    expect(checkThrows(41, th("9>14 7 D16"))).toEqual({ ok: false, reason: "Zu viel: 39 statt 27" });
    expect(checkThrows(41, th("9>14"))).toEqual({ ok: false, reason: "Rest 27 nicht zu Ende geworfen" });
    expect(solutionFor(41, "9>14 7 D16")).toEqual({ rest: 27, missed: true, route: "3 D12" });
    expect(checkThrows(41, th("9 D16")).ok).toBe(true);
  });
  it("Doppel verfehlt: neues Doppel", () => {
    expect(checkThrows(41, th("9 D16>16 D8")).ok).toBe(true);
    expect(checkThrows(41, th("9 D16>0 D16")).ok).toBe(true);
    expect(checkThrows(41, th("9 D16>16 16")).ok).toBe(false);
  });
  it("Text hin und zurück, zählt in der Auswertung", () => {
    expect(throwsToText(th("9>14 7 D10"))).toBe("9>14 7 D10");
    expect(computeCocards({ ...base, deck: [41] }, [{ v: 1, r: "9>14 7 D10" }]).right).toBe(1);
  });
  it("onTrack nur auf einem Weg mit kleinster Dart-Zahl", () => {
    const d = (x: string) => parseRoute(x)[0];
    expect(onTrack(41, [], d("9"))).toBe(true);
    expect(onTrack(41, [], d("20"))).toBe(false); // Rest 21 braucht noch zwei Darts
    expect(onTrack(41, parseThrows("9>14"), d("7"))).toBe(true); // Rest 20
    expect(onTrack(41, parseThrows("9"), d("D16"))).toBe(true);
  });
});
