// Spielerfigur im Stil von Felix' Vorlage (Tripo-Modell mit Mixamo-Skelett).
// Die Bewegungen kommen aus der Quaternius-Animationsbibliothek und werden auf das Mixamo-Skelett übertragen.
// Statur (dünn, normal, muskulös, kräftig) und Körperform (Mann, Frau) entstehen durch Verformen des Grundkörpers.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";
import { HAIR_COLORS, PANTS, SHOES, type Look } from "@/lib/dartraum/catalog";
import { buildForearms, buildJersey, buildPants, buildShoes } from "./clothes";
import { buildGlasses, buildHat } from "./accessories";
import { dressQuat, renameQuatBones } from "./quat";
import { buildQuatGlasses, buildQuatHat } from "./qacc";
import { buildDart, type Pose3D } from "./character";
import { BEARD_SHAPES, TEX_LOOK, buildHair, buildShell, headFrame, strandTexture, type HairRig, type HairTex } from "./hairgen";

const BASE = "/models/dartraum/";
/** Gesamthöhe der Figur in Metern */
const HEIGHT = 1.7;
/** Quaternius-Figur: Körpergröße in Metern (ohne Haare) */
const QUAT_HEIGHT = 1.8;
/** Anteil der sichtbaren Körpergröße an der Höhe der Datei-Box (gemessen: 1,535 m bei Box 1,70 m) und Abstand der Sohle zum Boden in Metern bei 1,80 m */
const QUAT_FILE_BODY = 1.535 / 1.7, QUAT_FLOOR = 0.062;

/** Figurenstil: "q" = Quaternius-Paket (CC0) mit echter Kleidung, "tripo" = alte Chibi-Figur */
export const STYLE: "q" | "tripo" = "q";
/** Die Quaternius-Figur hat längere Beine: beim Sitzen tiefer setzen, damit sie nicht über dem Polster schwebt */
const QUAT_SIT_DROP = 0.6;
const tune = (k: string, d: number) => (globalThis as unknown as Record<string, number | undefined>)[k] ?? d;

interface Assets {
  kind: "q" | "tripo";
  figur: THREE.Group;
  scale: number;
  lift: number;
  source: THREE.Group;
  clips: Map<string, THREE.AnimationClip>;
  retargeted: Map<string, THREE.AnimationClip>;
}
const assetsCache = new Map<string, Promise<Assets>>();

export function loadPlayerAssets(look?: Pick<Look, "gender">): Promise<Assets> {
  const file = STYLE === "q" ? (look?.gender === "f" ? "q-female.glb" : "q-male.glb") : "figur.glb";
  const hit = assetsCache.get(file); if (hit) return hit;
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const assetsPromise = Promise.all([
    loader.loadAsync(BASE + file), loader.loadAsync(BASE + "player.glb"), loader.loadAsync(BASE + "anims.glb"),
  ]).then(([f, src, a]) => {
    if (STYLE === "q") renameQuatBones(f.scene);
    f.scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(f.scene);
    // Quaternius-Figur: auf eine 1,80 m große Person skalieren (Bull hängt auf 1,73 m); die Datei-Box ist größer als die sichtbare Figur
    const scale = STYLE === "q" ? QUAT_HEIGHT / QUAT_FILE_BODY / (box.max.y - box.min.y) : HEIGHT / (box.max.y - box.min.y);
    const assets: Assets = { kind: STYLE, figur: f.scene, scale, lift: -box.min.y * scale - (STYLE === "q" ? QUAT_FLOOR : 0), source: src.scene, clips: new Map(a.animations.map((c) => [c.name, c])), retargeted: new Map() };
    // alle benötigten Bewegungen einmal vorab übertragen, damit es beim Spielen nicht ruckelt
    const t0 = performance.now();
    for (const n of new Set(Object.values(CLIP))) retarget(assets, n);
    (window as unknown as { __retargetMs?: number }).__retargetMs = performance.now() - t0;
    return assets;
  });
  assetsCache.set(file, assetsPromise);
  assetsPromise.catch(() => { assetsCache.delete(file); });
  return assetsPromise;
}

// ---------------- Bewegungen übertragen ----------------
const MAP: Record<string, string> = { Hips: "pelvis", Spine: "spine_01", Spine1: "spine_02", Spine2: "spine_03", Neck: "neck_01", Head: "Head" };
for (const [m, u] of [["Shoulder", "clavicle"], ["Arm", "upperarm"], ["ForeArm", "lowerarm"], ["Hand", "hand"], ["UpLeg", "thigh"], ["Leg", "calf"], ["Foot", "foot"], ["ToeBase", "ball"]]) {
  MAP["Left" + m] = u + "_l"; MAP["Right" + m] = u + "_r";
}
for (const f of ["Index", "Middle", "Ring", "Pinky", "Thumb"]) for (let i = 1; i <= 3; i++) {
  MAP[`LeftHand${f}${i}`] = `${f.toLowerCase()}_0${i}_l`; MAP[`RightHand${f}${i}`] = `${f.toLowerCase()}_0${i}_r`;
}
const short = (n: string) => n.replace(/^mixamorig:?/, "");

/** Eine Quaternius-Animation Bild für Bild auf das Mixamo-Skelett übertragen (über Welt-Drehungen relativ zur Ruhelage) */
function retarget(assets: Assets, name: string): THREE.AnimationClip | null {
  const hit = assets.retargeted.get(name); if (hit) return hit;
  const clip = assets.clips.get(name); if (!clip) return null;
  const T = SkeletonUtils.clone(assets.figur) as THREE.Group, S = SkeletonUtils.clone(assets.source) as THREE.Group;
  T.updateMatrixWorld(true); S.updateMatrixWorld(true);
  const tb = new Map<string, THREE.Bone>(), sb = new Map<string, THREE.Bone>();
  T.traverse((o) => { if ((o as THREE.Bone).isBone) tb.set(short(o.name), o as THREE.Bone); });
  S.traverse((o) => { if ((o as THREE.Bone).isBone) sb.set(o.name, o as THREE.Bone); });
  const wq = (o: THREE.Object3D) => o.getWorldQuaternion(new THREE.Quaternion());
  // Quaternius-Finger haben eine andere Grundhaltung: nicht übertragen, sonst knicken die Hände ab
  const skip = (k: string) => assets.kind === "q" && /Hand(Index|Middle|Ring|Pinky|Thumb)/.test(k);
  const pairs = Object.keys(MAP).filter((k) => tb.has(k) && sb.has(MAP[k]) && !skip(k)).map((k) => {
    const t = tb.get(k)!, u = sb.get(MAP[k])!; return { t, u, tq: wq(t), uqInv: wq(u).invert() };
  });
  const hipsT = tb.get("Hips")!, pelvis = sb.get("pelvis")!;
  const hipT = hipsT.getWorldPosition(new THREE.Vector3()), hipS = pelvis.getWorldPosition(new THREE.Vector3());
  const hs = hipT.y / hipS.y;
  const parentInv = new THREE.Matrix4().copy(hipsT.parent!.matrixWorld).invert();
  const mixer = new THREE.AnimationMixer(S); mixer.clipAction(clip).play();
  const fps = 30, n = Math.max(2, Math.round(clip.duration * fps) + 1);
  const times: number[] = [], rot = pairs.map(() => [] as number[]), hp: number[] = [];
  const p = new THREE.Vector3(), q = new THREE.Quaternion();
  for (let i = 0; i < n; i++) {
    const t = Math.min(clip.duration, i / fps); mixer.setTime(t); S.updateMatrixWorld(true); times.push(t);
    for (let k = 0; k < pairs.length; k++) {
      const { t: bone, u, tq, uqInv } = pairs[k];
      const want = wq(u).multiply(uqInv).multiply(tq);
      q.copy(wq(bone.parent!)).invert().multiply(want);
      bone.quaternion.copy(q); bone.updateMatrixWorld(true);
      rot[k].push(q.x, q.y, q.z, q.w);
    }
    pelvis.getWorldPosition(p);
    p.set(hipT.x + (p.x - hipS.x) * hs, p.y * hs, hipT.z + (p.z - hipS.z) * hs).applyMatrix4(parentInv);
    hp.push(p.x, p.y, p.z);
  }
  mixer.stopAllAction();
  const tracks: THREE.KeyframeTrack[] = pairs.map((pr, k) => new THREE.QuaternionKeyframeTrack(`${pr.t.name}.quaternion`, times, rot[k]));
  tracks.push(new THREE.VectorKeyframeTrack(`${hipsT.name}.position`, times, hp));
  const out = new THREE.AnimationClip(name, clip.duration, tracks);
  assets.retargeted.set(name, out);
  return out;
}

