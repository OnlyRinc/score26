// Ziel-Check: Aus Würfen aufs Bull wird die persönliche Streuung geschätzt und
// für jede Zielstelle die zu erwartende Punktzahl berechnet.
// Methode nach Tibshirani, Price & Taylor, "A Statistician Plays Darts" (2011),
// vereinfacht: runde Streuung (gleich in alle Richtungen), Normalverteilung.

/** Maße eines Standard-Steeldartboards in mm (Radien ab Mitte) */
export const BOARD = {
  bull: 6.35,
  outerBull: 15.9,
  trebleIn: 99,
  trebleOut: 107,
  doubleIn: 162,
  doubleOut: 170,
};

/** Zahlen im Uhrzeigersinn, beginnend oben */
export const SEGMENTS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];

export interface Hit { segment: number; mult: number; score: number; label: string }

/** Zahl an einem Winkel. Winkel in Grad, 0 = oben, im Uhrzeigersinn */
export function segmentAt(angleDeg: number): number {
  const a = (((angleDeg + 9) % 360) + 360) % 360; // die 20 liegt von −9° bis +9°
  return SEGMENTS[Math.floor(a / 18) % 20];
}

/** Ergebnis eines Darts an Position x/y (mm, y nach oben) */
export function hitAt(x: number, y: number): Hit {
  const r = Math.hypot(x, y);
  if (r <= BOARD.bull) return { segment: 25, mult: 2, score: 50, label: "Bull" };
  if (r <= BOARD.outerBull) return { segment: 25, mult: 1, score: 25, label: "25" };
  if (r > BOARD.doubleOut) return { segment: 0, mult: 0, score: 0, label: "Daneben" };
  const angle = (Math.atan2(x, y) * 180) / Math.PI; // 0° = oben, Uhrzeigersinn
  const seg = segmentAt(angle);
  const mult = r >= BOARD.doubleIn ? 2 : r >= BOARD.trebleIn && r <= BOARD.trebleOut ? 3 : 1;
  return { segment: seg, mult, score: seg * mult, label: `${mult === 2 ? "D" : mult === 3 ? "T" : "S"}${seg}` };
}

export function scoreAt(x: number, y: number): number {
  return hitAt(x, y).score;
}

/** Mittelpunkt eines Rings auf einer Zahl (für T20, T19 usw.) */
export function centerOf(segment: number, mult: 1 | 2 | 3): { x: number; y: number } {
  if (segment === 25) return { x: 0, y: 0 };
  const i = SEGMENTS.indexOf(segment);
  const ang = (i * 18 * Math.PI) / 180;
  const r = mult === 3 ? (BOARD.trebleIn + BOARD.trebleOut) / 2 : mult === 2 ? (BOARD.doubleIn + BOARD.doubleOut) / 2 : 135;
  return { x: r * Math.sin(ang), y: r * Math.cos(ang) };
}

/** Mitte eines Zielfelds wie "Bull", "T20", "D16" oder "S5" */
export function targetPoint(label: string): { x: number; y: number } {
  const m = /^([SDT])(\d+)$/.exec(label);
  if (!m) return { x: 0, y: 0 };
  return centerOf(Number(m[2]), m[1] === "T" ? 3 : m[1] === "D" ? 2 : 1);
}

/** Wählbare Zielfelder im Ziel-Check */
export const AIM_TARGETS = ["Bull", "T20", "T19", "T18", "D20", "D16"];

export interface Spread {
  n: number;
  /** Streuung (Standardabweichung pro Richtung) in mm */
  sigma: number;
  /** durchschnittliche Abweichung vom Bull (systematischer Fehler) */
  biasX: number;
  biasY: number;
}

/** Positionen als Abstand zur Mitte des Zielfelds */
export function relativeTo(points: { x: number; y: number }[], target: string) {
  const c = targetPoint(target);
  return points.map((p) => ({ x: p.x - c.x, y: p.y - c.y }));
}

