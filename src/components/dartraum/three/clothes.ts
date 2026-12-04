// Kleidung für die Spielerfigur: Trikot, Hose und Schuhe sind eigene Schichten über dem Körper.
// Sie entstehen aus der Körperform selbst (etwas nach außen versetzt, mit sichtbarer Stoffkante) und hängen am Skelett,
// dadurch passen sie bei jeder Statur und bewegen sich mit.
import * as THREE from "three";
import type { Jersey } from "@/lib/dartraum/catalog";
import { jerseyTextures, shade } from "./textures";

const short = (n: string) => n.replace(/^mixamorig:?/, "");

/** Wo am Körper ein Punkt sitzt: Position (Ruhelage) und wie stark er an welchen Knochen hängt */
interface Probe { p: THREE.Vector3; n: THREE.Vector3; w: (re: RegExp) => number }
/** Für jeden Punkt: null = gehört nicht dazu, sonst [Versatz nach außen, u, v, Farbe?] */
type Pick = (q: Probe) => null | { off: number; u: number; v: number; col?: THREE.Color };

/** Kleidungsstück aus der Körperform bauen. wrap = u ist ein Winkel (0..1 rundherum), dann wird die Naht sauber getrennt */
function garment(m: THREE.SkinnedMesh, pick: Pick, opts: { wrap?: boolean; rim?: number; colors?: boolean } = {}): THREE.BufferGeometry | null {
  const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight;
  const names = m.skeleton.bones.map((b) => short(b.name));
  // Das Körpermodell hat an Textur-Nähten doppelte Punkte: zusammenlegen, sonst reißt die Kleidung dort auf
  const canon = new Int32Array(P.count), seen = new Map<string, number>();
  for (let i = 0; i < P.count; i++) {
    const k = `${Math.round(P.getX(i) * 2e4)}_${Math.round(P.getY(i) * 2e4)}_${Math.round(P.getZ(i) * 2e4)}`;
    const h = seen.get(k); if (h === undefined) { seen.set(k, i); canon[i] = i; } else canon[i] = h;
  }
  const srcIdx = g.index!.array, idx = Array.from(srcIdx, (q) => canon[q]);
  // gemittelte Normalen je zusammengelegtem Punkt
  const NA = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) { const c = canon[i]; NA[c * 3] += N.getX(i); NA[c * 3 + 1] += N.getY(i); NA[c * 3 + 2] += N.getZ(i); }
  const normalAt = (i: number, out: THREE.Vector3) => out.set(NA[i * 3], NA[i * 3 + 1], NA[i * 3 + 2]).normalize();
  const n = P.count, info: (ReturnType<Pick>)[] = new Array(n);
  const p = new THREE.Vector3(), nv = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    if (canon[i] !== i) continue;
    p.fromBufferAttribute(P, i); normalAt(i, nv);
    const w = (re: RegExp) => { let t = 0; for (let k = 0; k < 4; k++) if (re.test(names[SI.getComponent(i, k)])) t += SW.getComponent(i, k); return t; };
    info[i] = pick({ p, n: nv, w });
  }
  // Punkte, die zu mehreren Seiten der Naht gehören, werden doppelt angelegt (u um 1 verschoben)
  const out = { pos: [] as number[], uv: [] as number[], col: [] as number[], si: [] as number[], sw: [] as number[], idx: [] as number[] };
  const key = new Map<number, number>();
  const vert = (i: number, shift: number, inset = 0) => {
    const k = i * 4 + shift * 2 + (inset ? 1 : 0); const hit = key.get(k); if (hit !== undefined) return hit;
    const f = info[i]!;
    p.fromBufferAttribute(P, i); normalAt(i, nv);
    p.addScaledVector(nv, inset ? -0.002 : f.off);
    out.pos.push(p.x, p.y, p.z); out.uv.push(f.u + shift, f.v);
    const c = f.col ?? new THREE.Color(1, 1, 1); const dk = inset ? 0.55 : 1; out.col.push(c.r * dk, c.g * dk, c.b * dk);
    for (let q = 0; q < 4; q++) { out.si.push(SI.getComponent(i, q)); out.sw.push(SW.getComponent(i, q)); }
    const id = out.pos.length / 3 - 1; key.set(k, id); return id;
  };
  const edges = new Map<string, { a: number; b: number; sa: number; sb: number; count: number }>();
  for (let t = 0; t < idx.length; t += 3) {
    const tri = [idx[t], idx[t + 1], idx[t + 2]];
    if (tri.some((q) => !info[q])) continue;
    const us = tri.map((q) => info[q]!.u);
    const sh = tri.map((q) => (opts.wrap && Math.max(...us) - Math.min(...us) > 0.5 && info[q]!.u < 0.5 ? 1 : 0));
    const ids = tri.map((q, k) => vert(q, sh[k]));
    out.idx.push(...ids);
    for (let k = 0; k < 3; k++) {
      const a = tri[k], b = tri[(k + 1) % 3], ek = a < b ? `${a}_${b}` : `${b}_${a}`;
      const e = edges.get(ek); if (e) e.count++; else edges.set(ek, { a, b, sa: sh[k], sb: sh[(k + 1) % 3], count: 1 });
    }
  }
  if (!out.idx.length) return null;
  // Stoffkante: offene Ränder bekommen eine schmale Wand zurück zum Körper, so wirkt der Stoff dick
  if (opts.rim !== 0) for (const e of edges.values()) {
    if (e.count !== 1) continue;
    const a = vert(e.a, e.sa), b = vert(e.b, e.sb), ai = vert(e.a, e.sa, 1), bi = vert(e.b, e.sb, 1);
    out.idx.push(a, b, bi, a, bi, ai);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(out.pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(out.uv, 2));
  if (opts.colors) geo.setAttribute("color", new THREE.Float32BufferAttribute(out.col, 3));
  geo.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(out.si, 4));
  geo.setAttribute("skinWeight", new THREE.Float32BufferAttribute(out.sw, 4));
  geo.setIndex(out.idx); geo.computeVertexNormals();
  return geo;
}

