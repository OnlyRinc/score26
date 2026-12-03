// Haare und Bärte direkt aus der Kopfform der Figur formen: eine Schale über dem Kopf, die am Skelett hängt.
// Dadurch passen sie bei jeder Statur genau, ohne Lücken. Die Kante ist weich, weil die Schale außerhalb in den Kopf eintaucht.
import * as THREE from "three";

const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
type U = THREE.Vector3;
/** Liefert [s, t, a?]: s = Abstand zur Kante (positiv = hier wächst Haar), t = Dicke in Kopfhöhen, a = Deckkraft (für Fades) */
type StyleFn = (u: U, th: number) => [number, number] | [number, number, number];

export interface HeadFrame { hw: Float32Array; c: THREE.Vector3; hs: THREE.Vector3 }

/** Kopf-Maße im Raum des Modells: Mitte und halbe Größe, aus Punkten, die am Kopf-Knochen hängen */
export function headFrame(geo: THREE.BufferGeometry, headSet: Set<number>): HeadFrame {
  const P = geo.attributes.position, SI = geo.attributes.skinIndex, SW = geo.attributes.skinWeight;
  const n = P.count, hw = new Float32Array(n), box = new THREE.Box3(), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    let w = 0; for (let k = 0; k < 4; k++) if (headSet.has(SI.getComponent(i, k))) w += SW.getComponent(i, k);
    hw[i] = w; if (w > 0.6) box.expandByPoint(v.fromBufferAttribute(P, i));
  }
  return { hw, c: box.getCenter(new THREE.Vector3()), hs: box.getSize(new THREE.Vector3()).multiplyScalar(0.5) };
}

/** Haaransatz-Höhe je nach Winkel um den Kopf (0 = vorne) */
function hairlineY(th: number, side = -0.38, back = -0.72, front = 0.28, earLift = true) {
  const a = Math.abs(th);
  if (!earLift) return a < 0.42 ? front : a < 1.05 ? lerp(front, side, ss(0.42, 1.05, a)) : lerp(side, back, ss(1.9, 2.7, a));
  // über den Ohren (seitlich, etwa 1.2 bis 2.0) bleibt der Ansatz oberhalb der Ohrmuschel
  // vor dem Ohr ein Koteletten-Ansatz bis etwas unter die Ohroberkante
  const ear = -0.24, burn = Math.min(side, -0.48);
  const base = a < 0.42 ? front : a < 0.95 ? lerp(front, burn, ss(0.42, 0.95, a)) : a < 1.9 ? lerp(burn, side, ss(1.3, 1.45, a)) : lerp(side, back, ss(1.9, 2.7, a));
  return Math.max(base, lerp(base, ear, ss(1.3, 1.45, a) * (1 - ss(1.75, 1.9, a))));
}

/** Vorne einen eigenen Haaransatz (shape) einblenden, zur Seite hin geht er in den normalen Ansatz über */
const fringe = (th: number, hl: number, shape: number) => lerp(shape, hl, ss(0.5, 0.95, Math.abs(th)));