// ---------------- Statur ----------------
type Shape = Record<string, number>;
const BUILD_SHAPE: Record<string, Shape> = {
  slim: { Arm: 0.68, ForeArm: 0.72, Shoulder: 0.75, Spine: 0.72, Spine1: 0.72, Spine2: 0.75, Hips: 0.78, UpLeg: 0.7, Leg: 0.74, Neck: 0.85 },
  normal: {},
  // leicht muskulös: etwas kräftigere Arme und Brust, schmale Taille, Beine nur wenig stärker (kein Bodybuilder)
  athletic: { Arm: 1.2, ForeArm: 1.12, Shoulder: 1.18, Spine: 0.97, Spine1: 1.06, Spine2: 1.2, Hips: 0.98, UpLeg: 1.07, Leg: 1.07, Neck: 1.1 },
  // kräftig: das Gewicht sitzt vor allem am Bauch und Oberkörper, Oberschenkel nur etwas dicker
  heavy: { Arm: 1.32, ForeArm: 1.16, Shoulder: 1.18, Spine: 1.5, Spine1: 1.55, Spine2: 1.36, Hips: 1.38, UpLeg: 1.15, Leg: 1.06, Neck: 1.28, belly: 0.3 },
  // Frau kräftig: weicher, ohne Stufe zwischen Taille und Hüfte (die Frauenfigur hat schon eine schmale Taille)
  heavy_f: { Arm: 1.25, ForeArm: 1.12, Shoulder: 1.1, Spine: 1.3, Spine1: 1.3, Spine2: 1.2, Hips: 1.28, UpLeg: 1.12, Leg: 1.05, Neck: 1.18, belly: 0.16 },
  athletic_f: { Arm: 1.15, ForeArm: 1.1, Shoulder: 1.1, Spine: 1.0, Spine1: 1.03, Spine2: 1.1, Hips: 1.0, UpLeg: 1.06, Leg: 1.06, Neck: 1.05 },
};
/** Arme etwas abspreizen, damit die Hände nicht im Körper stecken */
const ARM_OUT: Record<string, number> = { slim: 0, normal: 0, athletic: 0.09, heavy: 0.17 };
const HEAD_SCALE = 0.85;

/** Verformt den Grundkörper entlang der Knochen (Ruhelage), Kopf etwas kleiner, bei Frau mit Brust, Taille und Hüfte */
function shapeBody(m: THREE.SkinnedMesh, b: Shape, fem: boolean, headScale = HEAD_SCALE, front = 1) {
  const g = m.geometry.clone(); m.geometry = g;
  const sk = m.skeleton;
  // Positionen sind komprimiert gespeichert (Ganzzahlen): für die Verformung in echte Kommazahlen umwandeln
  const src = g.attributes.position;
  const P = new THREE.BufferAttribute(new Float32Array(src.count * 3), 3);
  for (let i = 0; i < src.count; i++) P.setXYZ(i, src.getX(i), src.getY(i), src.getZ(i));
  // Originale Normalen merken: am Kopf (nur gleichmäßig verkleinert) bleiben sie, so bleibt das Gesicht glatt
  const srcN = g.attributes.normal;
  const origN = srcN ? Array.from({ length: srcN.count }, (_, i) => new THREE.Vector3(srcN.getX(i), srcN.getY(i), srcN.getZ(i)).normalize()) : null;
  g.setAttribute("position", P); g.deleteAttribute("normal");
  const SI = g.attributes.skinIndex as THREE.BufferAttribute, SW = g.attributes.skinWeight as THREE.BufferAttribute;
  const pos = sk.boneInverses.map((i) => new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(i).invert()));
  const key = sk.bones.map((bn) => short(bn.name).replace(/^(Left|Right)/, ""));
  const child = sk.bones.map((bn, i) => {
    const c = bn.children.find((x) => (x as THREE.Bone).isBone && (key[i] === "Hips" ? /Spine$/.test(x.name) : true));
    return c ? sk.bones.indexOf(c as THREE.Bone) : -1;
  });
  const bi = (n: string) => sk.bones.findIndex((x) => short(x.name) === n);
  const la = pos[bi("LeftArm")], ra = pos[bi("RightArm")], s2 = pos[bi("Spine2")], nk = pos[bi("Neck")], hips = pos[bi("Hips")], s1 = pos[bi("Spine1")];
  const sw = la.distanceTo(ra), cx = (la.x + ra.x) / 2, cz = s2.z, bustY = s2.y - 0.05 * (nk.y - s2.y), bellyY = (hips.y + s1.y) / 2;
  const hp = pos[bi("Head")];
  // nicht m.bindMatrixInverse: die folgt bei "attached" der aktuellen Weltlage (samt Skalierung der Figur)
  const bindInv = m.bindMatrix.clone().invert();
  const v = new THREE.Vector3(), o = new THREE.Vector3(), acc = new THREE.Vector3(), pr = new THREE.Vector3(), ab = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i).applyMatrix4(m.bindMatrix); acc.set(0, 0, 0);
    let wsum = 0, hw = 0;
    const ww = (nm: string) => { let t = 0; for (let k = 0; k < 4; k++) if (key[SI.getComponent(i, k)] === nm) t += SW.getComponent(i, k); return t; };
    for (let k = 0; k < 4; k++) {
      const j = SI.getComponent(i, k), w = SW.getComponent(i, k); if (!w) continue; wsum += w;
      let kn = key[j]; if (/^Hand|HeadTop|Eye/.test(kn)) kn = "x"; if (kn === "Head") hw += w;
      const f = b[kn] ?? 1, c = child[j];
      if (c < 0 || f === 1) { acc.addScaledVector(v, w); continue; }
      ab.subVectors(pos[c], pos[j]); const L2 = ab.lengthSq();
      const t = Math.max(0, Math.min(1, L2 ? o.subVectors(v, pos[j]).dot(ab) / L2 : 0));
      pr.copy(pos[j]).addScaledVector(ab, t); o.subVectors(v, pr).multiplyScalar(f);
      acc.addScaledVector(pr.add(o), w);
    }
    if (wsum) acc.divideScalar(wsum); else acc.copy(v);
    if (b.belly) {
      const tw = ww("Spine") + ww("Spine1") + ww("Hips") + ww("Spine2") * 0.5;
      const zf = (acc.z - cz) * front;
      if (tw > 0 && zf > -sw * 0.1) {
        const dy = (acc.y - bellyY) / (sw * 0.55), dx = (acc.x - cx) / (sw * 0.8);
        acc.z += front * b.belly * sw * Math.exp(-dy * dy - dx * dx) * Math.min(1, tw) * Math.min(1, (zf + sw * 0.1) / (sw * 0.2));
      }
    }
    if (fem) {
      const tor = ww("Spine2") + ww("Spine1") + ww("Shoulder") * 0.5;
      if (tor > 0 && acc.z > cz - sw * 0.05) for (const sx of [-1, 1]) {
        const dx = acc.x - (cx + sx * sw * 0.2), dy = acc.y - bustY;
        const e = Math.exp(-(dx * dx + dy * dy * 1.2) / (sw * sw * 0.05));
        acc.z += sw * 0.26 * e * Math.min(1, tor * 1.5); acc.y -= sw * 0.03 * e;
      }
      const hipW = ww("Hips") + ww("UpLeg") * Math.max(0, 1 - (hips.y - acc.y) / (sw * 0.6));
      if (hipW > 0) { acc.x = cx + (acc.x - cx) * (1 + 0.3 * Math.min(1, hipW)); if (acc.z < cz) acc.z -= sw * 0.05 * Math.min(1, hipW); }
      const wa = ww("Spine1") + ww("Spine") * 0.6; if (wa > 0) acc.x = cx + (acc.x - cx) * (1 - 0.14 * Math.min(1, wa));
      const sh = ww("Shoulder") + ww("Arm") * 0.3; if (sh > 0) acc.x = cx + (acc.x - cx) * (1 - 0.08 * Math.min(1, sh));
    }
    if (hw > 0 && headScale !== 1) acc.lerp(o.subVectors(acc, hp).multiplyScalar(headScale).add(hp), Math.min(1, hw));
    acc.applyMatrix4(bindInv); P.setXYZ(i, acc.x, acc.y, acc.z);
  }
  P.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere();
  if (origN) {
    const N = g.attributes.normal as THREE.BufferAttribute, n = new THREE.Vector3(), headIdx = new Set(key.map((k, i) => (k === "Head" || k === "HeadTop_End" ? i : -1)).filter((i) => i >= 0));
    for (let i = 0; i < N.count; i++) {
      let w = 0; for (let k = 0; k < 4; k++) if (headIdx.has(SI.getComponent(i, k))) w += SW.getComponent(i, k);
      if (w <= 0) continue;
      n.fromBufferAttribute(N, i).lerp(origN[i], Math.min(1, w * 1.5)).normalize(); N.setXYZ(i, n.x, n.y, n.z);
    }
    N.needsUpdate = true;
  }
  return g;
}

