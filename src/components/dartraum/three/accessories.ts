// Brillen und Kopfbedeckungen für die Spielerfigur, passend zur Kopfform gebaut (wie die Haare).
// Mützen, Caps und Stirnbänder sind Schalen über dem Kopf, Brillen folgen der Gesichtsform.
import * as THREE from "three";
import { shade } from "./textures";
import { GeoBuilder, buildShell, toModel, type HairRig, type HeadFrame } from "./hairgen";

const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export interface Part { geo: THREE.BufferGeometry; mat: THREE.Material }

/** Wie weit das Gesicht an dieser Stelle (u-Koordinaten) nach vorne reicht */
function faceDepth(geo: THREE.BufferGeometry, f: HeadFrame) {
  const P = geo.attributes.position, pts: [number, number, number][] = [], v = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    if (f.hw[i] < 0.6) continue;
    v.fromBufferAttribute(P, i);
    const u: [number, number, number] = [(v.x - f.c.x) / f.hs.x, (v.y - f.c.y) / f.hs.y, (v.z - f.c.z) / f.hs.z];
    if (u[2] > 0) pts.push(u);
  }
  return (x: number, y: number) => {
    let best = -1;
    for (const [px, py, pz] of pts) if (Math.abs(px - x) < 0.07 && Math.abs(py - y) < 0.07 && pz > best) best = pz;
    return best < 0 ? 0.8 : best;
  };
}

/** Röhre entlang Punkten (Modell-Koordinaten), geschlossen oder offen */
function tubeAlong(B: GeoBuilder, pts: THREE.Vector3[], radius: number, closed: boolean, seg = 10) {
  const n = pts.length, rings: number[][] = [], T = new THREE.Vector3(), Nn = new THREE.Vector3(), Bn = new THREE.Vector3();
  const ref = new THREE.Vector3(0, 0, 1), ref2 = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) {
    const a = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    T.subVectors(b, a).normalize();
    const r = Math.abs(T.dot(ref)) > 0.9 ? ref2 : ref;
    Nn.crossVectors(r, T).normalize(); Bn.crossVectors(T, Nn).normalize();
    const ring: number[] = [];
    for (let s = 0; s <= seg; s++) {
      const ang = (s / seg) * Math.PI * 2;
      ring.push(B.add(pts[i].clone().addScaledVector(Nn, Math.cos(ang) * radius).addScaledVector(Bn, Math.sin(ang) * radius), s / seg, i / n));
    }
    rings.push(ring);
  }
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) { const A = rings[i], C = rings[(i + 1) % n]; for (let s = 0; s < seg; s++) B.quad(A[s], C[s], C[s + 1], A[s + 1]); }
}

// ---------------- Brillen ----------------
export function buildGlasses(geo: THREE.BufferGeometry, f: HeadFrame, kind: string, r: HairRig): Part[] {
  if (!kind || kind === "none") return [];
  const depth = faceDepth(geo, f), frame = new GeoBuilder(f, r), lens = new GeoBuilder(f, r);
  const ey = -0.36, ex = 0.37, rx = 0.25, ry = kind === "neon" ? 0.15 : 0.21, gap = 0.07;
  const sq = kind === "square" || kind === "neon" ? 4 : 2; // Superellipse: 2 = rund, 4 = eckig
  const rad = 0.022 * f.hs.y;
  const zAt = (x: number, y: number) => depth(x, y) + 0.09;
  for (const side of [-1, 1]) {
    const cx = side * ex, ring: THREE.Vector3[] = [];
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const px = cx + rx * Math.sign(c) * Math.abs(c) ** (2 / sq), py = ey + ry * Math.sign(s) * Math.abs(s) ** (2 / sq);
      ring.push(toModel(f, px, py, zAt(px, py)));
    }
    tubeAlong(frame, ring, rad, true);
    // Glas: Fläche vom Mittelpunkt zum Rand
    const mid = lens.add(toModel(f, cx, ey, zAt(cx, ey) - 0.01), 0.5, 0.5);
    const rim = ring.map((p) => lens.add(p.clone(), 0, 0));
    for (let i = 0; i < rim.length; i++) lens.idx.push(mid, rim[i], rim[(i + 1) % rim.length]);
    // Bügel: vom Außenrand nach hinten bis über das Ohr
    const ox = cx + side * rx, temple = [toModel(f, ox, ey + 0.04, zAt(ox, ey)), toModel(f, side * 0.98, ey + 0.08, 0.35), toModel(f, side * 1.02, ey + 0.1, -0.15), toModel(f, side * 0.95, ey - 0.05, -0.32)];
    const curve = new THREE.CatmullRomCurve3(temple);
    tubeAlong(frame, curve.getPoints(24), rad * 0.8, false, 8);
  }
  // Steg über der Nase
  const bridge = new THREE.CatmullRomCurve3([toModel(f, -ex + rx - 0.02, ey + 0.05, zAt(-gap, ey)), toModel(f, 0, ey + 0.1, zAt(0, ey) + 0.02), toModel(f, ex - rx + 0.02, ey + 0.05, zAt(gap, ey))]);
  tubeAlong(frame, bridge.getPoints(12), rad * 0.85, false, 8);
  const fm = kind === "neon"
    ? new THREE.MeshStandardMaterial({ color: "#d63ce0", emissive: "#d63ce0", emissiveIntensity: 1.6, roughness: 0.3 })
    : new THREE.MeshStandardMaterial({ color: kind === "sun" ? "#111114" : "#1d1a22", roughness: 0.25, metalness: 0.2 });
  const lm = new THREE.MeshStandardMaterial({
    color: kind === "sun" ? "#0d0d12" : kind === "neon" ? "#5fe3f0" : "#dfefff", transparent: true,
    opacity: kind === "sun" ? 0.88 : kind === "neon" ? 0.55 : 0.14, roughness: 0.05, metalness: 0.3, side: THREE.DoubleSide, depthWrite: false,
  });
  return [{ geo: frame.build(), mat: fm }, { geo: lens.build(), mat: lm }];
}

