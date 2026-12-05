"use client";
import type { ReactNode } from "react";
import { dartLabel, suggestCheckout } from "@/lib/game";
import { cx } from "@/components/ui";
import { sound180, soundTon } from "@/lib/sound/effects";

// ---------- Bausteine ----------
export function Board({ children }: { children: ReactNode }) {
  return <div className="rounded-3xl border border-line bg-surface/90 p-4 sm:p-6">{children}</div>;
}
export function Big({ label, value, accent }: { label: string; value: ReactNode; accent?: string }) {
  return (
    <div className="min-w-0 text-center">
      <div className="text-xs uppercase tracking-widest text-muted sm:text-sm">{label}</div>
      <div className={cx("font-display text-[min(7vh,9vw,4.5rem)] font-bold leading-none tabular", accent)}>{value}</div>
    </div>
  );
}
export function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-xl bg-surface-2 px-3 py-2 text-center">
      <div className="text-[11px] uppercase tracking-widest text-muted">{label}</div>
      <div className="font-display text-xl font-semibold tabular">{value}</div>
    </div>
  );
}
export function Suggest({ remaining, darts }: { remaining: number; darts: number }) {
  const s = suggestCheckout(remaining, "double", Math.min(3, darts));
  if (!s) return null;
  return <div className="mt-2 text-center font-display text-2xl tracking-wide text-cyan">{s.map(dartLabel).join(" · ")}</div>;
}
export function BigButton({ children, onClick, className, disabled }: { children: ReactNode; onClick: () => void; className?: string; disabled?: boolean }) {
  return (
    <button disabled={disabled} onClick={onClick}
      className={cx("rounded-2xl border border-line font-display text-[min(5vh,7vw,2.6rem)] font-bold uppercase transition active:scale-[0.97] disabled:opacity-30", className)}>
      {children}
    </button>
  );
}
export function UndoButton({ onUndo, disabled }: { onUndo: () => void; disabled: boolean }) {
  return (
    <button disabled={disabled} onClick={onUndo}
      className="rounded-2xl border border-live/40 bg-live/10 py-4 font-display text-2xl font-semibold uppercase text-live active:bg-live/30 disabled:opacity-30">
      ↶ Rückgängig
    </button>
  );
}
export const targetName = (seg: number, prefix = "") => (seg === 25 ? (prefix === "D" ? "Bull" : "Bull") : `${prefix}${seg}`);
export const visitSound = (v: number) => (v === 180 ? sound180 : v >= 100 ? soundTon : undefined);


export type Push = (e: import("@/lib/training/training").TrainingEvent, sound?: () => void) => void;
