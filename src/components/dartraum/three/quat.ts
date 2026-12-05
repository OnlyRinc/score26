// Figur aus dem Quaternius-Paket "Ultimate Modular Men/Women" (CC0).
// Pro Geschlecht liegt eine Datei mit einem Skelett und allen Teilen (Oberteil, Hose, Schuhe, Kopf mit Frisur).
// Pro Spieler wird nur je ein Teil sichtbar geschaltet und eingefärbt; das T-Shirt bekommt das Trikot als Textur.
import * as THREE from "three";
import { HAIR_COLORS, PANTS, SHOES, SKIN_TONES, type Look } from "@/lib/dartraum/catalog";
import { jerseyWrap } from "./clothes";
import { hatLine, skull } from "./qacc";

/** Knochennamen des Pakets (nach dem Laden ohne Punkt, z. B. "UpperArmL") auf Mixamo-Namen umstellen, damit Animationen und Wurfhaltung passen */
const BONES: Record<string, string> = {
  Hips: "Hips", Abdomen: "Spine", Torso: "Spine1", Chest: "Spine2", Neck: "Neck", Head: "Head",
  Shoulder: "Shoulder", UpperArm: "Arm", LowerArm: "ForeArm", Wrist: "Hand", UpperLeg: "UpLeg", LowerLeg: "Leg", Foot: "Foot",
};
export function renameQuatBones(scene: THREE.Object3D) {
  // Die Dateien sind in einer Animationshaltung gespeichert: Knochen zurück in die Ruhelage (T-Pose) setzen
  scene.updateMatrixWorld(true);
  let sk: THREE.Skeleton | null = null;
  scene.traverse((o) => { const m = o as THREE.SkinnedMesh; if (!sk && m.isSkinnedMesh) sk = m.skeleton; });
  (sk as THREE.Skeleton | null)?.pose();
  scene.traverse((o) => {
    if (!(o as THREE.Bone).isBone) return;
    const m = /^([A-Za-z]+?)(\d?)\.?([LR])$/.exec(o.name);
    if (m) {
      const [, base, num, side] = m, S = side === "L" ? "Left" : "Right";
      if (num && /Index|Middle|Ring|Pinky|Thumb/.test(base)) o.name = `${S}Hand${base}${num}`;
      else if (BONES[base]) o.name = S + BONES[base];
    } else if (BONES[o.name]) o.name = BONES[o.name];
  });
  // Im Paket hängen die Füße als IK-Steuerknochen an der Wurzel und die Beine am "Body":
  // für unsere Animationen Füße an die Unterschenkel und Beine an die Hüfte hängen (Weltlage bleibt)
  const byName = new Map<string, THREE.Object3D>();
  scene.traverse((o) => { if ((o as THREE.Bone).isBone) byName.set(o.name, o); });
  for (const S of ["Left", "Right"]) {
    const hips = byName.get("Hips"), up = byName.get(S + "UpLeg"), low = byName.get(S + "Leg"), foot = byName.get(S + "Foot");
    if (hips && up) hips.attach(up);
    if (low && foot) low.attach(foot);
  }
  scene.updateMatrixWorld(true);
}

