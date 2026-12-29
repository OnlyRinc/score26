"use client";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { BOARD, SEGMENTS, centerOf } from "@/lib/training/aim";
import { aimAt, type Aim, type Point } from "@/lib/training/throwing";
import { dartLabel, type Dart } from "@/lib/game";

// Realistisches Dartboard zum Antippen, eigene Zeichnung ohne Marken.
// Maße in mm, Mitte = 0/0, im SVG zeigt y nach unten.
const VIEW = 226;
const BLACK = "#15161a", CREAM = "#e8d9b0", RED = "#c8202f", GREEN = "#0d7a43", WIRE = "#c9ced6";

const COLORS = ["#d63ce0", "#35c3d4", "#eab02c"];

const pt = (r: number, deg: number) => {
  const a = (deg * Math.PI) / 180;
  return `${(r * Math.sin(a)).toFixed(2)} ${(-r * Math.cos(a)).toFixed(2)}`;
};
const sector = (r1: number, r2: number, a1: number, a2: number) =>
  `M ${pt(r1, a1)} L ${pt(r2, a1)} A ${r2} ${r2} 0 0 1 ${pt(r2, a2)} L ${pt(r1, a2)} A ${r1} ${r1} 0 0 0 ${pt(r1, a1)} Z`;
const circle = (r: number) => `M 0 ${-r} A ${r} ${r} 0 1 1 0 ${r} A ${r} ${r} 0 1 1 0 ${-r} Z`;

/** Umriss eines Felds. Einfache Zahlen bestehen aus zwei Flächen (innen und außen). */
function fieldPath(d: Dart): string {
  if (d.segment === 0) return "";
  if (d.segment === 25) return d.multiplier === 2 ? circle(BOARD.bull) : `${circle(BOARD.outerBull)} ${circle(BOARD.bull)}`;
  const a = SEGMENTS.indexOf(d.segment) * 18, a1 = a - 9, a2 = a + 9;
  if (d.multiplier === 3) return sector(BOARD.trebleIn, BOARD.trebleOut, a1, a2);
  if (d.multiplier === 2) return sector(BOARD.doubleIn, BOARD.doubleOut, a1, a2);
  return `${sector(BOARD.outerBull, BOARD.trebleIn, a1, a2)} ${sector(BOARD.trebleOut, BOARD.doubleIn, a1, a2)}`;
}

let sisalCache: string | null = null;
/** Matte Sisal-Oberfläche: sehr viele kurze, kaum sichtbare Fasern ohne Muster. Wird einmal im Gerät erzeugt. */
function makeSisal(): string | null {
  if (sisalCache) return sisalCache;
  const size = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d");
  if (!c) return null;
  c.lineWidth = 1;
  for (let i = 0; i < 42000; i++) {
    const x = Math.random() * size, y = Math.random() * size, a = Math.random() * Math.PI, l = 1.5 + Math.random() * 3;
    c.strokeStyle = Math.random() < 0.55 ? `rgba(0,0,0,${0.03 + Math.random() * 0.08})` : `rgba(255,255,255,${0.02 + Math.random() * 0.06})`;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    c.stroke();
  }
  return (sisalCache = canvas.toDataURL("image/png"));
}

