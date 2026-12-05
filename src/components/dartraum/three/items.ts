// Die Möbel des Baukastens in 3D. Jedes Möbel wird um seinen eigenen Mittelpunkt gebaut (Vorderseite nach +z).
// Wandmöbel: Rückseite liegt bei z = 0, Höhe ist fest. Board-Zubehör (fixed) wird direkt in Raumkoordinaten gebaut.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {
  FURNITURE_BY_ID, boardsOf, footprint, isDarkRoom, laneOf, localToRoom, roomDims, stageRects, boardSpans, RISER_H, type BoardSpot, type FurnitureUse, type Placed, type RoomCfg,
} from "@/lib/dartraum/furniture";
import type { DartSetup, Jersey } from "@/lib/dartraum/catalog";
import { CYAN, PINK, foamTexture, fonts, neonText, signTexture } from "./textures";
import { DART_ITEMS, type Screen } from "./dartitems";

export const BOARD_POS = new THREE.Vector3(4, 1.73, 0.06);
export const OCHE = 2.37;
const WALL_H = 3.1;

/** Möbel aus Quaternius "Ultimate House Interior" (CC0), passend zur Quaternius-Figur. Das Paket ist etwa doppelt so groß wie in Metern. */
const QUAT_FURNITURE: Record<string, { n: string; s: number | [number, number, number]; dx?: number; dz?: number; dy?: number; rot?: number }> = {
  couch_pillows: { n: "qi_Couch_Medium1", s: 0.47 },
  armchair_pillows: { n: "qi_Couch_Small2", s: 0.6, dz: 0.1 },
  chair_A: { n: "qi_Chair_1", s: 0.52 },
  table_low: { n: "qi_Table_RoundSmall", s: [0.5, 0.4, 0.5] },
  table_round_A_small_decorated: { n: "qi_Table_RoundSmall2", s: 0.55 },
  fridge_A_decorated: { n: "qi_Kitchen_Fridge", s: 0.55, dz: 0.08 },
  cabinet_small_decorated: { n: "qi_NightStand_1", s: 0.55 },
  cabinet_medium_decorated: { n: "qi_Drawer_1", s: 0.5 },
  cactus_medium_A: { n: "qi_Houseplant_3", s: 1.2 },
  cactus_small_A: { n: "qi_Houseplant_5", s: 1.0 },
  lamp_standing: { n: "qi_Light_Floor1", s: 1.0 },
  rug_rectangle_stripes_A: { n: "qi_Carpet_1", s: [0.6, 0.3, 0.6], dy: 0.012, rot: Math.PI / 2 },
  rug_oval_A: { n: "qi_Carpet_Round", s: [0.6, 0.3, 0.6], dy: 0.012 },
};

export interface ItemsInfo { name: string; trophies?: number; medals?: number; darts?: DartSetup; jersey?: Jersey }
export interface Ctx { kit?: THREE.Object3D; info: ItemsInfo; W: number; D: number; cur?: Placed; screens: Map<string, Screen>;
  /** Board, an dem gerade Zubehör gebaut wird, und (Sponsorenwand) wie weit sie nach links/rechts reicht */
  target?: BoardSpot;
  /** Teile, die einem Spieler am Board folgen (Scheinwerfer): Ziel in Raumkoordinaten oder null */
  followers: { board: string; update: (to: THREE.Vector3 | null, dt: number) => void }[];
  span?: { l: number; r: number; endL: boolean; endR: boolean };
  keep: <T extends { dispose: () => void }>(x: T) => T; anims: ((t: number) => void)[] }

function helpers(g: THREE.Group, c: Ctx) {
  const M = (color: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => c.keep(new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...o }));
  const add = <T extends THREE.Object3D>(o: T) => { g.add(o); return o; };
  /** Kiste um ihren Mittelpunkt (x, z), Unterkante bei y0 */
  const box = (w: number, h: number, d: number, m: THREE.Material | THREE.Material[], x: number, y0: number, z: number, r = 0.02) => {
    const geo = r > 0 ? new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d);
    const o = new THREE.Mesh(geo, m); o.position.set(x, y0 + h / 2, z); o.castShadow = true; o.receiveShadow = true; return add(o);
  };
  const cyl = (rt: number, rb: number, h: number, m: THREE.Material, x: number, y: number, z: number, seg = 20) => {
    const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return add(o);
  };
  const glow = (color: string, intensity = 2) => M(color, { emissive: color, emissiveIntensity: intensity, roughness: 0.3 });
  /** Fertiges Möbel (KayKit, oder das passende Quaternius-Möbel, wenn es eins gibt) */
  const put = (name: string, x = 0, z = 0, rot = 0, scale: number | [number, number, number] = 0.75, y = 0) => {
    const sw = QUAT_FURNITURE[name], alt = sw && c.kit?.getObjectByName(sw.n);
    const src = alt || c.kit?.getObjectByName(name);
    if (!src) return null;
    const o = src.clone(true);
    if (alt) { scale = sw.s; x += sw.dx ?? 0; z += sw.dz ?? 0; y += sw.dy ?? 0; rot += sw.rot ?? 0; }
    o.position.set(x, y, z); o.rotation.y = rot;
    if (Array.isArray(scale)) o.scale.set(...scale); else o.scale.setScalar(scale);
    o.traverse((m) => { const mm = m as THREE.Mesh; if (mm.isMesh) { mm.castShadow = true; mm.receiveShadow = true; } });
    return add(o);
  };
  /** Flaches Bild an der Wand (Rückseite z = 0) */
  const plate = (t: THREE.Texture, w: number, h: number, x: number, y: number, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => {
    c.keep(t);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), M("#fff", { map: t, roughness: 0.8, ...o })); p.position.set(x, y, 0.014); p.receiveShadow = true; return add(p);
  };
  return { M, add, box, cyl, glow, put, plate };
}