/** Köpfe des Pakets: welche Materialien Gesicht, Haare, Bart und Hut sind (Namen der Materialien in der Datei) */
type HeadDef = { face?: string[]; brows?: string[]; hair?: string[]; beard?: string[]; hat?: string[]; split?: boolean };
const HEAD_PARTS: Record<"m" | "f", Record<string, HeadDef>> = {
  m: {
    Casual_2: { face: ["Skin", "Skin_Darker", "Eye"], brows: ["Eyebrows"], hair: ["Hair"] },
    Casual_Hoodie: { face: ["Skin", "Eye"], brows: ["Eyebrows"], hair: ["Hair"] },
    Suit: { face: ["Skin", "Eye"], brows: ["Eyebrows"], hair: ["Hair"] },
    Beach: { face: ["Skin", "Eye"], brows: ["Eyebrows"], hair: ["Hair"] },
    // Kinnbart steckt beim Punk-Kopf im Haarmaterial: wird wie beim Vollbart herausgeschnitten
    Punk: { face: ["Skin", "Eye"], brows: ["Eyebrows"], hair: ["Red", "Red_Dark"], split: true },
    Adventurer: { face: ["Skin", "Eye"], brows: ["Eyebrows"], hair: ["Hair"], split: true },
    King: { hair: ["Hair_White"], hat: ["Gold"], split: true },
    Farmer: { hat: ["Beige", "Red"] },
    Worker: { hat: ["Worker_Yellow"], beard: ["Moustache"] },
    // aus dem Frauenpaket übernommen (nur der Hut)
    Witch: { hat: ["Purple", "Gold"] },
  },
  f: {
    Casual: { face: ["Skin", "Brown"], brows: ["Hair_Brown"], hair: ["Hair_Blond"] },
    Punk: { face: ["Skin", "Brown"], brows: ["Hair_Brown"], hair: ["Pink"] },
    Formal: { face: ["Skin", "Brown"], hair: ["Red"] },
    Soldier: { face: ["Skin", "Brown"], hair: ["Hair_Brown"] },
    SciFi: { face: ["Skin", "Brown"], hair: ["Hair_Black", "Blue"] },
    Adventurer: { face: ["Skin", "Brown"], hair: ["Hair_Brown"] },
    Witch: { hair: ["Hair_Black"], hat: ["Purple", "Gold"] },
    Worker: { hat: ["Worker_Yellow"] },
    // aus dem Männerpaket übernommen (nur der Hut)
    Farmer: { hat: ["Beige", "Red"] },
    King: { hat: ["Gold"] },
  },
};
/** Auswahl → Kopf, von dem das Teil kommt */
const HAIR_FROM: Record<"m" | "f", Record<string, string>> = {
  m: { short: "Casual_2", parted: "Suit", spiky: "Beach", messy: "Casual_Hoodie", long: "Adventurer", slick: "King", mohawk: "Punk", bald: "" },
  f: { bob: "Casual", longf: "Soldier", curly: "Formal", undercut: "SciFi", tied: "Adventurer", open: "Witch", mohawk: "Punk", bald: "" },
};
const BEARD_FROM: Record<string, [string, "beard" | "split"]> = { full: ["Adventurer", "split"], goatee: ["Punk", "split"], mustache: ["Worker", "beard"] };
const HAT_FROM: Record<"m" | "f", Record<string, string>> = { m: { cowboy: "Farmer", helmet: "Worker", crown: "King", witch: "Witch" }, f: { cowboy: "Farmer", helmet: "Worker", crown: "King", witch: "Witch" } };
/** Gesicht: vom Haar-Kopf, sonst vom Standardkopf */
const FACE_DEFAULT = { m: "Suit", f: "Casual" };

const BODY = { m: "Casual_2", f: "Casual" };
const LEGS: Record<"m" | "f", Record<string, string>> = {
  m: { black: "Suit", jeans: "Casual_2", darkjeans: "Casual_2", grey: "Suit", beige: "Suit" },
  f: { black: "Suit", jeans: "Casual", darkjeans: "Casual", grey: "Suit", beige: "Casual" },
};
const FEET: Record<"m" | "f", Record<string, string>> = {
  m: { "sneaker-white": "Casual_2", "sneaker-black": "Casual_2", dress: "Suit", runner: "Casual_2" },
  f: { "sneaker-white": "Casual", "sneaker-black": "Casual", dress: "Suit", runner: "Casual" },
};

const lum = (c: THREE.Color) => 0.3 * c.r + 0.59 * c.g + 0.11 * c.b;

/** Zylinder-UVs um die Körperachse fürs T-Shirt (das Paket hat nur Farb-UVs) */
function wrapUVs(g: THREE.BufferGeometry, cz: number, y0: number, y1: number) {
  const p = g.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    uv[i * 2] = 0.5 + Math.atan2(x, z - cz) / (2 * Math.PI);
    uv[i * 2 + 1] = Math.min(1, Math.max(0, (y - y0) / (y1 - y0)));
  }
  // Dreiecke über der Naht hinten: kleine u-Werte um 1 verschieben (Textur wiederholt sich), sonst läuft das ganze Bild durch das Dreieck
  if (!g.index) for (let t = 0; t < p.count; t += 3) {
    const us = [uv[t * 2], uv[t * 2 + 2], uv[t * 2 + 4]];
    if (Math.max(...us) - Math.min(...us) > 0.5) for (let k = 0; k < 3; k++) if (us[k] < 0.5) uv[(t + k) * 2] += 1;
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}

