"use client";
import { useState } from "react";
import { useStore } from "@/lib/store/store";
import type { PlanItem, TrainingSession } from "@/lib/store/types";
import { addDays, dayKey, isPlanDone, parseDay, planTitle, weekStart } from "@/lib/training/coach";
import { GAME_INFO, type TrainingGame } from "@/lib/training/training";
import { Button, Field, Modal, Segmented, Stepper, cx, inputCls } from "@/components/ui";
import { startHref, type Who } from "./shared";

const GAMES = Object.keys(GAME_INFO) as TrainingGame[];
const WEEKDAYS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];

/** Vorlage nach Coach-Empfehlung: 4 kurze Einheiten pro Woche */
const TEMPLATE: { offset: number; game: TrainingGame; minutes: number }[] = [
  { offset: 0, game: "scoring", minutes: 30 },
  { offset: 2, game: "bobs27", minutes: 30 },
  { offset: 4, game: "checkout", minutes: 30 },
  { offset: 5, game: "c121", minutes: 30 },
];

export function CalendarView({ who, plans, trainings }: { who: Who; plans: PlanItem[]; trainings: TrainingSession[] }) {
  const today = dayKey();
  const [week, setWeek] = useState(() => weekStart(today));
  const [addFor, setAddFor] = useState<string | null>(null);
  const addPlan = useStore((s) => s.addPlan);
  const updatePlan = useStore((s) => s.updatePlan);
  const deletePlan = useStore((s) => s.deletePlan);

  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  const inWeek = plans.filter((p) => p.date >= days[0] && p.date <= days[6]);
  const trainMin = inWeek.filter((p) => p.kind !== "event").reduce((a, p) => a + p.minutes, 0);
  const doneMin = inWeek.filter((p) => p.kind !== "event" && isPlanDone(p, trainings)).reduce((a, p) => a + p.minutes, 0);
  const from = parseDay(days[0]), to = parseDay(days[6]);
  const label = `${from.toLocaleDateString("de-DE", { day: "numeric", month: "short" })} – ${to.toLocaleDateString("de-DE", { day: "numeric", month: "short", year: "numeric" })}`;

  const applyTemplate = () => {
    for (const t of TEMPLATE) {
      const date = addDays(week, t.offset);
      if (!plans.some((p) => p.date === date && p.game === t.game)) addPlan({ playerKey: who.key, date, kind: "game", game: t.game, minutes: t.minutes });
    }
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={() => setWeek(addDays(week, -7))} className="!px-3">‹</Button>
        <div className="min-w-48 flex-1 text-center font-display text-xl uppercase">{label}</div>
        <Button size="sm" onClick={() => setWeek(addDays(week, 7))} className="!px-3">›</Button>
        {week !== weekStart(today) && <Button size="sm" variant="ghost" onClick={() => setWeek(weekStart(today))}>Heute</Button>}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface p-3">
        <div className="flex-1 text-sm">
          <span className="font-semibold">{doneMin}</span> <span className="text-muted">von</span> <span className="font-semibold">{trainMin} Min.</span> <span className="text-muted">diese Woche erledigt</span>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full rounded-full bg-gradient-to-r from-pink-dark to-pink transition-all" style={{ width: `${trainMin ? (doneMin / trainMin) * 100 : 0}%` }} />
          </div>
        </div>
        <Button size="sm" onClick={applyTemplate}>Vorlage: 4 × 30 Min.</Button>
      </div>

      <div className="grid gap-2 md:grid-cols-7">
        {days.map((d, i) => {
          const items = plans.filter((p) => p.date === d).sort((a, b) => (a.kind === "event" ? -1 : 0) - (b.kind === "event" ? -1 : 0) || a.createdAt - b.createdAt);
          const isToday = d === today;
          return (
            <div key={d} className={cx("flex min-h-28 flex-col rounded-2xl border p-2", isToday ? "border-pink/60 bg-pink/10" : "border-line bg-surface", d < today && "opacity-75")}>
              <div className="mb-1.5 flex items-baseline justify-between px-1">
                <span className={cx("font-display text-lg uppercase", isToday && "text-pink")}>{WEEKDAYS[i]}</span>
                <span className="text-xs text-muted">{parseDay(d).getDate()}.</span>
              </div>
              <div className="flex-1 space-y-1.5">
                {items.map((p) => {
                  const done = isPlanDone(p, trainings);
                  return (
                    <div key={p.id} className={cx("group rounded-xl border px-2 py-1.5 text-sm", p.kind === "event" ? "border-cyan/50 bg-cyan/10" : done ? "border-win/40 bg-win/10" : "border-line bg-surface-2")}>
                      <div className="flex items-start gap-1">
                        <button className={cx("leading-tight text-left font-semibold flex-1", done && p.kind !== "event" && "line-through text-white/60")}
                          onClick={() => p.kind !== "game" && updatePlan(p.id, { done: !p.done })}>
                          {p.kind === "event" ? "🏆 " : done ? "✓ " : ""}{planTitle(p)}
                        </button>
                        <button aria-label="Entfernen" onClick={() => deletePlan(p.id)} className="px-1 text-muted hover:text-live">×</button>
                      </div>
                      <div className="flex items-center justify-between text-xs text-muted">
                        <span>{p.kind === "event" ? "Termin" : `${p.minutes} Min.`}</span>
                        {p.kind === "game" && p.game && !done && d >= today && <a href={startHref(p.game, who)} className="font-semibold text-pink">Start</a>}
                      </div>
                    </div>
                  );
                })}
              </div>
              <button onClick={() => setAddFor(d)} className="mt-1.5 rounded-lg border border-dashed border-line py-1 text-sm text-muted transition hover:border-pink hover:text-white">+ planen</button>
            </div>
          );
        })}
      </div>

      <AddDialog date={addFor} onClose={() => setAddFor(null)} onAdd={(p) => { if (addFor) addPlan({ ...p, playerKey: who.key, date: addFor }); setAddFor(null); }} />
    </div>
  );
}