export const HAIR_SHAPES: Record<string, StyleFn> = {
  buzz: (u, th) => [u.y - fringe(th, hairlineY(th), 0.42 + 0.05 * ss(0.15, 0.55, Math.abs(th))), 0.028],
  // Kurz: strubbelige Spitzen fallen unregelmäßig in die Stirn
  short: (u, th) => {
    const tips = 0.42 - 0.09 * Math.abs(Math.sin(th * 5.5 + 0.7)) ** 3 - 0.04 * Math.abs(Math.sin(th * 13 + 2)) ** 4;
    const hl = fringe(th, hairlineY(th, -0.36, -0.7, 0.36), tips), top = ss(-0.3, 0.9, u.y);
    const clump = 0.5 + 0.5 * Math.sin(th * 9 + u.y * 3) * Math.sin(u.y * 7 + th * 2);
    return [u.y - hl, 0.06 + 0.16 * top + 0.05 * clump * top];
  },
  // Locken: rundliche Locken am Ansatz
  curly: (u, th) => {
    const curls = 0.41 - 0.06 * Math.abs(Math.sin(th * 7 + 1)) ** 0.6;
    const hl = fringe(th, hairlineY(th, -0.34, -0.72, 0.36) + 0.04 * Math.sin(th * 11), curls), top = ss(-0.4, 0.9, u.y);
    const blob = Math.abs(Math.sin(th * 7) * Math.sin(u.y * 9 + th));
    return [u.y - hl, 0.1 + 0.15 * top + 0.1 * blob];
  },
  // Fade: oben kurz und strukturiert, Ansatz an den Schläfen leicht zurück; die Seiten sind eine eigene Schale (FADE_SIDES)
  fade: (u, th) => {
    const a = Math.abs(th), front = 0.43 + 0.05 * ss(0.2, 0.6, a) - 0.03 * Math.abs(Math.sin(th * 9)) ** 3;
    const hl = a < 0.5 ? front : lerp(fringe(th, 0.3, front), 0.3, ss(0.5, 1.3, a)) - 0.12 * ss(2.0, 3.0, a);
    const top = ss(0.2, 0.9, u.y), clump = 0.5 + 0.5 * Math.sin(th * 10 + u.y * 4) * Math.sin(u.y * 8 + th * 3);
    return [(u.y - hl) * 1.5, 0.05 + 0.08 * top + 0.04 * clump * top];
  },
  // Tolle: Seiten wie Fade, oben vorne viel Volumen nach oben und hinten gestrichen
  quiff: (u, th) => {
    const a = Math.abs(th), front = 0.44 + 0.05 * ss(0.2, 0.6, a);
    const hl = a < 0.5 ? front : lerp(fringe(th, 0.3, front), 0.3, ss(0.5, 1.3, a)) - 0.12 * ss(2.0, 3.0, a);
    const top = ss(0.2, 0.9, u.y), fr = ss(-0.6, 0.7, u.z) * ss(0.4, 0.85, u.y);
    const wave = 0.5 + 0.5 * Math.sin(u.x * 9 + u.z * 3);
    return [(u.y - hl) * 1.5, 0.05 + 0.07 * top + 0.26 * fr + 0.04 * wave * top];
  },
  // straff nach hinten gekämmt (Pferdeschwanz, Dutt): runder Ansatz, Stirn frei
  slick: (u, th) => {
    const a = Math.abs(th), line = 0.47 - 0.03 * Math.exp(-((th / 0.14) ** 2)) + 0.04 * ss(0.2, 0.6, a);
    return [u.y - fringe(th, hairlineY(th, -0.36, -0.75, 0.36), line), 0.045 + 0.02 * ss(0, 1, u.y)];
  },
  // Bob: weich gerundeter Pony mit einzelnen Strähnen; der untere Teil kommt als Vorhang dazu
  bob: (u, th) => {
    const a = Math.abs(th), wisps = 0.36 + 0.07 * (Math.min(a, 0.75) / 0.75) ** 2 - 0.035 * Math.abs(Math.sin(th * 14 + 0.5)) ** 4;
    const hl = a < 0.75 ? wisps : lerp(wisps, -0.6, ss(0.75, 1.2, a));
    return [u.y - hl, 0.08 + 0.1 * ss(-0.2, 0.9, u.y) + 0.06 * ss(0.4, 0, u.y)];
  },
  // Lang: Mittelscheitel, die Haare fallen vorne zur Seite (Stirn in der Mitte frei)
  long: (u, th) => {
    const a = Math.abs(th), part = 0.35 + 0.1 * Math.exp(-((th / 0.22) ** 2)) - 0.02 * Math.abs(Math.sin(th * 12)) ** 4;
    const hl = a < 0.45 ? part : lerp(part, -0.6, ss(0.45, 1.15, a));
    const groove = 0.03 * Math.exp(-((th / 0.06) ** 2)) * ss(0.4, 0.9, u.y);
    // an den Ecken (Schläfen) mehr Volumen, damit es nicht wie ein Topfschnitt aussieht
    const corner = 0.17 * ss(0.3, 0.75, a) * (1 - ss(1.4, 1.9, a)) * ss(0.65, 0.15, u.y);
    return [u.y - hl, 0.07 + 0.07 * ss(-0.2, 0.9, u.y) + corner - groove];
  },
};

