"use client";
import Link from "next/link";
import { cx } from "@/components/ui";

/** Umschalter oben auf den Seiten Freunde und Spieler (beide gehören zum Tab „Freunde“) */
export function PeopleSwitch({ active }: { active: "friends" | "players" }) {
  const items = [
    { key: "friends", href: "/friends/", label: "Freunde" },
    { key: "players", href: "/players/", label: "Spieler am Board" },
  ] as const;
  return (
    <div className="mb-5 inline-flex rounded-2xl border border-line bg-surface-2 p-1">
      {items.map((i) => (
        <Link key={i.key} href={i.href} aria-current={active === i.key ? "page" : undefined}
          className={cx("rounded-xl px-4 py-2 text-sm font-semibold transition", active === i.key ? "btn-primary text-white" : "text-white/60 hover:text-white")}>
          {i.label}
        </Link>
      ))}
    </div>
  );
}
