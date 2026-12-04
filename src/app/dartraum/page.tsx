"use client";
import { Suspense, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { emptyProfile, useHydrated, useStore } from "@/lib/store/store";
import { displayName, koRounds } from "@/lib/store/tournamentHelpers";
import { ACHIEVEMENTS, computeEarnings, unlockedAchievements } from "@/lib/dartraum/economy";
import {
  BARRELS, BARREL_FINISH, BEARDS, BUILDS, GENDERS, HANDS, FLIGHT_DESIGNS, FLIGHT_SHAPES, GLASSES, GRIPS, HAIR_COLORS, HAIR_STYLES, HATS,
  JERSEY_COLORS, JERSEY_DESIGNS, PANTS, SANDBOX, SHAFT_LENGTHS, SHOES, SKIN_TONES,
  forGender, normalizeLook, type DartSetup, type Jersey, type Look,
} from "@/lib/dartraum/catalog";
const Snap3D = dynamic(() => import("@/components/dartraum/Snap3D").then((m) => m.Snap3D), { ssr: false, loading: () => <div className="aspect-square w-full" /> });
import { DartImage } from "@/components/dartraum/Dart";
import { RoomTab } from "@/components/dartraum/RoomTab";
import { ROOM_SIZES, normalizeLayout } from "@/lib/dartraum/furniture";
import dynamic from "next/dynamic";
const Figure3DLazy = dynamic(() => import("@/components/dartraum/Figure3D").then((m) => m.Figure3D), { ssr: false, loading: () => <div className="h-[340px]" /> });
import { Button, Card, Empty, Loading, Page, PageHeader, Segmented, cx, inputCls } from "@/components/ui";

export default function DartraumPage() {
  return <Suspense fallback={<Loading />}><Dartraum /></Suspense>;
}

function useEconomy(pid: string | null) {
  const matches = useStore((s) => s.matches);
  const tournaments = useStore((s) => s.tournaments);
  const trainings = useStore((s) => s.trainings);
  return useMemo(() => (pid ? computeEarnings(pid, { matches, tournaments, trainings }, koRounds) : null), [pid, matches, tournaments, trainings]);
}

function useLook(pid: string): Look {
  const raw = useStore((s) => s.dartraum[pid]?.look);
  return useMemo(() => normalizeLook(raw), [raw]);
}

function Coins({ value, className = "" }: { value: number; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1.5 rounded-full border border-[#e8c25a]/40 bg-[#e8c25a]/10 px-3 py-1 font-display font-semibold tabular text-[#f3d77f]", className)}>
      <span className="grid h-5 w-5 place-items-center rounded-full bg-gradient-to-br from-[#fff1b8] via-[#e8c25a] to-[#a87b1c] text-[10px] font-bold text-[#5a3d00]">C</span>
      {value.toLocaleString("de-DE")}
    </span>
  );
}

function SandboxBanner() {
  if (!SANDBOX) return null;
  return (
    <div className="mb-5 flex items-center gap-3 rounded-2xl border border-cyan/40 bg-cyan/10 px-4 py-3 text-sm">
      <span className="text-2xl">🧪</span>
      <span><b className="text-cyan">Testmodus:</b> Alles ist frei wählbar, auch Raumstufen. Coins werden gezählt, aber noch nicht abgezogen.</span>
    </div>
  );
}

function Dartraum() {
  const hydrated = useHydrated();
  const pid = useSearchParams().get("p");
  const players = useStore((s) => s.players);
  if (!hydrated) return <Loading />;
  if (!pid || !players[pid]) return <PlayerPick />;
  return <Profile pid={pid} />;
}

function PlayerPick() {
  const players = useStore((s) => s.players);
  const dartraum = useStore((s) => s.dartraum);
  const list = Object.values(players).sort((a, b) => displayName(a).localeCompare(displayName(b)));
  return (
    <Page>
      <PageHeader title="Mein Dartraum" back="/" />
      <SandboxBanner />
      <p className="mb-5 text-muted">Stell dir deinen Spieler zusammen: Trikot mit deinem Namen, eigene Darts, Frisur und deinen eigenen Dartraum.</p>
      {list.length === 0 ? (
        <Empty>Lege zuerst unter <Link className="text-pink underline" href="/players/">Spieler</Link> einen Spieler an.</Empty>
      ) : (
        <div className="stagger grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {list.map((p) => (
            <Link key={p.id} href={`/dartraum/?p=${p.id}`} className="tile rounded-3xl border border-line bg-gradient-to-b from-pink-dark/25 to-surface p-3 text-center">
              <Snap3D look={normalizeLook(dartraum[p.id]?.look)} name={displayName(p)} view="body" alt={displayName(p)} className="mx-auto aspect-square h-auto w-full" />
              <div className="mt-2 truncate font-display text-2xl uppercase">{displayName(p)}</div>
              <div className="text-xs uppercase tracking-widest text-muted">{(ROOM_SIZES[dartraum[p.id]?.roomCfg?.size ?? (dartraum[p.id]?.layout ? 1 : 0)] ?? ROOM_SIZES[0]).name}</div>
            </Link>
          ))}
        </div>
      )}
    </Page>
  );
}

