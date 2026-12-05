"use client";
// Dartraum in echtem 3D (three.js): isometrische Kamera, weiches Licht, Schatten, Leuchteffekte.
// Die Figur läuft selbstständig: werfen, Pfeile holen, Couch, Bar, Schreibtisch.
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import type { Look } from "@/lib/dartraum/catalog";
import { buildDart, type Pose3D } from "./three/character";
import { STYLE, buildPlayer, loadPlayerAssets, type Player } from "./three/figur";
import { buildRoom, loadFurniture, type BuiltRoom } from "./three/room";
import { buildItems, footprintMarker, placeObject, type BuiltItems } from "./three/items";
import { FURNITURE_BY_ID, canPlace, footprint, roomDims, snap, type BoardSpot, type Placed, type RoomCfg } from "@/lib/dartraum/furniture";
import { endVisit, legAverage, newLeg, playDart, sigmaForAverage, visitOver, type LegState } from "@/lib/dartraum/legsim";
import { fonts } from "./three/textures";

// ---------------- Ablauf ----------------
type Task = { kind: "walk"; to: [number, number] } | { kind: Exclude<Pose3D, "walk">; dur: number; face: number; lift?: number };
const FACE = { board: Math.PI, east: Math.PI / 2, south: 0, west: -Math.PI / 2 };
/** Test-Version: die eigene Figur spielt im Schnitt diesen 3-Dart-Average (später aus Level und Spielerstatistik) */
const TEST_AVERAGE = 65;

/** Wurfplatz vor einem Board: vorderer Fuß knapp hinter der Abwurflinie (die Quaternius-Figur macht einen kürzeren Schritt) */
const standAt = (b: BoardSpot): [number, number] => [b.x + 0.08, b.oche + (STYLE === "q" ? 0.38 : 0.32)];
/** Seite, auf der man nach dem Pfeileholen weggeht: die Seite der Wurfhand (Rechtswerfer zieht mit links und geht nach rechts weg).
 *  Blickt die Figur zum Board, liegt ihre rechte Seite bei +x. */
const sideOf = (look: Look) => (look.hand === "l" ? -1 : 1);
/** Seitlicher Rückweg neben der Wurfbahn (innerhalb der freien Zone von ±0,9 m) */
const SIDE_LANE = 0.8;
/** Hier wartet der Gegner, während der andere wirft: hinter der Oche, auf der eigenen Rückweg-Seite */
const waitAt = (b: BoardSpot, side: number): [number, number] => [b.x + side * 0.85, b.oche + 1.1];

/** Eine Aufnahme: zur Oche, 3 Pfeile, Pfeile holen. Mit Pause vorher (nach einem gewonnenen Leg) oder Pfeile holen zuerst.
 *  Nach dem Pfeileholen geht die Figur zur Seite weg (side), läuft neben der Wurfbahn zurück und stellt sich hinten an,
 *  damit der Gegner gleichzeitig gerade zur Oche gehen kann, ohne dass sich die beiden in die Quere kommen. */
function plan(b: BoardSpot, side: number, at: [number, number], W: number, pause: (t: Task[]) => void, collectFirst: boolean, doPause: boolean): Task[] {
  const t: Task[] = [];
  const go = (x: number, z: number) => t.push({ kind: "walk", to: [NaN, z] }, { kind: "walk", to: [x, z] });
  const laneX = Math.max(0.4, Math.min(W - 0.4, b.x + side * SIDE_LANE));
  const collect = () => t.push(
    { kind: "walk", to: [b.x, b.face + (STYLE === "q" ? 0.22 : 0.56)] },
    { kind: "collect", dur: 1.2, face: FACE.board },
    // zur Seite weg, an der Seite zurück, hinten anstellen
    { kind: "walk", to: [laneX, b.face + 0.7] },
    { kind: "walk", to: [laneX, b.oche + 1.0] },
  );
  if (collectFirst) { collect(); return t; }
  if (doPause) pause(t);
  const st = standAt(b);
  // von hinten auf den Wurfplatz zugehen, damit die letzten Schritte schon Richtung Board zeigen;
  // wer schon direkt hinter der Oche wartet, geht auf kurzem Weg nach vorn
  const near = !doPause && Math.abs(at[0] - b.x) < 1.1 && at[1] > b.oche - 0.2 && at[1] < b.oche + 1.6;
  if (near) t.push({ kind: "walk", to: [st[0], st[1] + 0.45] });
  else go(st[0], st[1] + 0.7);
  t.push({ kind: "walk", to: [st[0], st[1]] });
  t.push({ kind: "throw", dur: 3 * 1.2 + 0.4, face: FACE.board });
  collect();
  return t;
}

interface Sim {
  x: number; z: number; rot: number; pose: Pose3D; phase: number; tasks: Task[]; t: number;
  flying: { from: THREE.Vector3; to: [number, number]; t: number; board: number } | null; bubble: string | null; thrown: number;
  pause: boolean; reserved: string | null;
}
/** Eine Figur im Raum: der eigene Spieler oder ein Gast */
interface Actor { key: string; name: string; look: Look; lookKey: string; char?: Player; sim: Sim; sigma: number; fly?: THREE.Group; flyFor?: unknown; bubble: HTMLDivElement }
/** Ein Spiel an einem Board: eine Figur allein oder zwei gegeneinander */
interface Game { board: number; players: number[]; legs: LegState[]; turn: number; starter: number; stuck: { x: number; y: number }[]; stuckGroup: THREE.Group; stuckBy: number; sbKey: string }