/** Dreiecke einer Geometrie auswählen (Positionen im Bindungsraum des Skeletts) */
function subset(g: THREE.BufferGeometry, bind: THREE.Matrix4 | ((geo: THREE.BufferGeometry) => (i: number) => THREE.Matrix4), keep: (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => boolean) {
  const src = g.index ? g.toNonIndexed() : g;
  const p = src.attributes.position, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  const M = typeof bind === "function" ? bind(src) : () => bind;
  const tris: number[] = [];
  for (let t = 0; t < p.count; t += 3) {
    A.fromBufferAttribute(p, t).applyMatrix4(M(t)); B.fromBufferAttribute(p, t + 1).applyMatrix4(M(t + 1)); C.fromBufferAttribute(p, t + 2).applyMatrix4(M(t + 2));
    if (keep(A, B, C)) tris.push(t);
  }
  const out = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(src.attributes)) {
    const a = attr as THREE.BufferAttribute, n = a.itemSize, arr = new (a.array.constructor as Float32ArrayConstructor)(tris.length * 3 * n);
    tris.forEach((t, i) => { for (let k = 0; k < 3 * n; k++) arr[i * 3 * n + k] = a.array[t * n + k]; });
    out.setAttribute(name, new THREE.BufferAttribute(arr, n, a.normalized));
  }
  if (src !== g) src.dispose();
  return out;
}
/** Box eines Teils im Bindungsraum */
function bindBox(m: THREE.SkinnedMesh, ref?: THREE.SkinnedMesh) {
  const b = new THREE.Box3(), v = new THREE.Vector3(), p = m.geometry.attributes.position, M = toBindFn(m, ref);
  for (let i = 0; i < p.count; i++) b.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(M(i)));
  return b;
}
/** Umrechnung Netz → Bindungsraum des Gesichts (Netz `ref`). Teile aus anderen Köpfen haben eigene Skins mit eigenen
 *  Bindungsmatrizen und Gewichten: daher über die echte Verformung in Ruhelage rechnen (wie beim Zeichnen) und zurück in den
 *  Bindungsraum des Gesichts. Liefert je Punkt eine Matrix (Rohdaten → Gesichts-Bindungsraum). */
function toBindFn(m: THREE.SkinnedMesh, ref?: THREE.SkinnedMesh, geo: THREE.BufferGeometry = m.geometry) {
  if (!ref || ref === m || (ref.skeleton === m.skeleton && ref.bindMatrix.equals(m.bindMatrix))) return () => m.bindMatrix;
  const ri = ref.skeleton.bones.findIndex((b) => b.name === "Head");
  const K = ref.matrixWorld.clone().multiply(ref.bindMatrixInverse).multiply(ref.skeleton.bones[ri].matrixWorld).multiply(ref.skeleton.boneInverses[ri]).invert();
  const pre = K.multiply(m.matrixWorld).multiply(m.bindMatrixInverse);
  const si = geo.getAttribute("skinIndex"), sw = geo.getAttribute("skinWeight");
  const acc = new THREE.Matrix4(), tmp = new THREE.Matrix4(), out = new THREE.Matrix4();
  return (i: number) => {
    acc.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    for (let k = 0; k < 4; k++) {
      const w = sw.getComponent(i, k); if (!w) continue;
      const bi = si.getComponent(i, k);
      tmp.multiplyMatrices(m.skeleton.bones[bi].matrixWorld, m.skeleton.boneInverses[bi]);
      for (let e = 0; e < 16; e++) acc.elements[e] += tmp.elements[e] * w;
    }
    return out.multiplyMatrices(pre, acc).multiply(m.bindMatrix);
  };
}