type Tab = "room" | "wardrobe" | "achievements" | "coins";

/** Kleine Grafiken für die vier Bereiche (statt Emojis) */
function TabIcon({ tab, className = "" }: { tab: Tab; className?: string }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      {tab === "room" && (<>
        <path d="M6 20 24 8l18 12v20H6z" {...common} />
        <circle cx="24" cy="26" r="8" {...common} /><circle cx="24" cy="26" r="4.5" {...common} /><circle cx="24" cy="26" r="1.3" fill="currentColor" />
        <path d="M14 40h20" {...common} />
      </>)}
      {tab === "wardrobe" && (<>
        <path d="M17 8l-9 5 3 8 4-2v21h18V19l4 2 3-8-9-5c-1 3-4 5-7 5s-6-2-7-5z" {...common} />
        <path d="M18 27h12" {...common} />
      </>)}
      {tab === "achievements" && (<>
        <path d="M16 6h16l-3 12h-10z" {...common} /><circle cx="24" cy="30" r="10" {...common} />
        <path d="m24 24 1.8 3.6 4 .6-2.9 2.8.7 4L24 33.1 20.4 35l.7-4-2.9-2.8 4-.6z" fill="currentColor" stroke="none" />
      </>)}
      {tab === "coins" && (<>
        <ellipse cx="22" cy="14" rx="13" ry="5" {...common} /><path d="M9 14v8c0 2.8 5.8 5 13 5s13-2.2 13-5v-8" {...common} />
        <path d="M9 22v8c0 2.8 5.8 5 13 5" {...common} /><circle cx="34" cy="33" r="8" {...common} /><path d="M34 29v8M31.5 31h4a1.5 1.5 0 0 1 0 3h-3a1.5 1.5 0 0 0 0 3h4" {...common} strokeWidth={1.4} />
      </>)}
    </svg>
  );
}

