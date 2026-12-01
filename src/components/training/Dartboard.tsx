"use client";
import { useMemo, useRef } from "react";
import { BOARD, SEGMENTS, analyzeAim, targetPoint, type AimCell } from "@/lib/training/aim";

// Dartboard in Millimetern. Mitte = 0/0. Im SVG zeigt y nach unten, deshalb wird y gespiegelt.
const VIEW = 225;

function pt(r: number, deg: number) {
  const a = (deg * Math.PI) / 180;
  return `${(r * Math.sin(a)).toFixed(2)} ${(-r * Math.cos(a)).toFixed(2)}`;
}
function sector(r1: number, r2: number, a1: number, a2: number) {
  return `M ${pt(r1, a1)} L ${pt(r2, a1)} A ${r2} ${r2} 0 0 1 ${pt(r2, a2)} L ${pt(r1, a2)} A ${r1} ${r1} 0 0 0 ${pt(r1, a1)} Z`;
}

const DARK = "#17171c", LIGHT = "#e9dfc4", RED = "#d23a3f", GREEN = "#1f8a4c";

export interface BoardDart { x: number; y: number; current?: boolean }

export function Dartboard({ darts = [], onTap, heat, best, target, className = "" }: {
  darts?: BoardDart[];
  /** Zielstelle, auf die geworfen wird (gestrichelter Kreis) */
  target?: { x: number; y: number } | null;
  onTap?: (x: number, y: number) => void;
  heat?: AimCell[];
  best?: { x: number; y: number } | null;
  className?: string;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const segments = useMemo(() => SEGMENTS.map((n, i) => {
    const a1 = i * 18 - 9, a2 = a1 + 18;
    const even = i % 2 === 0;
    return (
      <g key={n}>
        <path d={sector(BOARD.outerBull, BOARD.trebleIn, a1, a2)} fill={even ? DARK : LIGHT} />
        <path d={sector(BOARD.trebleIn, BOARD.trebleOut, a1, a2)} fill={even ? RED : GREEN} />
        <path d={sector(BOARD.trebleOut, BOARD.doubleIn, a1, a2)} fill={even ? DARK : LIGHT} />
        <path d={sector(BOARD.doubleIn, BOARD.doubleOut, a1, a2)} fill={even ? RED : GREEN} />
        <text x={194 * Math.sin((i * 18 * Math.PI) / 180)} y={-194 * Math.cos((i * 18 * Math.PI) / 180)} fill="white" fontSize="20" fontWeight="700" textAnchor="middle" dominantBaseline="central" style={{ fontFamily: "var(--font-display, sans-serif)" }}>{n}</text>
      </g>
    );
  }), []);

  const max = heat?.length ? Math.max(...heat.map((c) => c.e)) : 1;
  const min = heat?.length ? Math.min(...heat.map((c) => c.e)) : 0;
  const step = heat && heat.length > 1 ? Math.abs(heat[1].x - heat[0].x) || 6 : 6;

  const tap = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!onTap || !ref.current) return;
    const m = ref.current.getScreenCTM();
    if (!m) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    if (Math.hypot(p.x, p.y) > VIEW) return;
    onTap(Math.round(p.x * 10) / 10, Math.round(-p.y * 10) / 10);
  };

  return (
    <svg ref={ref} viewBox={`${-VIEW} ${-VIEW} ${VIEW * 2} ${VIEW * 2}`} onPointerDown={tap}
      className={`touch-none select-none ${onTap ? "cursor-crosshair" : ""} ${className}`} role={onTap ? "button" : "img"} aria-label="Dartboard">
      <circle r={VIEW - 2} fill="#0b0b0e" stroke="var(--color-line)" strokeWidth="2" />
      <circle r={BOARD.doubleOut + 1} fill="#000" />
      {segments}
      <circle r={BOARD.outerBull} fill={GREEN} />
      <circle r={BOARD.bull} fill={RED} />
      {heat && (
        <g opacity="0.78" pointerEvents="none">
          {heat.map((c, i) => {
            const t = (c.e - min) / (max - min || 1);
            return <rect key={i} x={c.x - step / 2} y={-c.y - step / 2} width={step + 0.4} height={step + 0.4} fill={`hsl(${270 - t * 220}, 90%, ${15 + t * 50}%)`} />;
          })}
        </g>
      )}
      {target && (
        <g pointerEvents="none">
          <circle cx={target.x} cy={-target.y} r="11" fill="none" stroke="var(--color-pink, #ff4fa3)" strokeWidth="2.5" strokeDasharray="4 3" />
          <circle cx={target.x} cy={-target.y} r="1.8" fill="var(--color-pink, #ff4fa3)" />
        </g>
      )}
      {best && (
        <g pointerEvents="none">
          <circle cx={best.x} cy={-best.y} r="9" fill="none" stroke="white" strokeWidth="3" />
          <circle cx={best.x} cy={-best.y} r="2.5" fill="white" />
        </g>
      )}
      {darts.map((d, i) => (
        <g key={i} pointerEvents="none">
          <circle cx={d.x} cy={-d.y} r={d.current ? 6 : 4} fill={d.current ? "var(--color-cyan)" : "rgba(95,227,240,0.55)"} stroke="#000" strokeWidth="1.5" />
        </g>
      ))}
    </svg>
  );
}

/** Ergebnis-Ansicht: Wärmekarte mit der besten Zielstelle */
export function AimHeatmap({ points, target = "Bull" }: { points: { x: number; y: number }[]; target?: string }) {
  const r = useMemo(() => analyzeAim(points, 5, target), [points, target]);
  const bx = r.spread.biasX, by = r.spread.biasY;
  const off = Math.hypot(bx, by);
  return (
    <div className="grid items-center gap-4 sm:grid-cols-[1fr_1fr]">
      <Dartboard heat={r.cells} best={r.best} darts={points} target={targetPoint(target)} className="mx-auto w-full max-w-md" />
      <div className="text-left">
        <div className="text-sm uppercase tracking-widest text-muted">Deine Empfehlung</div>
        <p className="mt-1 text-lg text-white">{r.advice}</p>
        <dl className="mt-3 divide-y divide-line text-sm">
          {[["Auf T20", r.t20], ["Auf T19", r.t19], ["Auf Bull", r.bull], [`Beste Stelle (${r.best.label})`, r.best.e]].map(([k, e]) => (
            <div key={k as string} className="flex justify-between py-1.5"><dt className="text-muted">{k}</dt><dd className="font-semibold tabular">Ø {((e as number) * 3).toFixed(1)}</dd></div>
          ))}
        </dl>
        <p className="mt-3 text-sm text-muted">
          {off < 5
            ? `Deine Darts landen im Schnitt mittig um ${target}.`
            : `Deine Darts landen im Schnitt ${off.toFixed(0)} mm neben ${target}: ${Math.abs(bx).toFixed(0)} mm ${bx >= 0 ? "rechts" : "links"}, ${Math.abs(by).toFixed(0)} mm ${by >= 0 ? "zu hoch" : "zu tief"}.`}
        </p>
        <p className="mt-3 text-xs text-muted">
          Helle Stellen bringen dir im Schnitt die meisten Punkte, der weiße Kreis ist die beste. Berechnet aus deiner Streuung von {r.spread.sigma.toFixed(1)} mm nach der Methode von Tibshirani u. a. (2011).
        </p>
      </div>
    </div>
  );
}
