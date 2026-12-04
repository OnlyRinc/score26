// Der Dartraum als 3D-Diorama. 1 Einheit = 1 Meter. Größe je nach Raum (6 x 6 bis 11 x 9), Boards an der hinteren Wand (z = 0).
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { CYAN, PINK, brickTexture, concreteTexture, panelTexture, shade, tileTexture, woodTexture } from "./textures";
import { carpetTexture, checkerTexture, concreteWallTexture, plasterTexture } from "./roomtex";
import { FLOORS, LIGHTS, WALLS, isDarkRoom, roomDims, type RoomCfg } from "@/lib/dartraum/furniture";

export const N = 8, WALL_H = 3.1;
export const BOARD = new THREE.Vector3(4, 1.73, 0.06);
export const OCHE_Z = 2.37;
export const STAGE = { x0: 2.6, x1: 5.4, z0: 0, z1: 5.2, h: 0.1 };

export interface RoomInfo { name: string; trophies: number; medals: number }
export interface BuiltRoom {
  group: THREE.Group;
  animate: (t: number) => void;
  dispose: () => void;
}

/** Fertige Möbel: KayKit Furniture Bits (Kay Lousberg, CC0). Eine Datei, jedes Möbel ist ein benannter Knoten. */
let kitPromise: Promise<THREE.Object3D> | null = null;
export function loadFurniture(): Promise<THREE.Object3D> {
  if (kitPromise) return kitPromise;
  const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder);
  kitPromise = l.loadAsync("/models/dartraum/furniture.glb").then((g) => g.scene);
  kitPromise.catch(() => { kitPromise = null; });
  return kitPromise;
}

