"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { dartLabel } from "@/lib/game";
import type { TrainingEvent } from "@/lib/training/training";
import {
  checkThrows, computeCocards, failedNumber, failedNumbers, weakCards, onTrack, parseRoute, prettyRoute, restAfter, shuffle, solutionFor, standardRoute, throwsToText,
  type CardResult, type CocardsSettings, type Throw,
} from "@/lib/training/cocards";
import { rollMiss, type Aim, type Point } from "@/lib/training/throwing";
import type { TrainingSession } from "@/lib/store/types";
import { useStore } from "@/lib/store/store";
import { cocardsStatsFor } from "@/lib/training/history";
import { Button, cx } from "@/components/ui";
import { soundDart, soundLeg, soundMiss } from "@/lib/sound/effects";
import { ThrowBoard } from "./ThrowBoard";
import { Board, type Push } from "./play-ui";

// auf dem Handy flacher, damit mehr Platz fürs Board bleibt
const BTN = "whitespace-nowrap max-sm:!px-3 max-sm:!py-3 max-sm:!text-base [@media(max-height:500px)]:!py-2";

interface Stuck { t: Throw; at: Point }
interface Feedback { target: number; route: string; ok: boolean; reason: string; darts: Stuck[] }

/** Zusatzzeit nach einem Fehlwurf, damit man den neuen Rest rechnen kann */
const MISS_BONUS = 3;

