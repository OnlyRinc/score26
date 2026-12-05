"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { computeMatch } from "@/lib/game";
import { useHydrated, useStore } from "@/lib/store/store";
import { useMyAvatar } from "@/lib/cloud/auth";
import { playerHistory } from "@/lib/store/history";
import { displayName } from "@/lib/store/tournamentHelpers";
import { addDays, dayKey, isPlanDone, parseDay, planTitle, playerKeyOf, recommend, weekStart } from "@/lib/training/coach";
import { TOPIC_LABEL, tipOfDay } from "@/lib/training/knowledge";
import { Loading, Page, Wordmark, cx } from "@/components/ui";
import { startHref, type Who } from "@/components/training/shared";
import { ArtFriends, ArtPlay, ArtPlayers, ArtRoom, ArtTournament, ArtTraining } from "@/components/art";
import { IconArrow, IconBook, IconCalendar, IconCheck, IconFlame, IconPlay, IconTrash, IconTrophy, IconUser } from "@/components/icons";

const AREAS = [
  { href: "/play/", title: "Spielen", sub: "Match zählen", Art: ArtPlay, glow: "bg-pink/25" },
  { href: "/training/", title: "Training", sub: "Üben mit Plan", Art: ArtTraining, glow: "bg-cyan/20", training: true },
  { href: "/tournaments/", title: "Turniere", sub: "Gruppen und KO", Art: ArtTournament, glow: "bg-[#e8c25a]/20" },
  { href: "/dartraum/", title: "Dartraum", sub: "Raum und Avatar", Art: ArtRoom, glow: "bg-[#e8c25a]/20" },
  { href: "/players/", title: "Spieler", sub: "Am Board", Art: ArtPlayers, glow: "bg-pink/20" },
  { href: "/friends/", title: "Freunde", sub: "Online verbunden", Art: ArtFriends, glow: "bg-cyan/20" },
];

const WEEKDAYS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];

/** Öffnet den Trainings-Tab direkt auf einer Unterseite */
function openTrainingTab(tab: "today" | "calendar" | "knowledge") {
  try { localStorage.setItem("score26.training.tab", tab); } catch { /* egal */ }
}

function greeting(h: number) {
  if (h < 5) return "Gute Nacht";
  if (h < 11) return "Guten Morgen";
  if (h < 18) return "Hallo";
  return "Guten Abend";
}

