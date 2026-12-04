// Boards, E-Dart-Automat und Dart-Möbel für den Dartraum. Alles selbst gebaut (keine fremden Modelle).
// Wie in items.ts: jedes Teil um seinen Mittelpunkt, Vorderseite nach +z. Wandteile: Rückseite bei z = 0.
import * as THREE from "three";
import { DEFAULT_LOOK, type DartSetup } from "@/lib/dartraum/catalog";
import { CYAN, GOLD, PINK, boardTexture, fonts, neonText, shade, signTexture } from "./textures";
import { boardRugTexture } from "./roomtex";
import { buildDart } from "./character";
import type { Builder, Ctx } from "./items";

/** Bildschirm, auf den Room3D den Spielstand zeichnet */
export interface Screen { canvas: HTMLCanvasElement; tex: THREE.CanvasTexture }

const goldM = (h: Parameters<Builder>[0]) => h.M(GOLD, { metalness: 0.9, roughness: 0.25 });
const cup = (h: Parameters<Builder>[0], m: THREE.Material, x: number, y: number, z: number, s = 1) => {
  const pts = [[0, 0], [0.06, 0], [0.06, 0.02], [0.02, 0.04], [0.015, 0.12], [0.07, 0.17], [0.08, 0.26], [0.0, 0.25]].map(([r, yy]) => new THREE.Vector2(r * s, yy * s));
  const o = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), m); o.position.set(x, y, z); o.castShadow = true; h.add(o); return o;
};
const darts = (c: Ctx): DartSetup => c.info.darts ?? DEFAULT_LOOK.darts;
/** Ein Pfeil, Spitze nach unten (tipDown) oder oben */
const dart = (h: Parameters<Builder>[0], d: DartSetup, x: number, y: number, z: number, tipDown = true, scale = 1.3) => {
  const g = buildDart(d, scale); if (tipDown) g.rotation.x = Math.PI; g.position.set(x, y, z); h.add(g); return g;
};
const glass = (h: Parameters<Builder>[0]) => h.M("#cfe8f5", { transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.1, depthWrite: false });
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
  dartstand: (h, c) => {
    const wood = h.M("#3a2416", { roughness: 0.5 });
    h.cyl(0.2, 0.22, 0.04, h.M("#111", { metalness: 0.4 }), 0, 0.02, 0, 24);
    h.cyl(0.04, 0.04, 0.95, h.M("#1a1a1a", { metalness: 0.6, roughness: 0.3 }), 0, 0.5, 0, 12);
    h.cyl(0.17, 0.15, 0.08, wood, 0, 1.0, 0, 24);
    const d = darts(c);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2, r = 0.1;
      const g = dart(h, d, Math.cos(a) * r, 1.04, Math.sin(a) * r, false, 1.25); g.rotation.z = Math.cos(a) * 0.12; g.rotation.x = -Math.sin(a) * 0.12;
    }
  },
  boardtable: (h, c) => {
    const wood = h.M("#2b1a10", { roughness: 0.45 });
    h.cyl(0.32, 0.36, 0.04, wood, 0, 0.02, 0, 32);
    h.cyl(0.07, 0.07, 0.36, wood, 0, 0.22, 0, 16);
    // Board flach unter Glas
    const bt = c.keep(boardTexture()); bt.center.set(0.5, 0.5); bt.rotation = Math.PI / 2;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.03, 64), [h.M("#111"), h.M("#fff", { map: bt, roughness: 0.8 }), h.M("#111")]);
    top.position.set(0, 0.42, 0); top.castShadow = true; top.receiveShadow = true; h.add(top);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.53, 0.035, 10, 64), wood); rim.rotation.x = Math.PI / 2; rim.position.set(0, 0.44, 0); rim.castShadow = true; h.add(rim);
    h.cyl(0.56, 0.56, 0.015, glassMat(h), 0, 0.47, 0, 64);
    // zwei Gläser drauf
    h.cyl(0.035, 0.03, 0.12, h.M("#f6c44a", { transparent: true, opacity: 0.85, roughness: 0.1 }), 0.25, 0.54, 0.12, 12);
    h.cyl(0.035, 0.03, 0.12, h.M("#3a1d10", { transparent: true, opacity: 0.85, roughness: 0.1 }), -0.2, 0.54, -0.18, 12);
  },
  vitrine: (h, c) => {
    const frame = h.M("#1b1820", { roughness: 0.35, metalness: 0.3 });
    const W = 1.05, D = 0.46, H = 1.85;
    h.box(W, 0.12, D, frame, 0, 0, 0, 0.01); h.box(W, 0.06, D, frame, 0, H - 0.06, 0, 0.01);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) h.box(0.04, H, 0.04, frame, sx * (W / 2 - 0.02), 0, sz * (D / 2 - 0.02), 0.005);
    h.box(W, H, 0.02, h.M("#2a2533"), 0, 0, -D / 2 + 0.01, 0);
    const shelfM = glassMat(h);
    const d = darts(c);
    [0.55, 1.0, 1.42].forEach((y, row) => {
      h.box(W - 0.06, 0.015, D - 0.06, shelfM, 0, y, 0, 0.003);
      if (row === 0) for (let i = 0; i < 3; i++) { const g = dart(h, d, -0.3 + i * 0.3, y + 0.03, 0, false, 1.4); g.rotation.z = Math.PI / 2; g.position.x -= 0.1; }
      if (row === 1) ["#d63ce0", "#5fe3f0", "#ffd23f", "#ff3b5c", "#3ee08a"].forEach((col, i) => {
        const f = new THREE.Mesh(new THREE.CircleGeometry(0.06, 4), h.M(col, { side: THREE.DoubleSide })); f.scale.set(0.8, 1.3, 1); f.position.set(-0.36 + i * 0.18, y + 0.1, -0.05); h.add(f);
      });
      if (row === 2) { cup(h, goldM(h), -0.25, y + 0.01, 0, 0.9); cup(h, h.M("#c9ccd4", { metalness: 0.9, roughness: 0.25 }), 0.15, y + 0.01, 0, 0.75); }
    });
    // Glas vorne und an den Seiten
    h.box(W - 0.04, H - 0.18, 0.01, glassMat(h), 0, 0.12, D / 2 - 0.01, 0);
    for (const sx of [-1, 1]) h.box(0.01, H - 0.18, D - 0.04, glassMat(h), sx * (W / 2 - 0.01), 0.12, 0, 0);
    h.box(W - 0.1, 0.015, 0.015, h.glow("#fff3d8", 2.5), 0, H - 0.09, D / 2 - 0.06, 0.003);
    const l = new THREE.PointLight("#fff1d6", 0.6, 1.8, 1.8); l.position.set(0, H - 0.2, 0.1); h.add(l);
  },
  trophycase: (h, c) => {
    const frame = h.M("#5a3a22", { roughness: 0.45 });
    const W = 0.75, D = 0.5, H = 2.0;
    h.box(W, 0.14, D, frame, 0, 0, 0, 0.01); h.box(W, 0.08, D, frame, 0, H - 0.08, 0, 0.01);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) h.box(0.035, H, 0.035, frame, sx * (W / 2 - 0.02), 0, sz * (D / 2 - 0.02), 0.005);
    h.box(W, H, 0.02, h.M("#20141a"), 0, 0, -D / 2 + 0.01, 0);
    const n = Math.max(0, Math.min(9, c.info.trophies ?? 0)), medals = Math.min(6, c.info.medals ?? 0);
    const gm = goldM(h), sm = h.M("#c9ccd4", { metalness: 0.9, roughness: 0.25 });
    [0.5, 0.95, 1.4].forEach((y, row) => {
      h.box(W - 0.05, 0.015, D - 0.05, glassMat(h), 0, y, 0, 0.003);
      for (let i = 0; i < 3; i++) {
        const k = row * 3 + i;
        if (k < n) cup(h, k % 3 === 2 ? sm : gm, -0.2 + i * 0.2, y + 0.015, 0, row === 2 ? 1.15 : 0.95);
      }
    });
    // Medaillen hängen an der Rückwand
    for (let i = 0; i < medals; i++) {
      const med = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.01, 20), gm); med.rotation.x = Math.PI / 2; med.position.set(-0.25 + i * 0.1, 1.85, -D / 2 + 0.03); h.add(med);
    }
    if (n === 0) {
      const f = fonts();
      const t = c.keep(signTexture((ctx, w, hh) => { ctx.fillStyle = "rgba(255,255,255,.6)"; ctx.textAlign = "center"; ctx.font = `italic 40px ${f.display}`; ctx.fillText("Platz für", w / 2, hh / 2 - 6); ctx.fillText("Pokale", w / 2, hh / 2 + 40); }, 256, 160));
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.31), h.M("#fff", { map: t, transparent: true })); p.position.set(0, 1.15, -D / 2 + 0.03); h.add(p);
    }
    h.box(W - 0.04, H - 0.22, 0.01, glassMat(h), 0, 0.14, D / 2 - 0.01, 0);
    for (const sx of [-1, 1]) h.box(0.01, H - 0.22, D - 0.04, glassMat(h), sx * (W / 2 - 0.01), 0.14, 0, 0);
    const l = new THREE.PointLight("#fff1d6", 0.7, 2, 1.8); l.position.set(0, H - 0.25, 0.1); h.add(l);
  },
  /** Pokalregal mit Medaillen (früher fest an der Wand) */
  trophies: (h, c) => {
    const f = fonts();
    h.box(1.75, 0.04, 0.26, h.M("#5a3a22", { roughness: 0.6 }), 0, 1.75, 0.13, 0.01);
    const gm = goldM(h);
    const n = Math.min(5, c.info.trophies ?? 0);
    for (let i = 0; i < n; i++) cup(h, gm, -0.675 + i * 0.33, 1.79, 0.13);
    if (n === 0) h.plate(signTexture((ctx, w, hh) => { ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.font = `italic 44px ${f.display}`; ctx.textAlign = "center"; ctx.fillText("Platz für Pokale", w / 2, hh / 2 + 14); }, 512, 96), 1.5, 0.28, 0, 1.96, { transparent: true });
    const m = Math.min(14, c.info.medals ?? 0);
    for (let i = 0; i < m; i++) {
      const x = -0.775 + (i % 7) * 0.24, y = 1.45 - Math.floor(i / 7) * 0.28;
      h.box(0.03, 0.12, 0.01, h.M(i % 2 ? PINK : CYAN), x, y + 0.03, 0.005, 0.004);
      const med = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.012, 20), gm); med.rotation.x = Math.PI / 2; med.position.set(x, y, 0.02); h.add(med);
    }
  },
  dartrack: (h, c) => {
    const wood = h.M("#4a2c18", { roughness: 0.5 });
    h.box(0.8, 0.3, 0.02, wood, 0, 1.35, 0.01, 0.01);
    h.box(0.76, 0.04, 0.1, h.M("#2b1a10"), 0, 1.42, 0.06, 0.01);
    const d = darts(c);
    for (let i = 0; i < 6; i++) for (let k = 0; k < 3; k++) dart(h, d, -0.3 + i * 0.12 + (k - 1) * 0.022, 1.47, 0.06 + (k - 1) * 0.012, true, 1.15);
  },
  flightframe: (h) => {
    const cols = ["#d63ce0", "#5fe3f0", "#ffd23f", "#ff3b5c", "#3ee08a", "#ff8a3d", "#8a7bff", "#ffffff", "#1f8f9c", "#e8c25a", "#b8282e", "#2a8a4a"];
    const t = signTexture((ctx, w, hh) => {
      ctx.fillStyle = "#14121a"; ctx.fillRect(0, 0, w, hh);
      cols.forEach((col, i) => {
        const x = 70 + (i % 4) * 124, y = 90 + Math.floor(i / 4) * 120;
        ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4);
        ctx.fillStyle = col;
        // Standard-Flight: vier Flügel, die nach hinten spitz zulaufen
        for (let k = 0; k < 4; k++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(10, -8); ctx.quadraticCurveTo(46, -44, 50, -50); ctx.quadraticCurveTo(44, -46, 8, -10); ctx.closePath(); ctx.fill(); }
        ctx.restore();
      });
    }, 512, 360);
    h.box(0.9, 0.64, 0.04, h.M("#0b0b0e", { roughness: 0.4 }), 0, 1.28, 0.02, 0.01);
    h.plate(t, 0.82, 0.56, 0, 1.6).position.z = 0.045;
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