/** Schätzt die Streuung aus Würfen, die alle auf dieselbe Stelle gezielt waren (Positionen relativ zum Ziel). */
export function estimateSpread(points: { x: number; y: number }[]): Spread {
  const n = points.length;
  if (!n) return { n: 0, sigma: 0, biasX: 0, biasY: 0 };
  const mx = points.reduce((a, p) => a + p.x, 0) / n;
  const my = points.reduce((a, p) => a + p.y, 0) / n;
  // Streuung um den eigenen Mittelpunkt, Freiheitsgrade berücksichtigt
  const ss = points.reduce((a, p) => a + (p.x - mx) ** 2 + (p.y - my) ** 2, 0);
  const sigma = n > 1 ? Math.sqrt(ss / (2 * (n - 1))) : 0;
  return { n, sigma, biasX: mx, biasY: my };
}

// Feste Stichprobe aus der Normalverteilung (Halton-Folge, dadurch ohne Zufall und gleichmäßig)
function halton(i: number, base: number) {
  let f = 1, r = 0;
  while (i > 0) { f /= base; r += f * (i % base); i = Math.floor(i / base); }
  return r;
}
function kernel(n = 900) {
  const pts: { u: number; v: number; w: number }[] = [];
  for (let i = 1; i <= n; i++) {
    const r = Math.sqrt(-2 * Math.log(halton(i, 2))), t = 2 * Math.PI * halton(i, 3);
    pts.push({ u: r * Math.cos(t), v: r * Math.sin(t), w: 1 / n });
  }
  return pts;
}
const KERNEL = kernel();

/** Zu erwartende Punkte pro Dart, wenn man auf (ax, ay) zielt */
export function expectedScore(ax: number, ay: number, sigma: number): number {
  if (sigma <= 0.01) return scoreAt(ax, ay);
  let e = 0;
  for (const k of KERNEL) e += k.w * scoreAt(ax + k.u * sigma, ay + k.v * sigma);
  return e;
}

export interface AimCell { x: number; y: number; e: number }
export interface AimResult {
  spread: Spread;
  cells: AimCell[];
  step: number;
  best: AimCell & { label: string };
  t20: number;
  t19: number;
  bull: number;
  /** Empfohlenes Ziel als Text */
  advice: string;
}

/** Berechnet die Wärmekarte und die beste Zielstelle. */
export function analyzeAim(points: { x: number; y: number }[], step = 5, target = "Bull"): AimResult {
  const spread = estimateSpread(relativeTo(points, target));
  const s = spread.sigma;
  const cells: AimCell[] = [];
  let best: AimCell = { x: 0, y: 0, e: -1 };
  for (let y = -170; y <= 170; y += step) for (let x = -170; x <= 170; x += step) {
    if (Math.hypot(x, y) > BOARD.doubleOut) continue;
    const e = expectedScore(x, y, s);
    const c = { x, y, e };
    cells.push(c);
    if (e > best.e) best = c;
  }
  const t20c = centerOf(20, 3), t19c = centerOf(19, 3);
  const t20 = expectedScore(t20c.x, t20c.y, s);
  const t19 = expectedScore(t19c.x, t19c.y, s);
  const bull = expectedScore(0, 0, s);
  // Das Gitter trifft die Mittelpunkte nicht genau, deshalb die drei Standardziele mit prüfen
  for (const c of [{ ...t20c, e: t20 }, { ...t19c, e: t19 }, { x: 0, y: 0, e: bull }]) if (c.e >= best.e) best = c;
  const bestHit = hitAt(best.x, best.y);
  const options = [{ name: "T20", e: t20 }, { name: "T19", e: t19 }, { name: "die Mitte (Bull)", e: bull }].sort((a, b) => b.e - a.e);
  let advice: string;
  if (options[0].e - options[1].e < 0.5) advice = `${options[0].name} und ${options[1].name} sind für dich praktisch gleich gut.`;
  else advice = `Ziel auf ${options[0].name}: im Schnitt ${(options[0].e * 3).toFixed(0)} Punkte pro Aufnahme, ${((options[0].e - options[1].e) * 3).toFixed(1)} mehr als auf ${options[1].name}.`;
  if ((best.e - options[0].e) * 3 >= 3) {
    advice += ` Noch mehr bringt bei deiner Streuung die Stelle beim weißen Kreis (${bestHit.label}): Ø ${(best.e * 3).toFixed(0)}.`;
  }
  return { spread, cells, step, best: { ...best, label: bestHit.label }, t20, t19, bull, advice };
}
