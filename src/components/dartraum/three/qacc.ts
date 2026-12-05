// Brillen und Kopfbedeckungen für die Quaternius-Figur: einfache Low-Poly-Formen im gleichen Stil wie das Paket.
// Die Formen werden im Bindungsraum des Skeletts gebaut und an den Kopfknochen gehängt.
// Maße kommen aus der echten Kopfform (Punkte der Kopfhaut und der Haare), damit alles eng anliegt.
import * as THREE from "three";
import type { QuatHead } from "./quat";

type Track = <T extends { dispose: () => void }>(x: T) => T;

const mat = (track: Track, color: THREE.ColorRepresentation, o: THREE.MeshStandardMaterialParameters = {}) =>
  track(new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.1, flatShading: true, ...o }));

/** Gruppe am Kopfknochen, deren Inhalt im Bindungsraum liegt */
function holder(h: QuatHead) {
  const g = new THREE.Group();
  g.matrixAutoUpdate = false; g.matrix.copy(h.boneInv);
  h.bone.add(g);
  return g;
}
function add(g: THREE.Group, track: Track, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(track(geo), m);
  mesh.position.set(x, y, z); mesh.castShadow = true; mesh.frustumCulled = false;
  g.add(mesh); return mesh;
}
/** Stab mit quadratischem Querschnitt von a nach b */
function bar(g: THREE.Group, track: Track, m: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, t: number) {
  const len = a.distanceTo(b);
  const mesh = add(g, track, new THREE.BoxGeometry(t, t, len + t * 0.6), m, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), b.clone().sub(a).normalize());
  return mesh;
}

const fwdOf = (h: QuatHead) => Math.sign(h.eye.z - h.center.z) || 1;

/** Schädel als Ellipsoid: Mitte (auf Höhe der breitesten Stelle) und Halbachsen, ohne Ohren gemessen */
export function skull(h: QuatHead) {
  const P = h.pts, fwd = fwdOf(h), cx = h.center.x;
  const H = h.top - h.eye.y;
  const y0 = h.eye.y + H * 0.3, y1 = h.eye.y + H * 0.7;
  let rx = 0, front = -Infinity, back = Infinity, nBack = 0, top = -Infinity;
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i], y = P[i + 1], s = (P[i + 2] - h.center.z) * fwd;
    top = Math.max(top, y);
    if (y < y0 || y > y1) continue;
    rx = Math.max(rx, Math.abs(x - cx)); front = Math.max(front, s);
    if (s < -h.size.z * 0.2) { nBack++; back = Math.min(back, s); }
  }
  if (!rx) { rx = h.size.x * 0.45; front = h.size.z * 0.45; }
  // Frauenköpfe des Pakets haben oben/hinten keine Haut: Tiefe und Höhe aus dem Verhältnis beim Männerkopf
  const hasBack = nBack > 4;
  const rz = hasBack ? (front - back) / 2 : rx * 1.22;
  const cs = hasBack ? (front + back) / 2 : front - rz;
  const ry = hasBack ? Math.max(top - y0, rx * 0.8) : rx * 0.98;
  return { c: new THREE.Vector3(cx, y0, h.center.z + cs * fwd), r: new THREE.Vector3(rx, ry, rz), H, fwd };
}

/** Unterkante der eigenen Kopfbedeckungen (bis dahin werden die Haare darunter weggeschnitten), null = keine Haare wegschneiden */
export function hatLine(h: Pick<QuatHead, "eyeTop" | "size">, id: string): number | null {
  // gemessen ab der Oberkante der Augen (Augenbrauen), damit es bei Mann und Frau gleich sitzt
  if (id === "cap" || id === "capback") return h.eyeTop + h.size.x * 0.15;
  if (id === "beanie") return h.eyeTop + h.size.x * 0.09;
  return null;
}

