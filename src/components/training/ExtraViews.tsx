"use client";
import { useState } from "react";
import { isCheckoutPossible, minDartsToFinish } from "@/lib/game";
import type { TrainingEvent } from "@/lib/training/training";
import {
  G167_TARGETS, HALVE_TARGETS, catch40Points, computeBull, computeC201, computeCatch40, computeCountup, computeDrund,
  computeAimcheck, computeFdouble, computeG167, computeHalveIt, computeJdc, computePriestley, halveLabel, halveMax, jdcGrade, type ExtraSettings,
} from "@/lib/training/extra";
import { TotalPad } from "@/components/match/TotalPad";
import { Modal, cx } from "@/components/ui";
import { soundHighFinish, soundLeg, soundTon } from "@/lib/sound/effects";
import { hitAt, targetPoint } from "@/lib/training/aim";
import { Dartboard } from "./Dartboard";
import { CocardsView } from "./Cocards";
import { Big, BigButton, Board, Stat, Suggest, UndoButton, visitSound, type Push } from "./play-ui";

type P = { events: TrainingEvent[]; push: Push; onUndo: () => void };

export function ExtraGameView({ settings: t, ...p }: P & { settings: ExtraSettings }) {
  switch (t.game) {
    case "jdc": return <JdcView {...p} />;
    case "drund": return <DrundView s={t.s} {...p} />;
    case "fdouble": return <FdoubleView s={t.s} {...p} />;
    case "catch40": return <Catch40View s={t.s} {...p} />;
    case "g167": return <G167View s={t.s} {...p} />;
    case "priestley": return <PriestleyView s={t.s} {...p} />;
    case "halveit": return <HalveItView s={t.s} {...p} />;
    case "bull": return <BullView s={t.s} {...p} />;
    case "c201": return <C201View s={t.s} {...p} />;
    case "countup": return <CountupView s={t.s} {...p} />;
    case "aimcheck": return <AimcheckView s={t.s} {...p} />;
    case "cocards": return <CocardsView key={t.s.deck.join(",")} s={t.s} {...p} />;
  }
}

// ---------- Bausteine ----------

/** Ein Dart auf eine Zahl: Daneben / S / D / T (beim Bull: Daneben / 25 / Bull) */
function DartButtons({ target, push, onlyHit, sound }: { target: number; push: Push; onlyHit?: boolean; sound?: (v: number) => (() => void) | undefined }) {
  const opts = onlyHit
    ? [{ v: 0, label: "Daneben", cls: "bg-surface-2" }, { v: target === 25 ? 2 : 1, label: "Treffer", cls: "bg-pink/30" }]
    : target === 25
      ? [{ v: 0, label: "Daneben", cls: "bg-surface-2" }, { v: 1, label: "25", cls: "bg-sage-dark/60" }, { v: 2, label: "Bull", cls: "bg-pink/30" }]
      : [{ v: 0, label: "Daneben", cls: "bg-surface-2" }, { v: 1, label: `S${target}`, cls: "bg-sage-dark/60" }, { v: 2, label: `D${target}`, cls: "bg-cyan/20" }, { v: 3, label: `T${target}`, cls: "bg-pink/30" }];
  return (
    <div className={cx("grid min-h-0 flex-1 gap-3", opts.length === 4 ? "grid-cols-2 sm:grid-cols-4" : opts.length === 3 ? "grid-cols-3" : "grid-cols-2")}>
      {opts.map((o) => <BigButton key={o.v} className={o.cls} onClick={() => push({ v: o.v }, sound?.(o.v))}>{o.label}</BigButton>)}
    </div>
  );
}

function DartDots({ thrown }: { thrown: number }) {
  const cur = (thrown % 3) + 1;
  return (
    <div className="mt-3 flex justify-center gap-2">
      {[1, 2, 3].map((d) => <span key={d} className={cx("h-3 w-10 rounded-full", d < cur ? "bg-pink" : d === cur ? "bg-pink/40" : "bg-surface-2")} />)}
    </div>
  );
}