export type Builder = (h: ReturnType<typeof helpers>, c: Ctx, style: number) => void;

const BUILD: Record<string, Builder> = {
  // ---- Sitzen
  couch: (h) => { h.put("couch_pillows", 0, -0.02); },
  armchair: (h) => { h.put("armchair_pillows", 0, -0.02); },
  chair: (h) => { h.put("chair_A", 0, 0.05); },
  stool: (h) => {
    h.cyl(0.18, 0.18, 0.04, h.M("#7a5a3a"), 0, 0.6, 0);
    for (const a of [0, 2.1, 4.2]) h.cyl(0.015, 0.02, 0.6, h.M("#555"), Math.cos(a) * 0.12, 0.3, Math.sin(a) * 0.12, 6);
  },
  barstool: (h) => {
    const steel = h.M("#9aa0aa", { metalness: 0.8, roughness: 0.3 });
    h.cyl(0.17, 0.17, 0.07, h.M(PINK, { roughness: 0.4 }), 0, 0.78, 0);
    h.cyl(0.025, 0.025, 0.75, steel, 0, 0.38, 0, 8);
    h.cyl(0.17, 0.19, 0.02, steel, 0, 0.01, 0);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 6, 20), steel); ring.rotation.x = Math.PI / 2; ring.position.set(0, 0.3, 0); h.add(ring);
  },
  // ---- Tische
  coffeetable: (h) => {
    h.put("table_low", 0, 0, 0, 0.6);
    h.cyl(0.035, 0.03, 0.12, h.M("#f6c44a", { transparent: true, opacity: 0.85, roughness: 0.1 }), 0.25, 0.36, 0.1, 12);
  },
  bistro: (h) => { h.put("table_round_A_small_decorated", 0, 0, 0, 0.75); },
  fridge: (h) => { h.put("fridge_A_decorated", 0, -0.08, 0, 0.55); },
  sidetable: (h) => { h.put("cabinet_small_decorated", 0, 0, 0, 0.6); },
  sideboard: (h) => { h.put("cabinet_medium_decorated", 0, 0, 0, 0.75); },
  bar: (h, _c, style) => {
    const front = h.M(style >= 4 ? "#1b1b22" : "#5a3a22", { roughness: 0.5 });
    h.box(1.35, 1.05, 1.2, front, 0, 0, 0, 0.03);
    h.box(1.55, 0.05, 1.4, h.M("#1e1e26", { roughness: 0.15, metalness: 0.3 }), 0, 1.05, 0.05, 0.02);
    h.box(1.4, 0.03, 0.02, h.glow(style >= 3 ? CYAN : PINK, 3), 0, 0.95, 0.61, 0.005);
    ["#2e7d32", "#8d3b2f", "#5fe3f0", "#ffd23f", "#d63ce0", "#7a5230"].forEach((col, i) => {
      const b = h.cyl(0.04, 0.045, 0.24, h.M(col, { transparent: true, opacity: 0.85, roughness: 0.1 }), -0.5 + i * 0.2, 1.22, -0.35 - (i % 2) * 0.15, 12);
      h.cyl(0.015, 0.02, 0.08, h.M(col), b.position.x, 1.38, b.position.z, 8);
    });
    const l = new THREE.PointLight(style >= 3 ? CYAN : "#ffb0f0", 1.6, 3, 1.5); l.position.set(0, 1.8, 0.4); h.add(l);
  },
  // ---- Deko
  plant: (h) => { h.put("cactus_medium_A", 0, 0, 0.4, 0.8); },
  plant_small: (h) => { h.put("cactus_small_A", 0, 0, 0.3, 0.8); },
  lamp: (h) => {
    h.put("lamp_standing", 0, 0, 0, 0.7);
    const l = new THREE.PointLight("#ffcf8a", 2.4, 4.5, 1.6); l.position.set(0, 1.55, 0); h.add(l);
  },
  crates: (h) => {
    const crate = h.M("#b58a55", { roughness: 0.85 });
    h.box(0.8, 0.6, 0.8, crate, 0, 0, 0); h.box(0.5, 0.4, 0.5, h.M("#9a7446"), 0.05, 0.6, 0.05);
  },
  rug: (h) => { h.put("rug_rectangle_stripes_A", 0, 0, 0, 0.9); },
  rug_oval: (h) => { h.put("rug_oval_A", 0, 0, 0, 0.85); },
  rug_blue: (h) => { h.put("rug_rectangle_stripes_B", 0, 0, 0, 0.9); },
  // ---- Wand
  chalkboard: (h, c) => {
    const f = fonts();
    const t = signTexture((ctx, w, hh) => {
      ctx.fillStyle = "#6b4424"; ctx.fillRect(0, 0, w, hh); ctx.fillStyle = "#1f3a2d"; ctx.fillRect(18, 18, w - 36, hh - 36);
      ctx.fillStyle = "rgba(255,255,255,.88)"; ctx.textAlign = "center"; ctx.font = `600 64px ${f.display}`; ctx.fillText(c.info.name, w / 2, 100);
      ctx.fillRect(70, 120, w - 140, 4); ctx.font = `500 56px ${f.display}`;
      ["501", "441", "321", "180!"].forEach((s, i) => ctx.fillText(s, w / 2, 200 + i * 72));
    }, 512, 512);
    h.plate(t, 1.2, 1.2, 0, 1.6);
  },
  poster: (h) => {
    const f = fonts();
    const t = signTexture((ctx, w, hh) => {
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, hh); ctx.fillStyle = "#1f8f9c"; ctx.fillRect(14, 14, w - 28, hh - 28);
      ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.font = `700 150px ${f.display}`; ctx.fillText("180", w / 2, hh / 2 + 20);
      ctx.font = `600 30px ${f.display}`; ctx.fillText("ONE HUNDRED", w / 2, hh / 2 + 80); ctx.fillText("AND EIGHTY", w / 2, hh / 2 + 115);
    }, 360, 480);
    h.plate(t, 0.54, 0.72, 0, 2.2);
  },
  neon: (h, c) => {
    const t = neonText("Club26", PINK, CYAN, 4);
    const p = h.plate(t, 2.1, 0.66, 0, 2.35, { transparent: true, emissive: "#ffffff", emissiveMap: t, emissiveIntensity: 1.6 });
    c.anims.push((tt) => { (p.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.5 + (Math.sin(tt * 40) > 0.97 ? -0.8 : 0) + Math.sin(tt * 2) * 0.08; });
    const l = new THREE.PointLight(PINK, 1.8, 3.5, 1.5); l.position.set(0, 2.3, 0.5); h.add(l);
  },
  shelf: (h) => { h.put("shelf_B_large_decorated", 0, 0.02, 0, 0.75, 1.3); },
  tv: (h, c) => {
    const f = fonts();
    const t = signTexture((ctx, w, hh) => {
      const g = ctx.createLinearGradient(0, 0, w, hh); g.addColorStop(0, "#1b0f2e"); g.addColorStop(1, "#0b1a2e"); ctx.fillStyle = g; ctx.fillRect(0, 0, w, hh);
      ctx.textAlign = "center"; ctx.shadowColor = PINK; ctx.shadowBlur = 30; ctx.fillStyle = PINK; ctx.font = `700 200px ${f.display}`; ctx.fillText("180", w / 2, 250);
      ctx.shadowColor = CYAN; ctx.fillStyle = CYAN; ctx.font = `600 64px ${f.display}`; ctx.fillText(c.info.name, w / 2, 350);
    }, 768, 432);
    h.box(2.3, 1.35, 0.08, h.M("#0b0b10", { roughness: 0.3 }), 0, 1.1, 0.04, 0.03);
    const p = h.plate(t, 2.15, 1.2, 0, 1.775, { emissive: "#ffffff", emissiveMap: t, emissiveIntensity: 0.9 }); p.position.z = 0.09;
  },
  window: (h) => {
    const t = signTexture((ctx, w, hh) => { ctx.fillStyle = "#3d3a36"; ctx.fillRect(0, 0, w, hh); const g = ctx.createLinearGradient(0, 0, 0, hh); g.addColorStop(0, "#b9d6ea"); g.addColorStop(1, "#7fa2b8"); ctx.fillStyle = g; ctx.fillRect(12, 12, w / 2 - 18, hh - 24); ctx.fillRect(w / 2 + 6, 12, w / 2 - 18, hh - 24); }, 256, 96);
    h.plate(t, 1.0, 0.38, 0, 2.6, { emissive: "#9ec4dc", emissiveMap: t, emissiveIntensity: 0.4 });
  },
  // ---- Dartfluencer
  streamdesk: (h) => {
    const f = fonts();
    h.put("table_medium_long", 0, -0.55, 0, [0.63, 0.79, 0.42]);
    h.box(1.84, 0.025, 0.02, h.glow(PINK, 3), 0, 0.7, -0.13, 0.005);
    const scr = (draw: (ctx: CanvasRenderingContext2D, w: number, hh: number) => void) => signTexture(draw, 512, 288);
    const live = scr((ctx, w, hh) => { ctx.fillStyle = "#101828"; ctx.fillRect(0, 0, w, hh); ctx.fillStyle = "#e5303f"; ctx.fillRect(20, 20, 120, 50); ctx.fillStyle = "#fff"; ctx.font = `700 40px ${f.display}`; ctx.fillText("LIVE", 38, 60); ctx.fillStyle = PINK; ctx.font = `700 120px ${f.display}`; ctx.textAlign = "center"; ctx.fillText("180", w / 2, 210); });
    const chat = scr((ctx, w) => { ctx.fillStyle = "#0c1420"; ctx.fillRect(0, 0, w, 288); ctx.fillStyle = CYAN; for (let i = 0; i < 8; i++) { ctx.globalAlpha = 0.5 + (i % 3) * 0.2; ctx.fillRect(24, 24 + i * 32, 120 + ((i * 97) % 300), 14); } });
    [[-0.45, live], [0.4, chat]].forEach(([x, t], i) => {
      const xx = x as number;
      const frame = h.box(0.8, 0.47, 0.04, h.M("#0a0a0e", { roughness: 0.3 }), xx, 1.02, -0.76, 0.015); frame.rotation.y = i ? -0.15 : 0.15;
      const tex = t as THREE.Texture;
      const sc = h.plate(tex, 0.74, 0.42, xx, 1.255, { emissive: "#fff", emissiveMap: tex, emissiveIntensity: 1.0 });
      sc.position.z = -0.735; sc.rotation.y = i ? -0.15 : 0.15;
      h.cyl(0.02, 0.02, 0.24, h.M("#222"), xx, 0.9, -0.8, 8);
    });
    h.box(0.5, 0.02, 0.16, h.M("#16161c"), 0, 0.79, -0.35, 0.005);
    h.box(0.46, 0.004, 0.12, h.glow("#8a7bff", 1.2), 0, 0.81, -0.35, 0.001);
    h.cyl(0.03, 0.03, 0.12, h.M("#222", { metalness: 0.5 }), 0.7, 0.85, -0.45, 12);
    h.put("chair_A", 0, 0.67, Math.PI, 0.75);
  },
  camera: (h, c) => {
    for (const a of [0, 2.1, 4.2]) { const l = h.cyl(0.012, 0.012, 1.35, h.M("#222"), Math.cos(a) * 0.18, 0.66, Math.sin(a) * 0.18, 6); l.rotation.set(Math.sin(a) * 0.15, 0, -Math.cos(a) * 0.15); }
    h.box(0.24, 0.16, 0.16, h.M("#111", { roughness: 0.3 }), 0, 1.32, 0, 0.03);
    const lens = h.cyl(0.05, 0.05, 0.08, h.M("#222", { roughness: 0.1, metalness: 0.5 }), 0, 1.4, 0.12, 16); lens.rotation.x = Math.PI / 2;
    const rec = h.cyl(0.015, 0.015, 0.01, h.glow("#ff2a3a", 4), -0.08, 1.49, 0.02, 8);
    c.anims.push((t) => { rec.visible = Math.sin(t * 4) > 0; });
  },
  ringlight: (h) => {
    h.cyl(0.012, 0.012, 1.5, h.M("#222"), 0, 0.75, 0, 6); h.cyl(0.18, 0.2, 0.02, h.M("#222"), 0, 0.01, 0, 16);
    const rl = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 10, 40), h.glow("#ffffff", 0.9)); rl.position.set(0, 1.6, 0); h.add(rl);
  },
  foam: (h) => { h.box(2.0, 1.2, 0.08, h.M("#fff", { map: foamTexture("#3a2f5c") }), 0, 1.1, 0.04, 0.01); },
  onair: (h, c) => {
    const f = fonts();
    const t = signTexture((ctx, w, hh) => { ctx.fillStyle = "#e5303f"; ctx.fillRect(0, 0, w, hh); ctx.fillStyle = "#fff"; ctx.font = `700 110px ${f.display}`; ctx.textAlign = "center"; ctx.fillText("ON AIR", w / 2, hh / 2 + 38); }, 512, 180);
    const p = h.plate(t, 0.9, 0.32, 0, 2.7, { emissive: "#ffffff", emissiveMap: t, emissiveIntensity: 1.2 });
    c.anims.push((tt) => { (p.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.0 + Math.sin(tt * 3) * 0.3; });
  },
  scoreboard: (h, c) => {
    const f = fonts();
    const t = signTexture((ctx, w, hh) => {
      ctx.fillStyle = "#07060b"; ctx.fillRect(0, 0, w, hh); ctx.fillStyle = PINK; ctx.fillRect(0, 0, w, 60);
      ctx.fillStyle = "#fff"; ctx.font = `700 40px ${f.display}`; ctx.textAlign = "left"; ctx.fillText(c.info.name, 24, 44);
      ctx.font = `700 170px ${f.display}`; ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.fillText("501", w / 2, 230);
      ctx.font = `600 36px ${f.display}`; ctx.fillStyle = CYAN; ctx.fillText("Ø 87.4  ·  180s 3", w / 2, 290);
    }, 640, 320);
    h.box(1.4, 0.74, 0.06, h.M("#0b0b10", { roughness: 0.3 }), 0, 1.98, 0.03, 0.02);
    h.plate(t, 1.32, 0.66, 0, 2.35, { emissive: "#ffffff", emissiveMap: t, emissiveIntensity: 0.9 }).position.z = 0.065;
  },
};