/** Radius der Kopfform (Haut und Haare) in Richtung `a` (Winkel um die Hochachse, 0 = vorne) auf Höhe y */
function radialAt(h: QuatHead, sk: ReturnType<typeof skull>, y: number, dy: number, a: number, withHair: boolean) {
  let best = 0;
  const scan = (P: Float32Array) => {
    for (let i = 0; i < P.length; i += 3) {
      if (Math.abs(P[i + 1] - y) > dy) continue;
      const dx = P[i] - sk.c.x, dz = (P[i + 2] - sk.c.z) * sk.fwd;
      const ang = Math.atan2(dx, dz);
      let d = Math.abs(ang - a); if (d > Math.PI) d = 2 * Math.PI - d;
      if (d < 0.2) best = Math.max(best, Math.hypot(dx, dz) * Math.cos(d));
    }
  };
  scan(h.pts); if (withHair) scan(h.hairPts);
  // Ellipse des Schädels als Untergrenze (Frauenkopf hat hinten keine Haut)
  const t = Math.max(0, 1 - ((y - sk.c.y) / sk.r.y) ** 2), f = Math.sqrt(t);
  const ex = sk.r.x * f * Math.sin(a), ez = sk.r.z * f * Math.cos(a);
  return Math.max(best, Math.hypot(ex, ez) * 0.98);
}

export function buildQuatGlasses(h: QuatHead, id: string, track: Track) {
  if (!id || id === "none") return null;
  const g = holder(h);
  const fwd = fwdOf(h);
  const dx = h.eyeHalf * 0.6, r = h.eyeHalf * 0.4, t = r * 0.13;
  const y = h.eye.y, z = h.eye.z + fwd * h.size.z * 0.07;
  const frame = id === "neon" ? mat(track, "#d63ce0", { emissive: "#d63ce0", emissiveIntensity: 1.4 })
    : id === "round" ? mat(track, "#b08a3c", { metalness: 0.6, roughness: 0.35 }) : mat(track, "#141418", { roughness: 0.4 });
  let outer: number, hingeY = y + r * 0.35;
  if (id === "neon") {
    // durchgehender Visor
    const w = (dx + r) * 2.1, hh = r * 1.25;
    add(g, track, new THREE.BoxGeometry(w, hh, t * 1.2), mat(track, "#5fe3f0", { transparent: true, opacity: 0.75, emissive: "#2aa9b8", emissiveIntensity: 0.8 }), 0, y, z);
    add(g, track, new THREE.BoxGeometry(w * 1.02, t * 1.4, t * 2), frame, 0, y + hh / 2, z);
    outer = w / 2; hingeY = y + hh * 0.3;
  } else {
    const w = r * 2.2, hh = r * 1.6;
    for (const s of [-1, 1]) {
      const cx = s * dx;
      if (id === "round") add(g, track, new THREE.TorusGeometry(r, t, 5, 14), frame, cx, y, z);
      else {
        add(g, track, new THREE.BoxGeometry(w, t * 1.3, t * 1.3), frame, cx, y + hh / 2, z);
        add(g, track, new THREE.BoxGeometry(w, t * 1.3, t * 1.3), frame, cx, y - hh / 2, z);
        add(g, track, new THREE.BoxGeometry(t * 1.3, hh, t * 1.3), frame, cx - w / 2, y, z);
        add(g, track, new THREE.BoxGeometry(t * 1.3, hh, t * 1.3), frame, cx + w / 2, y, z);
        if (id === "sun") add(g, track, new THREE.BoxGeometry(w, hh, t * 0.5), mat(track, "#101018", { roughness: 0.1, metalness: 0.5, transparent: true, opacity: 0.88 }), cx, y, z);
      }
    }
    outer = dx + (id === "round" ? r : w / 2);
    if (id === "round") hingeY = y;
    // Steg
    add(g, track, new THREE.BoxGeometry(dx * 2 - (id === "round" ? r * 2 : w), t, t), frame, 0, y + r * 0.25, z);
  }
  // Bügel: vom äußeren Rand des Gestells (Scharnier) an der Schläfe entlang nach hinten bis übers Ohr,
  // die Breite folgt der echten Kopfform auf Augenhöhe
  const P = h.pts, cx = h.center.x;
  const halfWidthAt = (zs: number) => {
    let w = 0;
    for (let i = 0; i < P.length; i += 3) {
      if (Math.abs(P[i + 1] - hingeY) > h.size.y * 0.06 || Math.abs(P[i + 2] - zs) > h.size.z * 0.05) continue;
      w = Math.max(w, Math.abs(P[i] - cx));
    }
    return w;
  };
  const tb = t * 1.5, gap = tb * 1.1;
  const earZ = h.center.z + fwd * h.size.z * 0.1;
  for (const s of [-1, 1]) {
    const pts: THREE.Vector3[] = [new THREE.Vector3(s * outer, hingeY, z)];
    // Stationen vom Gestell bis kurz vor dem Ohr: Bügel liegt außen an der Schläfe an
    let wmax = 0;
    const N = 5;
    for (let k = 1; k <= N; k++) {
      const zs = z + (earZ - z) * (k / N);
      wmax = Math.max(wmax, halfWidthAt(zs), outer - gap);
      pts.push(new THREE.Vector3(s * (cx * s + wmax + gap), hingeY - (k / N) * r * 0.15, zs));
    }
    // Ende hinter dem Ohr leicht nach unten gebogen
    const last = pts[pts.length - 1];
    pts.push(new THREE.Vector3(last.x, last.y - r * 0.25, last.z - fwd * h.size.z * 0.12));
    pts.push(new THREE.Vector3(last.x * 0.97, last.y - r * 0.85, last.z - fwd * h.size.z * 0.2));
    for (let k = 0; k < pts.length - 1; k++) bar(g, track, frame, pts[k], pts[k + 1], tb);
  }
  return g;
}

