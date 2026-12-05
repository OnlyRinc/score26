// Boards, E-Dart-Automat und Dart-Möbel für den Dartraum. Alles selbst gebaut (keine fremden Modelle).
// Wie in items.ts: jedes Teil um seinen Mittelpunkt, Vorderseite nach +z. Wandteile: Rückseite bei z = 0.
import * as THREE from "three";
import { DEFAULT_LOOK, type DartSetup } from "@/lib/dartraum/catalog";
import { CYAN, GOLD, PINK, boardTexture, fonts, neonText, shade, signTexture } from "./textures";
import { boardRugTexture } from "./roomtex";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { buildDart } from "./character";
import type { Builder, Ctx } from "./items";

/** Bildschirm, auf den Room3D den Spielstand zeichnet */
export interface Screen { canvas: HTMLCanvasElement; tex: THREE.CanvasTexture }

const goldM = (h: Parameters<Builder>[0]) => h.M(GOLD, { metalness: 0.9, roughness: 0.25 });
const darts = (c: Ctx): DartSetup => c.info.darts ?? DEFAULT_LOOK.darts;
/** Länge vom Flight-Ende bis zur Spitze (die Spitze zeigt bei buildDart nach +y) */
const tipLen = (g: THREE.Object3D) => new THREE.Box3().setFromObject(g).max.y;
/** Ein Pfeil, dessen Spitze bei (x, y, z) sitzt und in Richtung (dx, dy, dz) zeigt */
const dartAt = (h: Parameters<Builder>[0], d: DartSetup, x: number, y: number, z: number, dx: number, dy: number, dz: number, scale = 1.3) => {
  const g = buildDart(d, scale), L = tipLen(g), dir = new THREE.Vector3(dx, dy, dz).normalize();
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  g.position.set(x, y, z).addScaledVector(dir, -L); h.add(g); return g;
};
/** Drei Sätze für Sammlungen: der eigene und zwei Varianten */
const dartSets = (d: DartSetup): DartSetup[] => [d, { ...d, finish: d.finish === "gold" ? "silver" : "gold", flightColor: "#1f8f9c", flightColor2: "#ffffff" }, { ...d, finish: "black", flightColor: "#b8282e", flightColor2: "#111111" }];
/** Pokal: Sockel, Fuß, Schale mit zwei Henkeln */
const trophy = (h: Parameters<Builder>[0], m: THREE.Material, x: number, y: number, z: number, s = 1) => {
  const base = h.M("#17141c", { roughness: 0.4 });
  h.box(0.09 * s, 0.03 * s, 0.09 * s, base, x, y, z, 0.004);
  h.box(0.065 * s, 0.025 * s, 0.065 * s, base, x, y + 0.03 * s, z, 0.004);
  const y0 = y + 0.055 * s;
  const pts = [[0.026, 0], [0.026, 0.006], [0.01, 0.014], [0.007, 0.05], [0.016, 0.058], [0.008, 0.064], [0.022, 0.072], [0.042, 0.095], [0.052, 0.13], [0.055, 0.16], [0.05, 0.16]].map(([r, yy]) => new THREE.Vector2(r * s, yy * s));
  const cupM = h.M("#fff"); cupM.copy(m as THREE.MeshStandardMaterial); cupM.side = THREE.DoubleSide;
  const o = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), cupM); o.position.set(x, y0, z); o.castShadow = true; h.add(o);
  for (const sx of [-1, 1]) {
    const hd = new THREE.Mesh(new THREE.TorusGeometry(0.022 * s, 0.004 * s, 6, 16, Math.PI), m);
    hd.rotation.z = -sx * Math.PI / 2; hd.position.set(x + sx * 0.048 * s, y0 + 0.12 * s, z); h.add(hd);
  }
};
const glass = (h: Parameters<Builder>[0]) => h.M("#cfe8f5", { transparent: true, opacity: 0.1, roughness: 0.05, metalness: 0.1, depthWrite: false });
function screen(c: Ctx, w = 512, hh = 300): Screen {
  const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = hh;
  const tex = c.keep(new THREE.CanvasTexture(canvas)); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  if (c.cur) c.screens.set(c.cur.uid, { canvas, tex });
  return { canvas, tex };
}

