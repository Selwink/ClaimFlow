import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import type { Claim } from "../lib/types";
import { titelVan } from "../lib/claims";
import { euroKort } from "../lib/format";

export interface BaanClaim { c: Claim; ring: 0 | 1 | 2; kleur: string }

/** Open claims orbiting Flow on three tilted rings (inner: over term, middle: submitted, outer: new). Tap a light to open the claim. */
export function Baan({ claims, kern }: { claims: BaanClaim[]; kern: React.ReactNode }) {
  const nav = useNavigate();
  const podium = useRef<HTMLDivElement>(null);
  const knopen = useRef<Array<HTMLButtonElement | null>>([]);
  const ringen = useRef<Array<HTMLDivElement | null>>([]);
  const max = Math.max(1, ...claims.map((x) => Number(x.c.bedrag) || 0));

  useEffect(() => {
    const el = podium.current; if (!el) return;
    const stil = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const per = [0, 1, 2].map((r) => claims.filter((x) => x.ring === r).length);
    const index = [0, 0, 0];
    const start = claims.map((x) => { const i = index[x.ring]++; return (i / Math.max(1, per[x.ring])) * Math.PI * 2 + x.ring * 0.7; });
    const snel = [0.00022, 0.00015, 0.0001];
    let raf = 0;
    const teken = (t: number) => {
      const w = el.clientWidth, h = el.clientHeight, cx = w / 2, cy = h / 2;
      const rx = [w * 0.24, w * 0.34, w * 0.45], ry = rx.map((r) => r * 0.34);
      ringen.current.forEach((r, i) => { if (r) { r.style.width = `${rx[i] * 2}px`; r.style.height = `${ry[i] * 2}px`; } });
      claims.forEach((x, i) => {
        const k = knopen.current[i]; if (!k) return;
        const a = start[i] + (stil ? 0 : t * snel[x.ring]);
        const s = Math.sin(a), px = cx + Math.cos(a) * rx[x.ring], py = cy + s * ry[x.ring];
        const diepte = 0.72 + (s + 1) * 0.18;
        k.style.transform = `translate(${px}px, ${py}px) translate(-50%, -50%) scale(${diepte})`;
        k.style.zIndex = s > 0 ? "8" : "2";
        k.style.opacity = String(0.55 + (s + 1) * 0.225);
      });
      if (!stil && !document.hidden) raf = requestAnimationFrame(teken);
    };
    raf = requestAnimationFrame(teken);
    const weer = () => { if (!document.hidden) { cancelAnimationFrame(raf); raf = requestAnimationFrame(teken); } };
    document.addEventListener("visibilitychange", weer); addEventListener("resize", weer);
    return () => { cancelAnimationFrame(raf); document.removeEventListener("visibilitychange", weer); removeEventListener("resize", weer); };
  }, [claims]);

  return (
    <div className="baan" ref={podium}>
      {[0, 1, 2].map((i) => <div key={i} className={`baan-ring r${i}`} ref={(r) => { ringen.current[i] = r; }} aria-hidden="true" />)}
      <div className="baan-kern">{kern}</div>
      {claims.map((x, i) => {
        const maat = 14 + ((Number(x.c.bedrag) || 0) / max) * 16;
        return (
          <button key={x.c.id} type="button" className="baan-licht" ref={(k) => { knopen.current[i] = k; }} style={{ ["--k" as string]: x.kleur, width: maat, height: maat }}
            onClick={() => nav(`/claims/${x.c.id}`)} aria-label={`${titelVan(x.c)}, ${x.c.leverancier || ""}, ${euroKort(x.c.bedrag)}`}>
            <span className="baan-label">{titelVan(x.c)}<small>{euroKort(x.c.bedrag)}</small></span>
          </button>
        );
      })}
    </div>
  );
}