const Face = memo(function Face({ sisal }: { sisal: string | null }) {
  return (
    <g id="throw-board">
      <circle r={VIEW - 1} fill="url(#tb-ring)" stroke="#2c2d34" strokeWidth="1.5" />
      <circle r={BOARD.doubleOut + 3} fill="#050506" />
      {SEGMENTS.map((n, i) => {
        const a1 = i * 18 - 9, a2 = a1 + 18, dark = i % 2 === 0;
        return (
          <g key={n}>
            <path d={sector(BOARD.outerBull, BOARD.doubleIn, a1, a2)} fill={dark ? BLACK : CREAM} />
            <path d={sector(BOARD.trebleIn, BOARD.trebleOut, a1, a2)} fill={dark ? RED : GREEN} />
            <path d={sector(BOARD.doubleIn, BOARD.doubleOut, a1, a2)} fill={dark ? RED : GREEN} />
          </g>
        );
      })}
      <circle r={BOARD.outerBull} fill={GREEN} />
      <circle r={BOARD.bull} fill={RED} />
      {/* feine Sisal-Fasern und Licht von oben */}
      {sisal && <image href={sisal} x={-BOARD.doubleOut} y={-BOARD.doubleOut} width={BOARD.doubleOut * 2} height={BOARD.doubleOut * 2} clipPath="url(#tb-clip)" />}
      <circle r={BOARD.doubleOut} fill="url(#tb-light)" />
      {/* dünne Drähte */}
      <g fill="none" stroke={WIRE} strokeWidth="0.8">
        {SEGMENTS.map((n, i) => <path key={n} d={`M ${pt(BOARD.outerBull, i * 18 + 9)} L ${pt(BOARD.doubleOut, i * 18 + 9)}`} />)}
        {[BOARD.bull, BOARD.outerBull, BOARD.trebleIn, BOARD.trebleOut, BOARD.doubleIn, BOARD.doubleOut].map((r) => <circle key={r} r={r} />)}
      </g>
      {SEGMENTS.map((n, i) => {
        const a = (i * 18 * Math.PI) / 180;
        return <text key={n} x={198 * Math.sin(a)} y={-198 * Math.cos(a)} fill="#f3f4f6" fontSize="27" fontWeight="500" textAnchor="middle" dominantBaseline="central" style={{ fontFamily: "var(--font-display, sans-serif)" }}>{n}</text>;
      })}
    </g>
  );
});

/** Steeldart mit Spitze, geriffeltem Barrel, Schaft und Flight. Spitze = 0/0, Dart zeigt nach oben. */
function DartShape({ x, y, color, fresh }: Point & { color: number; fresh?: boolean }) {
  const flight = `url(#tb-flight-${color})`;
  return (
    <g transform={`translate(${x} ${-y})`} pointerEvents="none">
      {/* weicher Schatten auf dem Board */}
      <g transform="rotate(52)" fill="#000" filter="url(#tb-blur)" opacity="0.5">
        <path d="M 0 0 L -2.2 -13 L -2.2 -36 L -1 -50 L -9 -58 L -8 -74 L 8 -74 L 9 -58 L 1 -50 L 2.2 -36 L 2.2 -13 Z" />
      </g>
      <g className={fresh ? "dart-in" : undefined}>
        <g transform="rotate(24)">
          <path d="M 0 0 L -0.75 -5 L -0.95 -14 L 0.95 -14 L 0.75 -5 Z" fill="url(#tb-steel)" />
          {/* Barrel: vorne rund, in der Mitte am dicksten */}
          <path d="M -1.1 -12.5 C -2.6 -13.5 -3.1 -16 -3.2 -20 C -3.3 -27 -3 -33 -2 -38 L 2 -38 C 3 -33 3.3 -27 3.2 -20 C 3.1 -16 2.6 -13.5 1.1 -12.5 Z" fill="url(#tb-barrel)" />
          <path d={GRIP} stroke="#0c0d10" strokeOpacity="0.6" strokeWidth="0.55" />
          <path d="M -3.2 -20.4 h 6.4 M -2.75 -33.6 h 5.5" stroke={COLORS[color]} strokeWidth="0.9" />
          {/* Schaft */}
          <path d="M -1.9 -38 L -1.3 -41 L -1.1 -56 L 1.1 -56 L 1.3 -41 L 1.9 -38 Z" fill="url(#tb-shaft)" />
          {/* Flight: zwei Flügel, der dritte zeigt zum Betrachter */}
          <path d="M 0 -49 L -9.5 -57.5 C -11 -59 -11.3 -60 -11.2 -62 L -10.4 -74 C -10.3 -75.6 -9.4 -76.4 -8 -76.2 L 0 -74.5 Z" fill={flight} />
          <path d="M 0 -49 L 9.5 -57.5 C 11 -59 11.3 -60 11.2 -62 L 10.4 -74 C 10.3 -75.6 9.4 -76.4 8 -76.2 L 0 -74.5 Z" fill={flight} />
          <path d="M 0 -49 L 9.5 -57.5 C 11 -59 11.3 -60 11.2 -62 L 10.4 -74 C 10.3 -75.6 9.4 -76.4 8 -76.2 L 0 -74.5 Z" fill="#000" fillOpacity="0.28" />
          <path d="M 0 -48 L 2.6 -56 L 3 -71.5 L 0 -75 Z" fill={flight} />
          <path d="M 0 -48 L 2.6 -56 L 3 -71.5 L 0 -75 Z" fill="#fff" fillOpacity="0.16" />
          <path d="M 0 -48 L 0 -75" stroke="#fff" strokeOpacity="0.45" strokeWidth="0.5" />
        </g>
      </g>
    </g>
  );
}