// ---------------- Haare und Bärte ----------------
/** Ein Aufsatz am Kopf: Datei (ganze Szene) oder ein Teil daraus; wird automatisch auf den Kopf angepasst */
interface Piece { file: string; node?: string; kind: "hair" | "beard"; /** Feinjustierung: Größe und Verschiebung in Kopfbreiten */ scale?: number; dx?: number; dy?: number; dz?: number }
// Fertige Teile aus Dateien (z. B. später eigene Modelle). Alles, was hier nicht steht, wird aus der Kopfform geformt (hairgen.ts).
const HAIR_PIECES: Record<string, Piece> = {};
const BEARD_PIECES: Record<string, Piece> = {};
const pieceFiles = new Map<string, Promise<THREE.Group>>();
function loadPiece(p: Piece): Promise<THREE.Object3D | null> {
  let f = pieceFiles.get(p.file);
  if (!f) {
    const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder);
    f = l.loadAsync(BASE + p.file).then((g) => g.scene);
    f.catch(() => pieceFiles.delete(p.file));
    pieceFiles.set(p.file, f);
  }
  return f.then((scene) => {
    const src = p.node ? scene.getObjectByName(p.node) : scene;
    if (!src) return null;
    const o = src.clone(true);
    // Lage aus der Datei übernehmen, aber ohne Eltern
    src.updateWorldMatrix(true, false); o.matrix.copy(src.matrixWorld); o.matrix.decompose(o.position, o.quaternion, o.scale);
    return o;
  }, () => null);
}

/** Maße des Kopfes in Weltkoordinaten (Ruhelage), aus allen Punkten, die am Kopf-Knochen hängen */
function headBox(model: THREE.Object3D): THREE.Box3 {
  const box = new THREE.Box3(), v = new THREE.Vector3();
  model.traverse((o) => {
    const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return;
    const P = m.geometry.attributes.position, SI = m.geometry.attributes.skinIndex, SW = m.geometry.attributes.skinWeight;
    const headIdx = new Set(m.skeleton.bones.map((b, i) => (/Head(Top)?(_End)?$/.test(short(b.name)) ? i : -1)).filter((i) => i >= 0));
    for (let i = 0; i < P.count; i++) {
      let w = 0; for (let k = 0; k < 4; k++) if (headIdx.has(SI.getComponent(i, k))) w += SW.getComponent(i, k);
      // Positionen sind komprimiert: erst durch das Skelett (Ruhelage) in echte Lage bringen
      if (w > 0.6) { v.fromBufferAttribute(P, i); m.applyBoneTransform(i, v); box.expandByPoint(v.applyMatrix4(m.matrixWorld)); }
    }
  });
  return box;
}

/** Aufsatz so skalieren und setzen, dass er zum Kopf passt (Weltkoordinaten) */
function fitPiece(o: THREE.Object3D, head: THREE.Box3, p: Piece) {
  o.updateMatrixWorld(true);
  const pb = new THREE.Box3().setFromObject(o), ps = pb.getSize(new THREE.Vector3()), hs = head.getSize(new THREE.Vector3());
  const hc = head.getCenter(new THREE.Vector3());
  const k = ((p.kind === "hair" ? hs.x * 1.08 : hs.x * 0.78) / Math.max(1e-6, ps.x)) * (p.scale ?? 1);
  o.scale.multiplyScalar(k); o.position.multiplyScalar(k); o.updateMatrixWorld(true);
  pb.setFromObject(o); const pc = pb.getCenter(new THREE.Vector3());
  const off = new THREE.Vector3(hc.x - pc.x, 0, 0);
  if (p.kind === "hair") { off.y = head.max.y + hs.y * 0.03 - pb.max.y; off.z = hc.z - pc.z - hs.z * 0.04; }
  else { off.y = head.min.y + hs.y * 0.5 - pb.max.y; off.z = head.max.z - pb.max.z + hs.z * 0.02; }
  off.x += (p.dx ?? 0) * hs.x; off.y += (p.dy ?? 0) * hs.x; off.z += (p.dz ?? 0) * hs.x;
  o.position.add(off);
}

// ---------------- Hautfarbe ----------------
/** Mittlere Hautfarbe am Hals aus der Textur (für nackte Unterarme in derselben Farbe) */
function handSkin(m: THREE.SkinnedMesh): THREE.Color {
  const src = m.material as THREE.MeshStandardMaterial, img = src.map?.image as CanvasImageSource & { width: number; height: number } | undefined;
  const fallback = new THREE.Color("#e9b48f");
  if (!img) return fallback;
  let base = baseCanvas.get(img);
  if (!base) { base = document.createElement("canvas"); base.width = img.width; base.height = img.height; base.getContext("2d")!.drawImage(img, 0, 0); baseCanvas.set(img, base); }
  const d = base.getContext("2d")!.getImageData(0, 0, base.width, base.height).data;
  const g = m.geometry, UV = g.attributes.uv, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, names = m.skeleton.bones.map((b) => short(b.name));
  let r = 0, gg = 0, bb = 0, n = 0;
  for (let i = 0; i < UV.count; i += 3) {
    let w = 0; for (let k = 0; k < 4; k++) if (/^Neck$/.test(names[SI.getComponent(i, k)])) w += SW.getComponent(i, k);
    if (w < 0.8) continue;
    const x = Math.floor(UV.getX(i) * base.width) % base.width, y = Math.floor((src.map!.flipY ? 1 - UV.getY(i) : UV.getY(i)) * base.height) % base.height;
    const o = (Math.max(0, y) * base.width + Math.max(0, x)) * 4;
    if (d[o] + d[o + 1] + d[o + 2] < 200 || d[o] < d[o + 2] * 1.15) continue; // Anzug, Schatten und nicht-hautfarbene Stellen überspringen
    r += d[o]; gg += d[o + 1]; bb += d[o + 2]; n++;
  }
  return n ? new THREE.Color().setRGB(r / n / 255, gg / n / 255, bb / n / 255, THREE.SRGBColorSpace) : fallback;
}

