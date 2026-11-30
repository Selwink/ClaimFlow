/** Personal profile settings, kept per person on this device. */
export interface Profiel { foto?: string; kleur: string; functie: string; start: string; rustig: boolean; maatjeUit?: boolean }
const STANDAARD: Profiel = { kleur: "#0D6F82", functie: "Werkvoorbereider", start: "/", rustig: false };
const sleutel = (naam: string) => `claimflow-profiel-${(naam || "").trim().toLowerCase()}`;
export function leesProfiel(naam: string): Profiel {
  try { return { ...STANDAARD, ...JSON.parse(localStorage.getItem(sleutel(naam)) || "{}") }; } catch { return { ...STANDAARD }; }
}
export function bewaarProfiel(naam: string, p: Profiel) {
  try { localStorage.setItem(sleutel(naam), JSON.stringify(p)); } catch { /* geen opslag */ }
  pasProfielToe(p);
  window.dispatchEvent(new Event("claimflow-profiel"));
}
/** Calmer app: no movement or transitions. */
export function pasProfielToe(p: Profiel) {
  if (p.rustig) document.documentElement.setAttribute("data-rustig", "1"); else document.documentElement.removeAttribute("data-rustig");
}