function AddDialog({ date, onClose, onAdd }: { date: string | null; onClose: () => void; onAdd: (p: Pick<PlanItem, "kind" | "game" | "minutes" | "title">) => void }) {
  const [kind, setKind] = useState<PlanItem["kind"]>("game");
  const [game, setGame] = useState<TrainingGame>("bobs27");
  const [minutes, setMinutes] = useState(30);
  const [title, setTitle] = useState("");
  if (!date) return null;
  const ok = kind === "game" || title.trim().length > 0;
  return (
    <Modal open onClose={onClose} title={parseDay(date).toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" })}>
      <div className="space-y-4">
        <Segmented value={kind} onChange={setKind} options={[{ value: "game", label: "Trainingsspiel" }, { value: "free", label: "Freies Training" }, { value: "event", label: "Turnier / Termin" }]} />
        {kind === "game" && (
          <div className="grid grid-cols-2 gap-2">
            {GAMES.map((g) => (
              <button key={g} onClick={() => setGame(g)} className={cx("rounded-xl border px-3 py-2.5 text-left", game === g ? "border-pink bg-pink/20" : "border-line bg-surface-2")}>
                <div className="font-display text-lg uppercase leading-tight">{GAME_INFO[g].name}</div>
              </button>
            ))}
          </div>
        )}
        {kind !== "game" && (
          <Field label={kind === "event" ? "Name des Termins" : "Was trainierst du?"}>
            <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={kind === "event" ? "z. B. Liga-Abend, 2. Kühl Open" : "z. B. Technik, Video-Analyse"} />
          </Field>
        )}
        {kind !== "event" && (
          <Field label="Dauer"><Stepper value={minutes} min={5} max={120} step={5} label="Min." onChange={setMinutes} /></Field>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>Abbrechen</Button>
          <Button variant="primary" disabled={!ok} onClick={() => onAdd({ kind, game: kind === "game" ? game : undefined, minutes: kind === "event" ? 0 : minutes, title: kind === "game" ? undefined : title.trim() })}>Eintragen</Button>
        </div>
      </div>
    </Modal>
  );
}