// ---------------- Augenbrauen ----------------
/** Körper-Material mit umgefärbten Augenbrauen: dunkle Pixel im Brauen-Bereich der Textur bekommen die Haarfarbe */
const baseCanvas = new WeakMap<object, HTMLCanvasElement>();
function browMaterial(m: THREE.SkinnedMesh, fr: ReturnType<typeof headFrame>, tint: THREE.Color): THREE.MeshStandardMaterial {
  const src = m.material as THREE.MeshStandardMaterial, img = src.map?.image as CanvasImageSource & { width: number; height: number } | undefined;
  const mat = src.clone();
  if (!img) return mat;
  let base = baseCanvas.get(img);
  if (!base) { base = document.createElement("canvas"); base.width = img.width; base.height = img.height; base.getContext("2d")!.drawImage(img, 0, 0); baseCanvas.set(img, base); }
  const W = base.width, H = base.height;
  // Maske: Dreiecke im Brauen-Bereich (über den Augen, vorne) in Textur-Koordinaten zeichnen
  const mask = document.createElement("canvas"); mask.width = W; mask.height = H;
  const mx = mask.getContext("2d")!; mx.fillStyle = "#fff";
  const P = m.geometry.attributes.position, UV = m.geometry.attributes.uv, idx = m.geometry.index!.array, v = new THREE.Vector3();
  const inBrow = (i: number) => {
    if (fr.hw[i] < 0.6) return false;
    v.fromBufferAttribute(P, i);
    const ux = (v.x - fr.c.x) / fr.hs.x, uy = (v.y - fr.c.y) / fr.hs.y, uz = (v.z - fr.c.z) / fr.hs.z;
    return uz > 0.45 && uy > -0.02 && uy < 0.3 && Math.abs(ux) > 0.08 && Math.abs(ux) < 0.85;
  };
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let t = 0; t < idx.length; t += 3) {
    const tri = [idx[t], idx[t + 1], idx[t + 2]]; if (!tri.every(inBrow)) continue;
    mx.beginPath();
    tri.forEach((q, k) => { const px = UV.getX(q) * W, py = UV.getY(q) * H; if (k) mx.lineTo(px, py); else mx.moveTo(px, py); x0 = Math.min(x0, px); y0 = Math.min(y0, py); x1 = Math.max(x1, px); y1 = Math.max(y1, py); });
    mx.closePath(); mx.fill();
  }
  if (x1 <= x0) return mat;
  x0 = Math.max(0, Math.floor(x0) - 2); y0 = Math.max(0, Math.floor(y0) - 2); x1 = Math.min(W, Math.ceil(x1) + 2); y1 = Math.min(H, Math.ceil(y1) + 2);
  const out = document.createElement("canvas"); out.width = W; out.height = H;
  const ox = out.getContext("2d")!; ox.drawImage(base, 0, 0);
  const bw = x1 - x0, bh = y1 - y0, px = ox.getImageData(x0, y0, bw, bh), mk = mx.getImageData(x0, y0, bw, bh).data, d = px.data;
  const lin = tint.clone().convertLinearToSRGB(); const hr = lin.r * 255, hg = lin.g * 255, hb = lin.b * 255;
  for (let i = 0; i < d.length; i += 4) {
    if (!mk[i]) continue;
    const l = (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) / 255;
    if (l > 0.42) continue; // Haut bleibt
    const k = Math.min(1, (0.42 - l) / 0.15), sh = 0.75 + l * 0.6; // weich überblenden, leicht schattiert
    d[i] = d[i] * (1 - k) + hr * sh * k; d[i + 1] = d[i + 1] * (1 - k) + hg * sh * k; d[i + 2] = d[i + 2] * (1 - k) + hb * sh * k;
  }
  ox.putImageData(px, x0, y0);
  const tex = new THREE.CanvasTexture(out); tex.flipY = src.map!.flipY; tex.colorSpace = src.map!.colorSpace; tex.anisotropy = 4;
  mat.map = tex; mat.userData.dispose = () => tex.dispose();
  return mat;
}

// ---------------- Figur ----------------
export interface Player {
  root: THREE.Group;
  handWorld: (v: THREE.Vector3) => THREE.Vector3;
  headWorld: (v: THREE.Vector3) => THREE.Vector3;
  update: (pose: Pose3D, phase: number, time: number, holding: boolean, dt: number) => void;
  dispose: () => void;
}

const CLIP: Record<Pose3D, string> = {
  stand: "Idle_Loop", walk: "Walk_Loop", throw: "Idle_Loop", collect: "Idle_Loop", sit: "Sitting_Idle_Loop",
  desk: "Sitting_Talking_Loop", drink: "Idle_Talking_Loop", wave: "Interact",
};

const ease = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/**
 * Wurfbewegung über eine Wurf-Phase 0..1 (1,2 s, Abwurf bei 0.74). Winkel in Bogenmaß über der Waagerechten (Richtung Board).
 * Zielen → Ausholen (Unterarm Richtung Gesicht, Handgelenk zurück) → flüssig nach vorn beschleunigen → Abwurf → Nachschwingen zum Ziel → zurück zum Zielen.
 */
function throwPose(phase: number): { upper: number; fore: number; wrist: number; hand: number; palm: number } {
  // hand = Richtung der Finger über der Waagerechten (Handgelenk): beim Ausholen nach hinten geklappt, beim Nachschwingen nach unten
  const AIM = { upper: 0.05, fore: 1.15, wrist: 0.25, hand: tune("__haim", 1.1), palm: 0.4 }, BACK = { upper: 0.07, fore: 1.5, wrist: 0.7, hand: 1.5, palm: 0.4 };
  const REL = { upper: 0.08, fore: 0.3, wrist: -0.35, hand: 0.5, palm: 0.7 }, FOLLOW = { upper: 0.22, fore: -0.05, wrist: -0.75, hand: -0.3, palm: 1.6 };
  const blend = (a: typeof AIM, b: typeof AIM, t: number) => ({ upper: mix(a.upper, b.upper, t), fore: mix(a.fore, b.fore, t), wrist: mix(a.wrist, b.wrist, t), hand: mix(a.hand, b.hand, t), palm: mix(a.palm, b.palm, t) });
  if (phase < 0.42) { const p = blend(AIM, AIM, 0); p.fore += Math.sin(phase * 30) * 0.015; return p; } // ruhig zielen, minimales Nachjustieren
  if (phase < 0.6) return blend(AIM, BACK, ease((phase - 0.42) / 0.18)); // kontrolliert zurückziehen
  if (phase < 0.74) { const t = (phase - 0.6) / 0.14; return blend(BACK, REL, t * t); } // beschleunigen bis zum Loslassen
  if (phase < 0.84) return blend(REL, FOLLOW, ease((phase - 0.74) / 0.1)); // Arm schwingt Richtung Ziel nach
  if (phase < 0.93) return FOLLOW;
  return blend(FOLLOW, AIM, ease((phase - 0.93) / 0.07));
}