export function CocardsView({ s, events, push, onUndo }: { s: CocardsSettings; events: TrainingEvent[]; push: Push; onUndo: () => void }) {
  const st = computeCocards(s, events);
  const target = st.target;
  const soundsOn = useStore((x) => x.settings.sounds !== false);
  const [darts, setDarts] = useState<Stuck[]>([]);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [miss, setMiss] = useState<{ key: number; aim: string; hit: string; rest: number } | null>(null);
  const [left, setLeft] = useState(s.time);
  const deadline = useRef(0);
  const done = useRef(false);

  const submit = useCallback((list: Stuck[]) => {
    if (target === null || done.current) return;
    done.current = true;
    const throws = list.map((d) => d.t);
    const route = throwsToText(throws);
    const c = route ? checkThrows(target, throws) : { ok: false, reason: s.time ? "Zeit abgelaufen oder übersprungen" : "Übersprungen" };
    push({ v: c.ok ? 1 : 0, r: route }, c.ok ? soundLeg : undefined);
    setDarts([]);
    setMiss(null);
    setFeedback({ target, route, ok: c.ok, reason: c.reason, darts: list });
  }, [target, push, s.time]);

  const next = useCallback(() => setFeedback(null), []);

  // Für den Zeitablauf immer die aktuelle Eingabe nehmen
  const latest = useRef({ submit, darts });
  latest.current = { submit, darts };

  // neue Karte: Zeit zurücksetzen und herunterzählen
  useEffect(() => {
    if (feedback) return;
    done.current = false;
    setLeft(s.time);
    if (!s.time) return;
    deadline.current = Date.now() + s.time * 1000;
    const id = setInterval(() => {
      const rest = (deadline.current - Date.now()) / 1000;
      setLeft(Math.max(0, rest));
      if (rest <= 0) {
        clearInterval(id);
        latest.current.submit(latest.current.darts);
      }
    }, 100);
    return () => clearInterval(id);
  }, [st.index, feedback, s.time]);

  // Richtig: nach kurzer Pause automatisch weiter
  useEffect(() => {
    if (!feedback?.ok) return;
    const id = setTimeout(next, 1800);
    return () => clearTimeout(id);
  }, [feedback, next]);

  const solution = useMemo(() => (feedback ? solutionFor(feedback.target, feedback.route) : null), [feedback]);
  const solutionDarts = useMemo(() => (solution ? parseRoute(solution.route) : []), [solution]);

  if (!s.deck.length) {
    return (
      <Board>
        <div className="py-6 text-center">
          <div className="font-display text-3xl uppercase text-cyan">Keine Schwächen</div>
          <p className="mt-2 text-muted">In diesem Bereich sitzt gerade alles. Starte das Training mit „Für dich“, dann kommen neue Zahlen dazu.</p>
          <Button className="mt-4" href="/training/">Zurück</Button>
        </div>
      </Board>
    );
  }

  const onThrow = (aim: Aim) => {
    if (target === null || done.current) return;
    const throws = darts.map((d) => d.t);
    const landed = s.miss && onTrack(target, throws, aim.dart)
      ? rollMiss(restAfter(target, throws), 3 - darts.length, aim, s.miss)
      : null;
    const t: Throw = { aim: aim.dart, hit: (landed ?? aim).dart };
    const list = [...darts, { t, at: { x: (landed ?? aim).x, y: (landed ?? aim).y } }];
    const rest = restAfter(target, list.map((d) => d.t));
    if (soundsOn) soundDart();
    if (landed) {
      if (soundsOn) soundMiss();
      deadline.current += MISS_BONUS * 1000;
      setMiss({ key: Date.now(), aim: dartLabel(aim.dart), hit: landed.dart.segment ? dartLabel(landed.dart) : "Daneben", rest });
    } else setMiss(null);
    if (list.length >= 3 || rest <= 1) submit(list);
    else setDarts(list);
  };

  const shownDarts = feedback?.darts ?? darts;
  const checkout = feedback?.target ?? target ?? 0;
  const rest = restAfter(checkout, shownDarts.map((d) => d.t));
  // Ohne Restanzeige bleibt die Startzahl stehen, bis die Karte aufgelöst ist
  const hidden = !!s.hideRest && !feedback;
  const shownRest = hidden ? checkout : Math.max(rest, 0);
  const lastMissed = !!darts.length && dartLabel(darts[darts.length - 1].t.aim) !== dartLabel(darts[darts.length - 1].t.hit);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 landscape:flex-row landscape:gap-5">
      <div className="flex shrink-0 flex-col gap-3 portrait:h-44 portrait:justify-center portrait:sm:h-56 landscape:w-[38%] landscape:max-w-md landscape:overflow-y-auto">
        {/* Bei der Auflösung macht die Zahl auf kleinen Bildschirmen Platz, damit das Board gleich groß bleibt */}
        <div className={feedback ? "hidden lg:landscape:block" : ""}><Board>
          <div className="flex items-center justify-between text-sm uppercase tracking-widest text-muted">
            <span>Karte {Math.min(st.index + (feedback ? 0 : 1), s.deck.length)}/{s.deck.length}</span>
            <span className="text-cyan">{st.right} richtig</span>
          </div>
          <div className="flex items-center justify-center gap-6 landscape:flex-col landscape:gap-1">
            <div className="text-center">
              <div className="text-xs uppercase tracking-widest text-muted">{shownDarts.length && !hidden ? `Rest von ${checkout}` : "Checkout"}</div>
              <div key={`${st.index}-${shownRest}`} data-testid="rest" className="animate-score font-display text-[min(13vh,20vw,6.5rem)] lg:landscape:text-[8rem] font-bold leading-none text-pink tabular">{shownRest}</div>
            </div>
            <div className="flex gap-2 landscape:mt-3">
              {[0, 1, 2].map((i) => {
                const d = shownDarts[i]?.t;
                const missed = d && dartLabel(d.aim) !== dartLabel(d.hit);
                return (
                  <div key={i} className={cx("grid h-14 w-14 place-items-center rounded-xl border font-display text-xl font-semibold tabular", d ? (missed ? "border-live bg-live/15 text-live" : "border-cyan/50 bg-cyan/10") : "border-dashed border-line text-muted")}>
                    {d ? (d.hit.segment ? dartLabel(d.hit) : "0") : i + 1}
                  </div>
                );
              })}
            </div>
          </div>
          {s.time > 0 && (
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-2">
              <div className={cx("h-full rounded-full transition-[width] duration-100", left < 4 ? "bg-live" : "bg-cyan")} style={{ width: `${feedback ? 0 : Math.min(100, (left / s.time) * 100)}%` }} />
            </div>
          )}
        </Board></div>
        {feedback && solution && (
          <div data-testid="feedback" className={cx("animate-pop rounded-2xl border px-4 py-3 text-center", feedback.ok ? "border-cyan/50 bg-cyan/10" : "border-live/50 bg-live/10")}>
            <div className={cx("font-display text-3xl uppercase", feedback.ok ? "text-cyan" : "text-live")}>{feedback.ok ? "✓ Gecheckt" : "✗ Falsch"} <span className="text-white">· {feedback.ok ? feedback.target : failedNumber(feedback)}</span></div>
            {!feedback.ok && failedNumber(feedback) !== feedback.target && <div className="text-sm text-muted">Rest nach Fehlwurf bei {feedback.target}. Gemerkt wird die {failedNumber(feedback)}.</div>}
            {!feedback.ok && <div className="text-white/80">{feedback.reason}</div>}
            <dl className="mx-auto mt-2 grid w-fit grid-cols-[auto_auto] gap-x-4 text-left text-lg">
              <dt className="text-muted">Dein Weg</dt><dd className="font-semibold tabular">{prettyRoute(feedback.route) || "–"}</dd>
              <dt className="text-muted">{solution.missed ? `Üblich ab ${solution.rest}` : "Üblicher Weg"}</dt><dd className="font-semibold tabular text-cyan">{solution.route}</dd>
            </dl>
          </div>
        )}
      </div>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
        <div className="relative min-h-0 flex-1">
          <ThrowBoard darts={shownDarts.map((d) => d.at)} onThrow={feedback ? undefined : onThrow} route={feedback && !feedback.ok ? solutionDarts : undefined} />
          {miss && !feedback && (
            <div key={miss.key} className={cx("pointer-events-none absolute inset-0 grid justify-items-center py-[12%]", (darts[darts.length - 1]?.at.y ?? 0) > 0 ? "items-end" : "items-start")}>
              <div data-testid="miss" className="miss-flash rounded-2xl border-2 border-live bg-bg/90 px-6 py-3 text-center shadow-2xl">
                <div className="font-display text-3xl font-bold uppercase text-live sm:text-4xl">Fehlwurf!</div>
                <div className="text-lg"><b>{miss.hit}</b> statt {miss.aim}{!s.hideRest && <> · Rest <b className="text-pink">{miss.rest}</b></>}</div>
              </div>
            </div>
          )}
        </div>
        {feedback ? (
          <div className="grid grid-cols-[1fr_2fr] gap-3">
            <Button size="lg" className={BTN} onClick={() => { onUndo(); setFeedback(null); }}>↶ Nochmal</Button>
            <Button variant="primary" size="lg" className={BTN} onClick={next}>Weiter</Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <Button size="lg" className={BTN} disabled={!darts.length || lastMissed} onClick={() => setDarts((x) => x.slice(0, -1))}>↶ Dart zurück</Button>
            <Button size="lg" className={BTN} onClick={() => submit(darts)}>Weiß ich nicht</Button>
          </div>
        )}
      </div>
    </div>
  );
}

