// Brillen und Kopfbedeckungen für die Quaternius-Figur: einfache Low-Poly-Formen im gleichen Stil wie das Paket.
// Die Formen werden im Bindungsraum des Skeletts gebaut (Maße aus dem Kopf) und an den Kopfknochen gehängt.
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
function add(g: THREE.Group, track: Track, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
  const mesh = new THREE.Mesh(track(geo), m);
  mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz); mesh.castShadow = true; mesh.frustumCulled = false;
  g.add(mesh); return mesh;
}

export function buildQuatGlasses(h: QuatHead, id: string, track: Track) {
  if (!id || id === "none") return null;
  const g = holder(h);
  const fwd = Math.sign(h.eye.z - h.center.z) || 1;
  const dx = h.eyeHalf * 0.6, r = h.eyeHalf * 0.4, t = r * 0.13;
  const y = h.eye.y, z = h.eye.z + fwd * h.size.z * 0.07;
  const frame = id === "neon" ? mat(track, "#d63ce0", { emissive: "#d63ce0", emissiveIntensity: 1.4 })
    : id === "round" ? mat(track, "#b08a3c", { metalness: 0.6, roughness: 0.35 }) : mat(track, "#141418", { roughness: 0.4 });
  const templeLen = h.size.z * 0.55;
  if (id === "neon") {
    // durchgehender Visor
    const w = (dx + r) * 2.1, hh = r * 1.25;
    add(g, track, new THREE.BoxGeometry(w, hh, t * 1.2), mat(track, "#5fe3f0", { transparent: true, opacity: 0.75, emissive: "#2aa9b8", emissiveIntensity: 0.8 }), 0, y, z);
    add(g, track, new THREE.BoxGeometry(w * 1.02, t * 1.4, t * 2), frame, 0, y + hh / 2, z);
  } else {
    for (const s of [-1, 1]) {
      const cx = s * dx;
      if (id === "round") add(g, track, new THREE.TorusGeometry(r, t, 5, 14), frame, cx, y, z);
      else {
        const w = r * 2.2, hh = r * 1.6;
        add(g, track, new THREE.BoxGeometry(w, t * 1.3, t * 1.3), frame, cx, y + hh / 2, z);
        add(g, track, new THREE.BoxGeometry(w, t * 1.3, t * 1.3), frame, cx, y - hh / 2, z);
        add(g, track, new THREE.BoxGeometry(t * 1.3, hh, t * 1.3), frame, cx - w / 2, y, z);
        add(g, track, new THREE.BoxGeometry(t * 1.3, hh, t * 1.3), frame, cx + w / 2, y, z);
        if (id === "sun") add(g, track, new THREE.BoxGeometry(w, hh, t * 0.5), mat(track, "#101018", { roughness: 0.1, metalness: 0.5, transparent: true, opacity: 0.88 }), cx, y, z);
      }
      // Bügel nach hinten zum Ohr
      const ex = s * (dx + (id === "round" ? r : r * 1.1));
      add(g, track, new THREE.BoxGeometry(t, t, templeLen), frame, ex, y + r * 0.2, z - fwd * templeLen / 2);
    }
    // Steg
    add(g, track, new THREE.BoxGeometry(dx * 2 - (id === "round" ? r * 2 : r * 2.2), t, t), frame, 0, y + r * 0.25, z);
  }
  return g;
}

export function buildQuatHat(h: QuatHead, id: string, color: string, track: Track) {
  if (!["cap", "capback", "beanie", "headband"].includes(id)) return null;
  const g = holder(h);
  const fwd = Math.sign(h.eye.z - h.center.z) || 1;
  const m = mat(track, color, { roughness: 0.8, metalness: 0 });
  // Schädel: etwas über den Augen, Breite aus dem Kopf
  const rx = h.size.x * 0.6, rz = h.size.z * 0.6;
  // Unterkante etwas über den Augen, Kuppel reicht knapp über den Schädel
  const cx = h.center.x, cz = h.center.z + fwd * h.size.z * 0.02, base = h.eye.y + (h.top - h.eye.y) * 0.14, domeH = Math.max((h.top - base) * 1.1, h.size.x * 0.62);
  const dome = (k: number) => { const geo = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2); geo.scale(rx * k, domeH * k, rz * k); return geo; };
  if (id === "cap" || id === "capback") {
    // Kappe sitzt tiefer und flacher als die Mütze, der Schirm direkt über den Augenbrauen
    const cb = h.eye.y + (h.top - h.eye.y) * 0.38, capH = Math.max((h.top - cb) * 1.3, h.size.x * 0.42);
    const cap = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2); cap.scale(rx * 1.02, capH, rz * 1.02);
    add(g, track, cap, m, cx, cb, cz);
    const dir = id === "cap" ? fwd : -fwd;
    // Schirm: halbe Scheibe, die vorne an der Kuppel ansetzt und weit herausragt
    const brim = new THREE.CylinderGeometry(rx * 0.8, rx * 0.8, h.size.y * 0.05, 12, 1, false, -Math.PI / 2, Math.PI); brim.scale(1, 1, 0.85);
    const b = add(g, track, brim, mat(track, new THREE.Color(color).multiplyScalar(0.6), { roughness: 0.8 }), cx, cb + h.size.y * 0.04, cz + dir * rz * 0.85);
    b.rotation.order = "YXZ"; b.rotation.y = dir > 0 ? 0 : Math.PI; b.rotation.x = 0.04;
    add(g, track, new THREE.SphereGeometry(rx * 0.08, 6, 4), m, cx, cb + capH, cz);
  } else if (id === "beanie") {
    add(g, track, dome(1.07), m, cx, base, cz);
    const cuff = new THREE.CylinderGeometry(1, 1, h.size.y * 0.1, 14, 1, true); cuff.scale(rx * 1.1, 1, rz * 1.1);
    add(g, track, cuff, mat(track, new THREE.Color(color).multiplyScalar(0.75), { roughness: 0.9, side: THREE.DoubleSide }), cx, base + h.size.y * 0.02, cz);
    add(g, track, new THREE.IcosahedronGeometry(rx * 0.2, 0), mat(track, "#f2f2f5", { roughness: 0.95 }), cx, base + domeH * 1.05, cz);
  } else {
    const band = new THREE.CylinderGeometry(1, 1, h.size.y * 0.09, 16, 1, true); band.scale(rx * 1.02, 1, rz * 1.04);
    add(g, track, band, mat(track, color, { roughness: 0.85, side: THREE.DoubleSide }), cx, base + h.size.y * 0.02, cz);
  }
  return g;
}
