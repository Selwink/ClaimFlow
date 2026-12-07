import type { Claim } from "./types";
import { geenBedrag } from "./claims";

/** What a claim still needs before it can be submitted to the supplier. The frame number is not asked: the app reads it itself (LGAR pdf / scan). */
export function indienMist(c: Claim): string[] {
  const uit: string[] = [];
  if (!(c.leverancier || "").trim()) uit.push("Leverancier");
  if (!(c.inkoopnummer || "").trim()) uit.push("Inkoopnummer");
  if (!(c.storing || "").trim()) uit.push("Storing");
  if (geenBedrag(c)) uit.push("Bedrag");
  return uit;
}