/** Grundraum: Boden, Wände und Licht. Größe, Boden, Wände und Licht sind frei wählbar. Boards und Möbel kommen aus items.ts. */
export function buildRoom(cfg: RoomCfg): BuiltRoom {
  const group = new THREE.Group();
  const anims: ((t: number) => void)[] = [];
  const toDispose: { dispose: () => void }[] = [];
  const keep = <T extends { dispose: () => void }>(x: T) => { toDispose.push(x); return x; };
  const { w: W, d: D } = roomDims(cfg.size);
  const floorDef = FLOORS.find((f) => f.id === cfg.floor) ?? FLOORS[0];
  const wallDef = WALLS.find((f) => f.id === cfg.wall) ?? WALLS[0];
  const light = LIGHTS.find((f) => f.id === cfg.light) ?? LIGHTS[0];
  const dark = isDarkRoom(cfg);

  const M = (color: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...o }));
  const add = <T extends THREE.Object3D>(o: T) => { group.add(o); return o; };
  const box = (w: number, h: number, d: number, m: THREE.Material | THREE.Material[], x: number, y: number, z: number, r = 0.02) => {
    const g = r > 0 ? new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d);
    const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return add(o);
  };
  /** Kiste von Ecke (x0, z0) am Boden aus */
  const block = (x0: number, z0: number, w: number, d: number, h: number, m: THREE.Material | THREE.Material[], y0 = 0, r = 0.03) => box(w, h, d, m, x0 + w / 2, y0 + h / 2, z0 + d / 2, r);
  const cyl = (rt: number, rb: number, h: number, m: THREE.Material, x: number, y: number, z: number, seg = 20) => {
    const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return add(o);
  };
  const glow = (color: string, intensity = 2) => M(color, { emissive: color, emissiveIntensity: intensity, roughness: 0.3 });
  /** Textur an die Raumgröße anpassen (Kacheln bleiben gleich groß) */
  const fit = (t: THREE.Texture, sx: number, sy = 1) => { t.repeat.set(t.repeat.x * sx, t.repeat.y * sy); return keep(t); };

  // ---------------- Boden ----------------
  const fTex = fit(
    floorDef.kind === "concrete" ? concreteTexture() : floorDef.kind === "wood" ? woodTexture(floorDef.a) : floorDef.kind === "carpet" ? carpetTexture(floorDef.a)
      : floorDef.kind === "checker" ? checkerTexture(floorDef.a, floorDef.b!) : tileTexture(floorDef.a, floorDef.b!),
    W / 8, D / 8,
  );
  const slab = block(-0.2, -0.2, W + 0.2, D + 0.2, 0.35, M(shade(wallDef.trim, 0.1), { roughness: 0.9 }), -0.35, 0.04);
  slab.castShadow = false;
  const gloss = floorDef.gloss ?? 0;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), M("#fff", { map: fTex, roughness: gloss ? 0.35 : floorDef.kind === "carpet" ? 1 : 0.8, metalness: gloss ? 0.1 : 0 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(W / 2, 0.001, D / 2); floor.receiveShadow = true; add(floor);

  // ---------------- Wände ----------------
  const wallMat = (len: number, side: boolean) => {
    const sh = side ? -0.06 : 0;
    if (wallDef.kind === "brick") return M("#fff", { map: fit(brickTexture(), len / 8) });
    if (wallDef.kind === "concrete") return M(shade("#ffffff", sh), { map: fit(concreteWallTexture(wallDef.color), len / 8), roughness: 0.95 });
    if (wallDef.kind === "panel") return M(shade("#ffffff", sh), { map: fit(panelTexture(wallDef.color, shade(wallDef.color, -0.3)), len / 8) });
    return M(shade("#ffffff", sh), { map: fit(plasterTexture(wallDef.color), len / 8), roughness: 0.92 });
  };
  block(-0.2, -0.2, W + 0.2, 0.2, WALL_H, wallMat(W, false), 0, 0.01);
  block(-0.2, 0, 0.2, D, WALL_H, wallMat(D, true), 0, 0.01);
  // Wandkappen
  const capM = M(dark ? "#2a2738" : "#efe9df", { roughness: 0.6 });
  block(-0.22, -0.22, W + 0.24, 0.24, 0.06, capM, WALL_H, 0.02);
  block(-0.22, 0, 0.24, D + 0.02, 0.06, capM, WALL_H, 0.02);
  // Sockelleisten
  const skirt = M(wallDef.trim);
  block(0, 0, W, 0.03, 0.1, skirt, 0, 0.005); block(0, 0, 0.03, D, 0.1, skirt, 0, 0.005);
  // Holzvertäfelung unten
  if (wallDef.kind === "wainscot") {
    const base = wallDef.id === "green" ? "#5a3a22" : "#7b5232";
    const woodB = fit(woodTexture(base), W / 8); woodB.rotation = Math.PI / 2;
    const woodL = fit(woodTexture(base), D / 8); woodL.rotation = Math.PI / 2;
    block(0, 0, W, 0.04, 1.0, M("#fff", { map: woodB }), 0, 0.005); block(0, 0, 0.04, D, 1.0, M("#fff", { map: woodL }), 0, 0.005);
    block(0, 0, W, 0.06, 0.04, skirt, 1.0, 0.01); block(0, 0, 0.06, D, 0.04, skirt, 1.0, 0.01);
  }

  // ---------------- Lampen ----------------
  if (light.lamp === "bulb") {
    // nackte Glühbirnen an Kabeln
    const spots = W > 9 ? [[W * 0.3, D * 0.45], [W * 0.7, D * 0.45]] : [[W / 2, D * 0.45]];
    for (const [x, z] of spots) {
      cyl(0.004, 0.004, 0.5, M("#222"), x, WALL_H - 0.25, z, 6);
      const bulb = cyl(0.05, 0.05, 0.1, glow("#ffe4a8", 4), x, WALL_H - 0.55, z, 12);
      anims.push((t) => { (bulb.material as THREE.MeshStandardMaterial).emissiveIntensity = 3.6 + Math.sin(t * 23) * 0.2 * (Math.sin(t * 1.3) > 0.95 ? 3 : 0.3); });
      const l = new THREE.PointLight("#ffd9a0", 1.6, 6, 1.6); l.position.set(x, WALL_H - 0.7, z); add(l);
    }
  } else if (light.lamp === "pendant") {
    // Pendelleuchten über der Raummitte
    const n = W > 9 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const x = (W * (i + 1)) / (n + 1), z = D * 0.62;
      cyl(0.004, 0.004, 0.7, M("#222"), x, WALL_H - 0.35, z, 6);
      const shadeM = M("#22222a", { roughness: 0.4, metalness: 0.5, side: THREE.DoubleSide });
      const s = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.2, 20, 1, true), shadeM); s.position.set(x, WALL_H - 0.78, z); add(s);
      cyl(0.05, 0.05, 0.04, glow("#ffe2b8", 3), x, WALL_H - 0.86, z, 12);
      const l = new THREE.PointLight("#ffd9a8", 1.4, 5, 1.6); l.position.set(x, WALL_H - 0.95, z); add(l);
    }
  } else if (light.lamp === "neon") {
    // Leuchtleisten oben an beiden Wänden
    box(W - 0.1, 0.03, 0.03, glow(PINK, 3), W / 2, WALL_H - 0.08, 0.065, 0.01);
    box(0.03, 0.03, D - 0.1, glow(CYAN, 3), 0.065, WALL_H - 0.08, D / 2, 0.01);
    const a = new THREE.PointLight(PINK, 2.2, 8, 1.5); a.position.set(W * 0.75, 2.6, 1.2); add(a);
    const b = new THREE.PointLight(CYAN, 2.0, 8, 1.5); b.position.set(1.2, 2.6, D * 0.75); add(b);
  }

  // ---------------- Grundlicht ----------------
  const hemi = new THREE.HemisphereLight(light.sky, light.ground, light.hemi);
  add(hemi);
  const key = new THREE.DirectionalLight(light.key, light.keyI);
  key.position.set(W / 2 + 5, 12, D / 2 + 3); key.target.position.set(W / 2, 0, D / 2);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  const ext = Math.max(W, D) * 0.75 + 2;
  const sc = key.shadow.camera as THREE.OrthographicCamera; sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 1; sc.far = 34;
  key.shadow.bias = -0.0005; key.shadow.normalBias = 0.02; key.shadow.radius = 4;
  add(key); add(key.target);

  return {
    group,
    animate: (t) => anims.forEach((a) => a(t)),
    dispose: () => {
      group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); });
      toDispose.forEach((d) => d.dispose());
    },
  };
}
