"use client";
import { useCallback, useEffect, useState } from "react";
import { Button, Card, Loading, Page, PageHeader, Segmented, cx } from "@/components/ui";
import { useAuth } from "@/lib/cloud/auth";
import { supabase } from "@/lib/cloud/supabase";
import { GAME_INFO, type TrainingGame } from "@/lib/training/training";

// Übersicht für Felix: Wer testet die Alpha, wer bleibt dran, was wird genutzt, was sagen die Tester?
// Die Daten kommen aus der Supabase-Funktion alpha_overview (siehe supabase/alpha.sql) und
// sind nur sichtbar, wenn man als Admin angemeldet ist.

interface Tester {
  id: string; name: string | null; first_seen: string; last_seen: string; active_days: number;
  matches: number; trainings: number; trainings_done: number; tournaments: number; installed: boolean | null; platform: string | null;
}
interface Day { day: string; people: number; matches: number; trainings: number }
interface FeedbackRow { id: number; created_at: string; mood: number | null; kind: string | null; message: string; contact: string | null; page: string | null; platform: string | null; name: string | null }
interface Overview { testers: Tester[]; daily: Day[]; trainings: { mode: string; n: number }[]; feedback: FeedbackRow[] }

const MOOD = ["", "🙁", "😐", "🙂", "😍"];
const KIND: Record<string, string> = { idee: "Idee", fehler: "Fehler", lob: "Lob", sonstiges: "Sonstiges" };
const PLATFORM: Record<string, string> = { ios: "iPhone/iPad", android: "Android", desktop: "Computer" };
const DAY = 86400000;

function ago(iso: string) {
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / DAY);
  if (d <= 0) return "heute";
  if (d === 1) return "gestern";
  return `vor ${d} Tagen`;
}
const fmt = (iso: string) => new Date(iso).toLocaleString("de-DE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function Tile({ label, value, sub }: { label: string; value: number | string; sub?: string }) {
  return (
    <div className="panel rounded-2xl p-4">
      <div className="text-xs font-semibold uppercase tracking-wider text-muted">{label}</div>
      <div className="mt-1 font-display text-4xl font-semibold">{value}</div>
      {sub && <div className="text-sm text-white/60">{sub}</div>}
    </div>
  );
}

