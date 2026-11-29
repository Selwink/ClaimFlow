import { useEffect } from "react";
import { useLocation } from "react-router-dom";

/** Cards that get the 3D treatment. Home's living-room card and banner keep their own tilt. */
const KAART = ".inhoud :is(.kaart,.levkaart,.kpi,.tabelkader,.instelrij,.bord-kol,.mc,.teller,.hd-nu,.hd-reis,.hd-lijst,.hd-tt,.hd-rij,.wb-dringend,.uitb-kop,.kaartlijst>li)";
const KANTEL = ".inhoud :is(.kaart,.levkaart,.kpi,.mc,.teller,.hd-nu,.hd-reis,.hd-lijst,.hd-tt,.kaartlijst .taak,.kaartlijst .ck)";

/**
 * 3D movement over the whole app:
 * - cards swing up into place in 3D as they scroll into view (once, then they sit still, so the glass stays crisp)
 * - glass cards tilt toward the mouse with a moving light spot; on a phone they tip toward your finger when pressed
 * - floating glass shapes in the background move at different depths while scrolling
 */
export function Diepte() {
  const loc = useLocation();

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const gezien = new WeakSet<Element>();
    let wacht: HTMLElement[] = [], tRij = 0;
    const tKlaar: number[] = [];
    const toon = () => { tRij = 0; wacht.forEach((el, i) => { const v = Math.min(i, 6) * 70; el.style.transitionDelay = `${v}ms`; el.classList.add("d3-aan");
      // once it has landed, drop the 3D transform so the glass stays sharp
      tKlaar.push(window.setTimeout(() => { el.classList.add("d3-klaar"); el.style.transitionDelay = ""; }, v + 950)); }); wacht = []; };
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return; io.unobserve(e.target); wacht.push(e.target as HTMLElement); if (!tRij) tRij = window.setTimeout(toon, 30);
    }), { threshold: 0.08, rootMargin: "0px 0px -6% 0px" });
    const scan = () => document.querySelectorAll<HTMLElement>(KAART).forEach((el) => {
      if (gezien.has(el) || el.closest(".hd-in")) return; gezien.add(el);
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || !r.width || !r.height) return; // scrolled past or hidden: leave it alone
      el.classList.add("d3"); io.observe(el);
    });
    scan();
    let tScan = 0;
    const mo = new MutationObserver(() => { if (!tScan) tScan = window.setTimeout(() => { tScan = 0; scan(); }, 80); });
    const main = document.getElementById("inhoud"); if (main) mo.observe(main, { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); clearTimeout(tScan); clearTimeout(tRij); tKlaar.forEach(clearTimeout); };
  }, [loc.pathname]);

  // tilt + light spot, delegated so new cards work automatically
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let huidig: HTMLElement | null = null, raf = 0, laatst: PointerEvent | null = null;
    const zet = () => {
      raf = 0; const e = laatst; if (!e || !huidig) return;
      const r = huidig.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      const sterk = e.pointerType === "mouse" ? 1 : 1.6, groot = Math.max(1, Math.min(2.2, 420 / Math.max(r.width, 1)));
      huidig.style.setProperty("--d3x", `${(-y * 6 * sterk * groot).toFixed(2)}deg`);
      huidig.style.setProperty("--d3y", `${(x * 7 * sterk * groot).toFixed(2)}deg`);
      huidig.style.setProperty("--d3gx", `${((x + .5) * 100).toFixed(1)}%`);
      huidig.style.setProperty("--d3gy", `${((y + .5) * 100).toFixed(1)}%`);
    };
    const los = () => { if (!huidig) return; const k = huidig; k.classList.remove("d3-kant", "d3-druk"); k.style.setProperty("--d3x", "0deg"); k.style.setProperty("--d3y", "0deg"); huidig = null; };
    const pak = (e: PointerEvent) => {
      const k = (e.target as Element)?.closest?.<HTMLElement>(KANTEL) || null;
      if (k !== huidig) { los(); if (k && (!k.classList.contains("d3") || k.classList.contains("d3-klaar"))) { huidig = k; k.classList.add("d3-kant"); } }
      laatst = e; if (huidig && !raf) raf = requestAnimationFrame(zet);
    };
    const beweeg = (e: PointerEvent) => { if (e.pointerType === "mouse") pak(e); else if (huidig) { laatst = e; if (!raf) raf = requestAnimationFrame(zet); } };
    const neer = (e: PointerEvent) => { if (e.pointerType === "mouse") return; pak(e); huidig?.classList.add("d3-druk"); };
    const op = (e: PointerEvent) => { if (e.pointerType !== "mouse") los(); };
    const uit = (e: PointerEvent) => { if (e.pointerType === "mouse" && !(e.relatedTarget as Element | null)?.closest?.(KANTEL)) los(); };
    addEventListener("pointermove", beweeg, { passive: true }); addEventListener("pointerdown", neer, { passive: true });
    addEventListener("pointerup", op); addEventListener("pointercancel", op); document.addEventListener("pointerout", uit);
    addEventListener("scroll", () => { if (huidig && laatst?.pointerType !== "mouse") los(); }, { passive: true });
    return () => { removeEventListener("pointermove", beweeg); removeEventListener("pointerdown", neer); removeEventListener("pointerup", op); removeEventListener("pointercancel", op); document.removeEventListener("pointerout", uit); if (raf) cancelAnimationFrame(raf); };
  }, []);

  // background glass shapes: depth while scrolling (and a little with the mouse)
  useEffect(() => {
    const laag = document.querySelector<HTMLElement>(".d3-lucht"); if (!laag) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0, mx = 0, my = 0;
    const tik = () => { raf = 0; laag.style.setProperty("--d3s", String(Math.round(scrollY))); laag.style.setProperty("--d3mx", mx.toFixed(3)); laag.style.setProperty("--d3my", my.toFixed(3)); };
    const vraag = () => { if (!raf) raf = requestAnimationFrame(tik); };
    const muis = (e: PointerEvent) => { if (e.pointerType !== "mouse") return; mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; vraag(); };
    addEventListener("scroll", vraag, { passive: true }); addEventListener("pointermove", muis, { passive: true }); tik();
    return () => { removeEventListener("scroll", vraag); removeEventListener("pointermove", muis); if (raf) cancelAnimationFrame(raf); };
  }, []);

  return (
    <div className="d3-lucht" aria-hidden="true">
      <i className="d3-v d3-v1" /><i className="d3-v d3-v2" /><i className="d3-v d3-v3" /><i className="d3-v d3-v4" /><i className="d3-v d3-v5" />
    </div>
  );
}
