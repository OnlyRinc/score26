// Haare und Bärte direkt aus der Kopfform der Figur formen: eine Schale über dem Kopf, die am Skelett hängt.
// Dadurch passen sie bei jeder Statur genau, ohne Lücken. Die Kante ist weich, weil die Schale außerhalb in den Kopf eintaucht.
import * as THREE from "three";

const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
type U = THREE.Vector3;
/** Liefert [s, t]: s = Abstand zur Kante (positiv = hier wächst Haar), t = Dicke in Kopfhöhen */
type StyleFn = (u: U, th: number) => [number, number];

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
function hairlineY(th: number, side = -0.38, back = -0.72, front = 0.28) {
  const a = Math.abs(th);
  return a < 0.42 ? front : a < 1.05 ? lerp(front, side, ss(0.42, 1.05, a)) : lerp(side, back, ss(1.6, 2.7, a));
}

export const HAIR_SHAPES: Record<string, StyleFn> = {
  buzz: (u, th) => [u.y - hairlineY(th), 0.028],
  short: (u, th) => {
    const bang = Math.abs(th) < 0.9 ? 0.07 * Math.abs(Math.sin(th * 7)) : 0;
    const hl = hairlineY(th, -0.36, -0.7, 0.22) + bang, top = ss(-0.3, 0.9, u.y);
    const clump = 0.5 + 0.5 * Math.sin(th * 9 + u.y * 3) * Math.sin(u.y * 7 + th * 2);
    return [u.y - hl, 0.06 + 0.16 * top + 0.05 * clump * top];
  },
  curly: (u, th) => {
    const hl = hairlineY(th, -0.34, -0.72, 0.26) + 0.05 * Math.sin(th * 11), top = ss(-0.4, 0.9, u.y);
    const blob = Math.abs(Math.sin(th * 7) * Math.sin(u.y * 9 + th));
    return [u.y - hl, 0.1 + 0.15 * top + 0.1 * blob];
  },
};

export const BEARD_SHAPES: Record<string, StyleFn> = {
  full: (u, th) => {
    const a = Math.abs(th);
    // Oberkante: vorne unter der Nase, seitlich bis zu den Ohren hoch (Koteletten)
    const top = a < 0.45 ? -0.56 : a < 1.2 ? lerp(-0.56, -0.25, ss(0.45, 1.2, a)) : -0.25;
    let s = Math.min(top - u.y, 1.85 - a);
    const mouth = Math.hypot(u.x / 0.27, (u.y + 0.74) / 0.075); if (u.z > 0.3) s = Math.min(s, mouth - 1);
    return [s, 0.05 + 0.13 * ss(-0.5, -1, u.y)];
  },
  mustache: (u) => [Math.min(-0.55 - u.y, u.y + 0.69, 0.33 - Math.abs(u.x), u.z - 0.4), 0.06 * (1 - ss(0.1, 0.33, Math.abs(u.x))) + 0.02],
};

/** Schale bauen: übernimmt Knochen-Zuordnung vom Körper, damit sie sich mit dem Kopf bewegt */
export function buildShell(geo: THREE.BufferGeometry, f: HeadFrame, fn: StyleFn, chinDrop = 0): THREE.BufferGeometry | null {
  const P = geo.attributes.position, idx = geo.index!.array, { hw, c, hs } = f;
  const n = P.count, thick = new Float32Array(n).fill(NaN), sd = new Float32Array(n).fill(-9);
  const u = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    if (hw[i] < 0.5) continue;
    v.fromBufferAttribute(P, i); u.set((v.x - c.x) / hs.x, (v.y - c.y) / hs.y, (v.z - c.z) / hs.z);
    if (Math.abs(u.x) > 0.9 && u.y < 0 && u.y > -0.85 && Math.abs(u.z) < 0.5) continue; // Ohren frei
    const [s, t] = fn(u, Math.atan2(u.x, u.z)); sd[i] = s;
    thick[i] = t * Math.max(-1, Math.min(1, s / 0.08)) - (s < 0 ? 0.015 : 0);
  }
  const map = new Int32Array(n).fill(-1), keep: number[] = [], tris: number[] = [];
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], d = idx[t + 2];
    if (Number.isNaN(thick[a]) || Number.isNaN(thick[b]) || Number.isNaN(thick[d])) continue;
    if (Math.max(sd[a], sd[b], sd[d]) <= 0) continue;
    for (const q of [a, b, d]) if (map[q] < 0) { map[q] = keep.length; keep.push(q); }
    tris.push(map[a], map[b], map[d]);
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
  for (const name of ["skinIndex", "skinWeight"]) {
    const A = geo.attributes[name] as THREE.BufferAttribute;
    const arr = new (A.array.constructor as { new (n: number): THREE.TypedArray })(keep.length * A.itemSize);
    keep.forEach((q, j) => { for (let k = 0; k < A.itemSize; k++) arr[j * A.itemSize + k] = A.array[q * A.itemSize + k]; });
    g.setAttribute(name, new THREE.BufferAttribute(arr, A.itemSize, A.normalized));
  }
  g.setIndex(tris); g.computeVertexNormals();
  return g;
}
