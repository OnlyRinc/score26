// Zusätzliche Texturen für frei gestaltbare Räume (Teppich, Schachbrett, Putz). Alles selbst gezeichnet.
import * as THREE from "three";
import { shade, tex } from "./textures";

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return [c, c.getContext("2d")!] as const;
}
function noise(ctx: CanvasRenderingContext2D, w: number, h: number, n: number, alpha: number, size = 2) {
  ctx.globalAlpha = alpha;
  for (let k = 0; k < n; k++) { ctx.fillStyle = Math.random() < 0.5 ? "#000" : "#fff"; ctx.fillRect(Math.random() * w, Math.random() * h, size, size); }
  ctx.globalAlpha = 1;
}

/** Teppichboden: feine Fasern */
export function carpetTexture(base: string) {
  const [c, ctx] = canvas(256, 256);
  ctx.fillStyle = base; ctx.fillRect(0, 0, 256, 256);
  noise(ctx, 256, 256, 26000, 0.07, 1.5);
  return tex(c, [6, 6]);
}
/** Schachbrett-Fliesen */
export function checkerTexture(a: string, b: string) {
  const [c, ctx] = canvas(256, 256);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { ctx.fillStyle = (x + y) % 2 ? b : a; ctx.fillRect(x * 64, y * 64, 64, 64); }
  ctx.strokeStyle = "rgba(0,0,0,.25)"; ctx.lineWidth = 2;
  for (let i = 0; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(i * 64, 0); ctx.lineTo(i * 64, 256); ctx.moveTo(0, i * 64); ctx.lineTo(256, i * 64); ctx.stroke(); }
  noise(ctx, 256, 256, 2000, 0.04);
  return tex(c, [4, 4]);
}
/** Verputzte Wand */
export function plasterTexture(base: string) {
  const [c, ctx] = canvas(256, 256);
  ctx.fillStyle = base; ctx.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 40; k++) { ctx.globalAlpha = 0.04; ctx.fillStyle = shade(base, Math.random() < 0.5 ? -0.15 : 0.12); ctx.beginPath(); ctx.arc(Math.random() * 256, Math.random() * 256, 10 + Math.random() * 30, 0, Math.PI * 2); ctx.fill(); }
  noise(ctx, 256, 256, 5000, 0.04);
  return tex(c, [4, 2]);
}
/** Sichtbeton mit Schalungslöchern */
export function concreteWallTexture(base: string) {
  const [c, ctx] = canvas(512, 256);
  ctx.fillStyle = base; ctx.fillRect(0, 0, 512, 256);
  for (let k = 0; k < 50; k++) { ctx.globalAlpha = 0.05; ctx.fillStyle = shade(base, Math.random() < 0.5 ? -0.2 : 0.15); ctx.beginPath(); ctx.arc(Math.random() * 512, Math.random() * 256, 15 + Math.random() * 40, 0, Math.PI * 2); ctx.fill(); }
  ctx.globalAlpha = 1; noise(ctx, 512, 256, 9000, 0.06);
  ctx.strokeStyle = shade(base, -0.25); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(256, 0); ctx.lineTo(256, 256); ctx.moveTo(0, 128); ctx.lineTo(512, 128); ctx.stroke();
  ctx.fillStyle = shade(base, -0.4);
  for (const [x, y] of [[64, 64], [192, 64], [320, 64], [448, 64], [64, 192], [192, 192], [320, 192], [448, 192]]) { ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill(); }
  return tex(c, [2, 1.5]);
}
/** Runder Dartboard-Teppich (mit Transparenz außen) */
export function boardRugTexture() {
  const S = 512, [c, ctx] = canvas(S, S), R = S / 2;
  ctx.translate(R, R);
  const ring = (r: number, col: string) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); };
  ring(R, "#141414");
  for (let i = 0; i < 20; i++) {
    const a0 = ((i * 18 - 9 - 90) * Math.PI) / 180, a1 = a0 + (18 * Math.PI) / 180;
    const seg = (r0: number, r1: number, col: string) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, r1, a0, a1); ctx.arc(0, 0, r0, a1, a0, true); ctx.closePath(); ctx.fill(); };
    seg(30, 220, i % 2 ? "#e9dfc6" : "#1b1b1b");
    seg(200, 220, i % 2 ? "#2a8a4a" : "#b8282e");
    seg(120, 138, i % 2 ? "#2a8a4a" : "#b8282e");
  }
  ring(30, "#2a8a4a"); ring(13, "#b8282e");
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  noise(ctx, S, S, 8000, 0.05);
  const t = tex(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
