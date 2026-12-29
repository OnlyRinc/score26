"use client";
import Link from "next/link";
import { useStore } from "@/lib/store/store";
import type { PlanItem, TrainingSession } from "@/lib/store/types";
import type { PlayerStats } from "@/lib/game";
import { dayKey, isPlanDone, planTitle, recommend } from "@/lib/training/coach";
import { TOPIC_LABEL, tipOfDay } from "@/lib/training/knowledge";
import { Button, Card, Empty, cx } from "@/components/ui";
import { Pill, SectionTitle, startHref, type Who } from "./shared";

export function TodayView({ who, plans, trainings, stats, onOpenCalendar }: {
  who: Who; plans: PlanItem[]; trainings: TrainingSession[]; stats: PlayerStats | null; onOpenCalendar: () => void;
}) {
  const addPlan = useStore((s) => s.addPlan);
  const updatePlan = useStore((s) => s.updatePlan);
  const today = dayKey();
  const todays = plans.filter((p) => p.date === today).sort((a, b) => a.createdAt - b.createdAt);
  const recs = recommend({ today, stats, trainings, plans });
  const tip = tipOfDay(today);
  const plannedMin = todays.filter((p) => p.kind !== "event").reduce((a, p) => a + p.minutes, 0);

  return (
    <div>
      <SectionTitle right={<Button size="sm" onClick={onOpenCalendar}>Kalender</Button>}>
        Heute geplant{plannedMin > 0 && <span className="ml-2 text-sm normal-case tracking-normal">· {plannedMin} Min.</span>}
      </SectionTitle>
      {todays.length === 0 ? (
        <Empty>Für heute ist nichts geplant. Übernimm unten eine Empfehlung oder plane im Kalender.</Empty>
      ) : (
        <div className="stagger space-y-2">
          {todays.map((p) => {
            const done = isPlanDone(p, trainings);
            return (
              <div key={p.id} className={cx("flex items-center gap-3 rounded-2xl border p-3 pl-4", done ? "border-win/40 bg-win/10" : "border-line bg-surface")}>
                <button aria-label="Abhaken" disabled={p.kind === "game"} onClick={() => updatePlan(p.id, { done: !p.done })}
                  className={cx("grid h-9 w-9 shrink-0 place-items-center rounded-full border text-lg", done ? "border-win bg-win/30 text-win" : "border-line text-transparent")}>✓</button>
                <div className="min-w-0 flex-1">
                  <div className={cx("font-display text-xl uppercase", done && "text-white/60 line-through")}>{planTitle(p)}</div>
                  <div className="text-xs text-muted">{p.kind === "event" ? "Termin" : `${p.minutes} Min.`}{p.kind === "game" && !done ? " · wird automatisch abgehakt, wenn du es spielst" : ""}</div>
                </div>
                {p.kind === "game" && p.game && !done && <Button size="sm" variant="primary" href={startHref(p.game, who)}>Starten</Button>}
              </div>
            );
          })}
        </div>
      )}

      <SectionTitle>Empfehlung für dich</SectionTitle>
      <div className="stagger grid gap-3 md:grid-cols-2">
        {recs.map((r) => {
          const inPlan = r.game && todays.some((p) => p.kind === "game" && p.game === r.game);
          return (
            <Card key={r.id} className="flex flex-col">
              <div className="mb-1 flex items-center gap-2"><Pill className="border-cyan/40 text-cyan">{r.minutes} Min.</Pill></div>
              <div className="font-display text-2xl uppercase leading-tight">{r.title}</div>
              <p className="mt-1 flex-1 text-sm text-white/70"><span className="text-muted">Warum: </span>{r.reason}</p>
              {r.game && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" variant="primary" href={startHref(r.game, who, r.game === "cocards" ? "smart" : undefined)}>Jetzt starten</Button>
                  <Button size="sm" disabled={!!inPlan} onClick={() => addPlan({ playerKey: who.key, date: today, kind: "game", game: r.game, minutes: r.minutes })}>
                    {inPlan ? "Im Plan" : "Für heute planen"}
                  </Button>
                </div>
              )}
            </Card>
          );
        })}
      </div>

      <SectionTitle>Tipp des Tages</SectionTitle>
      <Card>
        <Pill>{TOPIC_LABEL[tip.topic]}</Pill>
        <div className="mt-2 font-display text-2xl uppercase leading-tight">{tip.title}</div>
        <p className="mt-1 text-white/80">{tip.text}</p>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-muted">
          <span>Quelle: <a href={tip.source.url} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-white">{tip.source.name}</a></span>
          {tip.game && <Link href={startHref(tip.game, who)} className="font-semibold text-pink">Passendes Training starten →</Link>}
        </div>
      </Card>
    </div>
  );
}