function Chips({ items, index }: { items: string[]; index: number }) {
  return (
    <div className="mt-3 flex flex-wrap justify-center gap-1">
      {items.map((n, i) => (
        <span key={i} className={cx("grid h-8 min-w-8 place-items-center rounded-lg px-1 text-sm font-semibold tabular", i < index ? "bg-sage-dark text-white" : i === index ? "bg-pink text-white" : "bg-surface-2 text-muted")}>{n}</span>
      ))}
    </div>
  );
}

/** Checkout-Abfrage: Mit wie vielen Darts? */
function DartsModal({ open, min, onPick, onClose }: { open: boolean; min: number; onPick: (d: number) => void; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="Mit wie vielen Darts gecheckt?">
      <div className="grid grid-cols-3 gap-3">
        {[1, 2, 3].map((d) => <BigButton key={d} disabled={d < min} className="bg-surface-2 py-6 active:bg-pink/40" onClick={() => onPick(d)}>{d}</BigButton>)}
      </div>
    </Modal>
  );
}

// ---------- JDC Challenge ----------
function JdcView({ events, push, onUndo }: P) {
  const st = computeJdc({ variant: "standard" }, events);
  const step = st.step!;
  const grade = jdcGrade(st.total);
  const partName = step.part === 2 ? "Teil 2 · Doppel" : step.part === 1 ? "Teil 1 · Shanghai 10–15" : "Teil 3 · Shanghai 15–20";
  const label = step.part === 2 ? (step.target === 25 ? "Bull" : `D${step.target}`) : String(step.target);
  return (
    <>
      <Board>
        <div className="mb-1 text-center text-sm uppercase tracking-widest text-muted">{partName}</div>
        <div className="grid grid-cols-3 items-end gap-2">
          <Big label="Ziel" value={label} accent="text-pink" />
          <Big label="Punkte" value={st.total} />
          <div className="min-w-0 text-center">
            <div className="text-xs uppercase tracking-widest text-muted sm:text-sm">Stufe</div>
            <div className="mx-auto mt-1 inline-flex items-center gap-2 rounded-full border border-line px-3 py-1 font-display text-2xl uppercase">
              <span className="h-4 w-4 rounded-full border border-white/40" style={{ background: grade.color }} />{grade.name}
            </div>
          </div>
        </div>
        {step.part !== 2 ? (
          <>
            <DartDots thrown={st.visit.length} />
            <div className="mt-2 text-center text-sm text-muted">Single + Doppel + Triple in einer Aufnahme = Shanghai (+100)</div>
          </>
        ) : (
          <div className="mt-2 text-center text-sm text-muted">Ein Dart pro Doppel · Treffer 50 Punkte{step.target === 25 ? " · Bull 100 Punkte" : ""}</div>
        )}
        <div className="mt-3 grid grid-cols-3 gap-2">
          <Stat label="Teil 1" value={st.part1} />
          <Stat label="Teil 2" value={st.part2} />
          <Stat label="Teil 3" value={st.part3} />
        </div>
      </Board>
      {step.part === 2
        ? step.target === 25
          ? <DartButtons target={25} push={push} />
          : <DartButtons target={step.target} push={push} onlyHit />
        : <DartButtons target={step.target} push={(e) => {
            const v = [...st.visit, e.v];
            push(e, st.visit.length === 2 && v.includes(1) && v.includes(2) && v.includes(3) ? soundTon : undefined);
          }} />}
      <UndoButton onUndo={onUndo} disabled={!events.length} />
    </>
  );
}

// ---------- Doppel-Runde ----------
function DrundView({ s, events, push, onUndo }: P & { s: Parameters<typeof computeDrund>[0] }) {
  const st = computeDrund(s, events);
  const t = st.sequence[st.index];
  return (
    <>
      <Board>
        <div className="text-center text-sm uppercase tracking-widest text-muted">Aktuelles Doppel</div>
        <div className="text-center font-display text-[min(18vh,30vw,11rem)] font-bold leading-none text-pink">{t === 25 ? "Bull" : `D${t}`}</div>
        <Chips items={st.sequence.map((n) => (n === 25 ? "B" : String(n)))} index={st.index} />
        <div className="mt-3 text-center text-muted">{st.thrown} Darts · Quote {st.thrown ? Math.round((st.index / st.thrown) * 100) : 0} %</div>
      </Board>
      <DartButtons target={t} push={push} onlyHit />
      <UndoButton onUndo={onUndo} disabled={!events.length} />
    </>
  );
}