/** Board-Zubehör, fest an seinem Platz (Raumkoordinaten) */
const FIXED: Record<string, Builder> = {
  surround: (h) => {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.03, 64), h.M("#060606", { roughness: 0.6 }));
    s.rotation.x = Math.PI / 2; s.position.set(BOARD_POS.x, BOARD_POS.y, 0.02); s.receiveShadow = true; h.add(s);
  },
  mat: (h, _c, style) => { h.box(1.2, 0.012, 3.3, h.M(style >= 3 ? "#1a1a22" : "#2a2a30", { roughness: 0.95 }), BOARD_POS.x, 0, 0.04 + 1.65, 0.005); },
  ledring: (h, c) => {
    // Wie ein echtes Board-Ringlicht: außen ein schwarzes Gehäuse mit leicht glänzender Kante,
    // die LEDs sitzen innen und strahlen nur auf die Scheibe
    const R0 = 0.47, R1 = 0.55, Z0 = 0.035, Z1 = 0.12; // Innen-/Außenradius, Tiefe ab Wand
    const prof = [
      new THREE.Vector2(R0, Z0), new THREE.Vector2(R1, Z0), new THREE.Vector2(R1, Z1 - 0.01), new THREE.Vector2(R1 - 0.006, Z1),
      new THREE.Vector2(R0 + 0.008, Z1), new THREE.Vector2(R0, Z1 - 0.008), new THREE.Vector2(R0, Z0),
    ];
    const housing = new THREE.Mesh(new THREE.LatheGeometry(prof, 72), h.M("#0a0a0c", { roughness: 0.55, metalness: 0.15 }));
    housing.rotation.x = Math.PI / 2; housing.position.set(BOARD_POS.x, BOARD_POS.y, 0); housing.castShadow = true; h.add(housing);
    // feine helle Kante vorne am Gehäuse
    const edge = new THREE.Mesh(new THREE.TorusGeometry(R1 - 0.003, 0.0035, 6, 96), h.M("#8a8f99", { roughness: 0.25, metalness: 0.9 }));
    edge.position.set(BOARD_POS.x, BOARD_POS.y, Z1 - 0.004); h.add(edge);
    // LED-Streifen an der Innenseite (zeigt zur Boardmitte, von außen kaum zu sehen)
    const led = new THREE.Mesh(new THREE.CylinderGeometry(R0 - 0.002, R0 - 0.002, 0.02, 96, 1, true), c.keep(new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: "#f4fbff", emissiveIntensity: 0.6, side: THREE.BackSide })));
    led.rotation.x = Math.PI / 2; led.position.set(BOARD_POS.x, BOARD_POS.y, Z1 - 0.025); h.add(led);
    // Licht: von vorne gleichmäßig auf die Scheibe, eng begrenzt, damit nur das Board heller wird
    const spot = new THREE.SpotLight("#f6fbff", 1.2, 1.6, Math.atan(R0 / 0.55), 0.35, 1);
    spot.position.set(BOARD_POS.x, BOARD_POS.y, 0.6); spot.target.position.set(BOARD_POS.x, BOARD_POS.y, 0); h.add(spot); h.add(spot.target);
    // dazu rundherum vom Ring aus (wie die LEDs am Rand), schattenfrei
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2, pl = new THREE.PointLight("#eef7ff", 0.06, 0.7, 2);
      pl.position.set(BOARD_POS.x + Math.cos(a) * (R0 - 0.04), BOARD_POS.y + Math.sin(a) * (R0 - 0.04), Z1 - 0.02); h.add(pl);
    }
  },
  cabinet: (h) => {
    const f = fonts();
    const wood = h.M("#6b3f22", { roughness: 0.6 });
    const C = 0.8, B = BOARD_POS;
    h.box(2 * C, 2 * C, 0.015, wood, B.x, B.y - C, 0.0075, 0.005);
    for (const s of [-1, 1]) h.box(0.05, 2 * C, 0.14, wood, B.x + s * (C - 0.025), B.y - C, 0.07, 0.01);
    h.box(2 * C, 0.05, 0.14, wood, B.x, B.y + C - 0.05, 0.07, 0.01); h.box(2 * C, 0.05, 0.14, wood, B.x, B.y - C, 0.07, 0.01);
    const chalk = signTexture((ctx, w, hh) => { ctx.fillStyle = "#1d3a2c"; ctx.fillRect(0, 0, w, hh); ctx.font = `600 48px ${f.display}`; ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.textAlign = "center"; ["501", "441", "321", "180"].forEach((n, i) => ctx.fillText(n, w / 2, 90 + i * 100)); }, 256, 512);
    const cm = h.M("#fff", { map: chalk });
    for (const s of [-1, 1]) {
      const piv = new THREE.Group(); piv.position.set(B.x + s * C, B.y, 0.14); piv.rotation.y = s * 1.9;
      const d = new THREE.Mesh(new RoundedBoxGeometry(C, 2 * C, 0.04, 2, 0.01), [wood, wood, wood, wood, cm, wood]);
      d.position.set(-s * C / 2, 0, 0); d.castShadow = true; piv.add(d); h.add(piv);
    }
  },
  led: (h, c, style) => {
    const { W, D } = c;
    h.box(W - 0.1, 0.03, 0.03, h.glow(style === 4 ? PINK : CYAN, 3), W / 2, 0.12, 0.065, 0.01);
    h.box(0.03, 0.03, D - 0.1, h.glow(style === 4 ? CYAN : PINK, 3), 0.065, 0.12, D / 2, 0.01);
    h.box(W - 0.1, 0.03, 0.03, h.glow(PINK, 2.5), W / 2, WALL_H - 0.08, 0.065, 0.01);
    const fill = new THREE.PointLight(PINK, 2.5, 7, 1.5); fill.position.set(1.5, 2.4, D - 1.5); h.add(fill);
  },
  /** Bühne: Podest mit Stufe vorne, Leuchtkanten, Laufteppich und eigener Abwurflinie oben drauf */
  stage: (h, c) => {
    const t = c.target, oche = t ? t.oche : OCHE + 0.08, sp = c.span ?? { l: 1.2, r: 1.2, endL: true, endR: true };
    const S = { x0: BOARD_POS.x - sp.l, x1: BOARD_POS.x + sp.r, z0: 0, z1: 3.9, h: 0.1 };
    const cx = (S.x0 + S.x1) / 2, w = S.x1 - S.x0, bx = BOARD_POS.x;
    const top = h.M("#2c2733", { roughness: 0.3, metalness: 0.15 }), skirt = h.M("#0b0a10", { roughness: 0.6 });
    h.box(w, S.h - 0.01, S.z1 - S.z0, skirt, cx, 0, (S.z0 + S.z1) / 2, 0);
    h.box(w, 0.012, S.z1 - S.z0, top, cx, S.h - 0.012, (S.z0 + S.z1) / 2, 0);
    // Stufe vorne (an den Außenkanten 20 cm eingerückt)
    const s0 = S.x0 + (sp.endL ? 0.2 : 0), s1 = S.x1 - (sp.endR ? 0.2 : 0);
    h.box(s1 - s0, S.h / 2, 0.32, top, (s0 + s1) / 2, 0, S.z1 + 0.16, 0);
    // Laufteppich vom Board bis vor die Stufe, Abwurflinie oben auf der Bühne
    h.box(1.5, 0.006, oche + 0.45, h.M("#4a1020", { roughness: 1 }), bx, S.h, (oche + 0.45) / 2, 0);
    // Podest wie auf der Profi-Bühne: schwarz, von der Abwurflinie bis an die Wand, rundum beleuchtet.
    // Der Spieler steht davor an der Kante (die Kante ist die Abwurflinie) und wirft darüber.
    const rw = 1.0, rz0 = 0.02, rd = oche - rz0, rh = RISER_H, y0 = S.h + 0.006;
    const pm = h.M("#0d0c11", { roughness: 0.55, metalness: 0.2 }), rt = rh - 0.012, lip = 0.014;
    // Korpus etwas schmaler, oben eine Deckplatte, die übersteht: darunter sitzt die Leuchtleiste versteckt in einer Nut
    h.box(rw - 0.02, rt - lip, rd - 0.01, pm, bx, y0, rz0 + (rd - 0.01) / 2, 0.004);
    h.box(rw, lip, rd, pm, bx, y0 + rt - lip, rz0 + rd / 2, 0.003);
    const rl = h.glow("#f2e8ff", 2.6), ly = y0 + rt - lip - 0.012;
    h.box(rw - 0.012, 0.01, 0.006, rl, bx, ly, oche - 0.007, 0);
    for (const sx of [-1, 1]) h.box(0.006, 0.01, rd - 0.012, rl, bx + sx * (rw / 2 - 0.007), ly, rz0 + rd / 2, 0);
    // Leuchtkanten vorne (auch an der Stufe) und an den äußeren Seiten
    const led = h.glow(PINK, 3);
    h.box(w, 0.025, 0.025, led, cx, S.h - 0.03, S.z1 - 0.0125, 0);
    h.box(s1 - s0, 0.02, 0.02, led, (s0 + s1) / 2, S.h / 2 - 0.025, S.z1 + 0.31, 0);
    if (sp.endL) h.box(0.025, 0.025, S.z1 - S.z0, led, S.x0 + 0.0125, S.h - 0.03, (S.z0 + S.z1) / 2, 0.005);
    if (sp.endR) h.box(0.025, 0.025, S.z1 - S.z0, led, S.x1 - 0.0125, S.h - 0.03, (S.z0 + S.z1) / 2, 0.005);
    // Schriftzug vorne an der Bühne
    const f = fonts();
    const tx = signTexture((ctx, cw, ch) => { ctx.clearRect(0, 0, cw, ch); ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.font = `700 74px ${f.display}`; ctx.fillText("SCORE26", cw / 2, ch / 2 + 26); }, 512, 110);
    h.plate(tx, 0.36, 0.077, bx + 0.55, S.h / 2, { transparent: true, emissive: "#ffffff", emissiveMap: tx, emissiveIntensity: 0.5 }).position.z = S.z1 + 0.002;
  },
  /** Scheinwerfer: Traverse unter der Decke vor dem Board, zwei Strahler mit sichtbarem Lichtkegel (einer aufs Board, einer auf den Werfer) */
  spots: (h, c) => {
    const t = c.target, bx = BOARD_POS.x, oche = t ? t.oche : OCHE + 0.08;
    const zT = 1.5, yT = WALL_H - 0.35, metal = h.M("#2a2a30", { metalness: 0.8, roughness: 0.35 });
    // Traverse: vier Rohre mit Querstreben, an zwei Seilen von der Decke
    for (const [dy, dz] of [[0, -0.12], [0, 0.12], [0.24, -0.12], [0.24, 0.12]]) h.cyl(0.015, 0.015, 2.1, metal, bx, yT + dy, zT + dz, 8).rotation.z = Math.PI / 2;
    for (let i = 0; i <= 7; i++) { const x = bx - 1.05 + i * 0.3; for (const dz of [-0.12, 0.12]) h.cyl(0.007, 0.007, 0.24, metal, x, yT + 0.12, zT + dz, 6); h.cyl(0.007, 0.007, 0.24, metal, x, yT, zT, 6).rotation.x = Math.PI / 2; }
    for (const sx of [-0.8, 0.8]) h.cyl(0.004, 0.004, WALL_H - yT - 0.24, metal, bx + sx, (WALL_H + yT + 0.24) / 2, zT, 4);
    const home: THREE.Vector3[] = [new THREE.Vector3(bx, BOARD_POS.y, 0.06), new THREE.Vector3(bx, 1.1, oche + 0.35)];
    const off = t ? t.x - BOARD_POS.x : 0, up = new THREE.Vector3(0, 1, 0);
    const heads: { pos: THREE.Vector3; head: THREE.Group; cone: THREE.Mesh; aim: THREE.Vector3; light?: THREE.SpotLight }[] = [];
    ([[-0.6, "#ffffff", false], [0.6, "#ffe8d0", true]] as const).forEach(([dx, col, real], i) => {
      const pos = new THREE.Vector3(bx + dx, yT - 0.06, zT);
      h.box(0.05, 0.06, 0.05, metal, pos.x, yT - 0.06, zT, 0.01);
      // Gehäuse dreht sich im Bügel aufs Ziel
      const head = new THREE.Group(); head.position.copy(pos); h.add(head);
      const can = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.26, 18), h.M("#111114", { metalness: 0.6, roughness: 0.4 })); can.position.y = 0.12; can.castShadow = true; head.add(can);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.075, 18), h.glow("#fff6e0", 4)); lens.rotation.x = -Math.PI / 2; lens.position.y = 0.251; head.add(lens);
      const yoke = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 6, 16, Math.PI), metal); yoke.rotation.y = Math.PI / 2; yoke.position.y = 0.12; head.add(yoke);
      // sichtbarer Lichtkegel: schmal an der Lampe, breit am Ziel (Länge 1, wird beim Ausrichten gestreckt)
      const geo = new THREE.CylinderGeometry(0.32, 0.07, 1, 24, 1, true); geo.translate(0, 0.5, 0);
      const cone = new THREE.Mesh(geo, c.keep(new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.035, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })));
      cone.position.y = 0.25; cone.renderOrder = 4; head.add(cone);
      const e = { pos, head, cone, aim: home[i].clone() as THREE.Vector3, light: undefined as THREE.SpotLight | undefined };
      if (real) { const s = new THREE.SpotLight(col, 5, 9, 0.3, 0.6, 1.4); s.position.copy(pos); s.target.position.copy(e.aim); h.add(s); h.add(s.target); e.light = s; }
      heads.push(e);
    });
    const point = () => {
      for (const e of heads) {
        const d = e.aim.clone().sub(e.pos), len = d.length();
        e.head.quaternion.setFromUnitVectors(up, d.normalize());
        e.cone.scale.set(1, len * 0.9 - 0.25, 1);
        e.light?.target.position.copy(e.aim);
      }
    };
    point();
    // Steht jemand an der Oche, drehen sich beide Scheinwerfer langsam auf ihn, sonst zurück aufs Board und die Oche
    if (t) c.followers.push({ board: t.uid, update: (to, dt) => {
      const k = 1 - Math.exp(-dt * 2.5);
      heads.forEach((e, i) => {
        const goal = to ? new THREE.Vector3(to.x - off, to.y, to.z) : home[i];
        e.aim.lerp(goal, k);
      });
      point();
    } });
  },
  /** Sponsorenwand hinter einem Board, jede mit eigenem Leuchtrahmen */
  sponsorwall: (h, c) => {
    const f = fonts(), sp = c.span ?? { l: 1.3, r: 1.3, endL: true, endR: true };
    const w = sp.l + sp.r, x = BOARD_POS.x + (sp.r - sp.l) / 2, H = 1.85, y = 1.75;
    const tex = signTexture((ctx, cw, ch) => {
      ctx.fillStyle = "#0e0b14"; ctx.fillRect(0, 0, cw, ch);
      ctx.font = `700 46px ${f.display}`; ctx.fillStyle = "rgba(255,255,255,.13)";
      for (let yy = 0; yy < 8; yy++) for (let xx = 0; xx < 5; xx++) ctx.fillText(xx % 2 ? "SCORE26" : "CLUB26", xx * 230 + (yy % 2) * 110 - 40, 60 + yy * 90);
    }, 1024, 720);
    // Muster in der Breite wiederholen, damit es bei jeder Breite gleich groß ist
    tex.wrapS = THREE.RepeatWrapping; tex.repeat.x = w / 2.6; tex.offset.x = (x - w / 2) / 2.6;
    h.plate(tex, w, H, x, y, { emissive: "#ffffff", emissiveMap: tex, emissiveIntensity: 0.25 }).position.z = 0.008;
    const led = h.glow(PINK, 2.5);
    for (const yy of [y - H / 2 - 0.02, y + H / 2 - 0.02]) h.box(w, 0.04, 0.02, led, x, yy, 0.012, 0.004);
    if (sp.endL) h.box(0.04, H + 0.04, 0.02, led, x - w / 2 + 0.02, y - H / 2 - 0.02, 0.012, 0.004);
    if (sp.endR) h.box(0.04, H + 0.04, 0.02, led, x + w / 2 - 0.02, y - H / 2 - 0.02, 0.012, 0.004);
  },
};