export function buildPlayer(assets: Assets, look: Look, name: string): Player {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(x: T) => { disposables.push(x); return x; };
  const model = SkeletonUtils.clone(assets.figur) as THREE.Group;
  model.scale.setScalar(assets.scale); model.position.y = assets.lift;
  const root = new THREE.Group(); root.add(model);
  const fem = look.gender === "f";
  model.traverse((o) => {
    const m = o as THREE.SkinnedMesh; if (!m.isMesh) return;
    m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
    if (m.isSkinnedMesh && assets.kind !== "q") track(shapeBody(m, BUILD_SHAPE[look.build] ?? {}, fem));
  });
  const bones = new Map<string, THREE.Bone>();
  model.traverse((o) => { if ((o as THREE.Bone).isBone) bones.set(short(o.name), o as THREE.Bone); });
  const bone = (n: string) => bones.get(n)!;
  // Wurfseite: rechts liegt beim Modell auf -x, links auf +x
  const S = look.hand === "l" ? "Left" : "Right", O = S === "Left" ? "Right" : "Left", sx = S === "Left" ? 1 : -1;
  const head = bone("Head"), handR = bone(`${S}Hand`), handO = bone(`${O}Hand`);
  root.updateMatrixWorld(true);

  // Haare und Bart: werden nachgeladen und in Ruhelage an den Kopf-Knochen gehängt
  let alive = true;
  const hBox = headBox(model);
  const headRestInv = head.matrixWorld.clone().invert();
  const tint = new THREE.Color(HAIR_COLORS[look.hairColor] ?? HAIR_COLORS[1]);
  // Aus der Kopfform geformte Haare und Bärte: hängen wie der Körper am Skelett
  model.traverse((o) => {
    const m = o as THREE.SkinnedMesh; if (assets.kind === "q" || !m.isSkinnedMesh || m.userData.shell) return;
    const headSet = new Set(m.skeleton.bones.map((b, i) => (/Head(Top_End)?$/.test(short(b.name)) ? i : -1)).filter((i) => i >= 0));
    const fr = headFrame(m.geometry, headSet);
    const hairMat = (kind: HairTex, alpha = false) => {
      const tex = strandTexture(kind), lk = TEX_LOOK[kind];
      return track(new THREE.MeshStandardMaterial({
        color: tint.clone().multiplyScalar(1.25), map: tex, bumpMap: tex, bumpScale: lk.bump, roughness: lk.rough, side: THREE.DoubleSide,
        ...(alpha ? { vertexColors: true, transparent: true, depthWrite: false } : {}),
      }));
    };
    // Knochen und Schulterhöhe für Haare, die über den Kopf hinausgehen (Pferdeschwanz, lange Haare)
    const bi = (n: string) => Math.max(0, m.skeleton.bones.findIndex((b) => short(b.name) === n));
    const bindPos = (i: number) => new THREE.Vector3().applyMatrix4(m.skeleton.boneInverses[i].clone().invert()).applyMatrix4(m.bindMatrixInverse);
    const sh = bindPos(bi("LeftArm"));
    const rig: HairRig = { head: bi("Head"), neck: bi("Neck"), chest: bi("Spine2"), shoulderY: (sh.y - fr.c.y) / fr.hs.y, shoulderX: Math.abs(sh.x - fr.c.x) / fr.hs.x };
    const parts: [THREE.BufferGeometry | null, THREE.Material][] = [];
    if (!HAIR_PIECES[look.hair]) for (const p of buildHair(m.geometry, fr, look.hair, rig)) {
      const mat = p.tex === "tie" ? track(new THREE.MeshStandardMaterial({ color: "#16131c", roughness: 0.5 })) : hairMat(p.tex, p.alpha);
      parts.push([p.geo, mat]);
    }
    if (!BEARD_PIECES[look.beard] && BEARD_SHAPES[look.beard]) parts.push([buildShell(m.geometry, fr, BEARD_SHAPES[look.beard], look.beard === "full" ? 0.25 : 0, false), hairMat(look.beard === "full" ? "fine" : "hair")]);
    // Brille und Kopfbedeckung, passend zur Kopfform
    for (const c of [...buildGlasses(m.geometry, fr, look.glasses, rig), ...buildHat(m.geometry, fr, rig, look.hat, look.hatColor, look.hair)]) {
      track(c.mat); if (c.mat.userData.dispose) track({ dispose: c.mat.userData.dispose }); parts.push([c.geo, c.mat]);
    }
    // Kleidung: Hose, Schuhe, Trikot als eigene Schichten über dem Körper
    const clothes = [
      ...buildPants(m, PANTS.find((x) => x.id === look.pants) ?? PANTS[0]),
      ...buildShoes(m, SHOES.find((x) => x.id === look.shoes) ?? SHOES[0]),
      ...buildJersey(m, look.jersey, look.backName ?? name),
      ...buildForearms(m, handSkin(m)),
    ];
    for (const c of clothes) { track(c.mat); if (c.mat.userData.dispose) track({ dispose: c.mat.userData.dispose }); parts.push([c.geo, c.mat]); }
    // Augenbrauen in der Haarfarbe (außer bei Glatze, dann bleiben sie wie gemalt)
    if (look.hair !== "bald") m.material = track(browMaterial(m, fr, tint));
    for (const [g, mat] of parts) {
      if (!g) continue;
      const sm = new THREE.SkinnedMesh(track(g), mat);
      sm.userData.shell = true; sm.castShadow = true; sm.frustumCulled = false;
      sm.position.copy(m.position); sm.quaternion.copy(m.quaternion); sm.scale.copy(m.scale);
      m.parent!.add(sm); sm.bind(m.skeleton, m.bindMatrix);
    }
  });
  for (const piece of [HAIR_PIECES[look.hair], BEARD_PIECES[look.beard]]) {
    if (!piece || assets.kind === "q") continue;
    loadPiece(piece).then((o) => {
      if (!o || !alive) return;
      fitPiece(o, hBox, piece);
      o.traverse((c) => {
        const m = c as THREE.Mesh; if (!m.isMesh) return;
        const src = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.MeshStandardMaterial;
        const mat = track(src.clone()); mat.color.copy(tint); mat.roughness = 0.75; mat.metalness = 0;
        if (mat.map) { mat.map = null; } // Farbe kommt von der Haarfarbe
        m.material = mat; m.castShadow = true; m.frustumCulled = false;
      });
      // Lage relativ zum Kopf in Ruhelage
      o.updateMatrixWorld(true);
      const local = headRestInv.clone().multiply(o.matrixWorld);
      local.decompose(o.position, o.quaternion, o.scale);
      head.add(o);
    });
  }

  // Dart in der Wurfhand (Größe in Metern, unabhängig vom Modell-Maßstab)
  const dart = buildDart(look.darts, 1.1);
  const dartHolder = new THREE.Group(); dartHolder.add(dart);
  const handPos = handR.getWorldPosition(new THREE.Vector3());
  dartHolder.position.copy(handPos).add(new THREE.Vector3(sx * 0.05, -0.03, 0.03));
  dart.rotation.set(0, 0, -sx * Math.PI / 2);
  root.add(dartHolder); handR.attach(dartHolder);
  const cup = new THREE.Mesh(track(new THREE.CylinderGeometry(0.035, 0.03, 0.12, 14)), track(new THREE.MeshStandardMaterial({ color: "#f6c44a", roughness: 0.15, transparent: true, opacity: 0.9 })));
  cup.position.copy(handPos).add(new THREE.Vector3(sx * 0.05, 0, 0.05)); root.add(cup); handR.attach(cup); cup.visible = false;
  // Die drei herausgezogenen Pfeile in der freien Hand (leicht gefächert)
  const bundle = new THREE.Group(); bundle.visible = false; root.add(bundle);
  for (let i = 0; i < 3; i++) { const d = buildDart(look.darts, 1.1); d.position.x = (i - 1) * 0.012; d.rotation.z = (i - 1) * 0.12; bundle.add(d); }

  // Animationen
  const mixer = new THREE.AnimationMixer(model);
  const actions = new Map<string, THREE.AnimationAction>();
  const action = (n: string) => {
    let a = actions.get(n);
    if (!a) { const c = retarget(assets, n); if (!c) return null; a = mixer.clipAction(c); actions.set(n, a); }
    return a;
  };
  let current = "";
  const play = (n: string) => {
    if (n === current) return;
    const next = action(n); if (!next) return;
    const prev = current ? actions.get(current) : null;
    next.reset(); next.setEffectiveWeight(1); next.timeScale = n === "Walk_Loop" ? (assets.kind === "q" ? tune("__walkTS", 0.97) : 1.4) : 1; next.play();
    if (prev) next.crossFadeFrom(prev, 0.3, false);
    current = n;
  };
  play("Idle_Loop");

  if (assets.kind === "q") {
    const qh = dressQuat(model, look, name, track);
    if (qh) { buildQuatGlasses(qh, look.glasses, track); buildQuatHat(qh, look.hat, look.hatColor, track); }
    // Statur: Oberkörper und Beine entlang der Knochen verformen (Kopf bleibt, die Frauenfigur hat ihre Form schon)
    const shape = (look.gender === "f" && BUILD_SHAPE[`${look.build}_f`]) || BUILD_SHAPE[look.build];
    if (shape && Object.keys(shape).length) {
      const parts: THREE.SkinnedMesh[] = [];
      model.traverse((o) => {
        const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return;
        let vis = true, part = false;
        for (let q: THREE.Object3D | null = m; q && q !== model; q = q.parent) { if (!q.visible) vis = false; if (/^(Body|Legs)_/.test(q.name)) part = true; }
        if (vis && part) parts.push(m);
      });
      const front = qh ? Math.sign(qh.eye.z - qh.center.z) || 1 : 1;
      for (const m of parts) track(shapeBody(m, shape, false, 1, front));
    }
    // Finger krümmen: Wurfhand im Dartgriff (Zeige- und Mittelfinger oben auf dem Barrel, Ring- und kleiner Finger eingerollt,
    // Daumen von unten dagegen), die andere Hand locker
    root.updateMatrixWorld(true);
    const qw = new THREE.Quaternion();
    const rotW = (b: THREE.Bone, axisW: THREE.Vector3, a: number) => {
      const axis = axisW.clone().applyQuaternion(b.getWorldQuaternion(qw).invert()).normalize();
      b.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(axis, a)); b.updateMatrixWorld(true);
    };
    // freie Hand: locker, zum kleinen Finger hin etwas stärker gekrümmt (wie eine entspannte echte Hand)
    const RELAX: Record<string, number[]> = { Index: [0.2, 0.3, 0.2], Middle: [0.28, 0.38, 0.25], Ring: [0.36, 0.45, 0.3], Pinky: [0.44, 0.5, 0.32] };
    const GRIP: Record<string, number[]> = { Index: [0.35, 0.95, 0.7], Middle: [0.45, 0.95, 0.7], Ring: [0.6, 1.0, 0.7], Pinky: [tune("__p1", 0.7), tune("__p2", 0.8), tune("__p3", 0.5)] };
    // Hände des Pakets sind recht groß: etwas verkleinern (Skalierung wird von den Animationen nicht verändert)
    // Unterarm etwas kürzer und schmaler (Verhältnis zum Oberarm), die Hand gleicht das aus
    const foreS = tune("__fore", 0.86);
    for (const side of ["Left", "Right"]) { bones.get(`${side}ForeArm`)?.scale.setScalar(foreS); bones.get(`${side}Hand`)?.scale.setScalar(tune("__hand", 0.78) / foreS); }
    root.updateMatrixWorld(true);
    for (const side of ["Left", "Right"]) {
      const sg = (side === "Left" ? -1 : 1) * tune("__curl", 1), throwing = side === S;
      for (const f of ["Index", "Middle", "Ring", "Pinky"]) for (let i = 1; i <= 3; i++) {
        const b = bones.get(`${side}Hand${f}${i}`); if (!b) continue;
        rotW(b, new THREE.Vector3(0, 0, 1), sg * (throwing ? GRIP[f][i - 1] : RELAX[f][i - 1]));
      }
      if (throwing) {
        // Daumen unter die Finger drehen
        const t1 = bones.get(`${side}HandThumb1`), t2 = bones.get(`${side}HandThumb2`), t3 = bones.get(`${side}HandThumb3`);
        if (t1) { rotW(t1, new THREE.Vector3(0, 1, 0), sg * tune("__t1y", 0.2)); rotW(t1, new THREE.Vector3(1, 0, 0), tune("__t1x", 0.35)); }
        if (t2) rotW(t2, new THREE.Vector3(0, 1, 0), sg * tune("__t2y", 0.1));
        if (t3) rotW(t3, new THREE.Vector3(0, 1, 0), sg * 0.25);
      }
    }
  }
  const armOut = assets.kind === "q" ? 0 : (ARM_OUT[look.build] ?? 0) + (fem && ARM_OUT[look.build] ? 0.03 : 0);
  const armL = bone("LeftArm"), armR = bone("RightArm"), armT = bone(`${S}Arm`), foreT = bone(`${S}ForeArm`), armF = bone(`${O}Arm`), foreF = bone(`${O}ForeArm`);
  // Im Stehen beide Arme gleich (weich ein- und ausgeblendet); -1 = noch kein Bild, dann sofort
  let mirW = -1;
  const hipsB = bone("Hips"), spine2 = bone("Spine2"), spineB = bone("Spine");
  let mixOut: [THREE.Bone, THREE.Quaternion][] | null = null;
  const thighF = bone(`${S}UpLeg`), calfF = bone(`${S}Leg`), thighB = bone(`${O}UpLeg`), calfB = bone(`${O}Leg`);
  // Wurfstand weich ein- und ausblenden statt von einem Bild aufs nächste umzuspringen
  let stanceW = 0;
  const stanceQ = new Map<THREE.Bone, THREE.Quaternion>();
  const stanceBones = () => [hipsB, spine2, thighF, calfF, thighB, calfB, armT, foreT, handR, bone(`${S}Foot`), bone(`${O}Foot`)].filter(Boolean) as THREE.Bone[];
  const up = new THREE.Vector3(), side = new THREE.Vector3(), dirD = new THREE.Vector3();
  const Y_AXIS = new THREE.Vector3(0, 1, 0);
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qp = new THREE.Quaternion(), fwd = new THREE.Vector3();
  /** Knochen in Weltrichtung um die Vorwärtsachse der Figur drehen */
  const spread = (bn: THREE.Bone, a: number) => turn(bn, a, fwd);
  const qt = new THREE.Quaternion();
  const turn = (bn: THREE.Bone, a: number, axis: THREE.Vector3) => {
    bn.getWorldQuaternion(qa); qt.setFromAxisAngle(axis, a); qa.premultiply(qt);
    bn.parent!.getWorldQuaternion(qp); bn.quaternion.copy(qp.invert().multiply(qa)); bn.updateMatrixWorld(true);
  };

  let frozen: [THREE.Bone, THREE.Quaternion, THREE.Vector3][] | null = null;
  const update = (pose: Pose3D, phase: number, _time: number, holding: boolean, dt: number) => {
    void _time;
    play(CLIP[pose]);
    // Die Animation schreibt einen Knochen nur, wenn sich ihr Wert ändert. Unsere Handanpassungen (Wurf, Sitzen) würden sich
    // sonst Bild für Bild aufsummieren: vorher den Stand nach der letzten Animation wiederherstellen
    if (mixOut) for (const [b, q] of mixOut) b.quaternion.copy(q);
    // Beim Wurf bleibt der Körper ruhig: die Steh-Animation (Atmen, Wippen) wird angehalten
    mixer.update(dt);
    if (!mixOut) { mixOut = []; model.traverse((o) => { if ((o as THREE.Bone).isBone) mixOut!.push([o as THREE.Bone, new THREE.Quaternion()]); }); }
    for (const [b, q] of mixOut) q.copy(b.quaternion);
    if (pose === "throw") {
      // ruhige Grundhaltung beim ersten Wurfbild merken und danach festhalten (kein Atmen und Wippen beim Wurf)
      // erst festhalten, wenn die Laufbewegung ausgeblendet ist (sonst bleibt ein halber Schritt stehen)
      if (!frozen) { if (stanceW >= 1) { frozen = []; model.traverse((o) => { if ((o as THREE.Bone).isBone) frozen!.push([o as THREE.Bone, o.quaternion.clone(), o.position.clone()]); }); } }
      else for (const [b, q, p] of frozen) { b.quaternion.copy(q); b.position.copy(p); }
    } else frozen = null;
    model.position.y = assets.lift - (pose === "throw" && assets.kind !== "q" ? 0.025 : 0) - (assets.kind === "q" && (pose === "sit" || pose === "desk") ? QUAT_SIT_DROP : 0);
    // größere Figur: im Sitzen etwas weiter nach hinten, damit das Becken auf dem Polster liegt
    model.position.z = assets.kind === "q" && pose === "sit" ? -tune("__sback", 0.45) : 0;
    if (assets.kind === "q" && pose === "sit") {
      // an die Rückenlehne lehnen statt vorgebeugt auf der Kante
      root.updateMatrixWorld(true);
      side.set(1, 0, 0).applyQuaternion(root.getWorldQuaternion(qb));
      turn(spineB, tune("__slean", 0.12), side);
    }
    dartHolder.visible = holding && pose !== "drink"; cup.visible = pose === "drink";
    root.updateMatrixWorld(true);
    if (armOut && pose !== "throw") {
      fwd.set(0, 0, 1).applyQuaternion(root.getWorldQuaternion(qb));
      spread(armL, armOut); spread(armR, -armOut);
    }
    // Im Stehen hängt der freie Arm genauso wie der Wurfarm (gespiegelt), sonst sehen die Arme unterschiedlich aus
    const mirOn = assets.kind === "q" && pose === "stand";
    mirW = mirW < 0 ? (mirOn ? 1 : 0) : Math.max(0, Math.min(1, mirW + (mirOn ? dt : -dt) / 0.35));
    if (mirW > 0) mirrorFreeArm(ease(mirW));
    bundle.visible = false;
    if (pose === "collect") {
      // Pfeile aus dem Board ziehen: mit der freien Hand (nicht der Wurfhand) nach oben ans Board greifen, kurz halten, zurück
      const u = Math.min(1, (phase * 1.8) / 1.2);
      const k = u < 0.4 ? ease(u / 0.4) : u < 0.62 ? 1 : 1 - ease((u - 0.62) / 0.38);
      const pull = u > 0.48 && u < 0.62 ? Math.sin(((u - 0.48) / 0.14) * Math.PI) * 0.06 : 0; // kleiner Zug nach hinten beim Herausziehen
      const qa0 = armF.quaternion.clone(), qf0 = foreF.quaternion.clone(), qh0 = handO.quaternion.clone();
      setWorldDir(armF, new THREE.Vector3(sx * 0.12, Math.sin(tune("__cu", 1.0) - pull), Math.cos(tune("__cu", 1.0) - pull)).normalize());
      setWorldDir(foreF, new THREE.Vector3(sx * 0.05, Math.sin(tune("__cf", 1.15) - pull * 2), Math.cos(tune("__cf", 1.15) - pull * 2)).normalize());
      if (assets.kind === "q") aimFreeHand?.(tune("__ch", 0.9), 0.9);
      armF.quaternion.copy(qa0.slerp(armF.quaternion, k)); foreF.quaternion.copy(qf0.slerp(foreF.quaternion, k)); handO.quaternion.copy(qh0.slerp(handO.quaternion, k));
      root.updateMatrixWorld(true);
      // ab dem Herausziehen hält die freie Hand die drei Pfeile
      if (u > 0.5) placeBundle();
    }
    stanceW = Math.max(0, Math.min(1, stanceW + (pose === "throw" ? dt : -dt) / 0.4));
    const sw = ease(stanceW);
    const animQ = pose === "throw" || stanceW > 0 ? stanceBones().map((b) => [b, b.quaternion.clone()] as const) : [];
    if (pose !== "throw" && stanceW > 0 && stanceQ.size) {
      // aus dem Wurfstand zurück in die normale Bewegung
      for (const [b, q] of animQ) { const t = stanceQ.get(b); if (t) b.quaternion.copy(q).slerp(t, sw); }
      root.updateMatrixWorld(true);
    }
    if (pose === "throw") {
      const w = throwPose(phase);
      // Wurfstand: Körper seitlich eindrehen, Fuß der Wurfseite vorne, anderer Fuß hinten
      up.set(0, 1, 0).applyQuaternion(root.getWorldQuaternion(qb));
      turn(hipsB, -sx * 0.45, up); turn(spine2, sx * 0.2, up);
      // Beine nur in der Richtung nachführen, die Verdrehung bleibt erhalten: vorderer Fuß Richtung Board, hinterer Fuß quer
      // die Quaternius-Figur hat längere Beine: kürzerer Ausfallschritt, hinterer Fuß weniger quer
      const q = assets.kind === "q";
      turn(thighF, sx * 0.3, up); turn(thighB, -sx * (q ? 0.45 : 0.75), up);
      aim(thighF, calfF, new THREE.Vector3(sx * 0.06, -1, q ? 0.1 : 0.32)); aim(calfF, bone(`${S}Foot`), new THREE.Vector3(sx * 0.03, -1, q ? 0.02 : 0.12));
      aim(thighB, calfB, new THREE.Vector3(-sx * 0.1, -1, q ? -0.16 : -0.28)); aim(calfB, bone(`${O}Foot`), new THREE.Vector3(-sx * 0.06, -1, q ? -0.24 : -0.38));
      // Nur der Wurfarm arbeitet: Oberarm zeigt ruhig nach vorn (Ellenbogen auf fast gleicher Höhe),
      // der Unterarm schwingt um den Ellenbogen, das Handgelenk klappt beim Abwurf mit durch
      setWorldDir(armT, new THREE.Vector3(-sx * tune("__armIn", -0.25), Math.sin(w.upper), Math.cos(w.upper)).normalize());
      const foreDir = new THREE.Vector3(-sx * 0.04, Math.sin(w.fore), Math.cos(w.fore)).normalize();
      setWorldDir(foreT, foreDir);
      if (assets.kind === "q") {
        // Unterarm eindrehen: Handfläche zeigt zum Kopf statt zum Board; Handgelenk klappt um die Vorwärtsachse
        turn(foreT, -sx * tune("__roll", 0), foreDir.clone().applyQuaternion(root.getWorldQuaternion(qb)));
        setHandWorld(w.hand, w.palm);
      } else {
        side.set(1, 0, 0).applyQuaternion(root.getWorldQuaternion(qb));
        turn(handR, -sx * w.wrist, side);
      }
      // Dart zeigt zum Board, beim Ausholen leicht nach oben
      const tilt = Math.min(0.45, Math.max(0, 0.05 + (w.fore - 0.3) * 0.17));
      dirD.set(0, Math.sin(tilt), Math.cos(tilt)).applyQuaternion(root.getWorldQuaternion(qb));
      root.updateMatrixWorld(true);
      qd.setFromUnitVectors(Y_AXIS, dirD); dartHolder.getWorldQuaternion(qp);
      dart.quaternion.copy(qp.invert().multiply(qd));
      // Wurfstand merken und beim Hinstellen von der Laufhaltung aus einblenden
      for (const [b, q] of animQ) { stanceQ.set(b, b.quaternion.clone()); if (sw < 1) b.quaternion.copy(q).slerp(stanceQ.get(b)!, sw); }
      if (sw < 1) root.updateMatrixWorld(true);
    } else if (assets.kind === "q") {
      // Dart liegt waagerecht nach vorn
      dirD.set(0, 0.05, 1).normalize().applyQuaternion(root.getWorldQuaternion(qb));
      root.updateMatrixWorld(true);
      qd.setFromUnitVectors(Y_AXIS, dirD); dartHolder.getWorldQuaternion(qp);
      dart.quaternion.copy(qp.invert().multiply(qd));
    } else {
      dart.rotation.set(0, 0, -sx * Math.PI / 2);
    }
    if (assets.kind === "q" && dartHolder.visible) placeDart();
  };

  /** Hand direkt ausrichten: Finger zeigen nach vorn (Höhe = elev), Handfläche zur Körpermitte und leicht nach unten */
  function makeHandAim(hand: THREE.Bone, mid: THREE.Bone | undefined, inward: number) {
    const restHandQ = new THREE.Quaternion(), restA = new THREE.Vector3(), restP = new THREE.Vector3(0, -1, 0);
    if (!mid) return null;
    root.updateMatrixWorld(true);
    hand.getWorldQuaternion(restHandQ);
    const rq = root.getWorldQuaternion(new THREE.Quaternion()).invert();
    restA.copy(mid.getWorldPosition(new THREE.Vector3()).sub(hand.getWorldPosition(new THREE.Vector3()))).applyQuaternion(rq).normalize();
    restHandQ.premultiply(rq); // Ruhelage im Figurenraum
    restP.addScaledVector(restA, -restP.dot(restA)).normalize();
    const restB = basis(restA, restP).invert();
    return (elev: number, palmDown: number) => {
      const F = new THREE.Vector3(inward * 0.12, Math.sin(elev), Math.cos(elev)).normalize();
      const N = new THREE.Vector3(inward, -palmDown, 0); N.addScaledVector(F, -N.dot(F)).normalize();
      const want = basis(F, N).multiply(restB).multiply(restHandQ).premultiply(root.getWorldQuaternion(qb)); // Welt
      root.updateMatrixWorld(true);
      hand.parent!.getWorldQuaternion(qp); hand.quaternion.copy(qp.invert().multiply(want)); hand.updateMatrixWorld(true);
    };
  }
  const basis = (a: THREE.Vector3, p: THREE.Vector3) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(a, p, a.clone().cross(p)));
  const aimThrowHand = makeHandAim(handR, bones.get(`${S}HandMiddle1`), -sx);
  const aimFreeHand = makeHandAim(handO, bones.get(`${O}HandMiddle1`), sx);
  function setHandWorld(elev: number, palmDown: number) { aimThrowHand?.(elev, palmDown); }

  /** Freier Arm spiegelt im Stehen den Wurfarm (beide Arme gleich). Gespiegelt wird im Brustraum, damit eine leichte
   *  Drehung des Oberkörpers aus der Steh-Animation nicht einen Arm nach vorn und den anderen nach hinten schiebt */
  const mirrorQ = (q: THREE.Quaternion) => q.set(q.x, -q.y, -q.z, q.w);
  const qm = new THREE.Quaternion(), qw2 = new THREE.Quaternion(), qcur = new THREE.Quaternion(), qchest = new THREE.Quaternion();
  root.updateMatrixWorld(true);
  const chestBind = spine2.getWorldQuaternion(new THREE.Quaternion()).premultiply(root.getWorldQuaternion(new THREE.Quaternion()).invert()).invert();
  /** Drehung der Brust seit der Ruhelage (Welt) */
  const chestNow = () => spine2.getWorldQuaternion(qchest).multiply(chestBind);
  const relQ = (b: THREE.Bone, out = new THREE.Quaternion()) => b.getWorldQuaternion(out).premultiply(qm.copy(chestNow()).invert());
  const mirPairs = (["Shoulder", "Arm", "ForeArm", "Hand"] as const).map((n) => {
    const t = bone(`${S}${n}`), f = bone(`${O}${n}`);
    return { t, f, c: mirrorQ(relQ(t)).invert().multiply(relQ(f)) };
  });
  function mirrorFreeArm(w: number) {
    root.updateMatrixWorld(true);
    for (const { t, f, c } of mirPairs) {
      const want = mirrorQ(relQ(t, qw2)).multiply(c).premultiply(chestNow()); // Welt
      f.parent!.getWorldQuaternion(qp);
      qcur.copy(qp).invert().multiply(want);
      f.quaternion.slerp(qcur, w); f.updateMatrixWorld(true);
    }
  }

  /** Dart zwischen Daumenspitze und Zeigefinger setzen (Barrel-Mitte im Griff) */
  const thumb2 = bones.get(`${S}HandThumb2`), thumb3 = bones.get(`${S}HandThumb3`), index2 = bones.get(`${S}HandIndex3`), middle2 = bones.get(`${S}HandMiddle3`);
  const gA = new THREE.Vector3(), gB = new THREE.Vector3(), gC = new THREE.Vector3(), gD = new THREE.Vector3(), dTip = new THREE.Vector3();
  const indexP = bones.get(`${S}HandIndex2`)!;
  function placeDart() {
    if (!thumb2 || !thumb3 || !index2 || !middle2 || !indexP) return;
    root.updateMatrixWorld(true);
    thumb3.getWorldPosition(gA); thumb2.getWorldPosition(gB); gA.addScaledVector(gA.clone().sub(gB), 0.8); // Daumenspitze
    // Fingerkuppen: vom letzten Gelenk ein Stück weiter in Fingerrichtung
    index2.getWorldPosition(gB); middle2.getWorldPosition(gC); gB.lerp(gC, 0.5);
    const pip = indexP.getWorldPosition(gD), tipDir = gB.clone().sub(pip); gB.addScaledVector(tipDir, tune("__tip", 0.5));
    const grip = gA.lerp(gB, tune("__gripT", 0.8));
    dTip.set(0, 1, 0).applyQuaternion(dart.getWorldQuaternion(qa));
    const worldPos = grip.addScaledVector(dTip, -0.1);
    dart.position.copy(dartHolder.worldToLocal(worldPos));
  }

  /** Pfeilbündel in die freie Hand: Barrels zwischen Daumen und Fingern, Spitzen zeigen nach vorn zum Board */
  const midO = bones.get(`${O}HandMiddle1`), thumbO = bones.get(`${O}HandThumb2`);
  function placeBundle() {
    if (!midO) return;
    root.updateMatrixWorld(true);
    handO.getWorldPosition(gA); midO.getWorldPosition(gB);
    const grip = gA.lerp(gB, 0.9);
    if (thumbO) grip.lerp(thumbO.getWorldPosition(gC), 0.35);
    // Pfeil zeigt in Fingerrichtung gekippt nach vorn, damit er wie beim Herausziehen in der Faust liegt
    dirD.copy(gB).sub(handO.getWorldPosition(gD)).normalize();
    fwd.set(0, 0, 1).applyQuaternion(root.getWorldQuaternion(qb));
    dirD.lerp(fwd, 0.6).normalize();
    bundle.quaternion.setFromUnitVectors(Y_AXIS, dirD);
    bundle.parent!.getWorldQuaternion(qp); bundle.quaternion.premultiply(qp.invert());
    const p = grip.addScaledVector(dirD, -0.1);
    bundle.position.copy(bundle.parent!.worldToLocal(p));
    bundle.visible = true;
  }

  /** Dreht einen Knochen auf kürzestem Weg, bis er (zum Kind-Knochen hin) in die Richtung zeigt (Figurenraum); die Eigendrehung bleibt */
  const pa = new THREE.Vector3(), pc = new THREE.Vector3(), qd = new THREE.Quaternion();
  function aim(b: THREE.Bone, child: THREE.Bone, dir: THREE.Vector3) {
    root.updateMatrixWorld(true);
    b.getWorldPosition(pa); child.getWorldPosition(pc);
    const cur = pc.sub(pa).normalize();
    const want = dir.clone().normalize().applyQuaternion(root.getWorldQuaternion(qd));
    qd.setFromUnitVectors(cur, want);
    b.getWorldQuaternion(qa); qa.premultiply(qd);
    b.parent!.getWorldQuaternion(qp); b.quaternion.copy(qp.invert().multiply(qa)); b.updateMatrixWorld(true);
  }

  // Richtet einen Arm-Knochen so aus, dass seine Längsachse in die gewünschte Richtung (Figurenraum) zeigt
  const boneAxis = new Map<THREE.Bone, THREE.Vector3>();
  function setWorldDir(b: THREE.Bone, dir: THREE.Vector3) {
    let axis = boneAxis.get(b);
    if (!axis) { const c = b.children.find((x) => (x as THREE.Bone).isBone); axis = (c ? c.position.clone() : new THREE.Vector3(0, 1, 0)).normalize(); boneAxis.set(b, axis); }
    root.updateMatrixWorld(true);
    const parentQ = b.parent!.getWorldQuaternion(new THREE.Quaternion());
    const rootQ = root.getWorldQuaternion(new THREE.Quaternion());
    const local = dir.clone().applyQuaternion(rootQ).applyQuaternion(parentQ.invert()).normalize();
    b.quaternion.setFromUnitVectors(axis, local); b.updateMatrixWorld(true);
  }

  const tmp = new THREE.Vector3();
  return {
    root,
    handWorld: (v) => { handR.updateWorldMatrix(true, false); return handR.getWorldPosition(v); },
    headWorld: (v) => { head.updateWorldMatrix(true, false); head.getWorldPosition(v); return v.add(tmp.set(0, 0.45, 0)); },
    update,
    dispose: () => { alive = false; mixer.stopAllAction(); disposables.forEach((d) => d.dispose()); },
  };
}