/** Kopfdaten für Brillen und eigene Mützen: Augenhöhe, Gesichtsfront, Kopfgröße (Bindungsraum) und der Kopfknochen */
export interface QuatHead {
  eye: THREE.Vector3; eyeHalf: number; eyeTop: number; front: number; top: number; center: THREE.Vector3; size: THREE.Vector3; bone: THREE.Bone; boneInv: THREE.Matrix4;
  /** Punkte der Kopfhaut und der sichtbaren Haare (Bindungsraum, x,y,z hintereinander): daraus werden Brillenbügel und Kopfbedeckungen angepasst */
  pts: Float32Array; hairPts: Float32Array;
}
/** Punkte eines Netzes im Bindungsraum */
function bindPts(m: THREE.SkinnedMesh, ref?: THREE.SkinnedMesh) {
  const p = m.geometry.attributes.position, v = new THREE.Vector3(), out = new Float32Array(p.count * 3), M = toBindFn(m, ref);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M(i)); out[i * 3] = v.x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z; }
  return out;
}

export function dressQuat(model: THREE.Object3D, look: Look, name: string, track: <T extends { dispose: () => void }>(x: T) => T): QuatHead | null {
  const g = look.gender === "f" ? "f" : "m";
  const want = new Set([`Body_${BODY[g]}`, `Legs_${LEGS[g][look.pants] ?? BODY[g]}`, `Feet_${FEET[g][look.shoes] ?? BODY[g]}`]);
  const skin = new THREE.Color(SKIN_TONES[look.skin] ?? SKIN_TONES[1]);
  const hair = new THREE.Color(HAIR_COLORS[look.hairColor] ?? HAIR_COLORS[1]);
  const pants = PANTS.find((x) => x.id === look.pants) ?? PANTS[0];
  const shoe = SHOES.find((x) => x.id === look.shoes) ?? SHOES[0];
  const objs: THREE.Object3D[] = [];
  const top = (o: THREE.Object3D) => /^(Body|Legs|Feet|Head)_/.test(o.name) && !/^(Body|Legs|Feet|Head)_/.test(o.parent?.name ?? "");
  model.traverse((o) => { if (top(o)) objs.push(o); });
  for (const o of objs) {
    o.visible = want.has(o.name);
    if (!o.visible) continue;
    const part = o.name.split("_")[0];
    o.traverse((c) => {
      const m = c as THREE.SkinnedMesh; if (!m.isMesh) return;
      const src = m.material as THREE.MeshStandardMaterial, n = src.name;
      const mat = track(src.clone()); m.material = mat;
      mat.flatShading = false; mat.roughness = 0.8; mat.metalness = 0;
      if (/^Skin/.test(n)) mat.color.copy(skin).multiplyScalar(n === "Skin" ? 1 : 0.85);
      else if (part === "Legs" && !/Skin|Belt|Black/.test(n)) mat.color.set(pants.color);
      else if (part === "Feet" && !/Skin/.test(n)) mat.color.set(lum(src.color) > 0.5 ? shoe.sole : shoe.upper);
      else if (part === "Body" && !/Skin/.test(n)) {
        // T-Shirt: Trikot-Textur über Zylinder-UVs
        const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); m.geometry = track(geo);
        geo.computeBoundingBox(); const bb = geo.boundingBox!;
        wrapUVs(geo, (bb.min.z + bb.max.z) / 2, bb.min.y, bb.max.y);
        const map = jerseyWrap(look.jersey, look.backName ?? name); map.wrapS = THREE.RepeatWrapping; track(map);
        mat.map = map; mat.color.set("#ffffff"); mat.vertexColors = false;
      }
      m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
    });
  }
  return buildHead(model, look, g, skin, hair, track);
}