/** Ruhelage der wichtigsten Knochen im Raum des Körpermodells.
 * Die Knochen liegen beim Tripo-Modell in einem anders skalierten Raum als die Punkte des Körpers,
 * deshalb wird die Umrechnung aus den Punkten selbst bestimmt: Schwerpunkt der Punkte je Knochen gegen Knochenmitte. */
function bindPositions(m: THREE.SkinnedMesh) {
  const sk = m.skeleton, g = m.geometry, P = g.attributes.position, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight;
  const raw = sk.boneInverses.map((i) => new THREE.Vector3().setFromMatrixPosition(i.clone().invert()));
  const sum = raw.map(() => new THREE.Vector3()), cnt = raw.map(() => 0), v = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) for (let k = 0; k < 4; k++) if (SW.getComponent(i, k) > 0.95) { const j = SI.getComponent(i, k); sum[j].add(v.fromBufferAttribute(P, i)); cnt[j]++; }
  // Kleinste Quadrate: Punkt-Schwerpunkt = a * Knochenmitte + c
  const pairs: [THREE.Vector3, THREE.Vector3][] = [];
  sk.bones.forEach((bn, j) => {
    const ch = bn.children.find((x) => (x as THREE.Bone).isBone); if (!ch || cnt[j] < 30) return;
    const mid = raw[j].clone().add(raw[sk.bones.indexOf(ch as THREE.Bone)]).multiplyScalar(0.5);
    pairs.push([mid, sum[j].clone().divideScalar(cnt[j])]);
  });
  const mm = new THREE.Vector3(), mc = new THREE.Vector3();
  for (const [a, c] of pairs) { mm.add(a); mc.add(c); }
  mm.divideScalar(pairs.length); mc.divideScalar(pairs.length);
  let num = 0, den = 0;
  for (const [a, c] of pairs) { const da = a.clone().sub(mm), dc = c.clone().sub(mc); num += da.dot(dc); den += da.dot(da); }
  const k = den ? num / den : 1, off = mc.clone().addScaledVector(mm, -k);
  const at = (nm: string) => { const i = sk.bones.findIndex((b) => short(b.name) === nm); return raw[Math.max(0, i)].clone().multiplyScalar(k).add(off); };
  return {
    neck: at("Neck"), spine2: at("Spine2"), hips: at("Hips"), armL: at("LeftArm"), foreL: at("LeftForeArm"), handL: at("LeftHand"),
    legL: at("LeftUpLeg"), kneeL: at("LeftLeg"), footL: at("LeftFoot"), toeL: at("LeftToeBase"), head: at("Head"),
  };
}