/** Fade-Seiten: sehr kurz, von unten nach oben dichter (durchscheinend am Ansatz) */
export const FADE_SIDES: StyleFn = (u, th) => {
  const hl = hairlineY(th, -0.42, -0.78, 0.3);
  return [u.y - hl, 0.018, 0.35 + 0.65 * ss(hl, hl + 0.5, u.y)];
};

/** Was zu jeder Frisur gehört: Schalen (mit Textur), ob die Ohren bedeckt sind, und Extra-Teile */
export interface HairSpec { shells: { fn: StyleFn; tex: HairTex }[]; extra?: "curtain-long" | "curtain-curly" | "curtain-bob" | "ponytail" | "bun"; extraTex?: HairTex }
export const HAIR_SPECS: Record<string, HairSpec> = {
  buzz: { shells: [{ fn: HAIR_SHAPES.buzz, tex: "fine" }] },
  short: { shells: [{ fn: HAIR_SHAPES.short, tex: "tousled" }] },
  curly: { shells: [{ fn: HAIR_SHAPES.curly, tex: "curly" }] },
  fade: { shells: [{ fn: FADE_SIDES, tex: "fine" }, { fn: HAIR_SHAPES.fade, tex: "tousled" }] },
  quiff: { shells: [{ fn: FADE_SIDES, tex: "fine" }, { fn: HAIR_SHAPES.quiff, tex: "hair" }] },
  bob: { shells: [{ fn: HAIR_SHAPES.bob, tex: "sleek" }], extra: "curtain-bob", extraTex: "sleek" },
  long: { shells: [{ fn: HAIR_SHAPES.long, tex: "wavy" }], extra: "curtain-long", extraTex: "wavy" },
  longcurly: { shells: [{ fn: HAIR_SHAPES.long, tex: "curly" }], extra: "curtain-curly", extraTex: "curly" },
  ponytail: { shells: [{ fn: HAIR_SHAPES.slick, tex: "sleek" }], extra: "ponytail", extraTex: "wavy" },
  bun: { shells: [{ fn: HAIR_SHAPES.slick, tex: "sleek" }], extra: "bun", extraTex: "curly" },
};

/** Knochen und Maße für Haarteile, die über den Kopf hinausgehen (in Kopf-Einheiten wie u) */
export interface HairRig { head: number; neck: number; chest: number; shoulderY: number; shoulderX: number }

/** Gewichte: oben am Kopf, nach unten zum Hals und zur Brust, damit lange Haare beim Kopfdrehen nicht durch den Körper schwingen */
function rigWeights(uy: number, r: HairRig): [number[], number[]] {
  const h = ss(-1.55, -0.85, uy), n = (1 - h) * (1 - ss(-1.45, r.shoulderY - 0.15, uy));
  return [[r.head, r.neck, r.chest, 0], [h, n, Math.max(0, 1 - h - n), 0]];
}

export class GeoBuilder {
  pos: number[] = []; uv: number[] = []; si: number[] = []; sw: number[] = []; idx: number[] = [];
  constructor(private f: HeadFrame, private r: HairRig) {}
  /** Punkt in Modell-Koordinaten hinzufügen */
  add(p: THREE.Vector3, u: number, v: number) {
    this.pos.push(p.x, p.y, p.z); this.uv.push(u, v);
    const [i, w] = rigWeights((p.y - this.f.c.y) / this.f.hs.y, this.r); this.si.push(...i); this.sw.push(...w);
    return this.pos.length / 3 - 1;
  }
  quad(a: number, b: number, c: number, d: number) { this.idx.push(a, b, c, a, c, d); }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(this.si, 4));
    g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(this.sw, 4));
    g.setIndex(this.idx); g.computeVertexNormals();
    return g;
  }
}

/** u-Koordinaten (Kopf-Rahmen) in Modell-Koordinaten */
export const toModel = (f: HeadFrame, x: number, y: number, z: number) => new THREE.Vector3(f.c.x + x * f.hs.x, f.c.y + y * f.hs.y, f.c.z + z * f.hs.z);

