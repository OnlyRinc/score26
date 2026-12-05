"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/components/ui";
import { IconBolt, IconHome, IconTarget, IconTrophy, IconUsers } from "@/components/icons";

// Untere Navigationsleiste wie in einer App. Nur auf den Hauptseiten,
// nicht während eines Spiels oder Trainings (dort zählt jeder Platz).
const MAIN = ["/", "/training", "/tournaments", "/players", "/friends"];

const ITEMS = [
  { href: "/", label: "Start", Icon: IconHome, also: [] as string[] },
  { href: "/training/", label: "Training", Icon: IconBolt, also: [] as string[] },
  { href: "/play/", label: "Spielen", Icon: IconTarget, center: true, also: [] as string[] },
  { href: "/tournaments/", label: "Turniere", Icon: IconTrophy, also: [] as string[] },
  { href: "/friends/", label: "Freunde", Icon: IconUsers, also: ["/players"] },
];

const norm = (p: string) => (p.length > 1 ? p.replace(/\/+$/, "") : p);

export function TabBar() {
  const path = norm(usePathname() || "/");
  if (!MAIN.includes(path)) return null;
  return (
    <>
      {/* Platzhalter, damit nichts unter der Leiste verschwindet */}
      <div aria-hidden className="h-28" />
      <nav className="tabbar fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 print:hidden" style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}>
        <div className="flex w-full max-w-xl items-end justify-between gap-1 rounded-[28px] border border-white/10 bg-surface/80 px-2 py-2 shadow-[0_20px_50px_-12px_rgba(0,0,0,0.9)] backdrop-blur-xl">
          {ITEMS.map(({ href, label, Icon, center, also }) => {
            const active = norm(href) === path || also.includes(path);
            if (center) {
              return (
                <Link key={href} href={href} className="group -mt-7 flex flex-1 flex-col items-center gap-1">
                  <span className="btn-primary grid h-16 w-16 place-items-center rounded-full border-4 border-bg text-white transition group-active:scale-90">
                    <Icon className="h-8 w-8" />
                  </span>
                  <span className="text-[11px] font-semibold text-white">{label}</span>
                </Link>
              );
            }
            return (
              <Link key={href} href={href} aria-current={active ? "page" : undefined}
                className={cx("flex flex-1 flex-col items-center gap-1 rounded-2xl py-1.5 transition active:scale-90", active ? "text-pink" : "text-white/55 hover:text-white")}>
                <Icon className={cx("h-6 w-6", active && "drop-shadow-[0_0_8px_rgba(214,60,224,0.8)]")} />
                <span className="text-[11px] font-semibold">{label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