export default function Home() {
  const hydrated = useHydrated();
  const matches = useStore((s) => s.matches);
  const tournaments = useStore((s) => s.tournaments);
  const players = useStore((s) => s.players);
  const trainings = useStore((s) => s.trainings);
  const plans = useStore((s) => s.plans);
  const deleteMatch = useStore((s) => s.deleteMatch);
  const avatar = useMyAvatar();
  const [whoKey, setWhoKey] = useState("");
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    try { setWhoKey(localStorage.getItem("score26.training.who") || ""); } catch { /* egal */ }
    setNow(new Date());
  }, []);

  // Wer trainiert? Gleiche Auswahl wie im Trainings-Tab.
  const who = useMemo<Who | null>(() => {
    const list: Who[] = Object.values(players).map((p) => ({ key: p.id, name: displayName(p), playerId: p.id }));
    const last = Object.values(trainings).sort((a, b) => b.createdAt - a.createdAt)[0];
    if (last && !last.playerId) list.push({ key: playerKeyOf(last), name: last.playerName });
    return list.find((p) => p.key === whoKey) ?? list.find((p) => last && p.key === playerKeyOf(last)) ?? list[0] ?? null;
  }, [players, trainings, whoKey]);

  if (!hydrated || !now) return <Loading />;

  const today = dayKey(now);
  const running = Object.values(matches)
    .filter((m) => !m.finishedAt && m.visits.length > 0 && !computeMatch(m.setup, m.visits).finished)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 4);
  const activeTournaments = Object.values(tournaments).filter((t) => t.status !== "done").sort((a, b) => b.createdAt - a.createdAt);

  const myTrainings = who ? Object.values(trainings).filter((t) => playerKeyOf(t) === who.key) : [];
  const myPlans = who ? Object.values(plans).filter((p) => p.playerKey === who.key) : [];
  const since = parseDay(addDays(today, -30)).getTime();
  const stats = who?.playerId ? playerHistory(matches, (m) => m.createdAt >= since)[who.playerId]?.stats ?? null : null;
  const todays = myPlans.filter((p) => p.date === today).sort((a, b) => a.createdAt - b.createdAt);
  const doneCount = todays.filter((p) => isPlanDone(p, myTrainings)).length;
  const rec = who ? recommend({ today, stats, trainings: myTrainings, plans: myPlans })[0] : undefined;
  const tip = tipOfDay(today);

  // Woche und Serie
  const trainedDays = new Set(myTrainings.filter((t) => t.finishedAt).map((t) => dayKey(t.finishedAt!)));
  const plannedDays = new Set(myPlans.filter((p) => p.kind !== "event").map((p) => p.date));
  const monday = weekStart(today);
  const week = WEEKDAYS.map((label, i) => {
    const d = addDays(monday, i);
    return { label, d, num: parseDay(d).getDate(), trained: trainedDays.has(d), planned: plannedDays.has(d), isToday: d === today };
  });
  let streak = 0;
  for (let d = trainedDays.has(today) ? today : addDays(today, -1); trainedDays.has(d); d = addDays(d, -1)) streak++;
  const weekMinutes = myTrainings
    .filter((t) => t.finishedAt && dayKey(t.finishedAt) >= monday)
    .reduce((a, t) => a + Math.max(1, Math.round((t.finishedAt! - t.createdAt) / 60000)), 0);

  const dateLabel = now.toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" });
  const lastMatch = running[0];

  return (
    <Page className="pt-[max(1.25rem,env(safe-area-inset-top))]">
      {/* Kopfzeile */}
      <header className="rise mb-5 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="text-xs font-semibold uppercase tracking-[0.25em] text-muted">{dateLabel}</div>
          <h1 className="mt-1 truncate font-display text-3xl font-semibold uppercase sm:text-4xl">
            {greeting(now.getHours())}{who ? <>, <span className="text-pink">{who.name}</span></> : ""}
          </h1>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {streak > 0 && (
            <div className="flex items-center gap-1.5 rounded-full border border-pink/40 bg-pink/10 px-3 py-1.5 text-sm font-semibold" title="Trainingstage in Folge">
              <IconFlame className="h-5 w-5 text-pink" />{streak} {streak === 1 ? "Tag" : "Tage"}
            </div>
          )}
          <Link href="/account/" aria-label="Mein Konto" title="Mein Konto" className={cx("grid h-10 w-10 place-items-center overflow-hidden rounded-full border bg-surface-2 text-white/80 transition active:scale-90 active:border-pink", avatar ? "border-pink/60 shadow-[0_0_14px_rgba(214,60,224,0.35)]" : "border-line")}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {avatar ? <img src={avatar} alt="" className="h-full w-full object-cover" /> : <IconUser className="h-5 w-5" />}
          </Link>
        </div>
      </header>

      {/* Bühne mit Logo und Dartscheibe */}
      <section className="hero rise relative mb-5 overflow-hidden rounded-[32px] border border-white/10 p-6 sm:p-8">
        <Board className="spin-slow pointer-events-none absolute -right-24 top-1/2 h-[26rem] w-[26rem] -translate-y-1/2 opacity-45 sm:-right-16 sm:h-[34rem] sm:w-[34rem]" />
        <div className="relative max-w-md">
          <Wordmark className="neon-flicker block text-7xl drop-shadow-[0_0_30px_rgba(214,60,224,0.35)] sm:text-8xl" />
          <p className="mt-2 font-display text-base uppercase tracking-[0.4em] text-white/70">Dein Dart-Club</p>
          <p className="mt-1 text-sm text-white/50">Zählen · Trainieren · Turniere · Freunde</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/play/" className="btn-primary shine inline-flex items-center gap-2 rounded-2xl px-6 py-4 text-lg font-semibold text-white transition active:scale-95">
              <IconPlay className="h-5 w-5" /> Neues Spiel
            </Link>
            {lastMatch ? (
              <Link href={`/match/?id=${lastMatch.id}`} className="inline-flex max-w-full items-center gap-2 rounded-2xl border border-white/15 bg-black/30 px-5 py-4 text-lg font-semibold backdrop-blur transition active:scale-95">
                <span className="truncate">Weiterspielen</span>
              </Link>
            ) : (
              <Link href="/training/" onClick={() => openTrainingTab("today")} className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-black/30 px-5 py-4 text-lg font-semibold backdrop-blur transition active:scale-95">
                Training
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Bereiche mit Grafiken */}
      <nav aria-label="Bereiche" className="stagger mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {AREAS.map((a) => (
          <Link key={a.href} href={a.href} onClick={a.training ? () => openTrainingTab("today") : undefined}
            className={cx("tile panel group relative flex flex-col items-center overflow-hidden rounded-[26px] px-3 pb-4 pt-3 text-center")}>
            <div className={cx("pointer-events-none absolute -top-10 h-32 w-32 rounded-full blur-3xl", a.glow)} />
            <a.Art className="relative h-24 w-24 transition duration-300 group-hover:-translate-y-1 group-hover:scale-105 sm:h-28 sm:w-28" />
            <div className="relative mt-1 font-display text-xl font-semibold uppercase leading-tight">{a.title}</div>
            <div className="relative text-xs text-muted">{a.sub}</div>
          </Link>
        ))}
      </nav>

      <div className="stagger grid gap-5 md:grid-cols-5">
        {/* Heute */}
        <section className="panel flex flex-col rounded-[28px] p-5 md:col-span-3 sm:p-6">
          <div className="mb-4 flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-pink/15 text-pink"><IconCalendar className="h-5 w-5" /></span>
            <h2 className="flex-1 font-display text-2xl font-semibold uppercase">Dein Training</h2>
            <Link href="/training/" onClick={() => openTrainingTab("calendar")} className="flex items-center gap-1 text-sm font-semibold text-pink">
              Kalender <IconArrow className="h-4 w-4" />
            </Link>
          </div>

          {/* Wochenleiste */}
          <div className="mb-5 grid grid-cols-7 gap-1.5">
            {week.map((w) => (
              <div key={w.d} className={cx("flex flex-col items-center gap-1 rounded-2xl py-2", w.isToday ? "bg-pink/20 ring-1 ring-pink/60" : "bg-white/[0.03]")}>
                <span className={cx("text-[11px] font-semibold uppercase", w.isToday ? "text-pink" : "text-muted")}>{w.label}</span>
                <span className="font-display text-lg leading-none tabular">{w.num}</span>
                <span className={cx("h-1.5 w-1.5 rounded-full", w.trained ? "bg-pink shadow-[0_0_8px_var(--color-pink)]" : w.planned ? "ring-1 ring-white/40" : "bg-transparent")} />
              </div>
            ))}
          </div>

          {!who ? (
            <div className="flex flex-1 flex-col items-start justify-center gap-3">
              <p className="text-white/70">Leg einen Spieler an, dann bekommst du hier deinen Trainingsplan und Empfehlungen.</p>
              <Link href="/players/" className="btn-primary rounded-xl px-4 py-2.5 font-semibold text-white">Spieler anlegen</Link>
            </div>
          ) : todays.length > 0 ? (
            <div className="flex-1">
              <div className="mb-2 flex items-center justify-between text-sm">
                <span className="font-semibold uppercase tracking-wide text-muted">Heute geplant</span>
                <span className="tabular text-white/70">{doneCount} von {todays.length} erledigt</span>
              </div>
              <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-gradient-to-r from-pink to-cyan transition-all" style={{ width: `${(doneCount / todays.length) * 100}%` }} />
              </div>
              <ul className="space-y-2">
                {todays.slice(0, 3).map((p) => {
                  const done = isPlanDone(p, myTrainings);
                  return (
                    <li key={p.id} className="flex items-center gap-3 rounded-2xl bg-white/[0.04] p-2.5 pl-3">
                      <span className={cx("grid h-8 w-8 shrink-0 place-items-center rounded-full border", done ? "border-win bg-win/25 text-win" : "border-white/20 text-transparent")}>
                        <IconCheck className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className={cx("truncate font-display text-lg uppercase leading-tight", done && "text-white/50 line-through")}>{planTitle(p)}</div>
                        <div className="text-xs text-muted">{p.kind === "event" ? "Termin" : `${p.minutes} Min.`}</div>
                      </div>
                      {p.kind === "game" && p.game && !done && (
                        <Link href={startHref(p.game, who)} className="btn-primary grid h-10 w-10 shrink-0 place-items-center rounded-full text-white" aria-label="Starten">
                          <IconPlay className="h-4 w-4" />
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
              {todays.length > 3 && <div className="mt-2 text-sm text-muted">+ {todays.length - 3} weitere</div>}
            </div>
          ) : rec ? (
            <div className="flex flex-1 flex-col">
              <span className="text-sm font-semibold uppercase tracking-wide text-muted">Empfehlung für heute</span>
              <div className="mt-1 font-display text-2xl uppercase leading-tight">{rec.title}</div>
              <p className="mt-1 flex-1 text-sm text-white/70">{rec.reason}</p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                {rec.game && (
                  <Link href={startHref(rec.game, who)} className="btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 font-semibold text-white">
                    <IconPlay className="h-4 w-4" /> Starten · {rec.minutes} Min.
                  </Link>
                )}
                <Link href="/training/" onClick={() => openTrainingTab("today")} className="text-sm font-semibold text-white/70 hover:text-white">Weitere Vorschläge</Link>
              </div>
            </div>
          ) : null}

          {who && (
            <div className="mt-5 grid grid-cols-3 gap-2 border-t border-white/10 pt-4 text-center">
              <Stat value={week.filter((w) => w.trained).length} label="Tage/Woche" />
              <Stat value={weekMinutes} label="Minuten" />
              <Stat value={streak} label="Serie" />
            </div>
          )}
        </section>

        {/* Wissen */}
        <section className="panel relative flex flex-col overflow-hidden rounded-[28px] p-5 md:col-span-2 sm:p-6">
          <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-cyan/15 blur-3xl" />
          <div className="relative mb-4 flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-cyan/15 text-cyan"><IconBook className="h-5 w-5" /></span>
            <h2 className="flex-1 font-display text-2xl font-semibold uppercase">Wissen</h2>
          </div>
          <span className="relative self-start rounded-full border border-cyan/40 px-2.5 py-0.5 text-xs font-semibold text-cyan">{TOPIC_LABEL[tip.topic]}</span>
          <div className="relative mt-3 font-display text-2xl uppercase leading-tight">{tip.title}</div>
          <p className="relative mt-2 flex-1 text-white/75">{tip.text}</p>
          <div className="relative mt-4 text-xs text-muted">
            Quelle: <a href={tip.source.url} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-white">{tip.source.name}</a>
          </div>
          <div className="relative mt-4 flex flex-wrap items-center gap-4">
            {tip.game && who && (
              <Link href={startHref(tip.game, who)} className="inline-flex items-center gap-2 rounded-xl border border-cyan/40 bg-cyan/10 px-4 py-2.5 text-sm font-semibold text-cyan">
                <IconPlay className="h-4 w-4" /> Passend üben
              </Link>
            )}
            <Link href="/training/" onClick={() => openTrainingTab("knowledge")} className="flex items-center gap-1 text-sm font-semibold text-white/70 hover:text-white">
              Alle Tipps <IconArrow className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </div>

      {activeTournaments.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 font-display text-xl uppercase tracking-wide text-muted">Laufende Turniere</h2>
          <div className="stagger grid gap-3 sm:grid-cols-2">
            {activeTournaments.map((t) => (
              <Link key={t.id} href={`/tournament/?id=${t.id}`} className="tile panel flex items-center gap-4 rounded-3xl p-4">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-pink/15 text-pink"><IconTrophy className="h-6 w-6" /></span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-display text-2xl uppercase leading-tight">{t.name}</div>
                  <div className="text-sm text-muted">{t.date} · {t.playerIds.length} Spieler</div>
                </div>
                <IconArrow className="h-5 w-5 text-white/40" />
              </Link>
            ))}
          </div>
        </section>
      )}

      {running.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 font-display text-xl uppercase tracking-wide text-muted">Weiterspielen</h2>
          <div className="stagger grid gap-3 sm:grid-cols-2">
            {running.map((m) => {
              const st = computeMatch(m.setup, m.visits);
              return (
                <div key={m.id} className="tile panel flex items-center gap-2 rounded-3xl p-2 pl-4">
                  <Link href={`/match/?id=${m.id}`} className="flex min-w-0 flex-1 items-center gap-3 py-2">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 text-pink"><IconPlay className="h-4 w-4" /></span>
                    <div className="min-w-0">
                      <div className="truncate font-display text-xl uppercase">{m.setup.players.map((p) => p.nickname).join(" vs ")}</div>
                      <div className="text-sm text-muted tabular">
                        {st.isSetPlay ? `Sets ${st.players.map((p) => p.sets).join(":")} · ` : ""}Legs {st.players.map((p) => p.legs).join(":")}
                      </div>
                    </div>
                  </Link>
                  {!m.tournamentId && (
                    <button aria-label="Match verwerfen" onClick={() => { if (confirm("Dieses Match verwerfen?")) deleteMatch(m.id); }}
                      className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-muted active:bg-live/30">
                      <IconTrash className="h-5 w-5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </Page>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div>
      <div className="font-display text-2xl font-semibold tabular">{value}</div>
      <div className="text-[11px] uppercase tracking-wide text-muted">{label}</div>
    </div>
  );
}

/** Dekorative Dartscheibe (nur Linien) */
function Board({ className = "" }: { className?: string }) {
  const segs = Array.from({ length: 20 }, (_, i) => i * 18 - 9);
  return (
    <svg viewBox="-100 -100 200 200" className={className} aria-hidden>
      <defs>
        <linearGradient id="bd" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#d63ce0" /><stop offset="1" stopColor="#5fe3f0" />
        </linearGradient>
      </defs>
      <g fill="none" stroke="url(#bd)" strokeWidth="0.8">
        {[98, 90, 62, 56, 14, 6].map((r) => <circle key={r} r={r} />)}
        {segs.map((a) => {
          const rad = (a * Math.PI) / 180;
          return <line key={a} x1={Math.sin(rad) * 14} y1={-Math.cos(rad) * 14} x2={Math.sin(rad) * 90} y2={-Math.cos(rad) * 90} />;
        })}
      </g>
    </svg>
  );
}