/** Haar-Vorhang hinter und neben dem Kopf: zwei Lagen mit Dicke, Spitzen unten unregelmäßig */
function curtain(f: HeadFrame, r: HairRig, yEnd: number, flare: number, span: number, curl = 0, jag = 0.04, taper = 0, wave = 0, inset = true): THREE.BufferGeometry {
  const B = new GeoBuilder(f, r), C = 44, R = 30, yTop = 0.55, rows: number[][][] = [];
  for (let j = 0; j <= C; j++) {
    const phi = (j / C * 2 - 1) * span, th = Math.PI - phi, side = Math.abs(phi) / span;
    const end = yEnd + 0.3 * side * side + jag * (Math.sin(phi * 23) + 0.6 * Math.sin(phi * 51 + 1) + 0.4 * Math.sin(phi * 9));
    const col: number[][] = [];
    for (let i = 0; i <= R; i++) {
      const v = i / R, y = lerp(yTop - 0.5 * ss(0.7, 1, side), end, v); // vorne beginnt der Vorhang tiefer und wächst aus der Frisur heraus
      const head = y > 0 ? Math.sqrt(Math.max(0, 1 - y * y * 0.9)) : 1;
      // vorne an den Wangen liegt der Vorhang enger an, unten biegt er sich leicht nach innen
      const narrow = 1 - taper * ss(-0.4, -2, y); // unten fällt das Haar enger zusammen, sonst wirkt es wie ein Kasten
      // Wellen/Locken: Oberfläche wellt sich um den Kopf und nach unten
      const rip = wave * Math.sin(phi * 13 + Math.sin(y * 5) * 1.5) * (0.6 + 0.4 * Math.sin(y * 9 + phi * 3)) * ss(0.3, -0.3, y);
      // oben liegt der Vorhang in der Frisur, nach unten weitet er sich gleichmäßig bis über die Ohren
      const top = head + (inset ? 0.02 : 0.09), wide = 1.12 + 0.03 * ss(1, -1, Math.cos(th));
      const out = lerp(top, wide, ss(0.5, -0.2, y) * (1 - 0.6 * ss(0.85, 1, side))) + rip + flare * ss(0, -2, y) * (1 - 0.5 * side) - 0.06 * ss(0.75, 1, side) - curl * ss(0.7, 1, v);
      const outE = out;
      const thick = 0.09 * (1 - 0.85 * v * v) * (1 - 0.6 * ss(0.8, 1, side));
      const ring: number[] = [];
      for (const rr of [outE, outE - thick]) ring.push(B.add(toModel(f, Math.sin(th) * rr * narrow, y, Math.cos(th) * rr), (phi / Math.PI) * 4, y * 1.6));
      col.push(ring);
    }
    rows.push(col);
  }
  for (let j = 0; j < C; j++) for (let i = 0; i < R; i++) {
    const a = rows[j][i], b = rows[j + 1][i], c = rows[j + 1][i + 1], d = rows[j][i + 1];
    B.quad(a[0], d[0], c[0], b[0]); B.quad(a[1], b[1], c[1], d[1]);
  }
  for (let j = 0; j < C; j++) { const a = rows[j][R], b = rows[j + 1][R]; B.quad(a[0], a[1], b[1], b[0]); }
  for (const j of [0, C]) for (let i = 0; i < R; i++) { const a = rows[j][i], d = rows[j][i + 1]; B.quad(a[0], d[0], d[1], a[1]); }
  return B.build();
}