/** Ergebnis: falsche und richtige Karten getrennt, falsche gezielt wiederholen */
export function CocardsResult({ t }: { t: TrainingSession }) {
  const router = useRouter();
  const createTraining = useStore((x) => x.createTraining);
  const trainings = useStore((x) => x.trainings);
  // Lernstand vor und nach diesem Training vergleichen
  const progress = useMemo(() => {
    const until = (at: number) => Object.fromEntries(Object.entries(trainings).filter(([, x]) => x.createdAt < at || (x.id === t.id && at > t.createdAt)));
    const weakAt = (at: number) => weakCards(cocardsStatsFor(until(at), t.playerId, t.playerName)).map((c) => c.target);
    const before = weakAt(t.createdAt), after = weakAt(t.createdAt + 1);
    return { solved: before.filter((n) => !after.includes(n)), added: after.filter((n) => !before.includes(n)), open: after.length };
  }, [trainings, t]);
  if (t.settings.game !== "cocards") return null;
  const s = t.settings.s;
  const st = computeCocards(s, t.events);
  const wrong = st.results.filter((r) => !r.ok).sort((a, b) => failedNumber(a) - failedNumber(b));
  const right = st.results.filter((r) => r.ok).sort((a, b) => a.target - b.target);
  const repeat = () => {
    const id = createTraining({ game: "cocards", s: { ...s, source: "wrong", cards: 0, deck: shuffle(failedNumbers(wrong)) } }, t.playerId, t.playerName);
    router.replace(`/training/play/?id=${id}`);
  };
  const row = (r: CardResult) => {
    const sol = solutionFor(r.target, r.route);
    const n = r.ok ? r.target : failedNumber(r);
    return (
    <div key={r.target} className="grid grid-cols-[3.5rem_1fr_1fr] items-baseline gap-2 py-2">
      <span className="font-display text-2xl tabular">{n}{n !== r.target && <span className="block font-sans text-xs text-muted">aus {r.target}</span>}</span>
      <span className={cx("tabular", r.ok ? "text-white" : "text-white/70")}>{prettyRoute(r.route) || (r.timeout ? "keine Antwort" : "–")}{!r.ok && r.route && <span className="block text-xs text-muted">{r.reason}</span>}</span>
      <span className="tabular text-pink">{standardRoute(n)}{r.ok && sol.missed && <span className="block text-xs text-muted">ab {sol.rest}: {sol.route}</span>}</span>
    </div>
    );
  };
  return (
    <div className="text-left">
      <div data-testid="progress" className="mb-5 rounded-xl border border-line bg-surface-2 px-4 py-3">
        {progress.solved.length > 0 && <div><span className="font-semibold text-win">Sitzt jetzt:</span> <span className="tabular">{progress.solved.join(", ")}</span></div>}
        {progress.added.length > 0 && <div><span className="font-semibold text-live">Neu gemerkt:</span> <span className="tabular">{progress.added.join(", ")}</span></div>}
        <div className="text-sm text-muted">{progress.open ? `${progress.open} ${progress.open === 1 ? "Schwäche" : "Schwächen"} offen. Im nächsten Training mit „Für dich“ kommen sie wieder dran.` : "Keine offenen Schwächen."}</div>
      </div>
      {wrong.length > 0 && (
        <>
          <div className="flex items-center justify-between">
            <h3 className="font-display text-xl uppercase text-live">Falsch ({wrong.length})</h3>
            <Button variant="primary" onClick={repeat}>Nur die Falschen üben</Button>
          </div>
          <div className="mt-1 grid grid-cols-[3.5rem_1fr_1fr] gap-2 text-xs uppercase tracking-widest text-muted"><span>Zahl</span><span>Dein Weg</span><span>Üblich</span></div>
          <div className="divide-y divide-line">{wrong.map(row)}</div>
        </>
      )}
      {right.length > 0 && (
        <>
          <h3 className={cx("font-display text-xl uppercase text-cyan", wrong.length > 0 && "mt-5")}>Richtig ({right.length})</h3>
          <div className="divide-y divide-line">{right.map(row)}</div>
        </>
      )}
    </div>
  );
}