function Profile({ pid }: { pid: string }) {
  const router = useRouter();
  const player = useStore((s) => s.players[pid]);
  const profile = useStore((s) => s.dartraum[pid]) ?? emptyProfile();
  const look = useLook(pid);
  const e = useEconomy(pid)!;
  const [tab, setTab] = useState<Tab>("room");
  const balance = e.total - profile.spent;
  const unlocked = unlockedAchievements(e.facts);
  const name = (look.backName || displayName(player)).toUpperCase();
  const size = ROOM_SIZES[profile.roomCfg?.size ?? (profile.layout ? 1 : 0)] ?? ROOM_SIZES[0];
  const boards = normalizeLayout(profile.layout)?.filter((p) => p.id === "board" || p.id === "edart").length ?? 1;
  const guests = profile.guests?.length ?? 0;

  const tiles: { id: Tab; title: string; sub: ReactNode; accent: string }[] = [
    { id: "room", title: "Mein Raum", sub: <>{size.name} · {boards} {boards === 1 ? "Board" : "Boards"}{guests ? ` · ${guests + 1} Leute` : ""}</>, accent: "text-pink" },
    { id: "wardrobe", title: "Ausstatten", sub: "Trikot, Kopf & Darts", accent: "text-cyan" },
    { id: "achievements", title: "Erfolge", sub: <>
      <span className="tabular">{unlocked.size} von {ACHIEVEMENTS.length}</span>
      <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-surface-2"><span className="block h-full rounded-full bg-gradient-to-r from-pink to-cyan" style={{ width: `${Math.round((unlocked.size / ACHIEVEMENTS.length) * 100)}%` }} /></span>
    </>, accent: "text-[#f3d77f]" },
    { id: "coins", title: "Coins", sub: <span className="tabular">{balance.toLocaleString("de-DE")} auf dem Konto</span>, accent: "text-[#f3d77f]" },
  ];

  return (
    <Page>
      <PageHeader title={<>Dartraum <span className="text-pink">· {displayName(player)}</span></>} back="/dartraum/" right={<Coins value={balance} />} />
      <SandboxBanner />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} aria-pressed={tab === t.id}
            className={cx("tile flex items-center gap-3 rounded-2xl border p-3 text-left transition active:scale-[.98]",
              tab === t.id ? "border-pink bg-gradient-to-br from-pink/25 to-surface shadow-[0_0_0_1px_rgba(214,60,224,.35)]" : "border-line bg-surface/80 hover:border-white/25")}>
            <span className={cx("grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-black/30", t.accent)}><TabIcon tab={t.id} className="h-9 w-9" /></span>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-xl uppercase leading-tight">{t.title}</span>
              <span className="block truncate text-xs text-muted">{t.sub}</span>
            </span>
          </button>
        ))}
      </div>

      {tab === "room" && <RoomTab pid={pid} look={look} name={name} trophies={e.facts.tournamentsWon.length} medals={unlocked.size} />}

      {tab === "wardrobe" && <Wardrobe pid={pid} look={look} defaultName={displayName(player)} />}

      {tab === "achievements" && (
        <div className="space-y-6">
          {[{ title: "Geschafft", done: true }, { title: "Noch offen", done: false }].map((grp) => {
            const list = ACHIEVEMENTS.filter((a) => (a.progress(e.facts) >= 1) === grp.done);
            if (!list.length) return null;
            return (
              <div key={grp.title}>
                <div className="mb-2 text-xs uppercase tracking-widest text-muted">{grp.title} · {list.length}</div>
                <div className="stagger grid gap-3 sm:grid-cols-2">
                  {list.map((a) => {
                    const p = a.progress(e.facts);
                    const done = p >= 1;
                    return (
                      <div key={a.id} className={cx("rounded-2xl border p-4", done ? "border-[#e8c25a]/50 bg-gradient-to-br from-[#e8c25a]/15 to-surface" : "border-line bg-surface/80")}>
                        <div className="flex items-center gap-3">
                          <span className={cx("grid h-11 w-11 shrink-0 place-items-center rounded-full", done ? "bg-gradient-to-br from-[#fff1b8] via-[#e8c25a] to-[#a87b1c] text-[#5a3d00]" : "bg-surface-2 text-muted")}>
                            <TabIcon tab="achievements" className="h-7 w-7" />
                          </span>
                          <div className="min-w-0">
                            <div className="font-display text-xl uppercase">{a.name}</div>
                            <div className="text-sm text-muted">{a.desc}</div>
                          </div>
                        </div>
                        <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-2">
                          <div className="h-full rounded-full bg-gradient-to-r from-pink to-cyan transition-all duration-700" style={{ width: `${Math.round(p * 100)}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === "coins" && (
        <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
          <Card className="text-center lg:self-start">
            <div className="text-xs uppercase tracking-widest text-muted">Kontostand</div>
            <div className="my-3 flex justify-center"><Coins value={balance} className="!px-5 !py-2 text-3xl" /></div>
            <div className="text-sm text-muted">Verdient: <span className="tabular text-white">{e.total.toLocaleString("de-DE")}</span> · Ausgegeben: <span className="tabular text-white">{profile.spent.toLocaleString("de-DE")}</span></div>
            <p className="mt-3 text-xs text-muted">Coins gibt es für beendete Matches, Turniere und Trainings. Damit schaltest du später Möbel, Boards, größere Räume und Kleidung frei.</p>
          </Card>
          <Card>
            <div className="mb-2 text-xs uppercase tracking-widest text-muted">Wofür es Coins gab</div>
            <table className="w-full">
              <thead><tr className="text-left text-xs uppercase tracking-widest text-muted"><th className="py-2">Wofür</th><th className="py-2 text-right">Anzahl</th><th className="py-2 text-right">Coins</th></tr></thead>
              <tbody className="divide-y divide-line">
                {e.lines.map((l) => (
                  <tr key={l.key} className={l.count ? "" : "text-muted"}>
                    <td className="py-2">{l.label}</td><td className="py-2 text-right tabular">{l.count}</td><td className="py-2 text-right font-semibold tabular">{l.coins.toLocaleString("de-DE")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-xs text-muted">Im Testmodus wird beim Ausprobieren nichts abgezogen.</p>
          </Card>
        </div>
      )}
      <div className="mt-6"><Button variant="ghost" onClick={() => router.push("/dartraum/")}>‹ Anderer Spieler</Button></div>
    </Page>
  );
}

// ---------------- Kleiderschrank ----------------

type WTab = "jersey" | "outfit" | "head" | "darts";

function Section({ title, children, hint }: { title: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="mb-5">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <div className="text-xs uppercase tracking-widest text-muted">{title}</div>
        {hint && <div className="text-xs text-muted">{hint}</div>}
      </div>
      {children}
    </div>
  );
}

function Swatches({ colors, value, onPick, label }: { colors: { hex: string; name: string }[]; value: string; onPick: (hex: string) => void; label: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      {colors.map((c) => (
        <button key={c.hex} title={c.name} aria-label={`${label} ${c.name}`} onClick={() => onPick(c.hex)}
          className={cx("h-9 w-9 rounded-full border-2 shadow-inner transition active:scale-90", value.toLowerCase() === c.hex.toLowerCase() ? "border-pink ring-2 ring-pink/40" : "border-white/15")}
          style={{ background: c.hex }} />
      ))}
    </div>
  );
}

function Chips<T extends string>({ items, value, onPick, render }: { items: readonly { id: T; name: string; price?: number }[]; value: string; onPick: (id: T) => void; render?: (id: T) => ReactNode }) {
  return (
    <div className={cx("grid gap-2", render ? "grid-cols-2 sm:grid-cols-3 xl:grid-cols-4" : "grid-cols-2 sm:grid-cols-3 xl:grid-cols-4")}>
      {items.map((it) => (
        <button key={it.id} onClick={() => onPick(it.id)}
          className={cx("rounded-xl border p-2 text-left transition active:scale-95", value === it.id ? "border-pink bg-pink/15" : "border-line bg-surface-2/60 hover:border-white/30")}>
          {render && <div className="mb-1">{render(it.id)}</div>}
          <div className="truncate font-display text-base uppercase leading-tight">{it.name}</div>
          {!!it.price && <div className="text-[11px] text-[#f3d77f]/70">später {it.price} C</div>}
        </button>
      ))}
    </div>
  );
}

/** Nur der Kopf einer Figur (für Frisur, Bart, Brille, Kopf) */
function HeadCard({ look }: { look: Look; uid?: string }) {
  return <Snap3D look={look} view="head" alt="Kopf" className="mx-auto aspect-square h-24 w-24" />;
}

const named = (list: readonly string[], prefix: string) => list.map((hex, i) => ({ hex, name: `${prefix} ${i + 1}` }));

function Wardrobe({ pid, look, defaultName }: { pid: string; look: Look; defaultName: string }) {
  const setLook = useStore((s) => s.setLook);
  const [tab, setTab] = useState<WTab>("jersey");
  const name = (look.backName || defaultName).toUpperCase();
  const set = (p: Partial<Look>) => setLook(pid, p);
  const setJersey = (p: Partial<Jersey>) => set({ jersey: { ...look.jersey, ...p } });
  const setDarts = (p: Partial<DartSetup>) => set({ darts: { ...look.darts, ...p } });

  return (
    <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
      <Card className="text-center lg:sticky lg:top-24 lg:self-start">
        <Figure3DLazy look={look} name={name} className="mx-auto h-[340px] w-full overflow-hidden rounded-2xl bg-[radial-gradient(ellipse_at_50%_35%,#2c2140_0%,#14101b_70%)]" />
        <div className="mt-3 rounded-xl bg-surface-2/60 p-2">
          <DartImage setup={look.darts} uid="wd" className="h-auto w-full" />
        </div>
        <Button variant="ghost" size="sm" className="mt-3" onClick={() => set(normalizeLook({ ...look, jersey: undefined, darts: undefined, hat: "none", glasses: "none" }))}>Trikot & Darts zurücksetzen</Button>
      </Card>

      <div>
        <Segmented value={tab} onChange={setTab} className="mb-4"
          options={[{ value: "jersey", label: "Trikot" }, { value: "outfit", label: "Hose & Schuhe" }, { value: "head", label: "Kopf & Gesicht" }, { value: "darts", label: "Darts" }]} />

        {tab === "jersey" && (
          <div key="jersey" className="fade-in">
            <Section title="Name auf dem Rücken" hint="wie bei echten Dart-Trikots">
              <input className={inputCls} maxLength={12} placeholder={defaultName.toUpperCase()} value={look.backName ?? ""}
                onChange={(ev) => set({ backName: ev.target.value.toUpperCase() })} />
            </Section>
            <Section title="Design">
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-6">
                {JERSEY_DESIGNS.map((d) => (
                  <button key={d.id} onClick={() => setJersey(d.tag === "Club26" ? { design: d.id, primary: "#0e0e12", secondary: "#d63ce0", accent: "#5fe3f0" } : { design: d.id })}
                    className={cx("relative rounded-xl border p-1.5 transition active:scale-95", look.jersey.design === d.id ? "border-pink bg-pink/15" : "border-line bg-surface-2/60")}>
                    {d.tag && <span className="absolute left-1 top-1 z-10 rounded-full bg-pink px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">Club26</span>}
                    <Snap3D look={{ ...look, hat: "none", jersey: { ...look.jersey, design: d.id } }} name={name} view="torso" alt={d.name} className="aspect-square h-auto w-full" />
                    <div className="truncate font-display text-sm uppercase">{d.name}</div>
                    {!!d.price && <div className="text-[10px] text-[#f3d77f]/70">später {d.price} C</div>}
                  </button>
                ))}
              </div>
            </Section>
            <Section title="Hauptfarbe"><Swatches label="Hauptfarbe" colors={JERSEY_COLORS} value={look.jersey.primary} onPick={(primary) => setJersey({ primary })} /></Section>
            <Section title="Zweitfarbe"><Swatches label="Zweitfarbe" colors={JERSEY_COLORS} value={look.jersey.secondary} onPick={(secondary) => setJersey({ secondary })} /></Section>
            <Section title="Akzentfarbe"><Swatches label="Akzentfarbe" colors={JERSEY_COLORS} value={look.jersey.accent} onPick={(accent) => setJersey({ accent })} /></Section>
            <div className="grid gap-4 sm:grid-cols-2">
              <Section title="Kragen">
                <Segmented value={look.jersey.collar} onChange={(collar) => setJersey({ collar })} options={[{ value: "polo", label: "Polo" }, { value: "vneck", label: "V-Ausschnitt" }]} />
              </Section>
              <Section title="Sponsoren-Patches">
                <Segmented value={look.jersey.sponsors ? "on" : "off"} onChange={(v) => setJersey({ sponsors: v === "on" })} options={[{ value: "on", label: "Mit" }, { value: "off", label: "Ohne" }]} />
              </Section>
            </div>
          </div>
        )}

        {tab === "outfit" && (
          <div key="outfit" className="fade-in">
            <Section title="Hose"><Chips items={PANTS} value={look.pants} onPick={(pants) => set({ pants })} render={(id) => <span className="block h-6 rounded-md" style={{ background: PANTS.find((p) => p.id === id)!.color }} />} /></Section>
            <Section title="Schuhe"><Chips items={SHOES} value={look.shoes} onPick={(shoes) => set({ shoes })} render={(id) => { const s = SHOES.find((x) => x.id === id)!; return <span className="flex h-6 overflow-hidden rounded-md"><span className="flex-[3]" style={{ background: s.upper }} /><span className="flex-1" style={{ background: s.accent }} /><span className="flex-1" style={{ background: s.sole }} /></span>; }} /></Section>
          </div>
        )}

        {tab === "head" && (
          <div key="head" className="fade-in">
            <Section title="Körper" hint="kostenlos"><Chips items={GENDERS} value={look.gender} onPick={(gender) => set({ gender })} /></Section>
            <Section title="Wurfhand" hint="kostenlos"><Chips items={HANDS} value={look.hand} onPick={(hand) => set({ hand })} /></Section>
            <Section title="Statur" hint="kostenlos"><Chips items={BUILDS} value={look.build} onPick={(build) => set({ build })} /></Section>
            <Section title="Hautfarbe"><Swatches label="Hautfarbe" colors={named(SKIN_TONES, "Ton")} value={SKIN_TONES[look.skin]} onPick={(hex) => set({ skin: SKIN_TONES.indexOf(hex) })} /></Section>
            <Section title="Haarfarbe"><Swatches label="Haarfarbe" colors={named(HAIR_COLORS, "Farbe")} value={HAIR_COLORS[look.hairColor]} onPick={(hex) => set({ hairColor: HAIR_COLORS.indexOf(hex) })} /></Section>
            <Section title="Frisur" hint="kostenlos"><Chips items={forGender(HAIR_STYLES, look.gender)} value={look.hair} onPick={(hair) => set({ hair })} render={(id) => <HeadCard look={{ ...look, hair: id, hat: "none" }} />} /></Section>
            {look.gender === "m" && <Section title="Bart" hint="kostenlos"><Chips items={forGender(BEARDS, look.gender)} value={look.beard} onPick={(beard) => set({ beard })} render={(id) => <HeadCard look={{ ...look, beard: id }} />} /></Section>}
            <Section title="Brille" hint="kostenlos"><Chips items={GLASSES} value={look.glasses} onPick={(glasses) => set({ glasses })} render={(id) => <HeadCard look={{ ...look, glasses: id }} uid={`g${id}`} />} /></Section>
            <Section title="Kopfbedeckung"><Chips items={forGender(HATS, look.gender)} value={look.hat} onPick={(hat) => set({ hat })} render={(id) => <HeadCard look={{ ...look, hat: id }} uid={`k${id}`} />} /></Section>
            {HATS.find((h) => h.id === look.hat)?.color && (
              <Section title="Farbe der Kopfbedeckung"><Swatches label="Mützenfarbe" colors={JERSEY_COLORS} value={look.hatColor} onPick={(hatColor) => set({ hatColor })} /></Section>
            )}
          </div>
        )}

        {tab === "darts" && (
          <div key="darts" className="fade-in">
            <p className="mb-4 text-sm text-muted">Bau dir deinen Pfeil aus Barrel, Schaft und Flight, so wie im Dartshop.</p>
            <Section title="Barrel-Form">
              <Chips items={BARRELS} value={look.darts.barrel} onPick={(barrel) => setDarts({ barrel })}
                render={(id) => <DartImage setup={{ ...look.darts, barrel: id }} uid={`db${id}`} className="h-auto w-full" />} />
              <p className="mt-2 text-xs text-muted">{BARRELS.find((b) => b.id === look.darts.barrel)?.desc}</p>
            </Section>
            <Section title="Griff"><Chips items={GRIPS} value={look.darts.grip} onPick={(grip) => setDarts({ grip })} /></Section>
            <Section title="Beschichtung">
              <div className="flex flex-wrap gap-2">
                {BARREL_FINISH.map((f) => (
                  <button key={f.id} onClick={() => setDarts({ finish: f.id })}
                    className={cx("flex items-center gap-2 rounded-xl border px-3 py-2 transition active:scale-95", look.darts.finish === f.id ? "border-pink bg-pink/15" : "border-line bg-surface-2/60")}>
                    <span className="h-5 w-5 rounded-full" style={{ background: f.id === "rainbow" ? "linear-gradient(135deg,#ff5fd2,#ffd23f,#5fe3f0,#8a7bff)" : `linear-gradient(180deg,${f.dark},${f.light} 35%,${f.mid} 60%,${f.dark})` }} />
                    <span className="font-display uppercase">{f.name}</span>
                  </button>
                ))}
              </div>
            </Section>
            <Section title="Schaftlänge"><Segmented value={look.darts.shaft} onChange={(shaft) => setDarts({ shaft })} options={SHAFT_LENGTHS.map((s) => ({ value: s.id as string, label: s.name }))} /></Section>
            <Section title="Schaftfarbe"><Swatches label="Schaftfarbe" colors={JERSEY_COLORS} value={look.darts.shaftColor} onPick={(shaftColor) => setDarts({ shaftColor })} /></Section>
            <Section title="Flight-Form">
              <Chips items={FLIGHT_SHAPES} value={look.darts.flight} onPick={(flight) => setDarts({ flight })}
                render={(id) => <DartImage setup={{ ...look.darts, flight: id }} uid={`df${id}`} className="h-auto w-full" />} />
            </Section>
            <Section title="Flight-Motiv">
              <Chips items={FLIGHT_DESIGNS} value={look.darts.flightDesign} onPick={(flightDesign) => setDarts({ flightDesign })}
                render={(id) => <DartImage setup={{ ...look.darts, flightDesign: id }} uid={`dm${id}`} className="h-auto w-full" />} />
            </Section>
            <Section title="Flight-Farbe"><Swatches label="Flight-Farbe" colors={JERSEY_COLORS} value={look.darts.flightColor} onPick={(flightColor) => setDarts({ flightColor })} /></Section>
            <Section title="Flight-Zweitfarbe"><Swatches label="Flight-Zweitfarbe" colors={JERSEY_COLORS} value={look.darts.flightColor2} onPick={(flightColor2) => setDarts({ flightColor2 })} /></Section>
          </div>
        )}
      </div>
    </div>
  );
}