/** Schale eines Ellipsoids (Polarwinkel von theta0 bis theta1), z vorne */
function shell(sk: ReturnType<typeof skull>, k: number, theta0: number, theta1: number, seg = 18, rings = 8) {
  const geo = new THREE.SphereGeometry(1, seg, rings, 0, Math.PI * 2, theta0, theta1 - theta0);
  geo.scale(sk.r.x * k, sk.r.y * k, sk.r.z * k);
  return geo;
}
/** Schale nach außen schieben, wo die Kopfhaut (oder Haare) darüber hinausragt: Punkte im Kegel um jede Richtung prüfen */
function wrapOut(geo: THREE.BufferGeometry, c0: THREE.Vector3, P: Float32Array, margin: number, minY = -Infinity) {
  // Mitte nicht unter der Unterkante: sonst wandert die Kante beim Hinausschieben nach oben und es entsteht ein Spalt zur Stirn
  const off = Math.max(0, minY - c0.y), c = c0.clone(); c.y += off;
  const pa = geo.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Vector3();
  const need = new Float32Array(pa.count);
  for (let i = 0; i < pa.count; i++) {
    v.fromBufferAttribute(pa, i); v.y -= off; const len = v.length(); if (!len) continue; d.copy(v).divideScalar(len);
    let best = 0;
    for (let j = 0; j < P.length; j += 3) {
      if (P[j + 1] < minY) continue;
      q.set(P[j] - c.x, P[j + 1] - c.y, P[j + 2] - c.z);
      const ql = q.length(); if (!ql) continue;
      const cos = q.dot(d) / ql;
      if (cos > 0.9) best = Math.max(best, ql * cos);
    }
    need[i] = best ? best + margin : 0;
  }
  for (let i = 0; i < pa.count; i++) {
    v.fromBufferAttribute(pa, i); v.y -= off; const len = v.length();
    if (need[i] > len) { v.multiplyScalar(need[i] / len); pa.setXYZ(i, v.x, v.y + off, v.z); }
  }
  pa.needsUpdate = true; geo.computeVertexNormals();
  return geo;
}
/** Ring von der Unterkante einer Schale (letzte Reihe einer SphereGeometry) nach innen bis in den Schädel */
function innerBand(geo: THREE.BufferGeometry, seg: number, rings: number, sk: ReturnType<typeof skull>, k: number) {
  const pa = geo.attributes.position, pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= seg; i++) {
    const j = rings * (seg + 1) + i, x = pa.getX(j), y = pa.getY(j), z = pa.getZ(j);
    // gleiche Richtung, aber auf der Schädel-Ellipse (mal k): liegt unter der Haut
    const e = Math.sqrt((x / sk.r.x) ** 2 + (z / sk.r.z) ** 2) || 1, f = Math.sqrt(Math.max(0, 1 - (Math.max(0, y) / sk.r.y) ** 2));
    pos.push(x, y, z, (x / e) * f * k, y, (z / e) * f * k);
  }
  for (let i = 0; i < seg; i++) { const a = i * 2, b = a + 1, c = a + 2, d = a + 3; idx.push(a, b, c, b, d, c); }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); out.setIndex(idx); out.computeVertexNormals();
  return out;
}
/** Polarwinkel, an dem die Schale (Faktor k) die Höhe y erreicht */
const thetaAt = (sk: ReturnType<typeof skull>, k: number, y: number) => Math.acos(Math.min(1, Math.max(-1, (y - sk.c.y) / (sk.r.y * k))));