// Riffelung des Barrels
const GRIP = Array.from({ length: 9 }, (_, i) => `M -3.05 ${-22.2 - i * 1.25} h 6.1`).join(" ");


/** Zeigt einen Weg auf dem Board: Rest abgedunkelt, Felder leuchten und sind nummeriert */
function RouteOverlay({ route }: { route: Dart[] }) {
  const fields = useMemo(() => {
    const m = new Map<string, { dart: Dart; order: number[] }>();
    route.forEach((d, i) => {
      const k = dartLabel(d);
      if (m.has(k)) m.get(k)!.order.push(i + 1);
      else m.set(k, { dart: d, order: [i + 1] });
    });
    return [...m.values()];
  }, [route]);
  return (
    <g className="route-in" pointerEvents="none">
      <circle r={BOARD.doubleOut + 3} fill="#000" fillOpacity="0.62" />
      {fields.map(({ dart }) => (
        <path key={dartLabel(dart)} d={fieldPath(dart)} fillRule="evenodd" fill="var(--color-cyan)" fillOpacity="0.85" stroke="#fff" strokeWidth="1.8" />
      ))}
      {fields.map(({ dart, order }) => {
        const c = centerOf(dart.segment, dart.multiplier);
        // Nummer neben das schmale Feld setzen, damit das Feld sichtbar bleibt
        const r = Math.hypot(c.x, c.y);
        const k = dart.multiplier === 1 && dart.segment !== 25 ? 1 : r ? (r - 24) / r : 0;
        const x = c.x * k, y = dart.segment === 25 ? -30 : -c.y * k;
        const text = `${order.join("+")}`;
        const w = order.length > 1 ? 34 + (order.length - 2) * 14 : 26;
        return (
          <g key={dartLabel(dart)} transform={`translate(${x} ${y})`}>
            <rect x={-w / 2} y={-13} width={w} height={26} rx={13} fill="#fff" stroke="#000" strokeWidth="1.5" />
            <text fill="#111" fontSize="17" fontWeight="700" textAnchor="middle" dominantBaseline="central">{text}</text>
          </g>
        );
      })}
    </g>
  );
}

