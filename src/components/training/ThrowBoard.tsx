"use client";
import { memo, useMemo, useRef, useState } from "react";
import { BOARD, SEGMENTS, centerOf } from "@/lib/training/aim";
import { aimAt, type Aim, type Point } from "@/lib/training/throwing";
import { dartLabel, type Dart } from "@/lib/game";

// Realistisches Dartboard zum Antippen, eigene Zeichnung ohne Marken.
// Maße in mm, Mitte = 0/0, im SVG zeigt y nach unten.
const VIEW = 226;
const BLACK = "#15161a", CREAM = "#e8d9b0", RED = "#c8202f", GREEN = "#0d7a43", WIRE = "#c9ced6";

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

const Face = memo(function Face() {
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
      {/* Sisal-Struktur und Licht von oben */}
      <circle r={BOARD.doubleOut} fill="url(#tb-sisal)" />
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

function DartShape({ x, y, color, fresh }: Point & { color: string; fresh?: boolean }) {
  return (
    <g transform={`translate(${x} ${-y})`} pointerEvents="none">
      <path d="M 0 0 L 25 -26" stroke="#000" strokeOpacity="0.35" strokeWidth="5" strokeLinecap="round" />
      <g className={fresh ? "dart-in" : undefined}>
        <path d="M 0 0 L 4 -10" stroke="#e5e7eb" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M 4 -10 L 10 -25" stroke="#8d95a3" strokeWidth="5.5" strokeLinecap="round" />
        <path d="M 5 -12.5 L 9 -22.5" stroke="#dfe3ea" strokeWidth="1.6" strokeDasharray="1.2 1.6" />
        <path d="M 10 -25 L 14 -35" stroke="#1b1b21" strokeWidth="2.6" />
        <path d="M 14 -35 L 7 -44 L 11 -55 L 19 -52 L 27 -47 L 24 -37 Z" fill={color} stroke="#000" strokeOpacity="0.5" strokeWidth="0.8" strokeLinejoin="round" />
        <path d="M 14 -35 L 19 -52" stroke="#fff" strokeOpacity="0.75" strokeWidth="1.2" />
      </g>
    </g>
  );
}

const COLORS = ["var(--color-pink)", "var(--color-cyan)", "#f5c542"];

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
          <pattern id="tb-sisal" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(24)">
            <circle cx="1" cy="1.5" r="0.5" fill="#000" fillOpacity="0.22" /><circle cx="4.5" cy="3" r="0.5" fill="#fff" fillOpacity="0.12" />
            <circle cx="2.5" cy="5.5" r="0.45" fill="#fff" fillOpacity="0.1" /><circle cx="6" cy="6" r="0.5" fill="#000" fillOpacity="0.2" />
          </pattern>
        </defs>
        <Face />
        {active?.aim && <path d={fieldPath(active.aim.dart)} fillRule="evenodd" fill="var(--color-cyan)" fillOpacity="0.45" stroke="#fff" strokeWidth="1.5" pointerEvents="none" />}
        {route && <RouteOverlay route={route} />}
        {!route && darts.map((d, i) => <DartShape key={i} {...d} color={COLORS[i % 3]} fresh={i === darts.length - 1} />)}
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
