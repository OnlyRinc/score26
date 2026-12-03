"use client";
import { useEffect, useMemo, useState } from "react";
import { useHydrated, useStore } from "@/lib/store/store";
import { playerHistory } from "@/lib/store/history";
import { displayName } from "@/lib/store/tournamentHelpers";
import { addDays, dayKey, parseDay, playerKeyOf } from "@/lib/training/coach";
import { Button, Empty, Loading, Page, PageHeader, Segmented, cx } from "@/components/ui";
import type { Who } from "@/components/training/shared";
import { TodayView } from "@/components/training/Today";
import { CalendarView } from "@/components/training/Calendar";
import { ProgressView } from "@/components/training/Progress";
import { KnowledgeView } from "@/components/training/Knowledge";
import { GamesView } from "@/components/training/Games";
import { TrainerView } from "@/components/training/Trainer";

type Tab = "today" | "calendar" | "progress" | "knowledge" | "trainer" | "games";
const TABS: { value: Tab; label: string }[] = [
  { value: "today", label: "Heute" },
  { value: "calendar", label: "Kalender" },
  { value: "progress", label: "Fortschritt" },
  { value: "trainer", label: "Trainer" },
  { value: "games", label: "Spiele" },
  { value: "knowledge", label: "Wissen" },
];

function load<T extends string>(key: string, fallback: T): T {
  try { return (localStorage.getItem(key) as T) || fallback; } catch { return fallback; }
}
function save(key: string, v: string) {
  try { localStorage.setItem(key, v); } catch { /* egal */ }
}

export default function TrainingHome() {
  const hydrated = useHydrated();
  const players = useStore((s) => s.players);
  const trainings = useStore((s) => s.trainings);
  const plans = useStore((s) => s.plans);
  const matches = useStore((s) => s.matches);
  const [tab, setTab] = useState<Tab>("today");
  const [whoKey, setWhoKey] = useState<string | null>(null);

  useEffect(() => {
    setTab(load<Tab>("score26.training.tab", "today"));
    setWhoKey(load<string>("score26.training.who", ""));
  }, []);

  // Alle, die trainieren können: angelegte Spieler + Gäste aus bisherigen Trainings
  const people = useMemo<Who[]>(() => {
    const list: Who[] = Object.values(players)
      .sort((a, b) => displayName(a).localeCompare(displayName(b)))
      .map((p) => ({ key: p.id, name: displayName(p), playerId: p.id }));
    const guests = new Set(Object.values(trainings).filter((t) => !t.playerId).map((t) => t.playerName));
    for (const g of guests) list.push({ key: `gast:${g}`, name: g });
    return list;
  }, [players, trainings]);

  if (!hydrated) return <Loading />;

  const lastKey = Object.values(trainings).sort((a, b) => b.createdAt - a.createdAt)[0];
  const who = people.find((p) => p.key === whoKey) ?? people.find((p) => lastKey && p.key === playerKeyOf(lastKey)) ?? people[0] ?? null;

  const myTrainings = who ? Object.values(trainings).filter((t) => playerKeyOf(t) === who.key) : [];
  const myPlans = who ? Object.values(plans).filter((p) => p.playerKey === who.key) : [];
  const myMatches = who?.playerId ? Object.values(matches).filter((m) => m.setup.players.some((p) => p.playerId === who.playerId)) : [];
  const since = parseDay(addDays(dayKey(), -30)).getTime();
  const stats = who?.playerId ? playerHistory(matches, (m) => m.createdAt >= since)[who.playerId]?.stats ?? null : null;

  const choose = (t: Tab) => { setTab(t); save("score26.training.tab", t); };
  const pick = (k: string) => { setWhoKey(k); save("score26.training.who", k); };
  const activeTab: Tab = who || tab === "trainer" ? tab : "games";

  return (
    <Page>
      <PageHeader title="Training" />

      {people.length > 0 && (
        <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          {people.map((p) => (
            <button key={p.key} onClick={() => pick(p.key)}
              className={cx("shrink-0 rounded-full border px-4 py-1.5 font-display text-lg uppercase transition", who?.key === p.key ? "border-pink bg-pink/20 text-white" : "border-line bg-surface-2 text-white/70")}>
              {p.name}
            </button>
          ))}
        </div>
      )}

      <div className="-mx-4 mb-6 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <Segmented size="lg" value={activeTab} onChange={choose} options={who ? TABS : TABS.filter((t) => t.value === "games" || t.value === "trainer")} className="!flex-nowrap" />
      </div>

      {!who && (
        <div className="mb-6">
          <Empty>
            Leg einen Spieler an, um Trainings zu planen und Empfehlungen zu bekommen.
            <div className="mt-3"><Button size="sm" variant="primary" href="/players/">Spieler anlegen</Button></div>
          </Empty>
        </div>
      )}

      <div key={`${activeTab}-${who?.key}`} className="fade-in">
        {activeTab === "today" && who && <TodayView who={who} plans={myPlans} trainings={myTrainings} stats={stats} onOpenCalendar={() => choose("calendar")} />}
        {activeTab === "calendar" && who && <CalendarView who={who} plans={myPlans} trainings={myTrainings} />}
        {activeTab === "progress" && who && <ProgressView who={who} matches={myMatches} trainings={myTrainings} />}
        {activeTab === "knowledge" && who && <KnowledgeView who={who} />}
        {activeTab === "trainer" && <TrainerView who={who} trainings={who ? myTrainings : Object.values(trainings)} />}
        {activeTab === "games" && <GamesView who={who} trainings={who ? myTrainings : Object.values(trainings)} />}
      </div>
    </Page>
  );
}