export const DART_ITEMS: Record<string, Builder> = {
  // ---------------- Boards ----------------
  /** Steeldart-Board mit Licht, Abwurflinie und Anzeigetafel (Board-Mitte bei x = 0, Bull auf 1,73 m) */
  board: (h, c, style) => {
    const bt = c.keep(boardTexture());
    bt.center.set(0.5, 0.5); bt.rotation = Math.PI / 2; // 20 oben
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.04, 64), [h.M("#1a1a1a", { roughness: 0.9 }), h.M("#fff", { map: bt, roughness: 0.85 }), h.M("#111")]);
    b.rotation.x = Math.PI / 2; b.position.set(0, 1.73, 0.04); b.castShadow = true; b.receiveShadow = true; h.add(b);
    const spot = new THREE.SpotLight(style >= 3 ? "#ffffff" : "#ffe6c0", 2.2, 8, 0.32, 0.6, 1.6);
    spot.position.set(0, 2.95, 1.6); spot.target.position.set(0, 1.73, 0.06); h.add(spot); h.add(spot.target);
    // Abwurflinie (2,37 m ab Board-Vorderseite)
    h.box(0.9, 0.035, 0.04, style >= 3 ? h.glow(CYAN, 2) : h.M(style >= 1 ? "#f4f4f6" : "#e8e2d0"), 0, 0, 2.37, 0.01);
    // Anzeigetafel über dem Board
    const sc = screen(c);
    h.box(0.91, 0.55, 0.04, h.M("#121016", { roughness: 0.5 }), 0, 2.8 - 0.275, 0.012, 0.01);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.504), new THREE.MeshBasicMaterial({ map: sc.tex, toneMapped: false })); c.keep(p.material as THREE.Material);
    p.position.set(0, 2.8, 0.035); h.add(p);
  },
  /** E-Dart-Automat wie in der Kneipe: Soft-Tip-Board, Bildschirm oben, Leuchtkanten, Münzschlitz */
  edart: (h, c) => {
    const body = h.M("#15131c", { roughness: 0.45, metalness: 0.2 });
    const D = 0.62, front = D / 2;
    // Sockel und Korpus (Mitte bei z = D/2, Rückseite an der Wand)
    h.box(0.9, 0.95, D, body, 0, 0, front, 0.03);
    h.box(0.9, 1.35, 0.3, body, 0, 0.95, 0.15, 0.03);
    h.box(0.9, 0.42, 0.42, body, 0, 2.15, 0.21, 0.04);
    // Board (Soft-Tip: Wabenmuster, kleinere Felder)
    const bt = c.keep(boardTexture()); bt.center.set(0.5, 0.5); bt.rotation = Math.PI / 2;
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.04, 64), [h.M("#222", { roughness: 0.8 }), h.M("#fff", { map: bt, roughness: 0.6, emissive: "#ffffff", emissiveMap: bt, emissiveIntensity: 0.15 }), h.M("#111")]);
    b.rotation.x = Math.PI / 2; b.position.set(0, 1.73, 0.4); h.add(b);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.025, 10, 48), h.glow(PINK, 2.5)); ring.position.set(0, 1.73, 0.4); h.add(ring);
    // Fangschale unten am Board
    h.box(0.8, 0.06, 0.18, h.M("#2a2733", { roughness: 0.4 }), 0, 1.3, 0.38, 0.02);
    // Leuchtkanten an den Seiten
    for (const sx of [-1, 1]) h.box(0.025, 1.3, 0.025, h.glow(CYAN, 2.5), sx * 0.44, 0.95, 0.31, 0.005);
    // Bildschirm mit Spielstand
    const sc = screen(c);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.36), new THREE.MeshBasicMaterial({ map: sc.tex, toneMapped: false })); c.keep(p.material as THREE.Material);
    p.position.set(0, 2.36, 0.425); h.add(p);
    // Bedienfeld mit Tasten
    h.box(0.8, 0.08, 0.2, h.M("#2a2733"), 0, 0.95, 0.52, 0.02);
    ["#ff3b5c", "#ffd23f", "#3ee08a", "#5fe3f0", "#d63ce0"].forEach((col, i) => h.cyl(0.025, 0.025, 0.02, h.glow(col, 1.5), -0.24 + i * 0.12, 1.04, 0.55, 12));
    // Abwurflinie 2,44 m vor dem Board
    h.box(0.9, 0.035, 0.04, h.glow(PINK, 1.6), 0, 0, 0.42 + 2.44, 0.01);
    const l = new THREE.PointLight(PINK, 0.8, 2.5, 1.6); l.position.set(0, 1.8, 0.9); h.add(l);
  },

  // ---------------- Dart-Ecke ----------------
  /** Standfuß mit rundem Holzhalter oben: neun Darts stecken mit der Spitze im Halter, Flights oben */
  dartstand: (h, c) => {
    const wood = h.M("#3a2416", { roughness: 0.5 }), steel = h.M("#1a1a1a", { metalness: 0.6, roughness: 0.3 });
    h.cyl(0.17, 0.19, 0.035, h.M("#111", { metalness: 0.4 }), 0, 0.018, 0, 28);
    h.cyl(0.02, 0.02, 0.86, steel, 0, 0.465, 0, 12);
    h.cyl(0.085, 0.085, 0.018, wood, 0, 0.55, 0, 24);
    // Halter oben: Holzscheibe mit Löchern
    h.cyl(0.105, 0.1, 0.07, wood, 0, 0.935, 0, 32);
    const top = 0.97, d = darts(c), hole = h.M("#0c0806");
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2, r = 0.068;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const ho = h.cyl(0.006, 0.006, 0.003, hole, x, top + 0.001, z, 10); ho.castShadow = false;
      // leicht nach außen gefächert, Spitze steckt 3 cm tief
      dartAt(h, d, x, top - 0.03, z, -Math.cos(a) * 0.2, -1, -Math.sin(a) * 0.2, 1.55);
    }
  },
  /** Couchtisch: Holzrahmen, darin ein echtes Board mit schwarzem Rand, oben eine Glasplatte */
  boardtable: (h, c) => {
    const wood = h.M("#3b2414", { roughness: 0.45 }), dark = h.M("#121014", { roughness: 0.8 });
    const H = 0.46, R = 0.56;
    // vier schräge Beine und eine Ablage unten
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2, leg = h.box(0.05, H - 0.06, 0.05, wood, Math.cos(a) * 0.38, 0, Math.sin(a) * 0.38, 0.01);
      leg.rotation.set(Math.sin(a) * 0.08, 0, -Math.cos(a) * 0.08);
    }
    h.cyl(0.38, 0.38, 0.025, wood, 0, 0.12, 0, 40);
    // Rahmen: Außenwand und oberer Ring
    const side = new THREE.Mesh(new THREE.CylinderGeometry(R, R - 0.01, 0.08, 64, 1, true), wood); side.position.y = H - 0.04; side.castShadow = true; h.add(side);
    const ringTop = new THREE.Mesh(new THREE.RingGeometry(0.5, R, 64), wood); ringTop.rotation.x = -Math.PI / 2; ringTop.position.y = H; h.add(ringTop);
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.03, 64, 1, true), h.M("#24160d", { side: THREE.BackSide })); inner.position.y = H - 0.015; h.add(inner);
    h.cyl(R, R, 0.02, dark, 0, H - 0.07, 0, 64);
    // schwarzer Auffangrand, darauf das Board (wie an der Wand, 20 oben)
    const back = new THREE.Mesh(new THREE.CircleGeometry(0.5, 64), dark); back.rotation.x = -Math.PI / 2; back.position.y = H - 0.03; h.add(back);
    const bt = c.keep(boardTexture()); bt.center.set(0.5, 0.5);
    const board = new THREE.Mesh(new THREE.CircleGeometry(0.36, 96), h.M("#fff", { map: bt, roughness: 0.85 })); board.rotation.x = -Math.PI / 2; board.position.y = H - 0.025; board.receiveShadow = true; h.add(board);
    // Glasplatte, liegt auf dem Rahmen
    const gl = h.cyl(0.555, 0.555, 0.012, h.M("#e8f4fa", { transparent: true, opacity: 0.07, roughness: 0.02, metalness: 0, depthWrite: false }), 0, H + 0.006, 0, 64); gl.castShadow = false;
    const edge = new THREE.Mesh(new THREE.TorusGeometry(0.555, 0.006, 6, 64), h.M("#bfe3ef", { transparent: true, opacity: 0.3, roughness: 0.1 })); edge.rotation.x = Math.PI / 2; edge.position.y = H + 0.006; h.add(edge);
    // zwei Gläser drauf
    h.cyl(0.035, 0.03, 0.12, h.M("#f6c44a", { transparent: true, opacity: 0.85, roughness: 0.1 }), 0.3, H + 0.072, 0.18, 12);
    h.cyl(0.035, 0.03, 0.12, h.M("#3a1d10", { transparent: true, opacity: 0.85, roughness: 0.1 }), -0.26, H + 0.072, -0.22, 12);
  },
  /** Glasschrank für Darts: unten Schubladen, oben drei beleuchtete Ebenen mit Darts im Ständer und offenen Dart-Koffern */
  vitrine: (h, c) => {
    const frame = h.M("#1b1820", { roughness: 0.35, metalness: 0.3 }), wood = h.M("#2a1a10", { roughness: 0.5 });
    const W = 1.05, D = 0.46, H = 1.85, B = 0.72;
    // Unterschrank mit zwei Schubladen
    h.box(W, B, D, wood, 0, 0, 0, 0.015);
    for (const y of [0.08, 0.4]) { h.box(W - 0.08, 0.26, 0.02, h.M("#3a2416", { roughness: 0.45 }), 0, y, D / 2, 0.01); h.box(0.16, 0.02, 0.025, goldM(h), 0, y + 0.13, D / 2 + 0.015, 0.005); }
    // Glasaufsatz
    h.box(W, 0.06, D, frame, 0, H - 0.06, 0, 0.01);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) h.box(0.035, H - B, 0.035, frame, sx * (W / 2 - 0.02), B, sz * (D / 2 - 0.02), 0.005);
    h.box(W - 0.02, H - B, 0.02, h.M("#121016", { roughness: 0.8 }), 0, B, -D / 2 + 0.012, 0);
    const d = darts(c), sets = dartSets(d);
    const levels = [B + 0.01, 1.1, 1.46];
    levels.forEach((y, row) => {
      if (row > 0) h.box(W - 0.06, 0.012, D - 0.06, glass(h), 0, y - 0.012, 0, 0.003);
      if (row === 0) {
        // zwei offene Dart-Koffer, schräg aufgestellt, je drei Darts im Schaumstoff
        for (const [i, x] of [-0.25, 0.25].entries()) {
          const g = new THREE.Group(); g.position.set(x, y, 0.02); g.rotation.x = -0.9; h.add(g);
          const k = (o: THREE.Mesh) => { o.castShadow = true; g.add(o); return o; };
          const shell = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.2, 0.035, 2, 0.008), h.M("#111114", { roughness: 0.5 })); shell.position.set(0, 0.1, 0); k(shell);
          const foam = new THREE.Mesh(new THREE.PlaneGeometry(0.31, 0.17), h.M("#3a3a42", { roughness: 1 })); foam.position.set(0, 0.1, 0.018); k(foam);
          for (let j = 0; j < 3; j++) {
            const s = sets[(i + 1) % sets.length];
            const dd = buildDart(s, 1.25), L = tipLen(dd);
            dd.rotation.z = -Math.PI / 2; dd.position.set(-L / 2, 0.05 + j * 0.05, 0.026); g.add(dd);
          }
          // Deckel steht hinten offen
          const lid = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.2, 0.025, 2, 0.008), h.M("#111114", { roughness: 0.5 })); lid.position.set(0, 0.3, -0.03); lid.rotation.x = -0.35; k(lid);
        }
      }
      if (row === 1) {
        // drei kleine Ständer, Darts mit der Spitze im Block
        sets.forEach((s, i) => {
          const x = -0.32 + i * 0.32;
          h.box(0.14, 0.05, 0.08, h.M("#e9ecf2", { transparent: true, opacity: 0.55, roughness: 0.05 }), x, y, 0, 0.008);
          for (let j = 0; j < 3; j++) dartAt(h, s, x + (j - 1) * 0.035, y + 0.035, 0, (j - 1) * 0.18, -1, 0, 1.2);
        });
      }
      if (row === 2) {
        // oben: Lieblings-Satz auf einem Podest, daneben zwei Satz-Boxen
        h.box(0.3, 0.06, 0.18, h.M("#15121a", { roughness: 0.4 }), 0, y, 0, 0.008);
        for (let j = 0; j < 3; j++) dartAt(h, d, (j - 1) * 0.06, y + 0.045, 0, (j - 1) * 0.25, -1, 0, 1.3);
        for (const sx of [-1, 1]) {
          h.box(0.16, 0.05, 0.1, h.M(sx < 0 ? "#1d2a44" : "#3a1a2a", { roughness: 0.6 }), sx * 0.36, y, 0, 0.006);
          h.box(0.16, 0.012, 0.1, goldM(h), sx * 0.36, y + 0.05, 0, 0.003);
        }
      }
    });
    // Glastür vorne und Glas an den Seiten
    h.box(W - 0.04, H - B - 0.06, 0.01, glass(h), 0, B, D / 2 - 0.01, 0);
    for (const sx of [-1, 1]) h.box(0.01, H - B - 0.06, D - 0.04, glass(h), sx * (W / 2 - 0.01), B, 0, 0);
    h.box(0.015, 0.14, 0.02, goldM(h), W / 2 - 0.08, 1.2, D / 2 + 0.005, 0.004);
    h.box(W - 0.1, 0.012, 0.015, h.glow("#fff3d8", 2.5), 0, H - 0.08, D / 2 - 0.05, 0.003);
    const l = new THREE.PointLight("#fff1d6", 0.6, 1.8, 1.8); l.position.set(0, H - 0.2, 0.1); h.add(l);
  },
  /** Pokal-Vitrine: Holzschrank, oben Glas mit Sockeln. Gewonnene Pokale stehen auf den Sockeln, Medaillen hängen hinten. */
  trophycase: (h, c) => {
    const frame = h.M("#5a3a22", { roughness: 0.45 }), velvet = h.M("#1c2442", { roughness: 1 });
    const W = 0.8, D = 0.5, H = 2.05, B = 0.6;
    // Unterschrank mit zwei Türen
    h.box(W, B, D, frame, 0, 0, 0, 0.015);
    for (const sx of [-1, 1]) { h.box(W / 2 - 0.04, B - 0.1, 0.02, h.M("#6b4528", { roughness: 0.45 }), sx * (W / 4), 0.05, D / 2, 0.01); h.cyl(0.012, 0.012, 0.03, goldM(h), sx * 0.04, B / 2, D / 2 + 0.02, 10).rotation.x = Math.PI / 2; }
    // Aufsatz: Rahmen, Rückwand Samt, Kopfteil mit Schild
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) h.box(0.035, H - B, 0.035, frame, sx * (W / 2 - 0.02), B, sz * (D / 2 - 0.02), 0.005);
    h.box(W - 0.02, H - B, 0.02, velvet, 0, B, -D / 2 + 0.012, 0);
    h.box(W + 0.04, 0.16, D + 0.02, frame, 0, H - 0.16, 0, 0.012);
    const f = fonts();
    const sign = c.keep(signTexture((ctx, w, hh) => { ctx.fillStyle = "#c9a24a"; ctx.fillRect(0, 0, w, hh); ctx.fillStyle = "#3a2410"; ctx.textAlign = "center"; ctx.font = `700 64px ${f.display}`; ctx.fillText("TROPHÄEN", w / 2, hh / 2 + 22); }, 512, 110));
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.1), h.M("#fff", { map: sign, metalness: 0.5, roughness: 0.35 })); sp.position.set(0, H - 0.08, D / 2 + 0.012); h.add(sp);
    const n = Math.max(0, Math.min(6, c.info.trophies ?? 0)), medals = Math.min(5, c.info.medals ?? 0);
    const gm = goldM(h), sm = h.M("#c9ccd4", { metalness: 0.9, roughness: 0.25 }), bm = h.M("#b8763a", { metalness: 0.85, roughness: 0.3 });
    const plinth = h.M("#e6e1d8", { roughness: 0.35 }), plate = h.M("#c9a24a", { metalness: 0.7, roughness: 0.3 });
    // zwei Glasböden mit je drei Sockeln (der große Pokal steht oben in der Mitte)
    const rows = [B + 0.01, 1.08];
    rows.forEach((y, row) => {
      if (row > 0) h.box(W - 0.05, 0.012, D - 0.05, glass(h), 0, y - 0.012, 0, 0.003);
      for (let i = 0; i < 3; i++) {
        const k = row * 3 + i, x = -0.24 + i * 0.24, ph = 0.05 + (i === 1 ? 0.04 : 0);
        h.box(0.16, ph, 0.16, plinth, x, y, 0.02, 0.006);
        h.box(0.09, 0.025, 0.004, plate, x, y + ph * 0.3, 0.102, 0.002);
        if (k < n) trophy(h, k === 0 ? gm : k % 3 === 2 ? bm : k % 2 ? sm : gm, x, y + ph, 0.02, (i === 1 ? 1.25 : 1.0) * (row === 0 ? 1.15 : 1));
      }
    });
    if (n === 0) {
      // noch kein Pokal: Kärtchen auf dem mittleren Sockel
      const t = c.keep(signTexture((ctx, w, hh) => { ctx.fillStyle = "#f4efe3"; ctx.fillRect(0, 0, w, hh); ctx.fillStyle = "#3a2410"; ctx.textAlign = "center"; ctx.font = `600 34px ${f.display}`; ctx.fillText("Platz für", w / 2, 62); ctx.fillText("deinen ersten", w / 2, 104); ctx.fillText("Pokal", w / 2, 146); }, 256, 180));
      const card = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.09), h.M("#fff", { map: t })); card.position.set(0, B + 0.01 + 0.09 + 0.045, 0.03); card.rotation.x = -0.25; h.add(card);
    }
    // Medaillen am Band an der Rückwand (oberes Fach)
    for (let i = 0; i < medals; i++) {
      const x = -0.26 + i * 0.13, y = 1.62;
      const band = h.M(i % 2 ? PINK : CYAN);
      for (const s of [-1, 1]) { const b = h.box(0.022, 0.16, 0.004, band, x + s * 0.016, y + 0.02, -D / 2 + 0.03, 0.002); b.rotation.z = s * 0.2; }
      const med = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.008, 24), i % 3 === 2 ? sm : gm); med.rotation.x = Math.PI / 2; med.position.set(x, y, -D / 2 + 0.035); h.add(med);
    }
    // Glas vorne und an den Seiten, Licht oben
    h.box(W - 0.04, H - B - 0.16, 0.01, glass(h), 0, B, D / 2 - 0.01, 0);
    for (const sx of [-1, 1]) h.box(0.01, H - B - 0.16, D - 0.04, glass(h), sx * (W / 2 - 0.01), B, 0, 0);
    h.box(W - 0.1, 0.012, 0.015, h.glow("#fff3d8", 2.5), 0, H - 0.18, D / 2 - 0.06, 0.003);
    const l = new THREE.PointLight("#fff1d6", 0.7, 2, 1.8); l.position.set(0, H - 0.3, 0.15); h.add(l);
  },
  /** Pokalregal mit Medaillen (früher fest an der Wand) */
  trophies: (h, c) => {
    const f = fonts();
    h.box(1.75, 0.04, 0.26, h.M("#5a3a22", { roughness: 0.6 }), 0, 1.75, 0.13, 0.01);
    const gm = goldM(h);
    const n = Math.min(5, c.info.trophies ?? 0);
    for (let i = 0; i < n; i++) trophy(h, gm, -0.675 + i * 0.33, 1.79, 0.13, 1.3);
    if (n === 0) h.plate(signTexture((ctx, w, hh) => { ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.font = `italic 44px ${f.display}`; ctx.textAlign = "center"; ctx.fillText("Platz für Pokale", w / 2, hh / 2 + 14); }, 512, 96), 1.5, 0.28, 0, 1.96, { transparent: true });
    const m = Math.min(14, c.info.medals ?? 0);
    for (let i = 0; i < m; i++) {
      const x = -0.775 + (i % 7) * 0.24, y = 1.45 - Math.floor(i / 7) * 0.28;
      h.box(0.03, 0.12, 0.01, h.M(i % 2 ? PINK : CYAN), x, y + 0.03, 0.005, 0.004);
      const med = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.012, 20), gm); med.rotation.x = Math.PI / 2; med.position.set(x, y, 0.02); h.add(med);
    }
  },
  /** Wandhalter: Holzbrett mit Sisal-Leiste, sechs Sätze Darts stecken mit der Spitze darin und schauen heraus */
  dartrack: (h, c) => {
    const wood = h.M("#4a2c18", { roughness: 0.5 });
    h.box(0.8, 0.34, 0.025, wood, 0, 1.3, 0.0125, 0.01);
    h.box(0.74, 0.11, 0.035, h.M("#b9a37a", { roughness: 1 }), 0, 1.41, 0.025 + 0.0175, 0.008);
    for (const y of [1.33, 1.6]) h.box(0.74, 0.012, 0.012, goldM(h), 0, y, 0.03, 0.003);
    const sets = dartSets(darts(c));
    for (let i = 0; i < 6; i++) for (let k = 0; k < 3; k++) {
      const x = -0.3 + i * 0.12 + (k - 1) * 0.026, y = 1.465 + (k === 1 ? 0.015 : -0.005);
      // Spitze 1,5 cm in der Leiste, Pfeil schaut schräg nach oben heraus
      dartAt(h, sets[i % sets.length], x, y, 0.06 - 0.015, (k - 1) * 0.08, -0.3, -1, 1.15);
    }
  },
  checkoutchart: (h) => {
    const f = fonts();
    const rows = [["170", "T20 T20 Bull"], ["167", "T20 T19 Bull"], ["164", "T20 T18 Bull"], ["161", "T20 T17 Bull"], ["160", "T20 T20 D20"], ["141", "T20 T19 D12"],
      ["121", "T20 T11 D14"], ["100", "T20 D20"], ["81", "T19 D12"], ["64", "T16 D8"], ["40", "D20"], ["32", "D16"]];
    const t = signTexture((ctx, w, hh) => {
      ctx.fillStyle = "#f4efe3"; ctx.fillRect(0, 0, w, hh); ctx.fillStyle = "#b8282e"; ctx.fillRect(0, 0, w, 80);
      ctx.fillStyle = "#fff"; ctx.font = `700 50px ${f.display}`; ctx.textAlign = "center"; ctx.fillText("CHECKOUTS", w / 2, 58);
      ctx.font = `600 34px ${f.display}`;
      rows.forEach(([a, b], i) => { const y = 130 + i * 50; ctx.fillStyle = i % 2 ? "#e6dfcf" : "#f4efe3"; ctx.fillRect(16, y - 34, w - 32, 48); ctx.fillStyle = "#b8282e"; ctx.textAlign = "left"; ctx.fillText(a, 34, y); ctx.fillStyle = "#1a1a1a"; ctx.textAlign = "right"; ctx.fillText(b, w - 34, y); });
    }, 480, 740);
    h.box(0.66, 1.0, 0.02, h.M("#111"), 0, 1.05, 0.01, 0.005);
    h.plate(t, 0.62, 0.95, 0, 1.55).position.z = 0.025;
  },
  jerseyframe: (h, c) => {
    const j = c.info.jersey, f = fonts(), name = c.info.name.toUpperCase().slice(0, 12);
    const t = signTexture((ctx, w, hh) => {
      ctx.fillStyle = "#1b1820"; ctx.fillRect(0, 0, w, hh);
      const p = j?.primary ?? "#0e0e12", s = j?.secondary ?? PINK, a = j?.accent ?? CYAN;
      ctx.save(); ctx.translate(w / 2, 60);
      ctx.beginPath(); ctx.moveTo(-70, 0); ctx.lineTo(-170, 60); ctx.lineTo(-130, 150); ctx.lineTo(-95, 130); ctx.lineTo(-95, 400); ctx.lineTo(95, 400); ctx.lineTo(95, 130); ctx.lineTo(130, 150); ctx.lineTo(170, 60); ctx.lineTo(70, 0); ctx.quadraticCurveTo(0, 40, -70, 0); ctx.closePath();
      ctx.fillStyle = p; ctx.fill(); ctx.clip();
      ctx.fillStyle = s; ctx.fillRect(-200, 250, 400, 40); ctx.fillStyle = a; ctx.fillRect(-200, 296, 400, 10);
      ctx.restore();
      ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.font = `700 46px ${f.display}`; ctx.fillText(name, w / 2, 190);
      ctx.font = `700 120px ${f.display}`; ctx.fillStyle = a; ctx.fillText("26", w / 2, 300);
    }, 400, 500);
    h.box(0.8, 0.96, 0.05, h.M("#c9a24a", { metalness: 0.6, roughness: 0.35 }), 0, 1.12, 0.025, 0.01);
    h.plate(t, 0.7, 0.86, 0, 1.6).position.z = 0.052;
    h.box(0.74, 0.9, 0.01, glassMat(h), 0, 1.15, 0.06, 0);
  },

  // ---------------- Lounge, Bar, Wand ----------------
  rug_board: (h, c) => {
    const t = c.keep(boardRugTexture());
    const m = new THREE.Mesh(new THREE.CircleGeometry(1.0, 64), h.M("#fff", { map: t, roughness: 1 }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.012; m.receiveShadow = true; h.add(m);
  },
  barrel: (h) => {
    const wood = h.M("#7a4a26", { roughness: 0.75 }), steel = h.M("#3a3a40", { metalness: 0.7, roughness: 0.4 });
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push(new THREE.Vector2(0.3 + Math.sin(t * Math.PI) * 0.07, t * 1.0)); }
    const b = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), wood); b.castShadow = true; b.receiveShadow = true; h.add(b);
    for (const y of [0.12, 0.35, 0.65, 0.88]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.3 + Math.sin(y * Math.PI) * 0.07 + 0.005, 0.012, 6, 32), steel); r.rotation.x = Math.PI / 2; r.position.y = y; h.add(r); }
    h.cyl(0.3, 0.3, 0.03, h.M("#5a3418"), 0, 1.0, 0, 24);
    h.cyl(0.035, 0.03, 0.14, h.M("#f6c44a", { transparent: true, opacity: 0.85, roughness: 0.1 }), 0.12, 1.08, 0.05, 12);
    h.cyl(0.035, 0.03, 0.14, h.M("#f6c44a", { transparent: true, opacity: 0.85, roughness: 0.1 }), -0.1, 1.08, -0.08, 12);
  },
  jukebox: (h, c) => {
    const body = h.M("#5a1f2b", { roughness: 0.35, metalness: 0.2 });
    h.box(0.85, 1.15, 0.55, body, 0, 0, 0, 0.04);
    const arch = new THREE.Mesh(new THREE.CylinderGeometry(0.425, 0.425, 0.55, 32, 1, false, -Math.PI / 2, Math.PI), body);
    arch.rotation.z = Math.PI / 2; arch.rotation.y = Math.PI / 2; arch.position.set(0, 1.15, 0); arch.castShadow = true; h.add(arch);
    const tube = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.03, 10, 40, Math.PI), h.glow(PINK, 3)); tube.position.set(0, 1.15, 0.28); h.add(tube);
    const tube2 = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.02, 10, 40, Math.PI), h.glow(CYAN, 3)); tube2.position.set(0, 1.15, 0.28); h.add(tube2);
    for (const sx of [-1, 1]) h.box(0.04, 1.0, 0.04, h.glow(sx < 0 ? PINK : CYAN, 2.5), sx * 0.38, 0.12, 0.27, 0.01);
    const f = fonts();
    const t = signTexture((ctx, w, hh) => { ctx.fillStyle = "#1a0f18"; ctx.fillRect(0, 0, w, hh); ctx.fillStyle = "#ffd23f"; ctx.font = `700 54px ${f.display}`; ctx.textAlign = "center"; ctx.fillText("WALK-ON", w / 2, 70); ctx.fillStyle = "#fff"; ctx.font = `500 30px ${f.display}`; ["1  Chase the Sun", "2  Jump Around", "3  Club26 Anthem", "4  Eye of the Tiger"].forEach((s, i) => ctx.fillText(s, w / 2, 130 + i * 44)); }, 360, 320);
    const p = h.plate(t, 0.6, 0.53, 0, 0.75, { emissive: "#ffffff", emissiveMap: t, emissiveIntensity: 0.6 }); p.position.z = 0.28;
    const mats = [tube.material, tube2.material] as THREE.MeshStandardMaterial[];
    c.anims.push((tt) => { mats[0].emissiveIntensity = 2.4 + Math.sin(tt * 3) * 0.8; mats[1].emissiveIntensity = 2.4 + Math.cos(tt * 3) * 0.8; });
    const l = new THREE.PointLight(PINK, 0.9, 2.5, 1.6); l.position.set(0, 1.2, 0.6); h.add(l);
  },
  neon180: (h, c) => {
    const t = neonText("180", PINK, CYAN, 1, 768, 320);
    const p = h.plate(t, 1.2, 0.5, 0, 2.3, { transparent: true, emissive: "#ffffff", emissiveMap: t, emissiveIntensity: 1.6 });
    c.anims.push((tt) => { (p.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.5 + Math.sin(tt * 2.3) * 0.1; });
    const l = new THREE.PointLight(CYAN, 1.2, 3, 1.5); l.position.set(0, 2.3, 0.5); h.add(l);
  },
  clock: (h, c) => {
    const f = fonts();
    const t = signTexture((ctx, w) => {
      const r = w / 2; ctx.fillStyle = "#f4efe3"; ctx.beginPath(); ctx.arc(r, r, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#1a1a1a"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = `600 34px ${f.display}`;
      [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5].forEach((n, i) => { if (i % 5) return; const a = (i / 20) * Math.PI * 2; ctx.fillText(String(n), r + Math.sin(a) * (r - 30), r - Math.cos(a) * (r - 30)); });
    }, 256, 256);
    const face = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 40), [h.M("#111"), h.M("#fff", { map: t }), h.M("#111")]);
    c.keep(t); face.rotation.x = Math.PI / 2; face.position.set(0, 2.3, 0.03); h.add(face);
    const hand = (len: number, wdt: number) => { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(wdt, len, 0.005), h.M("#b8282e")); m.position.y = len / 2; g.add(m); g.position.set(0, 2.3, 0.055); h.add(g); return g; };
    const hh = hand(0.12, 0.016), mm = hand(0.17, 0.01);
    c.anims.push(() => { const d = new Date(); const mi = d.getMinutes() + d.getSeconds() / 60; mm.rotation.z = -(mi / 60) * Math.PI * 2; hh.rotation.z = -(((d.getHours() % 12) + mi / 60) / 12) * Math.PI * 2; });
  },
  window_big: (h) => windowBuilder(h, 1.2, 1.3, 1.7, 2),
  window_wide: (h) => windowBuilder(h, 2.6, 1.55, 1.55, 4),
};

