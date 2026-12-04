"use client";
// Raum-Tab: 3D-Raum mit eigenem Menü. Möbel nach Themen, Boards, Raum gestalten (Größe, Boden, Wände, Licht, Fenster) und Leute im Raum.
import { useEffect, useMemo, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { useStore, emptyProfile } from "@/lib/store/store";
import {
  BARRELS, BARREL_FINISH, BEARDS, BUILDS, FLIGHT_DESIGNS, HAIR_STYLES, JERSEY_COLORS, JERSEY_DESIGNS, PANTS, SHOES, SKIN_TONES,
  forGender, normalizeLook, type Look,
} from "@/lib/dartraum/catalog";
import {
  FLOORS, FURNITURE, FURNITURE_BY_ID, FURNITURE_CATS, GUEST_NAMES, LAYOUT_PRESETS, LIGHTS, MAX_GUESTS, ROOM_SIZES, WALLS,
  boardsOf, canPlace, cfgFromStyle, findSpot, fitLayout, normalizeCfg, normalizeLayout, snap,
  type FurnitureCat, type Guest, type Placed, type RoomCfg,
} from "@/lib/dartraum/furniture";
import { Card, Segmented, cx, inputCls } from "@/components/ui";

const Room3D = dynamic(() => import("@/components/dartraum/Room3D").then((m) => m.Room3D), {
  ssr: false,
  loading: () => <div className="grid aspect-[4/3] place-items-center rounded-3xl border border-line text-muted sm:aspect-[16/10]">3D-Raum wird geladen …</div>,
});
const Snap3D = dynamic(() => import("@/components/dartraum/Snap3D").then((m) => m.Snap3D), { ssr: false, loading: () => <div className="aspect-square w-full" /> });

const PATH_BADGE = { fluencer: { label: "Dartfluencer", cls: "border-cyan/50 text-cyan" }, profi: { label: "Profi", cls: "border-[#e8c25a]/60 text-[#f3d77f]" } } as const;

type Section = "watch" | "moebel" | "boards" | "raum" | "leute";

const pickOne = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
/** Zufälliger Look für einen Gast */
function randomLook(): Look {
  const gender = Math.random() < 0.5 ? "m" : "f";
  const c = () => pickOne(JERSEY_COLORS).hex;
  return normalizeLook({
    gender, build: pickOne(BUILDS).id, hand: Math.random() < 0.85 ? "r" : "l", skin: Math.floor(Math.random() * SKIN_TONES.length),
    hairColor: Math.floor(Math.random() * 6), hair: pickOne(forGender(HAIR_STYLES, gender)).id, beard: gender === "m" ? pickOne(BEARDS).id : "none",
    jersey: { design: pickOne(JERSEY_DESIGNS.filter((d) => !d.tag)).id, primary: c(), secondary: c(), accent: c(), sponsors: Math.random() < 0.5, collar: "polo" },
    pants: pickOne(PANTS).id, shoes: pickOne(SHOES).id,
    darts: { barrel: pickOne(BARRELS).id, grip: "rings", finish: pickOne(BARREL_FINISH).id, shaft: "medium", shaftColor: "#0e0e12", flight: "standard", flightDesign: pickOne(FLIGHT_DESIGNS).id, flightColor: c(), flightColor2: c() },
  });
}

function Block({ title, hint, children }: { title: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="mb-5 last:mb-0">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <div className="text-xs uppercase tracking-widest text-muted">{title}</div>
        {hint && <div className="text-xs text-muted">{hint}</div>}
      </div>
      {children}
    </div>
  );
}
const price = (p: number) => (p ? `später ${p.toLocaleString("de-DE")} C` : "gratis");

export function RoomTab({ pid, look, name, trophies, medals }: { pid: string; look: Look; name: string; trophies: number; medals: number }) {
  const profile = useStore((s) => s.dartraum[pid]) ?? emptyProfile();
  const setLayout = useStore((s) => s.setLayout);
  const setRoomCfg = useStore((s) => s.setRoomCfg);
  const setGuests = useStore((s) => s.setGuests);
  const stored = useMemo(() => normalizeLayout(profile.layout), [profile.layout]);
  // Alte Spieler ohne Raum-Gestaltung: aus dem alten Stil ableiten (Hobbyraum-Größe, damit nichts verrutscht)
  const cfg = useMemo(() => (profile.roomCfg ? normalizeCfg(profile.roomCfg) : cfgFromStyle(profile.room ?? 0, 1)), [profile.roomCfg, profile.room]);
  const guests = useMemo(() => (profile.guests ?? []).map((g) => ({ ...g, look: normalizeLook(g.look as Partial<Look>) })), [profile.guests]);
  const [section, setSection] = useState<Section>("watch");
  const [selected, setSelected] = useState<string | null>(null);
  const [cat, setCat] = useState<FurnitureCat>("dart");
  const [note, setNote] = useState<string | null>(null);
  const editing = section === "moebel" || section === "boards";

  // Neue Spieler starten mit dem Grundraum (Kellerraum mit einem Board)
  useEffect(() => {
    if (!stored) { const pr = LAYOUT_PRESETS[0]; setRoomCfg(pid, pr.cfg, pr.make()); }
  }, [stored, pid, setRoomCfg]);
  const layout = useMemo(() => stored ?? [], [stored]);
  const sel = layout.find((p) => p.uid === selected) ?? null;
  const selDef = sel ? FURNITURE_BY_ID.get(sel.id) : undefined;
  const boardCount = boardsOf(layout).length;

  const flash = (t: string) => { setNote(t); window.setTimeout(() => setNote((n) => (n === t ? null : n)), 3200); };
  const save = (next: Placed[]) => setLayout(pid, next);
  const saveCfg = (patch: Partial<RoomCfg>) => {
    const next = { ...cfg, ...patch };
    if (patch.size !== undefined && patch.size !== cfg.size) {
      const fit = fitLayout(layout, next.size);
      setRoomCfg(pid, next, fit.layout);
      if (fit.removed.length) flash(`Passt nicht mehr rein und wurde weggeräumt: ${[...new Set(fit.removed)].map((id) => FURNITURE_BY_ID.get(id)?.name).join(", ")}`);
    } else setRoomCfg(pid, next);
  };

  const add = (id: string) => {
    const def = FURNITURE_BY_ID.get(id)!;
    if (def.fixed) {
      const has = layout.find((p) => p.id === id);
      save(has ? layout.filter((p) => p.id !== id) : [...layout, { uid: `fx-${id}`, id, x: 0, z: 0, rot: 0 }]);
      return;
    }
    const p = findSpot(id, layout, cfg.size);
    if (!p) { flash(def.board ? "An der Board-Wand ist kein Platz mehr. Ein größerer Raum hilft." : "Dafür ist gerade kein Platz mehr frei. Räum etwas weg."); return; }
    save([...layout, p]); setSelected(p.uid);
  };
  const rotate = () => {
    if (!sel || !selDef || selDef.board) return;
    // Wandmöbel wechseln die Wand, Bodenmöbel drehen sich um 90 Grad
    const tries: Placed[] = selDef.wall
      ? [sel.rot % 2 === 0 ? { ...sel, rot: 1, x: 0, z: Math.max(0.75, sel.x) } : { ...sel, rot: 0, z: 0, x: Math.max(0.75, sel.z) }]
      : [1, 2, 3].map((k) => ({ ...sel, rot: (sel.rot + k) % 4 }));
    // Passt die gedrehte Form nicht genau an der Stelle (z. B. an der Wand), ein kleines Stück daneben suchen
    const near = (p: Placed) => {
      if (canPlace(p, layout, cfg.size)) return p;
      const opts: Placed[] = [];
      if (selDef.wall) { for (let d = -3; d <= 3; d += 0.25) opts.push(p.rot % 2 ? { ...p, z: snap(p.z + d) } : { ...p, x: snap(p.x + d) }); }
      else for (let dx = -1.5; dx <= 1.5; dx += 0.25) for (let dz = -1.5; dz <= 1.5; dz += 0.25) opts.push({ ...p, x: snap(p.x + dx), z: snap(p.z + dz) });
      opts.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
      return opts.find((o) => canPlace(o, layout, cfg.size));
    };
    const ok = tries.map(near).find(Boolean);
    if (!ok) { flash("Gedreht passt es hier nicht hin. Schieb es erst etwas weg."); return; }
    save(layout.map((p) => (p.uid === sel.uid ? ok : p)));
  };
  const remove = () => {
    if (!sel) return;
    if (selDef?.board && boardCount <= 1) { flash("Ein Board muss bleiben. Stell erst ein zweites auf."); return; }
    save(layout.filter((p) => p.uid !== sel.uid)); setSelected(null);
  };
  const preset = (id: string) => {
    const pr = LAYOUT_PRESETS.find((x) => x.id === id)!;
    setRoomCfg(pid, pr.cfg, pr.make()); setSelected(null);
  };

  // Leute
  const addGuest = () => {
    if (guests.length >= MAX_GUESTS) return;
    const used = new Set(guests.map((g) => g.name));
    const gname = GUEST_NAMES.find((n) => !used.has(n)) ?? `Gast ${guests.length + 1}`;
    setGuests(pid, [...(profile.guests ?? []), { id: `g${Date.now().toString(36)}`, name: gname, look: randomLook() }]);
  };
  const patchGuest = (id: string, p: Partial<Guest>) => setGuests(pid, (profile.guests ?? []).map((g) => (g.id === id ? { ...g, ...p } : g)));
  const removeGuest = (id: string) => setGuests(pid, (profile.guests ?? []).filter((g) => g.id !== id));

  const count = (id: string) => layout.filter((p) => p.id === id).length;
  const catInfo = FURNITURE_CATS.find((c) => c.id === cat)!;

  const ItemCard = ({ id }: { id: string }) => {
    const f = FURNITURE_BY_ID.get(id)!;
    const n = count(f.id), on = f.fixed && n > 0;
    return (
      <button onClick={() => add(f.id)}
        className={cx("rounded-xl border p-3 text-left transition active:scale-95", on ? "border-pink bg-pink/15" : "border-line bg-surface-2/60 hover:border-white/30")}>
        <div className="flex items-start justify-between gap-2">
          <div className="font-display text-base uppercase leading-tight">{f.name}</div>
          {f.path && <span className={cx("shrink-0 rounded-full border px-1.5 text-[10px] uppercase tracking-wider", PATH_BADGE[f.path].cls)}>{PATH_BADGE[f.path].label}</span>}
        </div>
        {f.desc && <div className="mt-1 text-xs text-muted">{f.desc}</div>}
        <div className="mt-1 flex items-center justify-between gap-2 text-xs">
          <span className="text-[#f3d77f]/70">{price(f.price)}</span>
          <span className="text-right text-muted">{f.fixed ? (on ? "an · antippen zum Abbauen" : "aus") : n ? `${n}× im Raum · + noch eins` : "+ aufstellen"}</span>
        </div>
      </button>
    );
  };
  const Pick = <T extends { id: string; name: string; price: number }>({ items, value, onPick, swatch, sub }: { items: T[]; value: string; onPick: (id: string) => void; swatch?: (it: T) => ReactNode; sub?: (it: T) => ReactNode }) => (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {items.map((it) => (
        <button key={it.id} onClick={() => onPick(it.id)}
          className={cx("rounded-xl border p-2 text-left transition active:scale-95", value === it.id ? "border-pink bg-pink/15" : "border-line bg-surface-2/60 hover:border-white/30")}>
          {swatch && <div className="mb-1.5">{swatch(it)}</div>}
          <div className="truncate font-display text-base uppercase leading-tight">{it.name}</div>
          {sub && <div className="text-[11px] text-muted">{sub(it)}</div>}
          <div className="text-[11px] text-[#f3d77f]/70">{price(it.price)}</div>
        </button>
      ))}
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="relative">
        <Room3D cfg={cfg} layout={layout} look={look} name={name} trophies={trophies} medals={medals} guests={guests}
          editing={editing} selected={selected} onSelect={setSelected}
          onMove={(p) => save(layout.map((x) => (x.uid === p.uid ? p : x)))} />
        {editing && sel && selDef && (
          <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-2xl border border-white/15 bg-black/70 p-1.5 text-sm backdrop-blur">
            <span className="px-2 font-display uppercase">{selDef.name}</span>
            {!selDef.board && <button className="rounded-xl bg-white/10 px-3 py-2 font-semibold active:scale-95" onClick={rotate}>{selDef.wall ? "Andere Wand" : "Drehen"}</button>}
            <button className="rounded-xl bg-[#ff3b5c]/20 px-3 py-2 font-semibold text-[#ff8da0] active:scale-95" onClick={remove}>Wegräumen</button>
          </div>
        )}
        {note && <div className="absolute left-1/2 top-3 max-w-[90%] -translate-x-1/2 rounded-xl bg-black/80 px-4 py-2 text-center text-sm">{note}</div>}
      </div>

      <Segmented value={section} onChange={(v) => { setSection(v); setSelected(null); }} size="lg"
        options={[{ value: "watch", label: "Zuschauen" }, { value: "moebel", label: "Möbel" }, { value: "boards", label: "Boards" }, { value: "raum", label: "Raum" }, { value: "leute", label: "Leute" }]} />

      {section === "watch" && (
        <p className="text-sm text-muted">
          Dein Spieler wirft, holt die Pfeile und benutzt die Möbel. {guests.length ? `Mit dir im Raum: ${guests.map((g) => g.name).join(", ")}.` : "Unter „Leute“ kannst du weitere Spieler in den Raum holen, die gegen dich antreten."}
        </p>
      )}

      {section === "moebel" && (
        <Card key="moebel" className="fade-in">
          <p className="mb-3 text-sm text-muted">Tippe ein Möbel an, um es aufzustellen. Im Raum antippen und mit dem Finger verschieben. Grün heißt: passt.</p>
          <div className="mb-3 flex flex-wrap gap-2">
            {FURNITURE_CATS.map((c) => (
              <button key={c.id} onClick={() => setCat(c.id)}
                className={cx("rounded-full border px-3 py-1.5 text-sm font-semibold transition active:scale-95", cat === c.id ? "border-pink bg-pink/15 text-white" : "border-line text-muted")}>{c.name}</button>
            ))}
          </div>
          <p className="mb-3 text-sm text-muted">{catInfo.desc}</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
            {FURNITURE.filter((f) => f.cat === cat).map((f) => <ItemCard key={f.id} id={f.id} />)}
          </div>
        </Card>
      )}

      {section === "boards" && (
        <Card key="boards" className="fade-in">
          <Block title="Boards" hint={`${boardCount} im Raum`}>
            <p className="mb-3 text-sm text-muted">Jedes Board bringt seine eigene Abwurflinie und Anzeigetafel mit. Boards hängen an der hinteren Wand; antippen und zur Seite schieben.</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{FURNITURE.filter((f) => f.cat === "boards").map((f) => <ItemCard key={f.id} id={f.id} />)}</div>
          </Block>
          <Block title="Zubehör für alle Steeldart-Boards">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{FURNITURE.filter((f) => f.cat === "board").map((f) => <ItemCard key={f.id} id={f.id} />)}</div>
          </Block>
        </Card>
      )}

      {section === "raum" && (
        <Card key="raum" className="fade-in">
          <Block title="Raumgröße" hint="mehr Platz für Boards und Möbel">
            <div className="grid gap-2 sm:grid-cols-3">
              {ROOM_SIZES.map((r) => (
                <button key={r.id} onClick={() => saveCfg({ size: r.id })}
                  className={cx("rounded-xl border p-3 text-left transition active:scale-95", cfg.size === r.id ? "border-pink bg-pink/15" : "border-line bg-surface-2/60")}>
                  <div className="flex items-end gap-3">
                    <span className="block shrink-0 rounded-sm border-2 border-current text-pink/70" style={{ width: r.w * 5, height: r.d * 5 }} />
                    <div className="font-display text-lg uppercase leading-tight">{r.name}</div>
                  </div>
                  <div className="mt-1 text-xs text-muted">{r.desc}</div>
                  <div className="text-[11px] text-[#f3d77f]/70">{price(r.price)}</div>
                </button>
              ))}
            </div>
          </Block>
          <Block title="Boden">
            <Pick items={FLOORS} value={cfg.floor} onPick={(floor) => saveCfg({ floor })}
              swatch={(f) => <span className="block h-7 rounded-md border border-white/10" style={{ background: f.kind === "checker" ? `repeating-conic-gradient(${f.a} 0 25%, ${f.b} 0 50%) 0 0/14px 14px` : f.kind === "tile" ? `repeating-conic-gradient(${f.a} 0 25%, ${f.b} 0 50%) 0 0/28px 28px` : f.kind === "wood" ? `repeating-linear-gradient(0deg, ${f.a} 0 7px, rgba(0,0,0,.35) 7px 8px)` : f.a }} />} />
          </Block>
          <Block title="Wände">
            <Pick items={WALLS} value={cfg.wall} onPick={(wall) => saveCfg({ wall })}
              swatch={(w) => <span className="block h-7 rounded-md border border-white/10" style={{ background: w.kind === "brick" ? `repeating-linear-gradient(0deg, ${w.color} 0 6px, #5f5a54 6px 7px)` : w.kind === "wainscot" ? `linear-gradient(${w.color} 0 55%, ${w.trim} 55%)` : w.kind === "panel" ? `repeating-linear-gradient(90deg, ${w.color} 0 10px, ${w.trim} 10px 11px)` : w.color }} />} />
          </Block>
          <Block title="Licht">
            <Pick items={LIGHTS} value={cfg.light} onPick={(light) => saveCfg({ light })} sub={(l) => l.desc}
              swatch={(l) => <span className="block h-7 rounded-md" style={{ background: `linear-gradient(135deg, ${l.sky}, ${l.key} 60%, ${l.ground})` }} />} />
          </Block>
          <Block title="Fenster" hint="kommen an die Wand, antippen bei „Möbel“ zum Verschieben">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{FURNITURE.filter((f) => f.cat === "fenster").map((f) => <ItemCard key={f.id} id={f.id} />)}</div>
          </Block>
          <Block title="Vorlagen" hint="ersetzt deinen jetzigen Aufbau">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {LAYOUT_PRESETS.map((p) => (
                <button key={p.id} onClick={() => preset(p.id)} className="rounded-xl border border-line bg-surface-2/60 px-3 py-2 text-left transition active:scale-95">
                  <div className="font-display text-lg uppercase leading-tight">{p.name}</div>
                  <div className="text-xs text-muted">{p.desc}</div>
                </button>
              ))}
            </div>
          </Block>
        </Card>
      )}

      {section === "leute" && (
        <Card key="leute" className="fade-in">
          <p className="mb-3 text-sm text-muted">
            Hol weitere Spieler in deinen Raum. Der erste spielt gegen dich, weitere gehen an die anderen Boards oder machen es sich gemütlich.
            Später kannst du hier echte Freunde aus der App einladen.
          </p>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {guests.map((g) => (
              <div key={g.id} className="flex gap-3 rounded-2xl border border-line bg-surface-2/60 p-3">
                <Snap3D look={g.look} name={g.name} view="body" alt={g.name} className="aspect-square h-24 w-24 shrink-0" />
                <div className="min-w-0 flex-1">
                  <input className={cx(inputCls, "!py-1.5 font-display uppercase")} maxLength={12} value={g.name} onChange={(e) => patchGuest(g.id, { name: e.target.value })} />
                  <div className="mt-2 flex gap-2">
                    <button className="rounded-xl bg-white/10 px-3 py-1.5 text-sm font-semibold active:scale-95" onClick={() => patchGuest(g.id, { look: randomLook() })}>Neu würfeln</button>
                    <button className="rounded-xl bg-[#ff3b5c]/20 px-3 py-1.5 text-sm font-semibold text-[#ff8da0] active:scale-95" onClick={() => removeGuest(g.id)}>Raus</button>
                  </div>
                </div>
              </div>
            ))}
            {guests.length < MAX_GUESTS && (
              <button onClick={addGuest} className="grid min-h-[120px] place-items-center rounded-2xl border-2 border-dashed border-pink/50 text-pink transition active:scale-95">
                <span className="font-display text-xl uppercase">+ Person dazuholen</span>
              </button>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}



