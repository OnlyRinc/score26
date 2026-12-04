"use client";
// Farbige Grafiken für die Bereiche der Startseite.
// Alle selbst gezeichnet (reines SVG), keine fremden Bilder oder Lizenzen:
// frei nutzbar, auch wenn die App später verkauft wird.
import { useId, type ReactNode } from "react";

type P = { className?: string };

const PINK = "#d63ce0";
const PINK_DARK = "#8e1f99";
const CYAN = "#5fe3f0";
const GOLD = "#e8c25a";

/** Rahmen: eindeutige IDs je Grafik, damit sich Farbverläufe nicht in die Quere kommen */
function Art({ className = "h-24 w-24", children }: P & { children: (id: (n: string) => string) => ReactNode }) {
  const base = useId().replace(/:/g, "");
  const id = (n: string) => `${base}-${n}`;
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden>
      {children(id)}
    </svg>
  );
}

/** Ein Dartpfeil von der Seite, Spitze bei (0,0), zeigt nach links. Flight läuft nach hinten spitz zu. */
function Dart({ id, x, y, angle, scale = 1 }: { id: (n: string) => string; x: number; y: number; angle: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle}) scale(${scale})`}>
      {/* Spitze */}
      <path d="M0 0 L12 -1 L12 1 Z" fill="#d9d9e3" />
      {/* Barrel mit Griffringen */}
      <rect x="12" y="-3" width="20" height="6" rx="2.5" fill={`url(#${id("barrel")})`} />
      {[16, 20, 24, 28].map((k) => <rect key={k} x={k} y="-3" width="1.4" height="6" fill="#00000055" />)}
      {/* Schaft */}
      <rect x="32" y="-1.6" width="14" height="3.2" rx="1.2" fill="#2a2a35" />
      {/* Flight: schmal am Schaft, breit in der Mitte, hinten spitz */}
      <path d="M42 -1 L52 -11 L64 -6 L70 0 L64 6 L52 11 L42 1 Z" fill={`url(#${id("flight")})`} stroke="#ffffff55" strokeWidth="0.6" />
      <path d="M44 0 L70 0" stroke="#ffffff70" strokeWidth="0.8" />
    </g>
  );
}

function DartDefs({ id }: { id: (n: string) => string }) {
  return (
    <>
      <linearGradient id={id("barrel")} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#f4f4fa" /><stop offset="0.5" stopColor="#9a9aaa" /><stop offset="1" stopColor="#5a5a68" />
      </linearGradient>
      <linearGradient id={id("flight")} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor={PINK} /><stop offset="1" stopColor={CYAN} />
      </linearGradient>
    </>
  );
}

/** Spielen: Dartscheibe mit Pfeil im Bull */
export function ArtPlay(p: P) {
  const seg = (i: number, r1: number, r2: number) => {
    const a1 = ((i * 18 - 9 - 90) * Math.PI) / 180, a2 = ((i * 18 + 9 - 90) * Math.PI) / 180;
    const f = (r: number, a: number) => `${(60 + r * Math.cos(a)).toFixed(2)} ${(60 + r * Math.sin(a)).toFixed(2)}`;
    return `M${f(r1, a1)} L${f(r2, a1)} A${r2} ${r2} 0 0 1 ${f(r2, a2)} L${f(r1, a2)} A${r1} ${r1} 0 0 0 ${f(r1, a1)} Z`;
  };
  return (
    <Art {...p}>
      {(id) => (
        <>
          <defs>
            <radialGradient id={id("glow")}><stop offset="0.6" stopColor={PINK} stopOpacity="0.55" /><stop offset="1" stopColor={PINK} stopOpacity="0" /></radialGradient>
            <DartDefs id={id} />
          </defs>
          <circle cx="60" cy="60" r="58" fill={`url(#${id("glow")})`} />
          <circle cx="60" cy="60" r="46" fill="#111116" stroke="#3a3a46" strokeWidth="2" />
          {Array.from({ length: 20 }, (_, i) => (
            <g key={i}>
              <path d={seg(i, 6, 38)} fill={i % 2 ? "#e9e1cf" : "#16161c"} />
              <path d={seg(i, 21, 24.5)} fill={i % 2 ? CYAN : PINK} />
              <path d={seg(i, 34.5, 38)} fill={i % 2 ? CYAN : PINK} />
            </g>
          ))}
          <circle cx="60" cy="60" r="6" fill={CYAN} />
          <circle cx="60" cy="60" r="2.8" fill={PINK} />
          <Dart id={id} x={61} y={59} angle={-38} scale={1.05} />
        </>
      )}
    </Art>
  );
}