/** Ansage am Ende einer Aufnahme */
function visitCall(leg: LegState): string {
  if (leg.done) return "Game shot!";
  if (leg.bust) return "Bust!";
  const sum = leg.visit.reduce((a, h) => a + h.score, 0);
  if (sum === 180) return "180!!";
  if (sum >= 140) return `${sum}!`;
  if (sum >= 100) return `Ton! ${sum}`;
  return String(sum);
}

/** Anzeigetafel: ein Spieler (Rest groß) oder zwei gegeneinander (zwei Zeilen) */
function drawScoreboard(ctx: CanvasRenderingContext2D, w: number, h: number, names: string[], legs: LegState[], turn: number) {
  const f = fonts();
  ctx.fillStyle = "#07060a"; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "#d63ce0"; ctx.lineWidth = 6; ctx.strokeRect(3, 3, w - 6, h - 6);
  ctx.textBaseline = "middle";
  if (!legs.length) {
    ctx.textAlign = "center"; ctx.fillStyle = "#d63ce0"; ctx.font = `700 76px ${f.display}`; ctx.fillText("SCORE26", w / 2, h / 2 - 20);
    ctx.fillStyle = "#9a93a8"; ctx.font = `600 32px ${f.display}`; ctx.fillText("FREI · BEREIT ZUM SPIELEN", w / 2, h / 2 + 50);
    return;
  }
  const cur = legs[turn] ?? legs[0];
  const darts = cur.visit.length ? cur.visit : cur.lastVisit;
  if (legs.length === 1) {
    const leg = legs[0];
    ctx.textAlign = "left"; ctx.fillStyle = "#9a93a8"; ctx.font = `600 34px ${f.display}`; ctx.fillText(names[0].toUpperCase().slice(0, 16), 22, 36);
    ctx.textAlign = "right"; ctx.fillText(`LEGS ${leg.legs}`, w - 22, 36);
    ctx.textAlign = "center"; ctx.fillStyle = leg.done ? "#5fe3f0" : "#ffffff"; ctx.font = `700 120px ${f.display}`;
    ctx.fillText(leg.done ? "CHECK" : String(leg.rest), w / 2, 132);
  } else {
    // zwei Zeilen: Name, Legs, Rest; der Werfende ist markiert
    legs.slice(0, 2).forEach((leg, i) => {
      const y = 62 + i * 92, on = i === turn;
      ctx.fillStyle = on ? "#2a1430" : "#121018"; ctx.fillRect(14, y - 40, w - 28, 80);
      if (on) { ctx.fillStyle = "#d63ce0"; ctx.fillRect(14, y - 40, 10, 80); }
      ctx.textAlign = "left"; ctx.fillStyle = on ? "#ffffff" : "#9a93a8"; ctx.font = `600 38px ${f.display}`; ctx.fillText(names[i].toUpperCase().slice(0, 11), 38, y);
      ctx.textAlign = "center"; ctx.fillStyle = "#f3d77f"; ctx.font = `600 34px ${f.display}`; ctx.fillText(String(leg.legs), w * 0.62, y);
      ctx.textAlign = "right"; ctx.fillStyle = leg.done ? "#5fe3f0" : "#ffffff"; ctx.font = `700 70px ${f.display}`; ctx.fillText(leg.done ? "CHECK" : String(leg.rest), w - 30, y + 4);
    });
  }
  ctx.textAlign = "center"; ctx.font = `600 40px ${f.display}`;
  for (let i = 0; i < 3; i++) {
    const x = w / 2 + (i - 1) * 150, d = darts[i];
    ctx.fillStyle = "#1b1724"; ctx.fillRect(x - 66, 196, 132, 52);
    ctx.fillStyle = d ? (d.mult === 3 ? "#ff5a7a" : d.mult === 2 ? "#5fe3f0" : "#ffffff") : "#3a3446";
    ctx.fillText(d ? d.label : "–", x, 223);
  }
  ctx.fillStyle = "#f3d77f"; ctx.font = `600 32px ${f.display}`;
  ctx.fillText(`Ø ${legAverage(cur).toFixed(1)}   ·   ${cur.darts} PFEILE${cur.bust ? "   ·   BUST" : ""}`, w / 2, 280);
}

/** Wurfstärke der Gäste: jeder spielt ein bisschen anders (aus der Kennung abgeleitet) */
const guestAverage = (key: string) => { let hsh = 0; for (const ch of key) hsh = (hsh * 31 + ch.charCodeAt(0)) >>> 0; return 48 + (hsh % 34); };

/** Laufgeschwindigkeit passend zur Schrittlänge der Lauf-Animation (sonst rutschen die Füße) */
const WALK_SPEED = 0.84;

const lerpAngle = (a: number, b: number, k: number) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * k; };

export interface Room3DProps {
  cfg: RoomCfg; layout: Placed[]; look: Look; name: string; trophies: number; medals: number;
  /** Weitere Leute im Raum */
  guests?: { id: string; name: string; look: Look }[];
  /** Einrichten: Möbel antippen und verschieben */
  editing?: boolean; selected?: string | null;
  onSelect?: (uid: string | null) => void; onMove?: (p: Placed) => void;
}