/** Kopf zusammensetzen: Gesicht, Frisur, Bart und Hut können von verschiedenen Köpfen des Pakets kommen */
function buildHead(model: THREE.Object3D, look: Look, g: "m" | "f", skin: THREE.Color, hair: THREE.Color, track: <T extends { dispose: () => void }>(x: T) => T): QuatHead | null {
  model.updateMatrixWorld(true);
  // Teile je Kopf und Material sammeln
  const heads = new Map<string, { group: THREE.Object3D; parts: Map<string, THREE.SkinnedMesh> }>();
  model.traverse((o) => {
    if (/^Head_/.test(o.name) && !/^Head_/.test(o.parent?.name ?? "")) heads.set(o.name.slice(5), { group: o, parts: new Map() });
  });
  for (const [, h] of heads) {
    h.group.visible = false;
    h.group.traverse((c) => { const m = c as THREE.SkinnedMesh; if (m.isMesh) { h.parts.set((m.material as THREE.Material).name, m); m.visible = false; } });
    // Kopf mit nur einem Material: die Gruppe ist selbst das Netz
    if ((h.group as THREE.SkinnedMesh).isMesh) { const m = h.group as THREE.SkinnedMesh; h.parts.set((m.material as THREE.Material).name, m); }
  }
  const P = HEAD_PARTS[g];
  const hairHead = HAIR_FROM[g][look.hair] ?? "";
  const faceHead = hairHead && P[hairHead]?.face && heads.has(hairHead) ? hairHead : FACE_DEFAULT[g];
  const show = (head: string, mats: string[] | undefined, color?: THREE.Color, k = 1) => {
    const h = heads.get(head); if (!h || !mats) return [] as THREE.SkinnedMesh[];
    h.group.visible = true;
    const out: THREE.SkinnedMesh[] = [];
    for (const n of mats) {
      const m = h.parts.get(n); if (!m) continue;
      m.visible = true; for (let q = m.parent; q && q !== h.group.parent; q = q.parent) q.visible = true;
      const mat = track((m.material as THREE.MeshStandardMaterial).clone()); m.material = mat;
      mat.flatShading = false; mat.roughness = 0.8; mat.metalness = 0;
      if (color) mat.color.copy(color).multiplyScalar(k);
      m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
      out.push(m);
    }
    return out;
  };
  // Gesicht
  const face = show(faceHead, P[faceHead]?.face);
  for (const m of face) { const n = (m.material as THREE.Material).name; if (/^Skin/.test(n)) (m.material as THREE.MeshStandardMaterial).color.copy(skin).multiplyScalar(n === "Skin" ? 1 : 0.85); }
  show(faceHead, P[faceHead]?.brows, hair, 0.7);
  const skinMesh = face.find((m) => (m.material as THREE.Material).name === "Skin");
  const eyeMesh = face.find((m) => /^(Eye|Brown)$/.test((m.material as THREE.Material).name));
  if (!skinMesh) return null;
  const sb = bindBox(skinMesh), eb = eyeMesh ? bindBox(eyeMesh) : null;
  const center = sb.getCenter(new THREE.Vector3()), size = sb.getSize(new THREE.Vector3());
  const eye = eb ? eb.getCenter(new THREE.Vector3()) : center.clone().setY(center.y + size.y * 0.1);
  // vorne = Richtung der Augen vom Kopfmittelpunkt aus (z im Bindungsraum)
  const fwd = Math.sign(eye.z - center.z) || 1;
  const isBeard = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    const y = (a.y + b.y + c.y) / 3, z = (a.z + b.z + c.z) / 3;
    return y < eye.y - size.y * 0.07 && (z - center.z) * fwd > -size.z * 0.05;
  };
  // Hutkante: alles an Haaren darüber wird ausgeblendet, damit nichts durch den Hut sticht
  let hatBottom = Infinity, skinFull: Float32Array | null = null;
  const hatHead = HAT_FROM[g][look.hat];
  let crownMeshes: THREE.SkinnedMesh[] = [];
  if (hatHead) {
    const hat = show(hatHead, P[hatHead]?.hat);
    if (look.hat === "crown") crownMeshes = hat;
    // Hexenhut des Pakets ist sehr groß: etwas kleiner und tiefer auf den Kopf.
    // Cowboyhut kommt bei der Frau aus dem Männerpaket und ist für ihren Kopf etwas zu klein.
    const hatScale = look.hat === "witch" ? 0.94 : look.hat === "cowboy" && g === "f" ? 1.1 : 1;
    if (hatScale !== 1) {
      // im Bindungsraum skalieren (die Teile können verschiedene Netz-Räume haben, Positionen sind teils gepackte Ganzzahlen)
      const ref = skinMesh, box = new THREE.Box3(); for (const m of hat) box.union(bindBox(m, ref));
      const pivot = new THREE.Vector3((box.min.x + box.max.x) / 2, box.min.y, (box.min.z + box.max.z) / 2), k = hatScale, dy = look.hat === "witch" ? -size.y * 0.03 : 0;
      const v = new THREE.Vector3();
      for (const m of hat) {
        const M = toBindFn(m, ref), inv = new THREE.Matrix4(), src = m.geometry.getAttribute("position");
        const geo = track(m.geometry.clone()), arr = new Float32Array(src.count * 3);
        for (let i = 0; i < src.count; i++) {
          const Mi = M(i); inv.copy(Mi).invert();
          v.fromBufferAttribute(src, i).applyMatrix4(Mi).sub(pivot).multiplyScalar(k).add(pivot); v.y += dy;
          v.applyMatrix4(inv); arr[i * 3] = v.x; arr[i * 3 + 1] = v.y; arr[i * 3 + 2] = v.z;
        }
        geo.setAttribute("position", new THREE.BufferAttribute(arr, 3)); geo.computeBoundingBox(); geo.computeBoundingSphere(); m.geometry = geo;
      }
    }
    for (const m of hat) hatBottom = Math.min(hatBottom, bindBox(m, skinMesh).min.y);
    // Krone sitzt auf dem Kopf: Haare darunter bleiben
    if (look.hat === "crown") hatBottom = Infinity;
  } else {
    // eigene Mützen: Haare oberhalb der Mützenkante weg (dieselbe Kante, an der qacc die Mütze baut)
    const line = hatLine({ eyeTop: eb ? eb.max.y : eye.y + size.y * 0.04, size }, look.hat);
    if (line !== null) {
      hatBottom = line;
      // Haut ganz oberhalb der Kante liegt unter der Mütze: weg, damit an flachen Stellen nichts durch die Mütze sticht
      skinFull = bindPts(skinMesh);
      for (const m of face) if (/^Skin/.test((m.material as THREE.Material).name)) m.geometry = track(subset(m.geometry, m.bindMatrix, (a, b, c) => Math.min(a.y, b.y, c.y) < line + size.y * 0.01));
    }
  }
  // Frisur
  const hairMeshes: THREE.SkinnedMesh[] = [];
  if (look.hair !== "bald" && hairHead) {
    for (const m of show(hairHead, P[hairHead]?.hair, hair)) {
      hairMeshes.push(m);
      const split = P[hairHead]?.split;
      if (split) m.geometry = track(subset(m.geometry, (geo) => toBindFn(m, skinMesh, geo), (a, b, c) => !isBeard(a, b, c)));
      // Unter einer Kopfbedeckung: Haare oberhalb der Kante nicht abschneiden (das gab Lücken und kahle Stellen),
      // sondern an den Schädel drücken, damit sie in der Mütze verschwinden und darunter nahtlos weiterlaufen
      if (hatBottom < Infinity) { const sp = skinFull ?? bindPts(skinMesh); tuckHair(m, skinMesh, skull({ eye, top: sb.max.y, center, size, pts: sp } as QuatHead), sp, hatBottom, hatHead ? 1.08 : 1.0, track); }
    }
  }
  // Krone sitzt oben auf den Haaren: so weit anheben, dass sie nicht in der Frisur verschwindet
  if (look.hat === "crown" && crownMeshes.length && hairMeshes.length) {
    const ref = skinMesh, cb = new THREE.Box3(); for (const m of crownMeshes) cb.union(bindBox(m, ref));
    const ccx = (cb.min.x + cb.max.x) / 2, ccz = (cb.min.z + cb.max.z) / 2, rad = (cb.max.x - cb.min.x) * 0.5;
    let hairTop = -Infinity; const v = new THREE.Vector3();
    for (const m of hairMeshes) { const pa = m.geometry.attributes.position, M = toBindFn(m, ref); for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i).applyMatrix4(M(i)); const d = Math.hypot(v.x - ccx, (v.z - ccz) * 0.85); if (d > rad * 0.55 && d < rad * 0.95) hairTop = Math.max(hairTop, v.y); } }
    const lift = hairTop - (cb.max.y - cb.min.y) * 0.3 - cb.min.y;
    if (lift > 0) for (const m of crownMeshes) {
      const M = toBindFn(m, ref), inv = new THREE.Matrix4(), src = m.geometry.getAttribute("position"), arr = new Float32Array(src.count * 3), geo = track(m.geometry.clone());
      for (let i = 0; i < src.count; i++) { const Mi = M(i); inv.copy(Mi).invert(); v.fromBufferAttribute(src, i).applyMatrix4(Mi); v.y += lift; v.applyMatrix4(inv); arr[i * 3] = v.x; arr[i * 3 + 1] = v.y; arr[i * 3 + 2] = v.z; }
      geo.setAttribute("position", new THREE.BufferAttribute(arr, 3)); geo.computeBoundingBox(); geo.computeBoundingSphere(); m.geometry = geo;
    }
  }
  // Bart
  const bf = g === "m" ? BEARD_FROM[look.beard] : undefined;
  if (bf) {
    const [bh, kind] = bf;
    if (kind === "beard") {
      // nur der Teil unterhalb der Augen (beim Punk-Kopf hat das Bartmaterial auch Flecken oben am Kopf)
      for (const m of show(bh, P[bh]?.beard, hair, 0.9)) m.geometry = track(subset(m.geometry, m.bindMatrix, (a, b, c) => Math.max(a.y, b.y, c.y) < eye.y));
    }
    else {
      // aus der Frisur des Kopfes herausgeschnitten (nur der Teil unter den Augen vorne); läuft parallel zur Frisur, daher eigenes Netz
      const src = heads.get(bh)?.parts.get(P[bh]?.hair?.[0] ?? "");
      if (src) {
        const m = src.clone() as THREE.SkinnedMesh; m.geometry = track(subset(src.geometry, src.bindMatrix, isBeard));
        m.bind(src.skeleton, src.bindMatrix);
        const mat = track((src.material as THREE.MeshStandardMaterial).clone()); mat.color.copy(hair).multiplyScalar(0.9); mat.roughness = 0.85; m.material = mat;
        m.visible = true; m.castShadow = true; m.frustumCulled = false; m.name = "Beard";
        (heads.get(faceHead)?.group ?? src.parent!).parent!.add(m);
      }
    }
  }
  // Kopfknochen für Brillen und eigene Mützen
  const bi = skinMesh.skeleton.bones.findIndex((b) => b.name === "Head");
  if (bi < 0) return null;
  let pts = skinFull ?? bindPts(skinMesh);
  // Frauenköpfe des Pakets haben oben keinen Schädel (den deckt sonst die Frisur ab): eigene Kopfhaut darunterlegen
  if (g === "f" && (look.hair === "bald" || look.hair === "mohawk" || look.hair === "tied" || (!!hatHead && look.hat !== "crown"))) {
    const bone = skinMesh.skeleton.bones[bi];
    const holder = new THREE.Group(); holder.matrixAutoUpdate = false; holder.matrix.copy(skinMesh.skeleton.boneInverses[bi]); bone.add(holder);
    const base = sb.max.y - size.y * 0.24;
    const geo = track(new THREE.SphereGeometry(1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2));
    const k = look.hair === "tied" || (hatHead && look.hair !== "bald") ? 0.88 : look.hat === "witch" ? 0.9 : 1;
    geo.scale(size.x * 0.52 * k, size.x * 0.5 * k, size.z * 0.55 * k);
    const sm = (skinMesh.material as THREE.MeshStandardMaterial);
    const mat = track(sm.clone()); mat.flatShading = true;
    const cap = new THREE.Mesh(geo, mat); cap.position.set(center.x, base, center.z + fwd * size.z * -0.04);
    cap.castShadow = true; cap.frustumCulled = false; cap.name = "Scalp"; holder.add(cap);
    // Kopfhaut zählt für Mützen und Brillen mit zur Kopfform
    const sp = geo.attributes.position, extra = new Float32Array(sp.count * 3);
    for (let i = 0; i < sp.count; i++) { extra[i * 3] = sp.getX(i) + cap.position.x; extra[i * 3 + 1] = sp.getY(i) + cap.position.y; extra[i * 3 + 2] = sp.getZ(i) + cap.position.z; }
    pts = concat([pts, extra]);
  }
  return { eye, eyeTop: eb ? eb.max.y : eye.y + size.y * 0.04, eyeHalf: eb ? (eb.max.x - eb.min.x) / 2 : size.x * 0.2, front: fwd > 0 ? sb.max.z : sb.min.z, top: sb.max.y, center, size,
    bone: skinMesh.skeleton.bones[bi], boneInv: skinMesh.skeleton.boneInverses[bi].clone(),
    pts, hairPts: concat(hairMeshes.map((m) => bindPts(m, skinMesh))) };
}