/** Training: Stoppuhr mit Fortschrittsring und Pfeilgruppe */
export function ArtTraining(p: P) {
  return (
    <Art {...p}>
      {(id) => (
        <>
          <defs>
            <linearGradient id={id("ring")} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={PINK} /><stop offset="1" stopColor={CYAN} /></linearGradient>
            <radialGradient id={id("face")} cx="0.4" cy="0.35"><stop offset="0" stopColor="#2a2a36" /><stop offset="1" stopColor="#0d0d12" /></radialGradient>
            <radialGradient id={id("glow")}><stop offset="0.55" stopColor={CYAN} stopOpacity="0.35" /><stop offset="1" stopColor={CYAN} stopOpacity="0" /></radialGradient>
          </defs>
          <circle cx="60" cy="64" r="56" fill={`url(#${id("glow")})`} />
          {/* Krone der Stoppuhr */}
          <rect x="53" y="10" width="14" height="8" rx="2.5" fill="#9a9aaa" />
          <rect x="57" y="17" width="6" height="6" fill="#6a6a78" />
          <rect x="84" y="20" width="10" height="6" rx="2" fill="#6a6a78" transform="rotate(40 89 23)" />
          <circle cx="60" cy="66" r="42" fill={`url(#${id("face")})`} stroke="#3a3a46" strokeWidth="3" />
          <circle cx="60" cy="66" r="34" fill="none" stroke="#ffffff14" strokeWidth="7" />
          <circle cx="60" cy="66" r="34" fill="none" stroke={`url(#${id("ring")})`} strokeWidth="7" strokeLinecap="round"
            strokeDasharray={`${2 * Math.PI * 34 * 0.72} 999`} transform="rotate(-90 60 66)" />
          {/* Mini-Scheibe in der Mitte mit drei Treffern */}
          <circle cx="60" cy="66" r="18" fill="none" stroke="#ffffff30" strokeWidth="1.2" />
          <circle cx="60" cy="66" r="10" fill="none" stroke="#ffffff30" strokeWidth="1.2" />
          <circle cx="60" cy="66" r="3" fill={PINK} />
          {[[56, 60], [63, 58], [59, 55]].map(([x, y], i) => (
            <g key={i}><circle cx={x} cy={y} r="2.6" fill={CYAN} /><circle cx={x} cy={y} r="4.5" fill="none" stroke={CYAN} strokeOpacity="0.4" /></g>
          ))}
          {/* Zeiger */}
          <path d="M60 66 L78 48" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="60" cy="66" r="2.5" fill="#fff" />
        </>
      )}
    </Art>
  );
}