function glassMat(h: Parameters<Builder>[0]) { return glass(h); }

/** Fenster mit Rahmen, Sprossen und Blick nach draußen (Himmel, Bäume) */
function windowBuilder(h: Parameters<Builder>[0], w: number, hh: number, y: number, panes: number) {
  const t = signTexture((ctx, cw, ch) => {
    const g = ctx.createLinearGradient(0, 0, 0, ch); g.addColorStop(0, "#8fc4ea"); g.addColorStop(0.65, "#cfe6f4"); g.addColorStop(1, "#cfe6f4"); ctx.fillStyle = g; ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = "rgba(255,255,255,.8)"; for (let i = 0; i < 4; i++) { const x = (i * 173) % cw, yy = 30 + (i * 41) % 60; ctx.beginPath(); ctx.ellipse(x, yy, 50, 16, 0, 0, Math.PI * 2); ctx.fill(); }
    for (let i = 0; i < 14; i++) { const x = (i / 14) * cw + ((i * 37) % 20); ctx.fillStyle = shade("#3f7d3a", ((i * 13) % 10) / 40 - 0.1); ctx.beginPath(); ctx.ellipse(x, ch * 0.78, 40 + (i % 3) * 12, 60 + (i % 4) * 14, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = "#5c7d4a"; ctx.fillRect(0, ch * 0.9, cw, ch * 0.1);
  }, 512, 384);
  const frame = h.M("#f2efe8", { roughness: 0.5 });
  h.box(w + 0.12, hh + 0.12, 0.06, frame, 0, y - hh / 2 - 0.06, 0.03, 0.01);
  h.plate(t, w, hh, 0, y, { emissive: "#ffffff", emissiveMap: t, emissiveIntensity: 0.35 }).position.z = 0.065;
  for (let i = 1; i < panes; i++) h.box(0.04, hh, 0.03, frame, -w / 2 + (w * i) / panes, y - hh / 2, 0.075, 0.005);
  h.box(w, 0.04, 0.03, frame, 0, y - 0.02, 0.075, 0.005);
  h.box(w + 0.2, 0.05, 0.2, frame, 0, y - hh / 2 - 0.1, 0.1, 0.01);
  const l = new THREE.PointLight("#eaf4ff", 0.45, 3.5, 1.5); l.position.set(0, y, 0.8); h.add(l);
}
