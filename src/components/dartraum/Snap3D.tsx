"use client";
// Kleine Vorschaubilder der 3D-Figur (Kopf, Oberkörper, ganze Figur) für die Garderobe.
// Ein gemeinsamer unsichtbarer Renderer macht die Bilder nacheinander; fertige Bilder werden gemerkt.
import { useEffect, useState } from "react";
import * as THREE from "three";
import type { Look } from "@/lib/dartraum/catalog";
import { buildPlayer, loadPlayerAssets } from "./three/figur";

export type SnapView = "head" | "torso" | "body" | "back";

let R: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera } | null = null;
const cache = new Map<string, string>();
let queue: Promise<unknown> = Promise.resolve();
const SIZE = 256;

function setup() {
  if (R) return R;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(SIZE, SIZE, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15; renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight("#fff4ea", "#3a2440", 1.7));
  const key = new THREE.DirectionalLight("#ffffff", 2.3); key.position.set(2, 3, 4); scene.add(key);
  const rim = new THREE.PointLight("#d63ce0", 4, 6, 1.5); rim.position.set(-1.5, 2, -1.5); scene.add(rim);
  const camera = new THREE.PerspectiveCamera(24, 1, 0.05, 30);
  R = { renderer, scene, camera };
  return R;
}

async function render(look: Look, view: SnapView, name: string): Promise<string> {
  const key = JSON.stringify([look, view, name]);
  const hit = cache.get(key); if (hit) return hit;
  const assets = await loadPlayerAssets(look);
  const { renderer, scene, camera } = setup();
  const ch = buildPlayer(assets, look, name);
  ch.root.rotation.y = view === "back" ? Math.PI + 0.25 : 0.3;
  scene.add(ch.root);
  ch.update("stand", 0, 0, false, 0.016);
  ch.root.updateMatrixWorld(true);
  // Kopfknochen sitzt am Halsansatz: Gesichtsmitte liegt etwas darüber
  let hb: THREE.Object3D | null = null; ch.root.traverse((o) => { if (!hb && (o as THREE.Bone).isBone && /(^|:)Head$/.test(o.name)) hb = o; });
  const head = hb ? (hb as THREE.Object3D).getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.11, 0)) : ch.headWorld(new THREE.Vector3());
  if (view === "head") { camera.position.set(head.x + 0.2, head.y + 0.06, head.z + 1.0); camera.lookAt(head.x, head.y, head.z); }
  else if (view === "torso") { camera.position.set(0.25, head.y - 0.35, 2.3); camera.lookAt(0, head.y - 0.42, 0); }
  else { camera.position.set(0, head.y * 0.55 + 0.1, view === "back" ? 4.6 : 4.6); camera.lookAt(0, head.y * 0.52, 0); }
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL("image/png");
  ch.root.removeFromParent(); ch.dispose();
  cache.set(key, url);
  return url;
}

/** Bild anfordern; die Aufträge laufen nacheinander, damit das Gerät nicht hängt */
export function snap(look: Look, view: SnapView, name = ""): Promise<string> {
  const key = JSON.stringify([look, view, name]);
  const hit = cache.get(key); if (hit) return Promise.resolve(hit);
  const p = queue.then(() => render(look, view, name));
  queue = p.catch(() => undefined);
  return p;
}

export function Snap3D({ look, view = "head", name = "", className = "", alt = "" }: { look: Look; view?: SnapView; name?: string; className?: string; alt?: string }) {
  const key = JSON.stringify([look, view, name]);
  const [src, setSrc] = useState<string | null>(() => cache.get(key) ?? null);
  useEffect(() => {
    let ok = true;
    const hit = cache.get(key);
    if (hit) { setSrc(hit); return; }
    setSrc(null);
    snap(look, view, name).then((u) => ok && setSrc(u), () => undefined);
    return () => { ok = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return src
    ? <img src={src} alt={alt} className={className} draggable={false} />
    : <div className={className + " animate-pulse rounded-lg bg-white/5"} aria-hidden />;
}
