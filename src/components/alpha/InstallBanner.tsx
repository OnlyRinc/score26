"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { isStandalone } from "@/lib/alpha/track";
import { IconDownload } from "@/components/icons";

const KEY = "score26.installBanner.hidden";

/** Hinweis auf der Startseite: „Als App installieren“, solange Score26 im Browser läuft */
export function InstallBanner() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    let hidden = false;
    try { hidden = Number(localStorage.getItem(KEY) || 0) > Date.now(); } catch { /* egal */ }
    setShow(!isStandalone() && !hidden);
  }, []);
  if (!show) return null;
  const hide = () => {
    // Für eine Woche ausblenden
    try { localStorage.setItem(KEY, String(Date.now() + 7 * 86400000)); } catch { /* egal */ }
    setShow(false);
  };
  return (
    <div className="rise mb-5 flex items-center gap-3 rounded-[24px] border border-cyan/40 bg-cyan/10 p-4">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-cyan/20 text-cyan"><IconDownload className="h-6 w-6" /></span>
      <Link href="/install/" className="min-w-0 flex-1">
        <div className="font-semibold">Score26 als App installieren</div>
        <div className="text-sm text-white/70">Eigenes Icon, Vollbild, klappt auch offline. Dauert 20 Sekunden.</div>
      </Link>
      <button onClick={hide} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-xl text-white/50 active:scale-90" aria-label="Hinweis ausblenden">×</button>
    </div>
  );
}
