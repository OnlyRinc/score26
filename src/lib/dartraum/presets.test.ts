import { it, expect } from "vitest";
import { LAYOUT_PRESETS, canPlace } from "./furniture";
it("alle Vorlagen passen in ihren Raum", () => {
  const bad: string[] = [];
  for (const pr of LAYOUT_PRESETS) { const l = pr.make(); for (const p of l) if (!canPlace(p, l, pr.cfg.size)) bad.push(`${pr.id}:${p.id}@${p.x},${p.z}`); }
  expect(bad).toEqual([]);
});