/** Turniere: goldener Pokal vor Turnierbaum */
export function ArtTournament(p: P) {
  return (
    <Art {...p}>
      {(id) => (
        <>
          <defs>
            <linearGradient id={id("gold")} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#a87b1c" /><stop offset="0.35" stopColor="#fff1b8" /><stop offset="0.6" stopColor={GOLD} /><stop offset="1" stopColor="#8a6212" />
            </linearGradient>
            <radialGradient id={id("glow")}><stop offset="0.5" stopColor={GOLD} stopOpacity="0.4" /><stop offset="1" stopColor={GOLD} stopOpacity="0" /></radialGradient>
          </defs>
          <circle cx="60" cy="56" r="56" fill={`url(#${id("glow")})`} />
          {/* Turnierbaum im Hintergrund */}
          <g fill="none" stroke={CYAN} strokeOpacity="0.55" strokeWidth="2" strokeLinecap="round">
            <path d="M4 20h12v16H4M4 52h12V36h10" />
            <path d="M116 20h-12v16h12M116 52h-12V36H94" />
          </g>
          {/* Henkel */}
          <path d="M36 30 C18 30 18 58 42 60" fill="none" stroke={`url(#${id("gold")})`} strokeWidth="6" strokeLinecap="round" />
          <path d="M84 30 C102 30 102 58 78 60" fill="none" stroke={`url(#${id("gold")})`} strokeWidth="6" strokeLinecap="round" />
          {/* Becher */}
          <path d="M34 22 H86 V40 C86 58 74 70 60 70 C46 70 34 58 34 40 Z" fill={`url(#${id("gold")})`} />
          <path d="M34 22 H86 V27 H34 Z" fill="#fff6d0" opacity="0.6" />
          <path d="M44 30 C44 48 50 58 58 63" fill="none" stroke="#ffffffaa" strokeWidth="3" strokeLinecap="round" />
          {/* Stiel und Sockel */}
          <path d="M54 70 H66 L64 84 H56 Z" fill={`url(#${id("gold")})`} />
          <rect x="42" y="84" width="36" height="8" rx="2" fill={`url(#${id("gold")})`} />
          <rect x="36" y="92" width="48" height="16" rx="3" fill="#1a1a22" stroke={PINK} strokeWidth="2" />
          <text x="60" y="104.5" textAnchor="middle" fontFamily="var(--font-oswald), sans-serif" fontWeight="700" fontSize="10" fill={PINK} letterSpacing="1">No. 1</text>
          {/* Funkeln */}
          <path d="M98 70 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" fill="#fff" />
          <path d="M20 76 l1.4 3.5 3.5 1.4 -3.5 1.4 -1.4 3.5 -1.4 -3.5 -3.5 -1.4 3.5 -1.4z" fill="#fff" opacity="0.8" />
        </>
      )}
    </Art>
  );
}

/** Spieler: Trikot mit Nummer */
export function ArtPlayers(p: P) {
  return (
    <Art {...p}>
      {(id) => (
        <>
          <defs>
            <linearGradient id={id("shirt")} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={PINK} /><stop offset="1" stopColor={PINK_DARK} /></linearGradient>
            <radialGradient id={id("glow")}><stop offset="0.5" stopColor={PINK} stopOpacity="0.4" /><stop offset="1" stopColor={PINK} stopOpacity="0" /></radialGradient>
          </defs>
          <circle cx="60" cy="60" r="56" fill={`url(#${id("glow")})`} />
          {/* zweites Trikot dahinter */}
          <path d="M70 26 L82 20 C86 26 94 26 98 20 L110 26 L116 44 L106 48 V96 H74 V48 L64 44 Z" fill="#1d1d26" stroke={CYAN} strokeWidth="2" strokeLinejoin="round" />
          {/* Haupttrikot */}
          <path d="M14 32 L34 22 C40 32 56 32 62 22 L82 32 L92 58 L76 64 V108 H20 V64 L4 58 Z" fill={`url(#${id("shirt")})`} stroke="#ffffff40" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M34 22 C40 32 56 32 62 22" fill="none" stroke="#111" strokeWidth="4" />
          {/* Seitenstreifen */}
          <path d="M20 64 V108 M76 64 V108" stroke={CYAN} strokeWidth="4" />
          <path d="M4 58 L14 32 M92 58 L82 32" stroke="#ffffff30" strokeWidth="1.5" />
          <text x="48" y="86" textAnchor="middle" fontFamily="var(--font-oswald), sans-serif" fontWeight="700" fontSize="34" fill="#fff">26</text>
        </>
      )}
    </Art>
  );
}