// ---------- Lieblingsdoppel ----------
function FdoubleView({ s, events, push, onUndo }: P & { s: Parameters<typeof computeFdouble>[0] }) {
  const st = computeFdouble(s, events);
  return (
    <>
      <Board>
        <div className="grid grid-cols-3 items-end gap-2">
          <Big label="Ziel" value={s.double === 25 ? "Bull" : `D${s.double}`} accent="text-pink" />
          <Big label="Dart" value={`${Math.min(st.thrown + 1, s.darts)}/${s.darts}`} />
          <Big label="Quote" value={`${st.thrown ? Math.round((st.hits / st.thrown) * 100) : 0}%`} accent="text-cyan" />
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <Stat label="Treffer" value={st.hits} />
          <Stat label="Serie" value={st.streak} />
          <Stat label="Beste Serie" value={st.bestStreak} />
        </div>
        <DartDots thrown={st.thrown} />
      </Board>
      <DartButtons target={s.double} push={push} onlyHit />
      <UndoButton onUndo={onUndo} disabled={!events.length} />
    </>
  );
}

// ---------- Catch 40 ----------
function Catch40View({ s, events, push, onUndo }: P & { s: Parameters<typeof computeCatch40>[0] }) {
  const st = computeCatch40(s, events);
  const target = st.target ?? 0;
  const minD = minDartsToFinish(target, "double") ?? 3;
  const options = [2, 3, 4, 5, 6].filter((d) => d >= minD);
  return (
    <>
      <Board>
        <div className="grid grid-cols-3 items-end gap-2">
          <Big label="Finish" value={target} accent="text-pink" />
          <Big label="Zahl" value={`${st.done + 1}/${st.total}`} />
          <Big label="Punkte" value={st.points} accent="text-cyan" />
        </div>
        <Suggest remaining={target} darts={3} />
        <div className="mt-2 text-center text-sm text-muted">Max. 6 Darts · 2 Darts = 3 Punkte · 3 Darts = 2 · 4–6 Darts = 1</div>
      </Board>
      <div className="grid min-h-0 flex-1 grid-cols-3 gap-3">
        {options.map((d) => (
          <BigButton key={d} className="bg-pink/25" onClick={() => push({ v: d }, d <= 2 ? soundHighFinish : soundLeg)}>
            {d} Darts <span className="block text-base font-normal text-white/60">+{catch40Points(d)}</span>
          </BigButton>
        ))}
        <BigButton className="bg-surface-2 text-muted" onClick={() => push({ v: 0 })}>Nicht geschafft</BigButton>
      </div>
      <UndoButton onUndo={onUndo} disabled={!events.length} />
    </>
  );
}

