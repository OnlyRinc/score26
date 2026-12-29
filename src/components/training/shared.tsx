"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { cx } from "@/components/ui";

export interface Who {
  /** Spieler-ID oder "gast:Name" */
  key: string;
  name: string;
  playerId?: string;
}

/** Link zum Start eines Trainingsspiels für den gewählten Spieler */
export function startHref(game: string, who: Who, src?: "smart" | "wrong") {
  const p = who.playerId ? `&player=${who.playerId}` : `&guest=${encodeURIComponent(who.name)}`;
  return `/training/new/?game=${game}${p}${src ? `&src=${src}` : ""}`;
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-3 mt-8 flex items-center gap-3 first:mt-0">
      <h2 className="flex-1 font-display text-xl uppercase tracking-wide text-muted">{children}</h2>
      {right}
    </div>
  );
}

export function Pill({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={cx("inline-flex items-center rounded-full border border-line bg-surface-2 px-2.5 py-0.5 text-xs text-white/70", className)}>{children}</span>;
}

export function SmallLink({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className="text-sm font-semibold text-pink underline-offset-4 hover:underline">{children}</Link>;
}

/** Mini-Verlaufskurve */
export function Sparkline({ values, className = "" }: { values: number[]; className?: string }) {
  if (values.length < 2) return <div className={cx("grid h-12 place-items-center text-xs text-muted", className)}>noch zu wenig Daten</div>;
  const w = 160, h = 48, pad = 4;
  const min = Math.min(...values), max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => [pad + (i / (values.length - 1)) * (w - 2 * pad), h - pad - ((v - min) / span) * (h - 2 * pad)]);
  const last = pts[pts.length - 1];
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={cx("h-12 w-full", className)} preserveAspectRatio="none" aria-hidden>
      <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke="var(--color-pink)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <circle cx={last[0]} cy={last[1]} r="3" fill="var(--color-cyan)" />
    </svg>
  );
}