export interface UsePoint { uid: string; kind: FurnitureUse["kind"]; x: number; z: number; face: number; lift: number; front: [number, number] }

/** Ein Board im Raum mit seinem Bildschirm für den Spielstand */
export interface BoardRender {
  spot: BoardSpot;
  screen?: Screen;
  /** Meter pro Board-Millimeter (das Board im Raum ist größer als ein echtes) */
  mm: number;
}

export interface BuiltItems {
  group: THREE.Group;
  /** Jedes aufgestellte Möbel als eigene Gruppe (userData.uid) zum Antippen und Verschieben */
  objects: Map<string, THREE.Group>;
  uses: UsePoint[];
  boards: BoardRender[];
  /** Bühnen (eine pro Steeldart-Board), falls aufgebaut */
  stage: ReturnType<typeof stageRects>;
  animate: (t: number) => void;
  /** Ziele für mitlaufende Teile: Board-uid -> Position des Spielers an der Oche */
  follow: (targets: Map<string, THREE.Vector3>, dt: number) => void;
  dispose: () => void;
}

/** Gruppe an die Stelle des Möbels setzen */
export function placeObject(o: THREE.Object3D, p: Placed) {
  const def = FURNITURE_BY_ID.get(p.id);
  if (!def || def.fixed) { o.position.set(0, 0, 0); o.rotation.y = 0; return; }
  if (def.wall) {
    if (p.rot % 2 === 0) { o.position.set(p.x, 0, 0); o.rotation.y = 0; }
    else { o.position.set(0, 0, p.z); o.rotation.y = Math.PI / 2; }
    return;
  }
  o.position.set(p.x, 0, p.z); o.rotation.y = (p.rot % 4) * (Math.PI / 2);
}

