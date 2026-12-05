"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Dart } from "@/lib/game";
import type { TrainingEvent } from "@/lib/training/training";
import {
  checkRoute, computeCocards, entryComplete, suggestDoubleNext, parseRoute, routeToText, shuffle, standardRoute,
  type CardResult, type CocardsSettings,
} from "@/lib/training/cocards";
import type { TrainingSession } from "@/lib/store/types";
import { useStore } from "@/lib/store/store";
import { DartPad } from "@/components/match/DartPad";
import { Button, cx } from "@/components/ui";
import { soundLeg } from "@/lib/sound/effects";
import { Board, type Push } from "./play-ui";

type Feedback = Omit<CardResult, "timeout"> & { standard: string };

export function CocardsView({ s, events, push, onUndo }: { s: CocardsSettings; events: TrainingEvent[]; push: Push; onUndo: () => void }) {
  const st = computeCocards(s, events);
  const target = st.target;
  const [darts, setDarts] = useState<Dart[]>([]);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [left, setLeft] = useState(s.time);
  const done = useRef(false);

  const submit = useCallback((route: string) => {
    if (target === null || done.current) return;
    done.current = true;
    const c = route ? checkRoute(target, parseRoute(route)) : { ok: false, reason: s.time ? "Zeit abgelaufen" : "Übersprungen" };
    push({ v: c.ok ? 1 : 0, r: route }, c.ok ? soundLeg : undefined);
    setDarts([]);
    setFeedback({ target, route, ok: c.ok, reason: c.reason, standard: standardRoute(target) });
  }, [target, push, s.time]);

  const next = useCallback(() => { setFeedback(null); }, []);

  // Für den Zeitablauf immer die aktuelle Eingabe nehmen
  const latest = useRef({ submit, darts });
  latest.current = { submit, darts };

  // neue Karte: Zeit zurücksetzen und herunterzählen
  useEffect(() => {
    if (feedback) return;
    done.current = false;
    setLeft(s.time);
    if (!s.time) return;
    const start = Date.now();
    const id = setInterval(() => {
      const rest = s.time - (Date.now() - start) / 1000;
      setLeft(Math.max(0, rest));
      if (rest <= 0) {
        clearInterval(id);
        const { submit: go, darts: d } = latest.current;
        go(d.length ? routeToText(d) : "");
      }
    }, 100);
    return () => clearInterval(id);
  }, [st.index, feedback, s.time]);

  // Richtig: nach kurzer Pause automatisch weiter
  useEffect(() => {
    if (!feedback?.ok) return;
    const id = setTimeout(next, 1300);
    return () => clearTimeout(id);
  }, [feedback, next]);

  if (!s.deck.length) {
    return (
      <Board>
        <div className="py-6 text-center">
          <div className="font-display text-3xl uppercase text-cyan">Keine falschen Karten</div>
          <p className="mt-2 text-muted">Du hast zuletzt alle Karten in diesem Bereich richtig beantwortet. Starte das Training mit „Alle Karten“.</p>
          <Button className="mt-4" href="/training/">Zurück</Button>
        </div>
      </Board>
    );
  }

  const shown = feedback?.target ?? target ?? 0;
  const pct = s.time ? (left / s.time) * 100 : 0;

  return (
    <>
      <Board>
        <div className="flex items-center justify-between text-sm uppercase tracking-widest text-muted">
          <span>Karte {Math.min(st.index + (feedback ? 0 : 1), s.deck.length)}/{s.deck.length}</span>
          <span className="text-cyan">{st.right} richtig</span>
        </div>
        <div className="text-center font-display text-[min(16vh,28vw,9rem)] font-bold leading-none text-pink tabular">{shown}</div>
        {s.time > 0 && (
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2">
            <div className={cx("h-full rounded-full transition-[width] duration-100", left < 4 ? "bg-live" : "bg-cyan")} style={{ width: `${feedback ? 0 : pct}%` }} />
          </div>
        )}
        {!feedback && <div className="mt-2 text-center text-sm text-muted">Gib deinen Weg Dart für Dart ein. {s.time ? `${Math.ceil(left)} s` : ""}</div>}
      </Board>
      {feedback ? (
        <div className="animate-pop flex min-h-0 flex-1 flex-col gap-3">
          <div className={cx("rounded-2xl border p-4 text-center", feedback.ok ? "border-cyan/50 bg-cyan/10" : "border-live/50 bg-live/10")}>
            <div className={cx("font-display text-4xl uppercase", feedback.ok ? "text-cyan" : "text-live")}>{feedback.ok ? "✓ Richtig" : "✗ Falsch"}</div>
            {!feedback.ok && <div className="mt-1 text-white/80">{feedback.reason}</div>}
            <dl className="mx-auto mt-3 grid max-w-sm grid-cols-2 gap-x-4 gap-y-1 text-left text-lg">
              <dt className="text-muted">Dein Weg</dt><dd className="font-semibold tabular">{feedback.route || "–"}</dd>
              <dt className="text-muted">Üblicher Weg</dt><dd className="font-semibold tabular text-pink">{feedback.standard}</dd>
            </dl>
          </div>
          <div className="mt-auto grid grid-cols-[1fr_2fr] gap-3">
            <Button size="lg" onClick={() => { onUndo(); setFeedback(null); }}>↶ Nochmal</Button>
            <Button variant="primary" size="lg" onClick={next}>Weiter</Button>
          </div>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-2">
          <div className="min-h-0 flex-1">
            <DartPad
              darts={darts}
              nextMult={target !== null && suggestDoubleNext(target, darts) ? 2 : 1}
              onDart={(d) => {
                if (target === null) return;
                const nd = [...darts, d];
                if (entryComplete(target, nd)) submit(routeToText(nd));
                else setDarts(nd);
              }}
              onUndo={() => setDarts((x) => x.slice(0, -1))}
            />
          </div>
          <button className="rounded-xl border border-line bg-surface-2 py-2 text-muted active:bg-surface" onClick={() => submit(darts.length ? routeToText(darts) : "")}>
            {darts.length ? "Fertig" : "Weiß ich nicht"}
          </button>
        </div>
      )}
    </>
  );
}

/** Ergebnis: falsche und richtige Karten getrennt, falsche gezielt wiederholen */
export function CocardsResult({ t }: { t: TrainingSession }) {
  const router = useRouter();
  const createTraining = useStore((x) => x.createTraining);
  if (t.settings.game !== "cocards") return null;
  const s = t.settings.s;
  const st = computeCocards(s, t.events);
  const wrong = st.results.filter((r) => !r.ok).sort((a, b) => a.target - b.target);
  const right = st.results.filter((r) => r.ok).sort((a, b) => a.target - b.target);
  const repeat = () => {
    const id = createTraining({ game: "cocards", s: { ...s, source: "wrong", cards: 0, deck: shuffle(wrong.map((r) => r.target)) } }, t.playerId, t.playerName);
    router.replace(`/training/play/?id=${id}`);
  };
  const row = (r: CardResult) => (
    <div key={r.target} className="grid grid-cols-[3.5rem_1fr_1fr] items-baseline gap-2 py-2">
      <span className="font-display text-2xl tabular">{r.target}</span>
      <span className={cx("tabular", r.ok ? "text-white" : "text-white/70")}>{r.route || (r.timeout ? "keine Antwort" : "–")}{!r.ok && r.route && <span className="block text-xs text-muted">{r.reason}</span>}</span>
      <span className="tabular text-pink">{standardRoute(r.target)}</span>
    </div>
  );
  return (
    <div className="text-left">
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