/** Freunde: zwei Spieler-Köpfe mit Sprechblase */
export function ArtFriends(p: P) {
  return (
    <Art {...p}>
      {(id) => (
        <>
          <defs>
            <linearGradient id={id("a")} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={CYAN} /><stop offset="1" stopColor="#2a8f9a" /></linearGradient>
            <linearGradient id={id("b")} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={PINK} /><stop offset="1" stopColor={PINK_DARK} /></linearGradient>
            <radialGradient id={id("glow")}><stop offset="0.5" stopColor={CYAN} stopOpacity="0.35" /><stop offset="1" stopColor={CYAN} stopOpacity="0" /></radialGradient>
          </defs>
          <circle cx="60" cy="62" r="56" fill={`url(#${id("glow")})`} />
          {/* hinten: Freund */}
          <circle cx="80" cy="50" r="15" fill={`url(#${id("a")})`} />
          <path d="M54 104 C54 80 66 70 80 70 C94 70 106 80 106 104 Z" fill={`url(#${id("a")})`} />
          {/* vorne: du */}
          <circle cx="44" cy="58" r="17" fill={`url(#${id("b")})`} stroke="#060608" strokeWidth="3" />
          <path d="M14 112 C14 86 28 78 44 78 C60 78 74 86 74 112 Z" fill={`url(#${id("b")})`} stroke="#060608" strokeWidth="3" />
          {/* Sprechblase mit Dartscheibe */}
          <path d="M70 8 H110 a6 6 0 0 1 6 6 V32 a6 6 0 0 1 -6 6 H90 L82 46 L82 38 H70 a6 6 0 0 1 -6 -6 V14 a6 6 0 0 1 6 -6 Z" fill="#1d1d26" stroke="#ffffff50" strokeWidth="1.5" />
          <circle cx="90" cy="23" r="9" fill="none" stroke={PINK} strokeWidth="2" />
          <circle cx="90" cy="23" r="4.5" fill="none" stroke={CYAN} strokeWidth="2" />
          <circle cx="90" cy="23" r="1.6" fill="#fff" />
          {/* Plus-Abzeichen */}
          <circle cx="104" cy="86" r="11" fill={CYAN} stroke="#060608" strokeWidth="3" />
          <path d="M104 80 V92 M98 86 H110" stroke="#060608" strokeWidth="3" strokeLinecap="round" />
        </>
      )}
    </Art>
  );
}

/** Mein Dartraum: Raum mit Scheibe an der Wand (für später, wenn der Dartraum live geht) */
export function ArtRoom(p: P) {
  return (
    <Art {...p}>
      {(id) => (
        <>
          <defs>
            <linearGradient id={id("wall")} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2a1f33" /><stop offset="1" stopColor="#15111b" /></linearGradient>
            <linearGradient id={id("floor")} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5a3c22" /><stop offset="1" stopColor="#2c1d10" /></linearGradient>
            <radialGradient id={id("light")} cx="0.5" cy="0.3"><stop offset="0" stopColor={GOLD} stopOpacity="0.55" /><stop offset="1" stopColor={GOLD} stopOpacity="0" /></radialGradient>
          </defs>
          <path d="M10 30 L60 10 L110 30 V96 H10 Z" fill={`url(#${id("wall")})`} stroke="#ffffff20" />
          <path d="M10 96 H110 L118 112 H2 Z" fill={`url(#${id("floor")})`} />
          <circle cx="60" cy="50" r="34" fill={`url(#${id("light")})`} />
          {/* Ringlicht + Scheibe */}
          <circle cx="60" cy="52" r="20" fill="#0d0d10" stroke="#2a2a33" strokeWidth="3" />
          <circle cx="60" cy="52" r="16" fill="#e9e1cf" />
          <circle cx="60" cy="52" r="13" fill="none" stroke={PINK} strokeWidth="2.5" />
          <circle cx="60" cy="52" r="8" fill="none" stroke={CYAN} strokeWidth="2.5" />
          <circle cx="60" cy="52" r="2.5" fill={PINK} />
          {/* Neon-Schild */}
          <text x="24" y="40" fontFamily="var(--font-kaushan), cursive" fontSize="12" fill={PINK} style={{ filter: `drop-shadow(0 0 3px ${PINK})` }}>26</text>
          {/* Oche-Linie */}
          <path d="M34 106 H86" stroke={CYAN} strokeWidth="2.5" strokeLinecap="round" />
          {/* Pflanze */}
          <rect x="94" y="84" width="10" height="12" rx="1.5" fill="#3a3a46" />
          <path d="M99 84 C93 74 95 68 99 64 C103 68 105 74 99 84 M99 82 C92 78 90 72 91 70 M99 82 C106 78 108 72 107 70" fill="#5f8a64" stroke="#5f8a64" strokeWidth="1.5" />
        </>
      )}
    </Art>
  );
}