export function ThrowBoard({ darts, onThrow, route }: {
  darts: Point[];
  /** leer = Board reagiert nicht auf Tippen */
  onThrow?: (aim: Aim) => void;
  /** Weg, der als Lösung hervorgehoben wird */
  route?: Dart[];
}) {
  const ref = useRef<SVGSVGElement>(null);
  const [sisal, setSisal] = useState<string | null>(null);
  useEffect(() => setSisal(makeSisal()), []);
  const [press, setPress] = useState<{ id: number; px: number; py: number; w: number; bx: number; by: number; aim: Aim | null } | null>(null);

  const locate = (e: React.PointerEvent) => {
    const svg = ref.current, m = svg?.getScreenCTM();
    if (!svg || !m) return null;
    const box = svg.getBoundingClientRect();
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { id: e.pointerId, px: e.clientX - box.left, py: e.clientY - box.top, w: box.width, bx: p.x, by: p.y, aim: aimAt(p.x, -p.y) };
  };
  const down = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!onThrow || press || e.button !== 0) return;
    const p = locate(e);
    if (!p?.aim) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setPress(p);
  };
  const move = (e: React.PointerEvent) => { if (press?.id === e.pointerId) setPress(locate(e)); };
  const up = (e: React.PointerEvent) => {
    if (press?.id !== e.pointerId) return;
    const aim = locate(e)?.aim;
    setPress(null);
    if (aim) onThrow?.(aim);
  };

  const active = onThrow ? press : null;
  const LENS = active && active.w < 500 ? 104 : 132;
  // Lupe über dem Finger, am oberen Rand daneben
  const above = !!active && active.py > LENS + 30;
  const lensLeft = active ? Math.min(Math.max(above ? active.px - LENS / 2 : active.px + (active.px > active.w / 2 ? -LENS - 50 : 50), 0), active.w - LENS) : 0;
  const lensTop = active ? (above ? active.py - LENS - 36 : Math.max(0, active.py - LENS / 2)) : 0;

  return (
    <div className="relative h-full w-full">
      <svg ref={ref} viewBox={`${-VIEW} ${-VIEW} ${VIEW * 2} ${VIEW * 2}`} role={onThrow ? "application" : "img"} aria-label="Dartboard"
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => setPress(null)}
        className={`absolute inset-0 h-full w-full touch-none select-none ${onThrow ? "cursor-crosshair" : ""}`}
        style={{ WebkitTouchCallout: "none" }}>
        <defs>
          <radialGradient id="tb-ring"><stop offset="0.76" stopColor="#0a0a0c" /><stop offset="0.9" stopColor="#1b1c21" /><stop offset="1" stopColor="#0b0b0e" /></radialGradient>
          <radialGradient id="tb-light" cx="0.4" cy="0.25" r="0.9"><stop offset="0" stopColor="#fff" stopOpacity="0.13" /><stop offset="0.5" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.3" /></radialGradient>
          <clipPath id="tb-clip"><circle r={BOARD.doubleOut} /></clipPath>
          <filter id="tb-blur" x="-50%" y="-20%" width="200%" height="140%"><feGaussianBlur stdDeviation="1.6" /></filter>
          <linearGradient id="tb-steel"><stop offset="0" stopColor="#6d737d" /><stop offset="0.4" stopColor="#f4f6f8" /><stop offset="1" stopColor="#5b616b" /></linearGradient>
          <linearGradient id="tb-barrel"><stop offset="0" stopColor="#3c4049" /><stop offset="0.28" stopColor="#c9ced6" /><stop offset="0.42" stopColor="#f7f8fa" /><stop offset="0.62" stopColor="#8b919c" /><stop offset="1" stopColor="#25282e" /></linearGradient>
          <linearGradient id="tb-shaft"><stop offset="0" stopColor="#0c0c0f" /><stop offset="0.4" stopColor="#5a5d66" /><stop offset="1" stopColor="#0c0c0f" /></linearGradient>
          {COLORS.map((c, i) => (
            <linearGradient key={c} id={`tb-flight-${i}`} x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stopColor={c} /><stop offset="0.55" stopColor={c} /><stop offset="1" stopColor="#15151b" /></linearGradient>
          ))}
        </defs>
        <Face sisal={sisal} />
        {active?.aim && <path d={fieldPath(active.aim.dart)} fillRule="evenodd" fill="var(--color-cyan)" fillOpacity="0.45" stroke="#fff" strokeWidth="1.5" pointerEvents="none" />}
        {route && <RouteOverlay route={route} />}
        {!route && darts.map((d, i) => <DartShape key={i} {...d} color={i % 3} fresh={i === darts.length - 1} />)}
      </svg>
      {active && (
        <div className="pointer-events-none absolute z-10" style={{ left: lensLeft, top: lensTop, width: LENS }}>
          <svg viewBox={`${active.bx - 34} ${active.by - 34} 68 68`} width={LENS} height={LENS} className="rounded-full border-2 border-white bg-bg shadow-2xl">
            <use href="#throw-board" />
            {active.aim && <path d={fieldPath(active.aim.dart)} fillRule="evenodd" fill="var(--color-cyan)" fillOpacity="0.5" stroke="#fff" strokeWidth="0.8" />}
            <path d={`M ${active.bx - 5} ${active.by} h 10 M ${active.bx} ${active.by - 5} v 10`} stroke="var(--color-pink)" strokeWidth="1.2" />
          </svg>
          <div className="relative mx-auto -mt-4 w-fit rounded-full border border-white/40 bg-bg px-3 py-0.5 font-display text-xl font-bold">{active.aim ? dartLabel(active.aim.dart) : "Abbrechen"}</div>
        </div>
      )}
    </div>
  );
}