/** Board-Zubehör, das an jedes Steeldart-Board kommt */
const PER_BOARD = new Set(["surround", "mat", "cabinet", "ledring", "spots", "sponsorwall", "stage"]);

export function buildItems(layout: Placed[], cfg: RoomCfg, kit: THREE.Object3D | undefined, info: ItemsInfo): BuiltItems {
  const group = new THREE.Group();
  const toDispose: { dispose: () => void }[] = [];
  const anims: ((t: number) => void)[] = [];
  const keep = <T extends { dispose: () => void }>(x: T) => { toDispose.push(x); return x; };
  const { w: W, d: D } = roomDims(cfg.size);
  const ctx: Ctx = { kit, info, keep, anims, W, D, screens: new Map(), followers: [] };
  // alte Stil-Nummer für die Möbel: dunkle Räume bekommen Leuchtakzente
  const style = isDarkRoom(cfg) ? (cfg.wall === "black" ? 4 : 3) : 1;
  const objects = new Map<string, THREE.Group>();
  const uses: UsePoint[] = [];
  const spots = boardsOf(layout);
  for (const p of layout) {
    const def = FURNITURE_BY_ID.get(p.id);
    const b = def?.fixed ? FIXED[p.id] : BUILD[p.id] ?? DART_ITEMS[p.id];
    if (!def || !b) continue;
    const g = new THREE.Group(); g.userData.uid = p.uid;
    ctx.cur = p;
    if (def.fixed) {
      // Zubehör ist um das Board bei x = 4 gebaut: für jedes Board an seine Stelle schieben
      const targets = PER_BOARD.has(p.id) ? spots.filter((s) => s.kind === "steel") : p.id === "led" ? [{ x: 4 }] : spots.slice(0, 1);
      const spans = p.id === "sponsorwall" ? boardSpans(layout, 1.3) : p.id === "stage" ? boardSpans(layout, 1.2) : null;
      for (const t of spans ? spans.map((s) => s.spot) : targets) {
        const sub = new THREE.Group(); sub.position.x = t.x - BOARD_POS.x;
        ctx.target = "uid" in t ? (t as BoardSpot) : undefined;
        const sp = spans?.find((s) => s.spot === t);
        if (sp) ctx.span = { l: Math.min(sp.l, t.x), r: Math.min(sp.r, W - t.x), endL: sp.endL, endR: sp.endR };
        b(helpers(sub, ctx), ctx, style); g.add(sub);
      }
      ctx.target = undefined; ctx.span = undefined;
    } else b(helpers(g, ctx), ctx, style);
    placeObject(g, p);
    group.add(g); objects.set(p.uid, g);
    if (def.use) {
      const [x, z] = localToRoom(p, def.use.dx, def.use.dz);
      const front = localToRoom(p, def.use.approach[0], def.use.approach[1]);
      const face = (p.rot % 4) * (Math.PI / 2) + def.use.face;
      uses.push({ uid: p.uid, kind: def.use.kind, x, z, face, lift: def.use.lift, front });
      // weitere Sitzplätze (z. B. Couch links und rechts)
      for (const dx of def.seats ?? []) {
        const [sx, sz] = localToRoom(p, dx, def.use.dz), sf = localToRoom(p, dx, def.use.approach[1]);
        uses.push({ uid: `${p.uid}:${dx}`, kind: def.use.kind, x: sx, z: sz, face, lift: def.use.lift, front: sf });
      }
    }
  }
  ctx.cur = undefined;
  const boards: BoardRender[] = spots.map((spot) => ({ spot, screen: ctx.screens.get(spot.uid), mm: (spot.kind === "steel" ? 0.36 : 0.26) / 225 }));
  return {
    group, objects, uses, boards, stage: layout.some((p) => p.id === "stage") ? stageRects(layout) : [],
    animate: (t) => anims.forEach((a) => a(t)),
    follow: (targets, dt) => ctx.followers.forEach((f) => f.update(targets.get(f.board) ?? null, dt)),
    dispose: () => {
      group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !o.userData.kit) m.geometry.dispose(); });
      toDispose.forEach((d) => d.dispose());
    },
  };
}

/** Markierung unter dem Möbel beim Verschieben: grün = passt, rot = passt nicht */
export function footprintMarker(p: Placed, ok: boolean): THREE.Mesh {
  const def = FURNITURE_BY_ID.get(p.id);
  const r = def?.board ? laneOf(p) : footprint(p);
  const wall = def?.wall;
  const w = Math.max(0.3, r.x1 - r.x0), d = Math.max(0.3, r.z1 - r.z0);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color: ok ? "#3ee08a" : "#ff3b5c", transparent: true, opacity: 0.45, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set((r.x0 + r.x1) / 2, wall && !def?.board ? 0.02 : 0.03, (r.z0 + r.z1) / 2); m.renderOrder = 5;
  return m;
}