/** Röhre entlang Punkten (u-Koordinaten), Radius in Kopfhöhen; Pfad liegt in der Mittelebene */
function tube(f: HeadFrame, r: HairRig, pts: [number, number, number][], rad: number[], seg = 16, steps = 40, twist = 0): THREE.BufferGeometry {
  const B = new GeoBuilder(f, r), curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => toModel(f, x, y, z)));
  const X = new THREE.Vector3(1, 0, 0), T = new THREE.Vector3(), Nn = new THREE.Vector3(), Bn = new THREE.Vector3(), p = new THREE.Vector3();
  const rings: number[][] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps; curve.getPointAt(t, p); curve.getTangentAt(t, T);
    Bn.crossVectors(T, X).normalize(); Nn.crossVectors(Bn, T).normalize();
    const k = t * (rad.length - 1), k0 = Math.floor(k), rr = lerp(rad[k0], rad[Math.min(rad.length - 1, k0 + 1)], k - k0) * f.hs.y;
    const ring: number[] = [];
    for (let s = 0; s <= seg; s++) {
      const a = (s / seg) * Math.PI * 2, bump = 1 + 0.08 * Math.sin(a * 5 + t * twist);
      const q = p.clone().addScaledVector(Nn, Math.cos(a) * rr * bump).addScaledVector(Bn, Math.sin(a) * rr * bump);
      ring.push(B.add(q, (s / seg) * 2 + t * twist * 0.1, -t * 3));
    }
    rings.push(ring);
  }
  for (let i = 0; i < steps; i++) for (let s = 0; s < seg; s++) B.quad(rings[i][s], rings[i + 1][s], rings[i + 1][s + 1], rings[i][s + 1]);
  return B.build();
}

/** Dutt: flache Kugel am Hinterkopf, Strähnen laufen spiralig */
function bunGeo(f: HeadFrame, r: HairRig): THREE.BufferGeometry {
  const B = new GeoBuilder(f, r), ctr = toModel(f, 0, 0.78, -0.8), rad = 0.3 * f.hs.y, N = 28, M = 18, grid: number[][] = [];
  const axis = new THREE.Vector3(0, 0.78 * f.hs.y, -0.8 * f.hs.z).normalize(), up = new THREE.Vector3(0, 1, 0);
  const e1 = new THREE.Vector3().crossVectors(axis, up).normalize(), e2 = new THREE.Vector3().crossVectors(e1, axis).normalize();
  for (let i = 0; i <= M; i++) {
    const v = i / M, a = v * Math.PI, row: number[] = [];
    for (let j = 0; j <= N; j++) {
      const b = (j / N) * Math.PI * 2, rr = rad * (1 + 0.06 * Math.sin(b * 6 + a * 4));
      const q = ctr.clone().addScaledVector(axis, Math.cos(a) * rr * 0.75).addScaledVector(e1, Math.sin(a) * Math.cos(b) * rr).addScaledVector(e2, Math.sin(a) * Math.sin(b) * rr);
      row.push(B.add(q, (j / N) * 3 + v * 2, v * 2));
    }
    grid.push(row);
  }
  for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) B.quad(grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]);
  return B.build();
}

export interface HairPart { geo: THREE.BufferGeometry; tex: HairTex | "tie"; alpha?: boolean }
/** Alle Teile einer Frisur bauen */
export function buildHair(geo: THREE.BufferGeometry, f: HeadFrame, style: string, r: HairRig): HairPart[] {
  const spec = HAIR_SPECS[style]; if (!spec) return [];
  const out: HairPart[] = [];
  for (const sh of spec.shells) {
    const g = buildShell(geo, f, sh.fn);
    if (g) out.push({ geo: g, tex: sh.tex, alpha: !!g.attributes.color });
  }
  const et = spec.extraTex ?? "hair", longEnd = Math.min(-1.3, r.shoulderY - 0.25);
  if (spec.extra === "curtain-long") out.push({ geo: curtain(f, r, longEnd, 0.12, 2.35, 0, 0.045, 0.22, 0.025), tex: et });
  if (spec.extra === "curtain-curly") out.push({ geo: curtain(f, r, longEnd + 0.15, 0.32, 2.35, 0.04, 0.06, 0.05, 0.07), tex: et });
  if (spec.extra === "curtain-bob") out.push({ geo: curtain(f, r, -0.92, 0, 1.95, 0.08, 0.012, 0, 0, false), tex: et });
  if (spec.extra === "ponytail") {
    const path: [number, number, number][] = [[0, 0.28, -0.98], [0, 0.22, -1.22], [0, -0.1, -1.36], [0, -0.6, -1.32], [0, -1.05, -1.2], [0, -1.4, -1.1]];
    out.push({ geo: tube(f, r, path, [0.13, 0.2, 0.19, 0.15, 0.09, 0.02], 16, 40, 6), tex: et });
    out.push({ geo: tube(f, r, [[0, 0.3, -0.93], [0, 0.29, -1.0], [0, 0.27, -1.08]], [0.135, 0.14, 0.135], 16, 4), tex: "tie" });
  }
  if (spec.extra === "bun") out.push({ geo: bunGeo(f, r), tex: et });
  return out;
}