// ---------------- Kopfbedeckungen ----------------
/** Strick-Textur (Rippen) für Mützen, Streifen für Stirnbänder */
function knitTexture(color: string, stripe?: string): THREE.CanvasTexture {
  const S = 128, c = document.createElement("canvas"); c.width = S; c.height = S;
  const x = c.getContext("2d")!;
  x.fillStyle = color; x.fillRect(0, 0, S, S);
  for (let i = 0; i < S; i += 8) { x.fillStyle = shade(color, -0.22); x.fillRect(i, 0, 3, S); x.fillStyle = shade(color, 0.12); x.fillRect(i + 4, 0, 2, S); }
  for (let y = 0; y < S; y += 6) { x.fillStyle = "rgba(0,0,0,0.08)"; x.fillRect(0, y, S, 1); }
  if (stripe) { x.fillStyle = stripe; x.fillRect(0, S * 0.42, S, S * 0.16); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** Wie dick die Frisur ungefähr aufträgt, damit Mützen darüber sitzen */
const HAIR_BULK: Record<string, number> = { bald: 0.05, buzz: 0.08, fade: 0.17, short: 0.27, quiff: 0.3, curly: 0.32, bob: 0.25, long: 0.2, longcurly: 0.24, ponytail: 0.1, bun: 0.1 };

export function buildHat(geo: THREE.BufferGeometry, f: HeadFrame, r: HairRig, kind: string, color: string, hair: string): Part[] {
  if (!kind || kind === "none") return [];
  const bulk = (HAIR_BULK[hair] ?? 0.25) + 0.06;
  if (kind === "beanie") {
    const g = buildShell(geo, f, (u, th) => {
      const a = Math.abs(th), line = a < 0.6 ? 0.42 : lerp(0.42, a < 1.9 ? -0.08 : -0.3, ss(0.6, 1.5, a)) - 0.12 * ss(1.9, 2.8, a);
      const cuff = ss(line + 0.26, line + 0.18, u.y); // Umschlag unten
      return [(u.y - line) * 2, bulk + 0.05 * cuff + 0.03 * ss(0.5, 1, u.y)];
    }, 0, false);
    const map = knitTexture(color);
    const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.92, side: THREE.DoubleSide }); mat.userData.dispose = () => map.dispose();
    return g ? [{ geo: g, mat }] : [];
  }
  if (kind === "headband") {
    const g = buildShell(geo, f, (u, th) => {
      const a = Math.abs(th), mid = a < 0.8 ? 0.5 : lerp(0.5, 0.3, ss(0.8, 2.2, a)); // glatt um den Kopf
      return [(0.1 - Math.abs(u.y - mid)) * 4, bulk * 0.85];
    }, 0, false);
    const map = knitTexture(color, "#ffffff");
    const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.8, side: THREE.DoubleSide }); mat.userData.dispose = () => map.dispose();
    return g ? [{ geo: g, mat }] : [];
  }
  if (kind === "cap" || kind === "capback") {
    const back = kind === "capback";
    const crownLine = (th: number) => { const a = Math.abs(back ? Math.PI - Math.abs(th) : th); return a < 0.7 ? 0.44 : lerp(0.44, 0.08, ss(0.7, 1.8, a)) - 0.05 * ss(2.2, 3, a); };
    const g = buildShell(geo, f, (u, th) => [(u.y - crownLine(th)) * 2.5, bulk + 0.03 * ss(0.4, 1, u.y)], 0, false);
    // Schirm: gebogene Platte am vorderen (oder hinteren) Rand der Krone
    const B = new GeoBuilder(f, r), C = 24, R = 8, grid: number[][][] = [];
    for (let j = 0; j <= C; j++) {
      const phi = (j / C * 2 - 1) * 0.85, th = back ? Math.PI + phi : phi, col: number[][] = [];
      for (let i = 0; i <= R; i++) {
        const t = i / R, y0 = crownLine(th) + 0.02, head = Math.sqrt(Math.max(0, 1 - y0 * y0 * 0.9));
        const rr = head + bulk * 0.9 + t * 0.55 * (1 - 0.55 * (phi / 0.85) ** 2), y = y0 - 0.1 * t * t;
        const pair: number[] = [];
        for (const dy of [0, -0.035]) pair.push(B.add(toModel(f, Math.sin(th) * rr, y + dy, Math.cos(th) * rr), j / C, t));
        col.push(pair);
      }
      grid.push(col);
    }
    for (let j = 0; j < C; j++) for (let i = 0; i < R; i++) {
      const a = grid[j][i], b = grid[j + 1][i], c = grid[j + 1][i + 1], d = grid[j][i + 1];
      B.quad(a[0], d[0], c[0], b[0]); B.quad(a[1], b[1], c[1], d[1]);
    }
    for (let j = 0; j < C; j++) { const a = grid[j][R], b = grid[j + 1][R]; B.quad(a[0], a[1], b[1], b[0]); }
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.7, side: THREE.DoubleSide });
    const parts: Part[] = [{ geo: B.build(), mat: new THREE.MeshStandardMaterial({ color: shade(color, -0.15), roughness: 0.7, side: THREE.DoubleSide }) }];
    if (g) parts.push({ geo: g, mat });
    return parts;
  }
  if (kind === "crown") {
    const B = new GeoBuilder(f, r), N = 80, y0 = 0.82 + bulk * 0.4, rings: number[][] = [];
    for (let i = 0; i <= N; i++) {
      const phi = (i / N) * Math.PI * 2, tri = 1 - Math.abs(((phi / (Math.PI * 2)) * 5) % 1 * 2 - 1);
      const rr = 0.5, h = 0.18 + 0.22 * tri;
      const col: number[] = [];
      for (const [y, k] of [[y0, 1], [y0 + h, 0.92]] as const) col.push(B.add(toModel(f, Math.sin(phi) * rr * k, y, Math.cos(phi) * rr * k), i / N, y));
      rings.push(col);
    }
    for (let i = 0; i < N; i++) B.quad(rings[i][0], rings[i + 1][0], rings[i + 1][1], rings[i][1]);
    const gold = new THREE.MeshStandardMaterial({ color: "#e8c25a", metalness: 0.85, roughness: 0.25, side: THREE.DoubleSide });
    // Edelsteine auf den Zacken
    const gems = new GeoBuilder(f, r);
    for (let k = 0; k < 5; k++) {
      const phi = ((k + 0.5) / 5) * Math.PI * 2, c = toModel(f, Math.sin(phi) * 0.5 * 1.02, y0 + 0.12, Math.cos(phi) * 0.5 * 1.02);
      const ring: THREE.Vector3[] = []; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; ring.push(c.clone().add(new THREE.Vector3(Math.cos(a) * 0.035 * f.hs.y * Math.cos(phi), Math.sin(a) * 0.035 * f.hs.y, -Math.cos(a) * 0.035 * f.hs.y * Math.sin(phi)))); }
      tubeAlong(gems, ring, 0.02 * f.hs.y, true, 8);
    }
    return [{ geo: B.build(), mat: gold }, { geo: gems.build(), mat: new THREE.MeshStandardMaterial({ color: "#d63ce0", emissive: "#d63ce0", emissiveIntensity: 0.6, roughness: 0.2 }) }];
  }
  return [];
}