const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------------- Trikot ----------------
/** Rundum-Textur fürs Trikot: Rücken (rechte Hälfte) | Seite | Brust | Seite | Rücken (linke Hälfte) */
export function jerseyWrap(j: Jersey, name: string): THREE.CanvasTexture {
  const t = jerseyTextures(j, name);
  const W = 2048, H = 512, c = document.createElement("canvas"); c.width = W; c.height = H;
  const x = c.getContext("2d")!;
  const img = (tx: THREE.Texture) => tx.image as CanvasImageSource;
  const BW = 0.36, SW = (1 - 2 * BW) / 2; // Anteile: Brust/Rücken je 36 %, Seiten je 14 %
  x.drawImage(img(t.side), (BW / 2) * W, 0, SW * W, H);
  x.drawImage(img(t.side), (BW / 2 + SW + BW) * W, 0, SW * W, H);
  x.drawImage(img(t.front), (BW / 2 + SW) * W, 0, BW * W, H);
  // Rücken liegt über der Naht hinten: rechte Bildhälfte am Anfang, linke am Ende (nicht spiegeln, sonst ist der Name falsch herum)
  const bk = img(t.back) as HTMLCanvasElement, bw = bk.width, bh = bk.height;
  x.drawImage(bk, bw / 2, 0, bw / 2, bh, 0, 0, (BW / 2) * W, H);
  x.drawImage(bk, 0, 0, bw / 2, bh, W - (BW / 2) * W, 0, (BW / 2) * W, H);
  for (const k of [t.front, t.back, t.side]) k.dispose();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return tex;
}

export interface Garment { geo: THREE.BufferGeometry; mat: THREE.Material }

export function buildJersey(m: THREE.SkinnedMesh, j: Jersey, name: string): Garment[] {
  const b = bindPositions(m);
  const top = b.neck.y + (b.neck.y - b.spine2.y) * 0.25, hem = b.hips.y - (b.hips.y - b.kneeL.y) * 0.14; // endet knapp unter dem Hosenbund
  const sleeve = b.armL.x + (b.foreL.x - b.armL.x) * 0.62, shoulder = b.armL.x * 1.1;
  const cz = b.spine2.z;
  const geo = garment(m, (q) => {
    const { p } = q, ax = Math.abs(p.x);
    if (q.w(/^Head|Neck/) > 0.35 || q.w(/Hand/) > 0.1) return null;
    if (p.y > top || p.y < hem) return null;
    if (ax > sleeve) return null;
    if (ax > shoulder * 0.9 && p.y < b.armL.y - (b.spine2.y - b.hips.y) * 0.9) return null; // nichts unterhalb der Arme außen
    // Rumpf: Winkel um die Körperachse; Ärmel bekommen die Seiten der Textur
    const th = Math.atan2(p.x, p.z - cz);
    const v = (p.y - hem) / (top - hem);
    const sl = ss(shoulder * 0.95, sleeve, ax); // 0 am Körper, 1 am Ärmelende
    return { off: 0.013 + 0.006 * sl, u: 0.5 + th / (2 * Math.PI), v: Math.min(1, v) };
  }, { wrap: true });
  if (!geo) return [];
  const map = jerseyWrap(j, name);
  const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.62, side: THREE.DoubleSide });
  mat.userData.dispose = () => map.dispose();
  const parts: Garment[] = [{ geo, mat }];
  // Kragen: schmaler Streifen am Halsausschnitt
  const collar = garment(m, (q) => {
    const nw = q.w(/^Neck/), hw = q.w(/^Head/);
    if (hw > 0.15 || nw < 0.2 || nw > 0.55) return null;
    if (q.p.y > top) return null;
    const th = Math.atan2(q.p.x, q.p.z - cz);
    return { off: 0.016, u: 0.5 + th / (2 * Math.PI), v: 0.5 };
  }, { wrap: true });
  if (collar) parts.push({ geo: collar, mat: new THREE.MeshStandardMaterial({ color: j.collar === "polo" ? j.secondary : shade(j.primary, -0.25), roughness: 0.55, side: THREE.DoubleSide }) });
  return parts;
}

