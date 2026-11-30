import type { Claim } from "./types";
import { geenBedrag } from "./claims";

/** What a claim still needs before it can be submitted to the supplier. */
export function indienMist(c: Claim): string[] {
  const uit: string[] = [];
  if (!(c.leverancier || "").trim()) uit.push("Leverancier");
  if (!(c.inkoopnummer || "").trim()) uit.push("Inkoopnummer");
  if (!(c.frame || "").trim()) uit.push("Framenummer");
  if (!(c.storing || "").trim()) uit.push("Storing");
  if (geenBedrag(c)) uit.push("Bedrag");
  return uit;
}