function concat(list: Float32Array[]) {
  const out = new Float32Array(list.reduce((n, a) => n + a.length, 0)); let o = 0;
  for (const a of list) { out.set(a, o); o += a.length; }
  return out;
}

/** Haare über der Hutkante an den Schädel drücken (Ellipsoid mal k), weich ausgeblendet nach unten */
function tuckHair(m: THREE.SkinnedMesh, skin: THREE.SkinnedMesh, sk: ReturnType<typeof skull>, P: Float32Array, line: number, k: number, track: <T extends { dispose: () => void }>(x: T) => T) {
  const geo = track(m.geometry.clone()), src = m.geometry.getAttribute("position"), M = toBindFn(m, skin);
  const arr = new Float32Array(src.count * 3), v = new THREE.Vector3(), inv = new THREE.Matrix4();
  const y0 = line - sk.H * 0.14, y1 = line + sk.H * 0.02;
  for (let i = 0; i < src.count; i++) {
    const Mi = M(i); v.fromBufferAttribute(src, i).applyMatrix4(Mi);
    const t = Math.min(1, Math.max(0, (v.y - y0) / (y1 - y0))), w = t * t * (3 - 2 * t);
    if (w > 0) {
      const dx = v.x - sk.c.x, dy = Math.max(0, v.y - sk.c.y), dz = v.z - sk.c.z;
      let rho = Math.sqrt((dx / sk.r.x) ** 2 + (dy / sk.r.y) ** 2 + (dz / sk.r.z) ** 2) / k;
      if (rho > 1 && v.y < line) {
        // unterhalb der Kante (sichtbar) nicht unter die Haut drücken: Abstand der Haut in dieser Richtung (plus etwas Luft) ist die Untergrenze
        const len = Math.hypot(dx, dy, dz);
        let skinR = 0;
        for (let j = 0; j < P.length; j += 3) {
          const qx = P[j] - sk.c.x, qy = Math.max(0, P[j + 1] - sk.c.y), qz = P[j + 2] - sk.c.z, ql = Math.hypot(qx, qy, qz);
          if (!ql) continue;
          const cos = (qx * dx + qy * dy + qz * dz) / (ql * len);
          if (cos > 0.96) skinR = Math.max(skinR, ql * cos);
        }
        if (skinR) rho = Math.min(rho, len / (skinR + sk.H * 0.025));
      }
      if (rho > 1) { const f = 1 - w + w / rho; v.x = sk.c.x + dx * f; v.z = sk.c.z + dz * f; if (v.y > sk.c.y) v.y = sk.c.y + dy * f; }
    }
    inv.copy(Mi).invert(); v.applyMatrix4(inv);
    arr[i * 3] = v.x; arr[i * 3 + 1] = v.y; arr[i * 3 + 2] = v.z;
  }
  geo.setAttribute("position", new THREE.BufferAttribute(arr, 3)); geo.computeVertexNormals(); geo.computeBoundingBox(); geo.computeBoundingSphere();
  m.geometry = geo;
}