export default function AlphaPage() {
  const auth = useAuth();
  const [days, setDays] = useState(30);
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const sb = supabase();
    if (!sb) return;
    setError("");
    const { data: d, error: e } = await sb.rpc("alpha_overview", { days });
    if (e) setError(e.message.includes("not allowed") ? "Diese Seite ist nur für Admins. Bist du mit deinem Konto angemeldet?" : "Laden hat nicht geklappt. Ist alpha.sql in Supabase schon ausgeführt?");
    else setData(d as Overview);
  }, [days]);

  useEffect(() => { if (auth.user) void load(); }, [auth.user, load]);

  if (!auth.ready) return <Loading />;

  const t = data?.testers ?? [];
  const week = t.filter((x) => Date.now() - new Date(x.last_seen).getTime() < 7 * DAY).length;
  const returning = t.filter((x) => x.active_days >= 2).length;
  const installed = t.filter((x) => x.installed).length;
  const sum = (k: "matches" | "trainings") => t.reduce((a, x) => a + x[k], 0);
  const maxPeople = Math.max(1, ...(data?.daily ?? []).map((d) => d.people));

  return (
    <Page>
      <PageHeader title="Alpha-Übersicht" back="/" right={auth.user ? <Button size="sm" onClick={load}>Neu laden</Button> : undefined} />
      {!auth.user ? (
        <Card><p className="text-lg">Bitte zuerst <a href="/account/" className="text-pink underline">mit deinem Konto anmelden</a>.</p></Card>
      ) : error ? (
        <Card><p className="text-live">{error}</p></Card>
      ) : !data ? <Loading /> : (
        <div className="space-y-5">
          <Segmented value={days} onChange={setDays} options={[{ value: 7, label: "7 Tage" }, { value: 30, label: "30 Tage" }, { value: 90, label: "90 Tage" }]} />

          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            <Tile label="Tester" value={t.length} sub="haben die App geöffnet" />
            <Tile label="Aktiv" value={week} sub="in den letzten 7 Tagen" />
            <Tile label="Kommen wieder" value={returning} sub="an 2 oder mehr Tagen" />
            <Tile label="Als App" value={installed} sub="auf dem Home-Bildschirm" />
            <Tile label="Spiele / Trainings" value={`${sum("matches")} / ${sum("trainings")}`} />
          </div>

          {data.daily.length > 0 && (
            <Card>
              <h2 className="font-display text-2xl uppercase">Pro Tag</h2>
              <div className="mt-4 flex h-36 items-end gap-1">
                {data.daily.map((d) => (
                  <div key={d.day} className="group relative flex flex-1 flex-col items-center justify-end" title={`${new Date(d.day).toLocaleDateString("de-DE")}: ${d.people} Personen, ${d.matches} Spiele, ${d.trainings} Trainings`}>
                    <div className="w-full max-w-8 rounded-t-md bg-pink/70" style={{ height: `${(d.people / maxPeople) * 100}%`, minHeight: 4 }} />
                  </div>
                ))}
              </div>
              <p className="mt-2 text-sm text-muted">Balken = Personen, die an dem Tag die App benutzt haben. Antippen für Details.</p>
            </Card>
          )}

          <Card>
            <h2 className="font-display text-2xl uppercase">Tester</h2>
            {t.length === 0 ? <p className="mt-2 text-muted">Noch niemand. Teile den Link oder den QR-Code von „Als App installieren“.</p> : (
              <div className="mt-3 -mx-2 overflow-x-auto">
                <table className="w-full min-w-[640px] text-left">
                  <thead className="text-xs uppercase tracking-wider text-muted">
                    <tr><th className="px-2 py-2">Wer</th><th className="px-2">Zuletzt</th><th className="px-2">Tage</th><th className="px-2">Spiele</th><th className="px-2">Trainings</th><th className="px-2">Turniere</th><th className="px-2">Gerät</th></tr>
                  </thead>
                  <tbody>
                    {t.map((x, i) => (
                      <tr key={x.id} className="border-t border-line">
                        <td className="px-2 py-2.5 font-semibold">{x.name || <span className="text-white/60">Tester {i + 1} (ohne Konto)</span>}</td>
                        <td className={cx("px-2", Date.now() - new Date(x.last_seen).getTime() < 7 * DAY ? "text-cyan" : "text-white/50")}>{ago(x.last_seen)}</td>
                        <td className="px-2">{x.active_days}</td>
                        <td className="px-2">{x.matches}</td>
                        <td className="px-2">{x.trainings}{x.trainings_done < x.trainings ? <span className="text-white/40"> ({x.trainings_done} fertig)</span> : null}</td>
                        <td className="px-2">{x.tournaments}</td>
                        <td className="px-2 text-sm">{PLATFORM[x.platform ?? ""] ?? "?"}{x.installed ? " · App" : " · Browser"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {data.trainings.length > 0 && (
            <Card>
              <h2 className="font-display text-2xl uppercase">Beliebteste Trainings</h2>
              <ul className="mt-3 space-y-2">
                {data.trainings.map((x) => (
                  <li key={x.mode} className="flex items-center gap-3">
                    <span className="flex-1">{GAME_INFO[x.mode as TrainingGame]?.name ?? x.mode}</span>
                    <span className="font-display text-xl">{x.n}×</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card>
            <h2 className="font-display text-2xl uppercase">Feedback</h2>
            {data.feedback.length === 0 ? <p className="mt-2 text-muted">Noch kein Feedback.</p> : (
              <ul className="mt-3 space-y-3">
                {data.feedback.map((f) => (
                  <li key={f.id} className="rounded-2xl border border-line bg-surface-2 p-4">
                    <div className="mb-1 flex flex-wrap items-center gap-2 text-sm text-muted">
                      {f.mood ? <span className="text-xl">{MOOD[f.mood]}</span> : null}
                      {f.kind && <span className={cx("rounded-full px-2 py-0.5 font-semibold", f.kind === "fehler" ? "bg-live/20 text-live" : "bg-pink/15 text-pink")}>{KIND[f.kind] ?? f.kind}</span>}
                      <span>{f.name || f.contact || "Anonym"}</span>
                      <span>· {fmt(f.created_at)}</span>
                      {f.page && <span>· {f.page}</span>}
                      {f.platform && <span>· {PLATFORM[f.platform] ?? f.platform}</span>}
                    </div>
                    <p className="whitespace-pre-wrap text-lg">{f.message}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </Page>
  );
}