export function buildQuatHat(h: QuatHead, id: string, color: string, track: Track) {
  if (!["cap", "capback", "beanie", "headband"].includes(id)) return null;
  const g = holder(h);
  const sk = skull(h), H = sk.H;
  const m = mat(track, color, { roughness: 0.8, metalness: 0 });
  const dark = mat(track, new THREE.Color(color).multiplyScalar(0.7), { roughness: 0.85, metalness: 0, side: THREE.DoubleSide });
  if (id === "cap" || id === "capback") {
    // Krone liegt eng auf dem Schädel, Unterkante auf der Stirn
    const k = 1.07, base = hatLine(h, id)!;
    const tb = thetaAt(sk, k, base);
    const crownGeo = wrapOut(shell(sk, k, 0, tb, 24, 10), sk.c, h.pts, H * 0.06, base);
    add(g, track, crownGeo, m, sk.c.x, sk.c.y, sk.c.z);
    // Innenband: schließt die Lücke zwischen Unterkante der Kappe und Kopf, damit man nicht unter die Kappe sieht
    add(g, track, innerBand(crownGeo, 24, 10, sk, 0.9), dark, sk.c.x, sk.c.y, sk.c.z);
    // Knopf oben
    add(g, track, new THREE.CylinderGeometry(sk.r.x * 0.09, sk.r.x * 0.1, sk.r.y * 0.05, 8), m, sk.c.x, sk.c.y + sk.r.y * k, sk.c.z);
    // Schirm: vorne (bzw. hinten) am Rand der Krone, ragt nach vorne, an den Seiten leicht nach unten gebogen
    const dir = (id === "cap" ? 1 : -1) * sk.fwd;
    // Radius der (angepassten) Unterkante je Richtung: der Schirm setzt genau dort an, ohne Spalt
    const sx = dir > 0 ? 1 : -1, cp = crownGeo.attributes.position, ring: [number, number][] = [];
    for (let i = 0; i < 24; i++) { const j = 10 * 25 + i, x = cp.getX(j), z = cp.getZ(j); ring.push([Math.atan2(x * sx, z * dir), Math.hypot(x, z)]); }
    ring.sort((p, q) => p[0] - q[0]);
    const ringR = (ang: number) => {
      for (let i = 0; i < ring.length; i++) {
        const [a0, r0] = ring[i], [a1, r1] = ring[(i + 1) % ring.length]; const span = ((a1 - a0) + Math.PI * 4) % (Math.PI * 2);
        const t = ((ang - a0) + Math.PI * 4) % (Math.PI * 2);
        if (t <= span) return r0 + (r1 - r0) * (t / (span || 1));
      }
      return ring[0][1];
    };
    const A = 1.25, L = sk.r.z * 0.85, steps = 16;
    const shape = new THREE.Shape();
    for (let i = 0; i <= steps; i++) { const a = -A + (2 * A * i) / steps, r = ringR(a) * 0.9; if (i === 0) shape.moveTo(r * Math.sin(a), r * Math.cos(a)); else shape.lineTo(r * Math.sin(a), r * Math.cos(a)); }
    for (let i = steps; i >= 0; i--) { const a = -A + (2 * A * i) / steps, r = ringR(a), c = Math.cos(a); shape.lineTo(r * 1.01 * Math.sin(a), r * Math.cos(a) + L * Math.pow(Math.max(0, c), 1.4)); }
    const th = H * 0.05;
    const brim = new THREE.ExtrudeGeometry(shape, { depth: th, bevelEnabled: false, curveSegments: 1 });
    const pa = brim.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pa.count; i++) {
      const x = pa.getX(i), f = pa.getY(i), e = pa.getZ(i);
      const out = Math.max(0, Math.hypot(x, f) - ringR(Math.atan2(x, f)));
      // nach unten: Wölbung zur Seite und leichte Neigung nach vorne, erst ab der Kante
      const side = (x / (ringR(Math.PI / 2) || 1)) ** 2;
      const yy = base + e - th * 0.6 - (side * H * 0.07 + out * 0.06) * Math.min(1, out / (L * 0.35));
      pa.setXYZ(i, sk.c.x + x * sx, yy, sk.c.z + dir * f);
    }
    pa.needsUpdate = true; brim.computeVertexNormals();
    add(g, track, brim, mat(track, new THREE.Color(color).multiplyScalar(0.8), { roughness: 0.8, metalness: 0, side: THREE.DoubleSide }));
  } else if (id === "beanie") {
    // Strickmütze: etwas höher als der Kopf (locker), Umschlag unten
    const k = 1.1, base = hatLine(h, id)!;
    const tb = thetaAt(sk, k, base);
    const body = shell(sk, k, 0, tb, 18, 8);
    // oben etwas höher (Mütze steht leicht ab)
    const pa = body.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pa.count; i++) { const y = pa.getY(i); if (y > 0) pa.setY(i, y * 1.12); }
    wrapOut(body, sk.c, h.pts, H * 0.06, base);
    add(g, track, innerBand(body, 18, 8, sk, 0.9), dark, sk.c.x, sk.c.y, sk.c.z);
    add(g, track, body, m, sk.c.x, sk.c.y, sk.c.z);
    const cuffTop = base + H * 0.2;
    add(g, track, wrapOut(shell(sk, k * 1.05, thetaAt(sk, k * 1.05, cuffTop), thetaAt(sk, k * 1.05, base - H * 0.01), 18, 2), sk.c, h.pts, H * 0.09, base - H * 0.05), mat(track, new THREE.Color(color).multiplyScalar(0.78), { roughness: 0.95, metalness: 0, side: THREE.DoubleSide }), sk.c.x, sk.c.y, sk.c.z);
    add(g, track, new THREE.IcosahedronGeometry(sk.r.x * 0.2, 1), mat(track, "#f2f2f5", { roughness: 0.95, metalness: 0 }), sk.c.x, sk.c.y + sk.r.y * k * 1.12 + sk.r.x * 0.1, sk.c.z);
  } else {
    // Stirnband: folgt rundherum der Kopfform samt Haaren, liegt direkt auf
    const yc = h.eye.y + H * 0.29, bh = H * 0.12, seg = 32;
    const rs: number[] = [];
    for (let i = 0; i < seg; i++) rs.push(radialAt(h, sk, yc, bh * 1.4, (i / seg) * Math.PI * 2 - Math.PI, true));
    // glätten (nur nach außen), damit einzelne Haarspitzen keine Beulen machen
    const sm = rs.map((_, i) => Math.max(rs[i], (rs[(i + seg - 1) % seg] + rs[(i + 1) % seg]) / 2));
    const pos: number[] = [], idx: number[] = [];
    const th = H * 0.035;
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2 - Math.PI, r = sm[i % seg] + th * 1.2;
      const sx = Math.sin(a), sz = Math.cos(a) * sk.fwd;
      for (const [rr, yy] of [[r, yc - bh / 2], [r, yc + bh / 2], [r - th, yc + bh / 2], [r - th, yc - bh / 2]] as const) pos.push(sk.c.x + sx * rr, yy, sk.c.z + sz * rr);
    }
    for (let i = 0; i < seg; i++) for (let q = 0; q < 4; q++) {
      const a = i * 4 + q, b = i * 4 + ((q + 1) % 4), c = a + 4, d = b + 4;
      idx.push(a, c, b, b, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    add(g, track, geo, mat(track, color, { roughness: 0.85, metalness: 0, side: THREE.DoubleSide }));
  }
  return g;
}