// ---------- 167 ----------
function G167View({ s, events, push, onUndo }: P & { s: Parameters<typeof computeG167>[0] }) {
  const st = computeG167(s, events);
  const target = G167_TARGETS[st.dart];
  return (
    <>
      <Board>
        <div className="grid grid-cols-3 items-end gap-2">
          <Big label="Ziel" value={target === 25 ? "Bull" : `T${target}`} accent="text-pink" />
          <Big label="Runde" value={`${st.round + 1}/${s.rounds}`} />
          <Big label="Punkte" value={st.points} accent="text-cyan" />
        </div>
        <div className="mt-3 flex justify-center gap-2">
          {G167_TARGETS.map((t, i) => (
            <span key={t} className={cx("rounded-lg px-3 py-1 font-display text-xl", i < st.dart ? "bg-sage-dark" : i === st.dart ? "bg-pink" : "bg-surface-2 text-muted")}>{t === 25 ? "Bull" : `T${t}`}</span>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <Stat label="T20" value={st.t20} />
          <Stat label="T19" value={st.t19} />
          <Stat label="Bull" value={st.bulls} />
        </div>
      </Board>
      <DartButtons target={target} push={push} />
      <UndoButton onUndo={onUndo} disabled={!events.length} />
    </>
  );
}

// ---------- Priestley Trebles ----------
function PriestleyView({ s, events, push, onUndo }: P & { s: Parameters<typeof computePriestley>[0] }) {
  const st = computePriestley(s, events);
  const t = st.targets[st.index];
  return (
    <>
      <Board>
        <div className="grid grid-cols-2 items-end gap-2">
          <Big label="Ziel" value={`T${t}`} accent="text-pink" />
          <Big label="Trebles" value={`${st.hits}/${st.targets.length * 3}`} accent="text-cyan" />
        </div>
        <Chips items={st.targets.map((n, i) => (i < st.index ? `${st.perTarget[i]}×` : String(n)))} index={st.index} />
      </Board>
      <div className="text-center text-sm uppercase tracking-widest text-muted">Triple-Treffer mit 3 Darts</div>
      <div className="grid min-h-0 flex-1 grid-cols-2 gap-3 sm:grid-cols-4">
        {[0, 1, 2, 3].map((h) => (
          <BigButton key={h} className={h === 0 ? "bg-surface-2" : "bg-pink/25"} onClick={() => push({ v: h }, h === 3 ? soundTon : undefined)}>{h === 0 ? "Keiner" : `${h}×`}</BigButton>
        ))}
      </div>
      <UndoButton onUndo={onUndo} disabled={!events.length} />
    </>
  );
}

// ---------- Halve-It ----------
function HalveItView({ s, events, push, onUndo }: P & { s: Parameters<typeof computeHalveIt>[0] }) {
  const st = computeHalveIt(s, events);
  const target = HALVE_TARGETS[st.round];
  const hint = target.kind === "num" ? `Nur Darts in der ${target.n} zählen` : target.kind === "double" ? "Jedes Doppel zählt" : target.kind === "triple" ? "Jedes Triple zählt" : "Single-Bull 25, Bull 50";
  return (
    <>
      <Board>
        <div className="grid grid-cols-3 items-end gap-2">
          <Big label="Ziel" value={halveLabel(target)} accent="text-pink" />
          <Big label="Runde" value={`${st.round + 1}/${HALVE_TARGETS.length}`} />
          <Big label="Punkte" value={st.score} accent="text-cyan" />
        </div>
        <Chips items={HALVE_TARGETS.map((t) => halveLabel(t).replace("Doppel", "D").replace("Triple", "T").replace("Bull", "B"))} index={st.round} />
        <div className="mt-2 text-center text-sm text-muted">{hint}. Trage die Punkte auf dem Ziel ein. 0 = Punktestand wird halbiert.</div>
      </Board>
      <div className="min-h-0 flex-1">
        <TotalPad onSubmit={(v) => push({ v: Math.min(v, halveMax(target)) }, v === 0 ? undefined : visitSound(v))} remaining={0} canCheckout={false} onUndo={onUndo} />
      </div>
    </>
  );
}

// ---------- Bull-Training ----------
function BullView({ s, events, push, onUndo }: P & { s: Parameters<typeof computeBull>[0] }) {
  const st = computeBull(s, events);
  const any = st.bulls + st.outer;
  return (
    <>
      <Board>
        <div className="grid grid-cols-3 items-end gap-2">
          <Big label="Treffer" value={any} accent="text-pink" />
          <Big label="Dart" value={`${Math.min(st.thrown + 1, s.darts)}/${s.darts}`} />
          <Big label="Quote" value={`${st.thrown ? Math.round((any / st.thrown) * 100) : 0}%`} accent="text-cyan" />
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <Stat label="Bull (50)" value={st.bulls} />
          <Stat label="25" value={st.outer} />
          <Stat label="Punkte" value={st.points} />
        </div>
        <DartDots thrown={st.thrown} />
      </Board>
      <DartButtons target={25} push={push} />
      <UndoButton onUndo={onUndo} disabled={!events.length} />
    </>
  );
}

// ---------- 201 Challenge ----------
function C201View({ s, events, push, onUndo }: P & { s: Parameters<typeof computeC201>[0] }) {
  const st = computeC201(s, events);
  const [ask, setAsk] = useState(false);
  const can = isCheckoutPossible(st.remaining, "double", 3);
  const minD = minDartsToFinish(st.remaining, "double") ?? 3;
  const onSubmit = (v: number) => {
    if (v === st.remaining && can) {
      if (minD >= 3) push({ v, d: 3 }, soundLeg);
      else setAsk(true);
    } else push({ v }, visitSound(v));
  };
  return (
    <>
      <Board>
        <div className="grid grid-cols-3 items-end gap-2">
          <Big label="Rest" value={st.remaining} accent="text-pink" />
          <Big label="Darts" value={st.darts} />
          <Big label="Aufnahme" value={st.visits + 1} accent="text-cyan" />
        </div>
        <Suggest remaining={st.remaining} darts={3} />
      </Board>
      <div className="min-h-0 flex-1"><TotalPad onSubmit={onSubmit} remaining={st.remaining} canCheckout={can} onUndo={onUndo} /></div>
      <DartsModal open={ask} min={minD} onClose={() => setAsk(false)} onPick={(d) => { setAsk(false); push({ v: st.remaining, d }, st.remaining >= 100 ? soundHighFinish : soundLeg); }} />
    </>
  );
}

// ---------- Count-Up ----------
function CountupView({ s, events, push, onUndo }: P & { s: Parameters<typeof computeCountup>[0] }) {
  const st = computeCountup(s, events);
  return (
    <>
      <Board>
        <div className="grid grid-cols-3 items-end gap-2">
          <Big label="Punkte" value={st.points} accent="text-pink" />
          <Big label="Aufnahme" value={`${Math.min(st.visits + 1, s.visits)}/${s.visits}`} />
          <Big label="Höchste" value={st.highest} accent="text-cyan" />
        </div>
        <div className="mt-3 flex justify-center gap-2 text-lg tabular text-muted">
          {events.slice(0, s.visits).map((e, i) => <span key={i} className="rounded-lg bg-surface-2 px-2">{e.v}</span>)}
        </div>
      </Board>
      <div className="min-h-0 flex-1"><TotalPad onSubmit={(v) => push({ v }, visitSound(v))} remaining={0} canCheckout={false} onUndo={onUndo} /></div>
    </>
  );
}


// ---------- Ziel-Check ----------
function AimcheckView({ s, events, push, onUndo }: P & { s: Parameters<typeof computeAimcheck>[0] }) {
  const st = computeAimcheck(s, events);
  const inVisit = st.thrown % 3;
  const shown = st.points.map((p, i) => ({ ...p, current: i >= st.thrown - (inVisit || 3) }));
  const last = st.points.at(-1);
  const target = s.target ?? "Bull";
  return (
    <>
      <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface/90 px-4 py-2">
        <div className="flex-1">
          <div className="font-display text-2xl uppercase leading-none">Ziel: <span className="text-pink">{target}</span></div>
          <div className="text-xs text-muted">Wirf normal auf {target} und tippe an, wo der Dart steckt. Auch neben dem Board.</div>
        </div>
        <div className="text-right">
          <div className="font-display text-3xl tabular leading-none">{Math.min(st.thrown + 1, s.darts)}<span className="text-muted">/{s.darts}</span></div>
          <div className="text-xs text-cyan">{last ? `Letzter: ${hitAt(last.x, last.y).label}` : "Dart"}</div>
        </div>
      </div>
      <div className="grid min-h-0 flex-1 place-items-center">
        <Dartboard darts={shown} target={targetPoint(target)} onTap={(x, y) => push({ v: hitAt(x, y).score, x, y })} className="h-full max-h-full w-full max-w-[min(100%,72vh)]" />
      </div>
      <UndoButton onUndo={onUndo} disabled={!events.length} />
    </>
  );
}