export const BEARD_SHAPES: Record<string, StyleFn> = {
  full: (u, th) => {
    const a = Math.abs(th);
    // Oberkante: vorne unter der Nase, seitlich am Kiefer hoch bis vor das Ohr (nicht dahinter)
    const top = a < 0.45 ? -0.56 : a < 1.15 ? lerp(-0.56, -0.32, ss(0.45, 1.15, a)) : -0.32;
    let s = Math.min(top - u.y, 1.25 - a, u.z * 2.5);
    const mouth = Math.hypot(u.x / 0.27, (u.y + 0.74) / 0.075); if (u.z > 0.3) s = Math.min(s, mouth - 1);
    return [s, 0.05 + 0.13 * ss(-0.5, -1, u.y)];
  },
  // Schnurrbart: zwei geschwungene Hälften mit Kerbe in der Mitte, dick in der Mitte, spitz an den Enden, die leicht nach unten hängen
  mustache: (u) => {
    const ax = Math.abs(u.x), e = ax / 0.42;
    const top = -0.53 - 0.27 * e * e - 0.06 * Math.exp(-((u.x / 0.05) ** 2));
    const bot = -0.65 - 0.17 * e * e;
    const s = Math.min(top - u.y, u.y - bot, 0.44 - ax, u.z - 0.3);
    const bulge = Math.sin(Math.min(1, e * 1.3 + 0.15) * Math.PI * 0.5 + 0.0) * (1 - e * 0.6);
    return [s * 2.5, 0.03 + 0.1 * Math.max(0, bulge)];
  },
};