// ---------------- Hose ----------------
function fabricTexture(color: string, detail: string, jeans: boolean): THREE.CanvasTexture {
  const S = 256, c = document.createElement("canvas"); c.width = S; c.height = S;
  const x = c.getContext("2d")!;
  x.fillStyle = color; x.fillRect(0, 0, S, S);
  let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  if (jeans) {
    // Köperbindung: feine schräge Linien
    x.globalAlpha = 0.18;
    for (let i = -S; i < S * 2; i += 3) { x.strokeStyle = rnd() < 0.5 ? "#ffffff" : "#000000"; x.lineWidth = 1; x.beginPath(); x.moveTo(i, 0); x.lineTo(i + S * 0.4, S); x.stroke(); }
    x.globalAlpha = 1;
  } else {
    x.globalAlpha = 0.06;
    for (let i = 0; i < 4000; i++) { x.fillStyle = rnd() < 0.5 ? "#fff" : "#000"; x.fillRect(rnd() * S, rnd() * S, 1, 2); }
    x.globalAlpha = 1;
  }
  // Seitennaht
  x.fillStyle = detail; x.fillRect(S * 0.49, 0, 3, S);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export function buildPants(m: THREE.SkinnedMesh, pants: { id: string; color: string; detail: string }): Garment[] {
  const b = bindPositions(m);
  const waist = b.hips.y - (b.hips.y - b.kneeL.y) * 0.04, ankle = b.footL.y + (b.kneeL.y - b.footL.y) * 0.1;
  const geo = garment(m, (q) => {
    const { p } = q;
    if (p.y > waist || p.y < ankle || q.w(/Hand|Arm/) > 0.1) return null;
    // je Bein ein Winkel um die Beinachse, die Naht liegt innen
    const lx = p.x >= 0 ? b.legL.x : -b.legL.x, th = Math.atan2((p.x - lx) * Math.sign(p.x || 1), p.z - b.legL.z);
    return { off: 0.009 + 0.012 * ss(waist - 0.1 * (b.spine2.y - b.hips.y), waist, p.y), u: 0.5 + th / (2 * Math.PI), v: p.y * 1.4 };
  }, { wrap: true });
  if (!geo) return [];
  const map = fabricTexture(pants.color, pants.detail, pants.id.includes("jeans"));
  const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.85, side: THREE.DoubleSide });
  mat.userData.dispose = () => map.dispose();
  return [{ geo, mat }];
}

// ---------------- Schuhe ----------------
export function buildShoes(m: THREE.SkinnedMesh, shoe: { upper: string; sole: string; accent: string }): Garment[] {
  const b = bindPositions(m);
  const ground = b.toeL.y - (b.footL.y - b.toeL.y) * 0.35, top = b.footL.y + (b.kneeL.y - b.footL.y) * 0.13;
  const up = new THREE.Color(shoe.upper), so = new THREE.Color(shoe.sole), ac = new THREE.Color(shoe.accent);
  const geo = garment(m, (q) => {
    const { p } = q;
    if (p.y > top) return null;
    const h = (p.y - ground) / (top - ground);
    const col = h < 0.16 ? so : h > 0.3 && h < 0.42 && Math.abs(q.n.x) > 0.5 ? ac : up;
    return { off: 0.02 + 0.012 * ss(0.4, 0, h), u: 0, v: h, col };
  }, { colors: true });
  if (!geo) return [];
  // Sohle flach machen
  const P = geo.attributes.position;
  for (let i = 0; i < P.count; i++) if (P.getY(i) < ground + 0.01) P.setY(i, ground - 0.012);
  geo.computeVertexNormals();
  return [{ geo, mat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: THREE.DoubleSide }) }];
}

// ---------------- Unterarme ----------------
/** Unter den kurzen Ärmeln: nackte Unterarme in Hautfarbe (der Grundkörper trägt dort einen schwarzen Anzug) */
export function buildForearms(m: THREE.SkinnedMesh, skin: THREE.Color): Garment[] {
  const b = bindPositions(m);
  const from = b.armL.x + (b.foreL.x - b.armL.x) * 0.55, wrist = b.handL.x + (b.handL.x - b.foreL.x) * 0.2;
  const geo = garment(m, (q) => {
    const ax = Math.abs(q.p.x);
    if (ax < from || q.w(/Arm|Hand/) < 0.5) return null;
    // Unterarm etwas dicker, Hand und Finger nur hauchdünn überziehen (gleiche Hautfarbe, kein Spalt am Handgelenk)
    return { off: 0.0035 * (1 - 0.4 * ss(b.handL.x, wrist, ax)), u: 0, v: 0 };
  }, { rim: 0 });
  return geo ? [{ geo, mat: new THREE.MeshStandardMaterial({ color: skin, roughness: 0.62 }) }] : [];
}
