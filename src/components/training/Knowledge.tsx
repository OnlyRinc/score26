"use client";
import Link from "next/link";
import { useState } from "react";
import { TIPS, TOPIC_LABEL, type TipTopic } from "@/lib/training/knowledge";
import { Card, Empty, Segmented, inputCls } from "@/components/ui";
import { Pill, startHref, type Who } from "./shared";

type Filter = TipTopic | "all";

export function KnowledgeView({ who }: { who: Who }) {
  const [topic, setTopic] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const list = TIPS.filter((t) => (topic === "all" || t.topic === topic) && (!needle || `${t.title} ${t.text}`.toLowerCase().includes(needle)));

  return (
    <div>
      <div className="mb-4 space-y-3">
        <input className={inputCls} placeholder="Suchen, z. B. Doppel, Aufwärmen, Druck" value={q} onChange={(e) => setQ(e.target.value)} />
        <Segmented value={topic} onChange={setTopic} options={[{ value: "all" as Filter, label: "Alle" }, ...(Object.keys(TOPIC_LABEL) as TipTopic[]).map((k) => ({ value: k as Filter, label: TOPIC_LABEL[k] }))]} />
      </div>
      {list.length === 0 ? <Empty>Kein Tipp gefunden.</Empty> : (
        <div className="grid gap-3 md:grid-cols-2">
          {list.map((t) => (
            <Card key={t.id}>
              <Pill>{TOPIC_LABEL[t.topic]}</Pill>
              <div className="mt-2 font-display text-xl uppercase leading-tight">{t.title}</div>
              <p className="mt-1 text-sm text-white/80">{t.text}</p>
              <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-muted">
                <span>Quelle: <a href={t.source.url} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-white">{t.source.name}</a></span>
                {t.game && <Link href={startHref(t.game, who)} className="font-semibold text-pink">Training starten →</Link>}
              </div>
            </Card>
          ))}
        </div>
      )}
      <p className="mt-4 text-xs text-muted">{TIPS.length} Tipps aus Studien, Aussagen von Profis und Darts-Coaches.</p>
    </div>
  );
}