/** Schale bauen: übernimmt Knochen-Zuordnung vom Körper, damit sie sich mit dem Kopf bewegt */
export function buildShell(geo: THREE.BufferGeometry, f: HeadFrame, fn: StyleFn, chinDrop = 0, hair = true): THREE.BufferGeometry | null {
  const P = geo.attributes.position, idx = geo.index!.array, { hw, c, hs } = f;
  const n = P.count, thick = new Float32Array(n).fill(NaN), sd = new Float32Array(n).fill(-9), uvs = new Float32Array(n * 2), alpha = new Float32Array(n).fill(1);
  let hasAlpha = false;
  const u = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    if (hw[i] < 0.5) continue;
    v.fromBufferAttribute(P, i); u.set((v.x - c.x) / hs.x, (v.y - c.y) / hs.y, (v.z - c.z) / hs.z);
    if (Math.abs(u.x) > 0.86 && u.y < -0.26 && u.y > -0.75 && u.z > -0.24 && u.z < 0.1) continue; // Ohren frei (lange Frisuren decken sie mit dem Vorhang ab)
    const th = Math.atan2(u.x, u.z);
    let [s, t, a] = fn(u, th); // eslint-disable-line prefer-const
    // Haare enden über den Augenbrauen, sonst scheinen die gemalten Brauen am Rand durch
    // zur Schläfe hin läuft diese Grenze in einem weichen Bogen nach unten (keine Geheimratsecken)
    if (hair && u.z > 0.35) s = Math.min(s, (u.y - 0.33 + 0.55 * ss(0.55, 0.95, Math.abs(u.x))) * 2 + ss(0.5, 0.35, u.z));
    sd[i] = s;
    if (a !== undefined) { alpha[i] = a; hasAlpha = true; }
    uvs[i * 2] = (th / Math.PI) * 4; uvs[i * 2 + 1] = u.y * 1.6; // Strähnen laufen von oben nach unten
    thick[i] = t * Math.max(-1, Math.min(1, s / 0.08)) - (s < 0 ? 0.015 : 0);
  }
  // Dreiecke über die Naht am Hinterkopf bekommen eigene Punkte mit verschobener Textur, sonst gäbe es einen Streifen
  const map = new Int32Array(n).fill(-1), seam = new Map<number, number>(), keep: number[] = [], shift: number[] = [], tris: number[] = [];
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], d = idx[t + 2];
    if (Number.isNaN(thick[a]) || Number.isNaN(thick[b]) || Number.isNaN(thick[d])) continue;
    if (Math.max(sd[a], sd[b], sd[d]) <= 0) continue;
    const us = [uvs[a * 2], uvs[b * 2], uvs[d * 2]], wraps = Math.max(...us) - Math.min(...us) > 4;
    for (const q of [a, b, d]) {
      if (wraps && uvs[q * 2] < 0) { if (!seam.has(q)) { seam.set(q, keep.length); keep.push(q); shift.push(8); } }
      else if (map[q] < 0) { map[q] = keep.length; keep.push(q); shift.push(0); }
    }
    tris.push(...[a, b, d].map((q) => (wraps && uvs[q * 2] < 0 ? seam.get(q)! : map[q])));
  }
  if (!tris.length) return null;
  const pos = new Float32Array(keep.length * 3), ctr = new THREE.Vector3(c.x, c.y - hs.y * 0.25, c.z), dir = new THREE.Vector3();
  keep.forEach((q, j) => {
    v.fromBufferAttribute(P, q); dir.copy(v).sub(ctr).normalize(); v.addScaledVector(dir, thick[q] * hs.y);
    if (chinDrop) v.y -= chinDrop * hs.y * ss(-0.6, -1.1, (v.y - c.y) / hs.y);
    pos.set([v.x, v.y, v.z], j * 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const uv = new Float32Array(keep.length * 2);
  keep.forEach((q, j) => { uv[j * 2] = uvs[q * 2] + shift[j]; uv[j * 2 + 1] = uvs[q * 2 + 1]; });
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  if (hasAlpha) {
    const col = new Float32Array(keep.length * 4).fill(1);
    keep.forEach((q, j) => { col[j * 4 + 3] = alpha[q]; });
    g.setAttribute("color", new THREE.BufferAttribute(col, 4));
  }
  for (const name of ["skinIndex", "skinWeight"]) {
    const A = geo.attributes[name] as THREE.BufferAttribute;
    const arr = new (A.array.constructor as { new (n: number): THREE.TypedArray })(keep.length * A.itemSize);
    keep.forEach((q, j) => { for (let k = 0; k < A.itemSize; k++) arr[j * A.itemSize + k] = A.array[q * A.itemSize + k]; });
    g.setAttribute(name, new THREE.BufferAttribute(arr, A.itemSize, A.normalized));
  }
  g.setIndex(tris); g.computeVertexNormals();
  return g;
}

/** Haarstrukturen: glatt (Strähnen), fein (Stoppeln), strubbelig, wellig, lockig, glänzend-glatt */
export type HairTex = "hair" | "fine" | "tousled" | "wavy" | "curly" | "sleek";
/** Wie stark die Struktur plastisch wirkt und wie matt sie ist */
export const TEX_LOOK: Record<HairTex, { bump: number; rough: number }> = {
  hair: { bump: 2.5, rough: 0.68 }, fine: { bump: 1.2, rough: 0.7 }, tousled: { bump: 3, rough: 0.72 },
  wavy: { bump: 2.6, rough: 0.6 }, curly: { bump: 4, rough: 0.78 }, sleek: { bump: 1.3, rough: 0.42 },
};

/** Strähnen-Textur (hell, wird mit der Haarfarbe multipliziert); kachelt nahtlos */
const strandCache = new Map<string, THREE.CanvasTexture>();
export function strandTexture(kind: HairTex): THREE.CanvasTexture {
  const hit = strandCache.get(kind); if (hit) return hit;
  const S = 256, c = document.createElement("canvas"); c.width = S; c.height = S;
  const x = c.getContext("2d")!;
  x.fillStyle = "#c8c8c8"; x.fillRect(0, 0, S, S);
  let seed = 3 + kind.length * 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const shade = (dark: number, a0: number, a1: number) => (rnd() < dark ? `rgba(40,40,40,${a0 + rnd() * a1})` : `rgba(255,255,255,${a0 * 0.7 + rnd() * a1 * 0.8})`);
  /** Zeichnet einen Pfad 9-mal versetzt, damit die Kachel nahtlos ist */
  const tiled = (draw: (dx: number, dy: number) => void) => { for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) { x.beginPath(); draw(dx, dy); x.stroke(); } };
  x.lineCap = "round";
  if (kind === "hair") {
    for (let i = 0; i < 520; i++) {
      const sx = rnd() * S, len = 60 + rnd() * 140, w = 1 + rnd() * 2.5, bend = (rnd() - 0.5) * 30, y0 = rnd() * S;
      x.strokeStyle = shade(0.5, 0.18, 0.25); x.lineWidth = w;
      tiled((dx, dy) => { x.moveTo(sx + dx, y0 + dy); x.quadraticCurveTo(sx + bend + dx, y0 + len / 2 + dy, sx + bend * 0.4 + dx, y0 + len + dy); });
    }
  } else if (kind === "tousled") {
    // kurze Büschel in wechselnde Richtungen
    for (let i = 0; i < 900; i++) {
      const sx = rnd() * S, y0 = rnd() * S, len = 14 + rnd() * 34, ang = Math.PI / 2 + (rnd() - 0.5) * 1.6, bend = (rnd() - 0.5) * 14;
      const ex = sx + Math.cos(ang) * len, ey = y0 + Math.sin(ang) * len;
      x.strokeStyle = shade(0.55, 0.2, 0.3); x.lineWidth = 1 + rnd() * 2.2;
      tiled((dx, dy) => { x.moveTo(sx + dx, y0 + dy); x.quadraticCurveTo((sx + ex) / 2 + bend + dx, (y0 + ey) / 2 + dy, ex + dx, ey + dy); });
    }
  } else if (kind === "wavy") {
    // Strähnen als Wellen, Periode passt genau in die Kachel
    for (let i = 0; i < 380; i++) {
      const sx = rnd() * S, ph = rnd() * 0.6, amp = 9 + rnd() * 6, y0 = rnd() * S, len = 90 + rnd() * 160;
      x.strokeStyle = shade(0.5, 0.18, 0.28); x.lineWidth = 1.2 + rnd() * 2.4;
      tiled((dx, dy) => { for (let t = 0; t <= len; t += 4) { const yy = y0 + t, xx = sx + amp * Math.sin((yy / S) * Math.PI * 2 + ph); if (t) x.lineTo(xx + dx, yy + dy); else x.moveTo(xx + dx, yy + dy); } });
    }
  } else if (kind === "curly") {
    // kleine Korkenzieher-Locken: Bögen und Ringe dicht an dicht
    for (let i = 0; i < 700; i++) {
      const cx = rnd() * S, cy = rnd() * S, r = 5 + rnd() * 9, a0 = rnd() * Math.PI * 2, span = Math.PI * (1 + rnd() * 1.2);
      x.strokeStyle = shade(0.5, 0.22, 0.3); x.lineWidth = 1.5 + rnd() * 2.5;
      tiled((dx, dy) => { x.arc(cx + dx, cy + dy, r, a0, a0 + span); });
    }
  } else if (kind === "sleek") {
    // glatt und glänzend: lange feine Strähnen, wenig Kontrast, heller Glanzstreifen
    for (let i = 0; i < 700; i++) {
      const sx = rnd() * S, y0 = rnd() * S, len = 120 + rnd() * 200, bend = (rnd() - 0.5) * 8;
      x.strokeStyle = shade(0.5, 0.08, 0.14); x.lineWidth = 0.8 + rnd() * 1.4;
      tiled((dx, dy) => { x.moveTo(sx + dx, y0 + dy); x.quadraticCurveTo(sx + bend + dx, y0 + len / 2 + dy, sx + dx, y0 + len + dy); });
    }
    const g = x.createLinearGradient(0, 0, 0, S);
    g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(0.45, "rgba(255,255,255,0.16)"); g.addColorStop(0.55, "rgba(255,255,255,0.16)"); g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g; x.fillRect(0, 0, S, S);
  } else {
    for (let i = 0; i < 9000; i++) { x.fillStyle = shade(0.55, 0.25, 0.3); x.fillRect(rnd() * S, rnd() * S, 1.5, 2.5); }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  strandCache.set(kind, t);
  return t;
}