export function Room3D({ cfg, layout, look, name, trophies, medals, guests = [], editing = false, selected = null, onSelect, onMove }: Room3DProps) {
  const wrap = useRef<HTMLDivElement>(null);
  const dims = roomDims(cfg.size);
  const ctl = useRef({ zoom: 1.15, az: 0, target: new THREE.Vector3(dims.w / 2, 0.9, dims.d / 2), W: dims.w, D: dims.d });
  ctl.current.W = dims.w; ctl.current.D = dims.d;
  const stage = useRef<{ scene: THREE.Scene; room?: BuiltRoom; items?: BuiltItems; actors: Actor[]; resize: () => void; sync?: () => void } | null>(null);
  const [kit, setKit] = useState<THREE.Object3D | null | undefined>(undefined);
  const layout_ = useRef(layout); layout_.current = layout;
  const size_ = useRef(cfg.size); size_.current = cfg.size;
  const edit_ = useRef({ editing, selected, onSelect, onMove }); edit_.current = { editing, selected, onSelect, onMove };
  const [failed, setFailed] = useState(false);
  // Wer im Raum ist: der eigene Spieler zuerst, dann die Gäste
  const people = useRef<{ key: string; name: string; look: Look }[]>([]);
  people.current = [{ key: "me", name, look }, ...guests.map((g) => ({ key: g.id, name: g.name, look: g.look }))];

  // Grundgerüst: Renderer, Kamera, Schleife
  useEffect(() => {
    const el = wrap.current!;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" }); }
    catch { setFailed(true); return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.2;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.display = "block"; renderer.domElement.style.width = "100%"; renderer.domElement.style.height = "100%";
    renderer.domElement.style.touchAction = "none";
    el.prepend(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.45, 0.45, 0.9);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());

    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      renderer.setSize(w, h, false); composer.setSize(w, h);
      const aspect = w / h, k = (ctl.current.W + ctl.current.D) / 16;
      const half = (Math.max(5.0, 7.2 / aspect) * k) / ctl.current.zoom;
      camera.left = -half * aspect; camera.right = half * aspect; camera.top = half; camera.bottom = -half;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize); ro.observe(el);
    const actors: Actor[] = [];
    stage.current = { scene, resize, actors };
    resize();

    const rand = Math.random;
    let games: Game[] = [];
    let gamesKey = "";
    const target = ctl.current.target;
    const v = new THREE.Vector3();
    const dbg = { ctl: ctl.current, actors, get games() { return games; }, get sim() { return actors[0]?.sim; } };
    Object.assign(window as unknown as Record<string, unknown>, { __room3d: ctl.current, __sim: undefined, __stage: stage, __cam: camera, __roomdbg: dbg });

    // ---------- Figuren und Spiele ----------
    const newSim = (x: number, z: number): Sim => ({ x, z, rot: 0, pose: "stand", phase: 0, tasks: [], t: 0, flying: null, bubble: null, thrown: 0, pause: false, reserved: null });
    /** Freier Punkt auf dem Boden (nicht in einem Möbel, nicht in einer Wurfbahn) */
    const freePoint = (x: number, z: number) => {
      const { W, D } = ctl.current;
      if (x < 0.4 || z < 0.4 || x > W - 0.4 || z > D - 0.4) return false;
      return !layout_.current.some((p) => {
        const d = FURNITURE_BY_ID.get(p.id); if (!d || d.fixed || d.flat || d.wall) return false;
        const r = footprint(p); return x > r.x0 - 0.3 && x < r.x1 + 0.3 && z > r.z0 - 0.3 && z < r.z1 + 0.3;
      });
    };
    const randomFree = (): [number, number] => {
      const { W, D } = ctl.current;
      for (let k = 0; k < 40; k++) { const x = 0.8 + rand() * (W - 1.6), z = 3.6 + rand() * (D - 4.2); if (freePoint(x, z)) return [x, z]; }
      return [W / 2, D - 1];
    };
    /** Spiele neu verteilen: der eigene Spieler am Haupt-Board, Gäste spielen gegen ihn und an den weiteren Boards */
    const assign = (items: BuiltItems) => {
      const key = items.boards.map((b) => b.spot.uid).join(",") + "|" + actors.map((a) => a.key).join(",");
      if (key === gamesKey) return;
      gamesKey = key;
      games.forEach((g) => { g.stuckGroup.removeFromParent(); });
      games = items.boards.map((_, i) => ({ board: i, players: [], legs: [], turn: 0, starter: 0, stuck: [], stuckGroup: new THREE.Group(), stuckBy: -1, sbKey: "" }));
      let ai = 0;
      // Reihenfolge: ich an Board 1, Gast 1 gegen mich, Gast 2 an Board 2, Gast 3 gegen Gast 2 ...
      const order: [number, number][] = [];
      for (let bi = 0; bi < games.length; bi++) { order.push([bi, 0]); order.push([bi, 1]); }
      for (const [bi] of order) { if (ai >= actors.length) break; games[bi].players.push(ai++); }
      for (const g of games) { g.legs = g.players.map(() => newLeg()); scene.add(g.stuckGroup); }
      actors.forEach((a) => { a.sim.tasks = []; a.sim.flying = null; a.sim.thrown = 0; a.sim.bubble = null; a.sim.reserved = null; });
    };
    const gameOf = (ai: number) => games.find((g) => g.players.includes(ai));

    /** Pause oder Leerlauf: Möbel benutzen, herumlaufen, winken oder bei einem anderen Board zuschauen */
    const breakTasks = (t: Task[], a: Actor, items: BuiltItems) => {
      const go = (x: number, z: number) => t.push({ kind: "walk", to: [NaN, z] }, { kind: "walk", to: [x, z] });
      const taken = new Set(actors.filter((o) => o !== a).map((o) => o.sim.reserved));
      const free = items.uses.filter((u) => !taken.has(u.uid));
      const r = rand();
      if (free.length && r < 0.6) {
        const u = free[Math.floor(rand() * free.length)];
        a.sim.reserved = u.uid;
        go(u.front[0], u.front[1]);
        t.push({ kind: "walk", to: [u.x, u.z] });
        t.push({ kind: u.kind, dur: u.kind === "drink" ? 3.6 : 4.5 + rand() * 4, face: u.face, lift: u.lift } as Task);
        t.push({ kind: "walk", to: [u.front[0], u.front[1]] });
        return;
      }
      // bei einem Spiel zuschauen
      const busy = games.filter((g) => g.players.length && !g.players.includes(actors.indexOf(a)));
      if (busy.length && r < 0.8) {
        const b = items.boards[busy[Math.floor(rand() * busy.length)].board].spot;
        for (const side of [1, -1]) {
          const x = b.x + side * 1.25, z = b.oche + 0.6;
          if (freePoint(x, z)) { go(x, z); t.push({ kind: "stand", dur: 3 + rand() * 3, face: Math.atan2(b.x - x, b.face - z) }); return; }
        }
      }
      const [x, z] = randomFree();
      go(x, z);
      t.push(rand() < 0.4 ? { kind: "wave", dur: 1.6, face: FACE.south } : { kind: "stand", dur: 1.5 + rand() * 2, face: rand() * Math.PI * 2 });
    };

    /** Nächste Aufgaben einer Figur */
    const nextTasks = (ai: number, items: BuiltItems): Task[] => {
      const a = actors[ai], g = gameOf(ai);
      a.sim.reserved = null;
      const t: Task[] = [];
      if (!g) { breakTasks(t, a, items); return t; }
      const b = items.boards[g.board].spot, slot = g.players.indexOf(ai);
      if (g.turn === slot) {
        const leg = g.legs[slot];
        const pause = a.sim.pause; a.sim.pause = false;
        return plan(b, sideOf(a.look), [a.sim.x, a.sim.z], ctl.current.W, (tt) => breakTasks(tt, a, items), g.stuck.length > 0 || leg.visit.length > 0, pause);
      }
      if (a.sim.pause) { a.sim.pause = false; breakTasks(t, a, items); return t; }
      // warten, bis man dran ist
      const [wx, wz] = waitAt(b, sideOf(a.look));
      const dWait = Math.hypot(a.sim.x - wx, a.sim.z - wz);
      // vom seitlichen Rückweg aus direkt hinstellen, sonst erst in die Tiefe, dann zur Seite
      if (dWait > 0.05) t.push(...(dWait < 0.9 ? [] : [{ kind: "walk", to: [NaN, wz] } as Task]), { kind: "walk", to: [wx, wz] });
      t.push({ kind: "stand", dur: 0.8, face: Math.atan2(b.x - wx, b.face - wz) });
      return t;
    };

    const clock = new THREE.Clock();
    let raf = 0, appliedZoom = ctl.current.zoom;
    let itemsSeen: BuiltItems | undefined;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const dbgDt = (globalThis as { __dt?: number }).__dt; // nur für Tests: feste Schrittweite, 0 = angehalten
      const dt = dbgDt !== undefined ? (clock.getDelta(), dbgDt) : Math.min(0.05, clock.getDelta()), time = clock.elapsedTime;
      const st = stage.current!;
      if (ctl.current.zoom !== appliedZoom) { appliedZoom = ctl.current.zoom; resize(); }
      const room = st.room, items = st.items;
      // Kamera
      const az = ctl.current.az, dist = 24;
      camera.position.set(target.x + Math.sin(Math.PI / 4 + az) * dist, target.y + dist * 0.82, target.z + Math.cos(Math.PI / 4 + az) * dist);
      camera.lookAt(target);
      if (!room || !items) { composer.render(); return; }
      if (items !== itemsSeen) { itemsSeen = items; gamesKey = ""; }
      assign(items);
      (window as unknown as { __sim?: Sim }).__sim = actors[0]?.sim;

      // wer gerade an der Oche wirft: dorthin drehen sich die Scheinwerfer
      const spotOn = new Map<string, THREE.Vector3>();
      actors.forEach((a, ai) => {
        const char = a.char, sim = a.sim;
        if (!char) return;
        // Pfeil-Modell passend zum Look
        if (a.flyFor !== a.look.darts) {
          a.flyFor = a.look.darts; a.fly?.removeFromParent();
          a.fly = buildDart(a.look.darts, 1.5); a.fly.visible = false; scene.add(a.fly);
        }
        if (!sim.tasks.length) sim.tasks = nextTasks(ai, items);
        const task = sim.tasks[0];
        const g = gameOf(ai), slot = g ? g.players.indexOf(ai) : -1;
        const bd = g ? items.boards[g.board] : undefined;
        if (task.kind === "walk") {
          const tx = Number.isNaN(task.to[0]) ? sim.x : task.to[0];
          const tz = Number.isNaN(task.to[1]) ? sim.z : task.to[1];
          const dx = tx - sim.x, dz = tz - sim.z, dist2 = Math.hypot(dx, dz);
          if (dist2 < 0.02) { sim.x = tx; sim.z = tz; sim.tasks.shift(); sim.t = 0; }
          else {
            const k = Math.min(1, (WALK_SPEED * dt) / dist2);
            sim.x += dx * k; sim.z += dz * k;
            sim.rot = lerpAngle(sim.rot, Math.atan2(dx, dz), Math.min(1, dt * 10));
            sim.pose = "walk"; sim.phase = (sim.phase + dt * 1.55) % 1;
          }
        } else {
          sim.t += dt;
          sim.rot = lerpAngle(sim.rot, task.face, Math.min(1, dt * 8));
          sim.pose = task.kind;
          if (task.kind === "throw") {
            const leg = g && bd && g.turn === slot ? g.legs[slot] : null;
            if (!leg || !g || !bd) { sim.tasks.shift(); sim.t = 0; }
            else {
              const n = Math.floor(sim.t / 1.2), within = (sim.t % 1.2) / 1.2;
              const over = visitOver(leg);
              sim.phase = n < 3 && !(over && n >= sim.thrown) ? within : 0.99;
              if (n < 3 && !over && within >= 0.74 && !sim.flying && sim.thrown <= n) {
                // echter Wurf: Ziel nach Rest wählen, mit Streuung treffen, Punkte zählen
                const hit = playDart(leg, a.sigma, rand);
                let x = hit.x * bd.mm, y = hit.y * bd.mm;
                const lim = bd.spot.kind === "steel" ? 0.58 : 0.29;
                const r = Math.hypot(x, y); if (r > lim) { x *= lim / r; y *= lim / r; } // daneben: steckt im Surround
                sim.flying = { from: char.handWorld(new THREE.Vector3()), to: [x, y], t: 0, board: g.board };
                sim.thrown = n + 1;
              }
              // Aufnahme vorbei (3 Pfeile, Bust oder Checkout): kurz ansagen, dann Pfeile holen
              if (over && !sim.flying) {
                if (!sim.bubble) sim.bubble = visitCall(leg);
                if (sim.t > sim.thrown * 1.2 + 1.6) { sim.tasks.shift(); sim.t = 0; sim.thrown = 0; }
              }
            }
          } else sim.phase = (sim.t / 1.8) % 1;
          if (task.kind === "collect" && g && sim.t > 0.7 && g.turn === slot && (g.stuck.length || g.legs[slot].visit.length)) {
            const leg = g.legs[slot];
            g.stuck = []; sim.bubble = null;
            endVisit(leg);
            if (leg.done) {
              // Leg gewonnen: neues Leg für alle an diesem Board, vorher Pause; der andere fängt an
              g.legs = g.legs.map((l) => newLeg(l.legs));
              g.players.forEach((p) => { actors[p].sim.pause = true; });
              g.starter = (g.starter + 1) % g.players.length; g.turn = g.starter;
            } else g.turn = (g.turn + 1) % g.players.length;
          }
          if (task.kind !== "throw" && sim.t >= task.dur) { sim.tasks.shift(); sim.t = 0; sim.bubble = null; }
        }
        // Figur setzen; Sitzhöhe kommt vom Möbel, auf der Bühne steht man 10 cm höher
        const S = items.stage.find((r) => sim.x >= r.x0 && sim.x <= r.x1 && sim.z >= r.z0 && sim.z <= r.z1);
        const onStage = !!S;
        const lift = task.kind !== "walk" ? task.lift ?? 0 : 0;
        const R = S?.riser, onRiser = !!R && sim.x >= R.x0 && sim.x <= R.x1 && sim.z >= R.z0 && sim.z <= R.z1;
        char.root.position.set(sim.x, (onStage ? S!.h : 0) + (onRiser ? R!.h : 0) + lift, sim.z);
        char.root.rotation.y = sim.rot;
        if (task.kind === "throw" && bd) spotOn.set(bd.spot.uid, new THREE.Vector3(sim.x, char.root.position.y + 1.25, sim.z));
        // Test-Hilfe: feste Wurf-Phase für Standbilder (wird nur von automatischen Bildtests gesetzt)
        const fixed = (window as unknown as { __throwPhase?: number }).__throwPhase;
        if (ai === 0 && typeof fixed === "number" && items.boards[0]) {
          const st0 = standAt(items.boards[0].spot);
          sim.pose = "throw"; sim.phase = fixed; sim.thrown = fixed >= 0.74 ? 1 : 0; sim.tasks = [{ kind: "throw", dur: 99, face: Math.PI }]; sim.t = 0.1; sim.bubble = null; char.root.position.set(st0[0], 0, st0[1]); char.root.rotation.y = Math.PI;
        }
        const holding = (sim.pose === "throw" && (sim.phase < 0.74 || sim.thrown < 3)) || sim.pose === "stand" || sim.pose === "walk";
        char.update(sim.pose, sim.phase, time, holding && !(sim.pose === "throw" && sim.phase >= 0.74 && sim.phase < 1), dt);
        // fliegender Pfeil
        if (a.fly) {
          if (sim.flying) {
            const fb = items.boards[sim.flying.board];
            sim.flying.t += dt / 0.28;
            if (!fb) { sim.flying = null; a.fly.visible = false; return; }
            const to = new THREE.Vector3(fb.spot.x + sim.flying.to[0], fb.spot.y + sim.flying.to[1], fb.spot.face);
            const k = Math.min(1, sim.flying.t);
            a.fly.position.lerpVectors(sim.flying.from, to, k); a.fly.position.y += Math.sin(k * Math.PI) * 0.12;
            a.fly.lookAt(to); a.fly.rotateX(Math.PI / 2);
            a.fly.visible = true;
            if (sim.flying.t >= 1) { const gg = games[sim.flying.board]; if (gg) { gg.stuck.push({ x: sim.flying.to[0], y: sim.flying.to[1] }); gg.stuckBy = ai; } sim.flying = null; }
          } else a.fly.visible = false;
        }
        // Sprechblase
        const bub = a.bubble;
        if (sim.bubble) {
          char.headWorld(v).project(camera);
          bub.style.opacity = "1"; bub.textContent = sim.bubble;
          bub.style.transform = `translate(-50%, -100%) translate(${((v.x + 1) / 2) * el.clientWidth}px, ${((1 - v.y) / 2) * el.clientHeight - 8}px)`;
        } else bub.style.opacity = "0";
      });

      // steckende Pfeile und Anzeigetafeln je Board
      for (const g of games) {
        const bd = items.boards[g.board]; if (!bd) continue;
        if (g.stuckGroup.children.length !== g.stuck.length) {
          g.stuckGroup.clear();
          const dl = actors[g.stuckBy]?.look.darts ?? look_.current.darts;
          for (const s of g.stuck) {
            const d = buildDart(dl, 1.5);
            d.rotation.x = -Math.PI / 2 + (s.y * 0.6); d.rotation.z = s.x * 0.5;
            d.position.set(bd.spot.x + s.x, bd.spot.y + s.y, bd.spot.face + 0.195);
            g.stuckGroup.add(d);
          }
        }
        if (bd.screen) {
          const names = g.players.map((p) => actors[p]?.name ?? "");
          const key = names.join("|") + g.turn + g.legs.map((l) => `${l.rest}/${l.darts}/${l.visit.length}/${l.legs}/${l.bust}/${l.done}`).join(";");
          if (key !== g.sbKey) {
            g.sbKey = key;
            drawScoreboard(bd.screen.canvas.getContext("2d")!, bd.screen.canvas.width, bd.screen.canvas.height, names, g.legs, g.turn); bd.screen.tex.needsUpdate = true;
          }
        }
      }
      room.animate(time); items.animate(time); items.follow(spotOn, dt);
      composer.render();
    };
    raf = requestAnimationFrame(tick);

    // ---------- Figuren an die gewünschten Leute anpassen ----------
    const sync = () => {
      const want = people.current;
      // weg, wer nicht mehr da ist
      for (let i = actors.length - 1; i >= 0; i--) if (!want.some((w) => w.key === actors[i].key)) {
        const a = actors[i]; a.char?.root.removeFromParent(); a.char?.dispose(); a.fly?.removeFromParent(); a.bubble.remove(); actors.splice(i, 1);
      }
      want.forEach((w, wi) => {
        let a = actors.find((x) => x.key === w.key);
        const lookKey = JSON.stringify(w.look) + w.name;
        if (!a) {
          const bubble = document.createElement("div");
          bubble.className = "pointer-events-none absolute left-0 top-0 rounded-2xl border-2 border-[#15101c] bg-white px-3 py-1 font-display text-lg font-bold uppercase text-[#15101c] opacity-0 shadow-lg transition-opacity";
          el.appendChild(bubble);
          const [sx, sz] = w.key === "me" ? [ctl.current.W * 0.4, Math.min(4.2, ctl.current.D - 1)] : randomFree();
          a = { key: w.key, name: w.name, look: w.look, lookKey: "", sim: newSim(sx, sz), sigma: sigmaForAverage(w.key === "me" ? TEST_AVERAGE : guestAverage(w.key)), bubble };
          actors.push(a);
        }
        a.name = w.name; a.look = w.look;
        if (a.lookKey !== lookKey) {
          a.lookKey = lookKey;
          const me = a, lk = lookKey;
          loadPlayerAssets(w.look).then((assets) => {
            if (!stage.current || me.lookKey !== lk || !actors.includes(me)) return;
            const char = buildPlayer(assets, w.look, w.name.toUpperCase());
            if (me.char) { char.root.position.copy(me.char.root.position); char.root.rotation.copy(me.char.root.rotation); me.char.root.removeFromParent(); me.char.dispose(); }
            scene.add(char.root); me.char = char;
          });
        }
        // Reihenfolge wie gewünscht halten (für die Board-Verteilung)
        const cur = actors.indexOf(a); if (cur !== wi) { actors.splice(cur, 1); actors.splice(wi, 0, a); }
      });
    };
    stage.current.sync = sync;

    // Ziehen zum Drehen, Mausrad und Zwei-Finger zum Zoomen
    const pts = new Map<number, { x: number; y: number }>();
    let pinch = 0, pinchMid: { clientX: number; clientY: number } | null = null;
    // Einrichten: Möbel antippen und auf dem Boden verschieben
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hitPt = new THREE.Vector3();
    let drag: { uid: string; orig: Placed; cur: Placed; off: [number, number]; ok: boolean } | null = null;
    let marker: THREE.Mesh | null = null;
    const setMarker = (p: Placed | null, ok: boolean) => {
      if (marker) { marker.removeFromParent(); marker.geometry.dispose(); (marker.material as THREE.Material).dispose(); marker = null; }
      if (p && !FURNITURE_BY_ID.get(p.id)?.fixed) { marker = footprintMarker(p, ok); scene.add(marker); }
    };
    const floorAtPointer = (e: { clientX: number; clientY: number }) => {
      const r = renderer.domElement.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      return ray.ray.intersectPlane(floorPlane, hitPt) ? [hitPt.x, hitPt.z] as [number, number] : null;
    };
    const clampTarget = () => { const c = ctl.current; c.target.x = Math.max(0.5, Math.min(c.W - 0.5, c.target.x)); c.target.z = Math.max(0.5, Math.min(c.D - 0.5, c.target.z)); };
    /** Zoomen zu der Stelle unter Finger oder Mauszeiger: dieser Punkt bleibt beim Zoomen an seinem Platz */
    const zoomAt = (k: number, clientX: number, clientY: number) => {
      const c = ctl.current, old = c.zoom, z = Math.max(0.8, Math.min(4, old * k));
      if (z === old) return;
      const at = floorAtPointer({ clientX, clientY });
      c.zoom = z;
      if (at) {
        const f = old / z;
        c.target.x = at[0] + (c.target.x - at[0]) * f; c.target.z = at[1] + (c.target.z - at[1]) * f;
      }
      // ganz herausgezoomt: wieder auf die Raummitte
      if (z <= 1.15) { c.target.x = c.W / 2; c.target.z = c.D / 2; }
      clampTarget();
      resize();
    };
    const pickItem = (e: PointerEvent): string | null => {
      const items = stage.current?.items; if (!items) return null;
      const r = renderer.domElement.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      for (const h of ray.intersectObjects(items.group.children, true)) {
        let o: THREE.Object3D | null = h.object;
        while (o && !o.userData.uid) o = o.parent;
        const uid = o?.userData.uid as string | undefined;
        const p = uid ? layout_.current.find((x) => x.uid === uid) : undefined;
        if (p && !FURNITURE_BY_ID.get(p.id)?.fixed) return uid!;
      }
      // Finger knapp daneben (z. B. zwischen Tischbeinen): Möbel nehmen, auf dessen Stellfläche getippt wurde, das ausgewählte zuerst
      const at = floorAtPointer(e); if (!at) return null;
      const inside = layout_.current.filter((p) => {
        const d = FURNITURE_BY_ID.get(p.id); if (!d || d.fixed || (d.wall && !d.board)) return false;
        const r = footprint(p); return at[0] >= r.x0 - 0.1 && at[0] <= r.x1 + 0.1 && at[1] >= r.z0 - 0.1 && at[1] <= r.z1 + 0.1;
      });
      return (inside.find((p) => p.uid === edit_.current.selected) ?? inside[0])?.uid ?? null;
    };
    const onDown = (e: PointerEvent) => {
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); renderer.domElement.setPointerCapture(e.pointerId);
      const ed = edit_.current;
      if (!ed.editing || pts.size > 1) { if (drag) { cancelDrag(); } return; }
      const uid = pickItem(e);
      ed.onSelect?.(uid);
      const p = uid ? layout_.current.find((x) => x.uid === uid) : undefined;
      const at = floorAtPointer(e);
      if (p && at) { drag = { uid: p.uid, orig: p, cur: p, off: [p.x - at[0], p.z - at[1]], ok: true }; setMarker(p, true); }
    };
    const cancelDrag = () => {
      if (!drag) return;
      const o = stage.current?.items?.objects.get(drag.uid); if (o) placeObject(o, drag.orig);
      drag = null;
    };
    const onMove = (e: PointerEvent) => {
      const p = pts.get(e.pointerId); if (!p) return;
      if (drag) {
        p.x = e.clientX; p.y = e.clientY;
        const at = floorAtPointer(e); if (!at) return;
        const def = FURNITURE_BY_ID.get(drag.orig.id)!;
        let next: Placed;
        if (def.board) next = { ...drag.orig, rot: 0, x: snap(at[0] + drag.off[0]), z: 0 }; // Boards bleiben an der hinteren Wand
        else if (def.wall) {
          // an die nähere Wand: hinten (z = 0) oder links (x = 0)
          next = at[1] <= at[0] ? { ...drag.orig, rot: 0, x: snap(at[0]), z: 0 } : { ...drag.orig, rot: 1, x: 0, z: snap(at[1]) };
        } else next = { ...drag.orig, x: snap(at[0] + drag.off[0]), z: snap(at[1] + drag.off[1]) };
        drag.cur = next; drag.ok = canPlace(next, layout_.current, size_.current);
        const o = stage.current?.items?.objects.get(drag.uid); if (o) placeObject(o, next);
        setMarker(next, drag.ok);
        return;
      }
      if (pts.size === 1) { ctl.current.az = Math.max(-0.65, Math.min(0.65, ctl.current.az - (e.clientX - p.x) * 0.005)); }
      p.x = e.clientX; p.y = e.clientY;
      if (pts.size === 2) {
        const [a, b] = [...pts.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
        const mid = { clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 };
        if (pinch) {
          // zwei Finger verschieben: Ansicht mitziehen
          if (pinchMid && ctl.current.zoom > 1.15) {
            const f0 = floorAtPointer(pinchMid), f1 = floorAtPointer(mid);
            if (f0 && f1) { const t = ctl.current.target; t.x += f0[0] - f1[0]; t.z += f0[1] - f1[1]; clampTarget(); }
          }
          zoomAt(d / pinch, mid.clientX, mid.clientY);
        }
        pinch = d; pinchMid = mid;
      }
    };
    const onUp = (e: PointerEvent) => {
      pts.delete(e.pointerId); pinch = 0; pinchMid = null;
      if (drag) {
        const d = drag; drag = null;
        const moved = d.cur.x !== d.orig.x || d.cur.z !== d.orig.z || d.cur.rot !== d.orig.rot;
        if (moved && d.ok) edit_.current.onMove?.(d.cur);
        else { const o = stage.current?.items?.objects.get(d.uid); if (o) placeObject(o, d.orig); }
        const sel = layout_.current.find((x) => x.uid === edit_.current.selected);
        setMarker(edit_.current.editing && sel ? (moved && d.ok ? d.cur : sel) : null, true);
      }
    };
    (stage.current as unknown as { setMarker: typeof setMarker }).setMarker = setMarker;
    const onWheel = (e: WheelEvent) => { e.preventDefault(); zoomAt(e.deltaY < 0 ? 1.1 : 0.9, e.clientX, e.clientY); };
    const c = renderer.domElement;
    c.addEventListener("pointerdown", onDown); c.addEventListener("pointermove", onMove); c.addEventListener("pointerup", onUp); c.addEventListener("pointercancel", onUp); c.addEventListener("wheel", onWheel, { passive: false });

    return () => {
      cancelAnimationFrame(raf); ro.disconnect();
      c.removeEventListener("pointerdown", onDown); c.removeEventListener("pointermove", onMove); c.removeEventListener("pointerup", onUp); c.removeEventListener("pointercancel", onUp); c.removeEventListener("wheel", onWheel);
      stage.current?.room?.dispose(); stage.current?.items?.dispose();
      actors.forEach((a) => { a.char?.dispose(); a.bubble.remove(); });
      scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); });
      composer.dispose(); renderer.dispose(); c.remove();
      stage.current = null;
    };
  }, []);

  // aktueller Look für die Schleife
  const look_ = useRef(look);
  look_.current = look;

  // Grundraum neu bauen, wenn Größe, Boden, Wände oder Licht wechseln
  const cfgKey = `${cfg.size}|${cfg.floor}|${cfg.wall}|${cfg.light}`;
  useEffect(() => {
    const st = stage.current; if (!st) return;
    const room = buildRoom(cfg);
    st.room?.group.removeFromParent(); st.room?.dispose();
    st.scene.add(room.group); st.room = room;
    // neue Größe: Ansicht auf die Raummitte
    const c = ctl.current; c.target.set(c.W / 2, 0.9, c.D / 2); c.zoom = 1.15; st.resize();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cfgKey]);

  // Fertige Möbel einmal laden; klappt das nicht, fehlen eben die KayKit-Teile
  useEffect(() => { let ok = true; loadFurniture().then((k) => ok && setKit(k), () => ok && setKit(null)); return () => { ok = false; }; }, []);

  // Möbel neu aufstellen, wenn sich der Aufbau ändert
  useEffect(() => {
    const st = stage.current; if (!st || kit === undefined) return;
    const items = buildItems(layout, cfg, kit ?? undefined, { name, trophies, medals, darts: look.darts, jersey: look.jersey });
    st.items?.group.removeFromParent(); st.items?.dispose();
    st.scene.add(items.group); st.items = items;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout, cfgKey, kit, name, trophies, medals, look.darts, look.jersey]);

  // Markierung für das ausgewählte Möbel
  useEffect(() => {
    const st = stage.current as unknown as { setMarker?: (p: Placed | null, ok: boolean) => void } | null;
    const sel = editing ? layout.find((p) => p.uid === selected) ?? null : null;
    st?.setMarker?.(sel, true);
  }, [editing, selected, layout]);

  // Figuren bei Look-Wechsel oder neuen Gästen neu bauen (Schriften vorher laden, damit der Name sauber aufs Trikot kommt)
  const peopleKey = JSON.stringify(people.current);
  useEffect(() => {
    let cancelled = false;
    const run = () => { if (!cancelled) stage.current?.sync?.(); };
    if (typeof document !== "undefined" && document.fonts) document.fonts.ready.then(run); else run();
    return () => { cancelled = true; };
  }, [peopleKey]);

  const zoom = (k: number) => { const c = ctl.current; c.zoom = Math.max(0.8, Math.min(4, c.zoom * k)); if (c.zoom <= 1.15) c.target.set(c.W / 2, 0.9, c.D / 2); stage.current?.resize(); };
  const btn = "grid h-11 w-11 place-items-center rounded-xl border border-white/15 bg-black/40 text-2xl text-white backdrop-blur transition active:scale-90";

  return (
    <div className="relative overflow-hidden rounded-3xl border border-line bg-[radial-gradient(ellipse_at_50%_40%,#2a1f3a_0%,#120e18_55%,#08070b_100%)]">
      <div ref={wrap} className="relative aspect-[4/3] w-full sm:aspect-[16/10]" role="img" aria-label="Dartraum in 3D" />
      {failed && <div className="absolute inset-0 grid place-items-center p-6 text-center text-muted">Dein Gerät kann die 3D-Ansicht leider nicht anzeigen.</div>}
      <div className="absolute right-3 top-3 flex flex-col gap-2">
        <button className={btn} aria-label="Hineinzoomen" onClick={() => zoom(1.2)}>+</button>
        <button className={btn} aria-label="Herauszoomen" onClick={() => zoom(1 / 1.2)}>−</button>
        <button className={btn} aria-label="Ansicht zurücksetzen" onClick={() => { const c = ctl.current; c.az = 0; c.zoom = 1.15; c.target.set(c.W / 2, 0.9, c.D / 2); stage.current?.resize(); }}>⟲</button>
      </div>
      <div className="pointer-events-none absolute bottom-3 left-4 text-xs text-white/50">Wischen zum Drehen · zwei Finger zum Zoomen</div>
    </div>
  );
}
