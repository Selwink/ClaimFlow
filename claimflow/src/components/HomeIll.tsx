import type React from "react";
/** Small moving drawings for Home, in the same style as the Nieuwe claim screen. */
const Tegel = ({ id, children }: { id: string; children: React.ReactNode }) => (
  <svg className="hi hi-tegel" viewBox="0 0 72 72" aria-hidden="true">
    <defs>
      <linearGradient id={`${id}-g`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#F3E3B6" /><stop offset=".55" stopColor="#D4B06A" /><stop offset="1" stopColor="#A9823D" /></linearGradient>
      <linearGradient id={`${id}-l`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".55" /><stop offset=".5" stopColor="#fff" stopOpacity="0" /></linearGradient>
      <clipPath id={`${id}-c`}><rect x="4" y="4" width="64" height="64" rx="18" /></clipPath>
    </defs>
    <rect x="4" y="4" width="64" height="64" rx="18" fill={`url(#${id}-g)`} />
    <g clipPath={`url(#${id}-c)`}><rect x="4" y="4" width="64" height="34" fill={`url(#${id}-l)`} /><rect className="hi-glans" x="-40" y="-10" width="18" height="100" fill="#fff" opacity=".35" transform="rotate(20)" /></g>
    <rect x="4.5" y="4.5" width="63" height="63" rx="17.5" fill="none" stroke="#FFF6DD" strokeOpacity=".7" />
    <g fill="none" stroke="#3A2A0E" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">{children}</g>
  </svg>
);
/** Totaal geclaimd: euro with a rising line. */
export const IllMunten = () => (
  <Tegel id="tg-tot">
    <path d="M18 54l10-10 7 6 17-17" /><path d="M45 33h7v7" />
    <path d="M32 18.8a7.5 7.5 0 1 0 0 10.4" strokeWidth="2.6" /><path d="M18.5 22.5h9M18.5 26h9" strokeWidth="2.2" />
  </Tegel>
);
/** Uitbesteed aan leveranciers: delivery van. */
export const IllDoos = () => (
  <Tegel id="tg-uit">
    <path d="M16 26h24v20H16z" /><path d="M40 32h8l7 7v7H40" /><circle cx="24" cy="48" r="4" fill="#D4B06A" /><circle cx="48" cy="48" r="4" fill="#D4B06A" />
    <path d="M22 33h10M22 38h6" strokeWidth="2.4" />
  </Tegel>
);
export const IllKlok = () => (
  <svg className="hi hi-klok" viewBox="0 0 110 110" aria-hidden="true">
    <circle cx="55" cy="55" r="44" fill="none" stroke="rgba(255,255,255,.18)" strokeWidth="10" />
    <circle className="hi-ring" cx="55" cy="55" r="44" fill="none" stroke="#E9D5A1" strokeWidth="10" strokeLinecap="round" strokeDasharray="230 276" transform="rotate(-90 55 55)" />
    <circle cx="55" cy="55" r="32" fill="#FBFAF6" />
    <path className="hi-wijzer" d="M55 55V30" stroke="#B5161B" strokeWidth="4" strokeLinecap="round" />
    <path d="M55 55l12 8" stroke="#2A2E3A" strokeWidth="4" strokeLinecap="round" /><circle cx="55" cy="55" r="3.5" fill="#2A2E3A" />
  </svg>
);
export const IllBon = () => (
  <svg className="hi hi-bon" viewBox="0 0 120 130" aria-hidden="true">
    <g transform="rotate(-4 60 65)"><rect x="18" y="10" width="84" height="108" rx="7" fill="#FBFAF6" />
      <text x="28" y="30" fontSize="7.4" fontWeight="800" fill="#B5161B">LGAR · Garantiebon</text><path d="M28 37h64" stroke="#CFCBBF" strokeDasharray="3 3" />
      {[48, 58, 68].map((y) => <rect key={y} x="28" y={y} width={y === 68 ? 36 : 60} height="5" rx="2.5" fill="#E4E1D8" />)}
      <path d="M28 84h64" stroke="#CFCBBF" strokeDasharray="3 3" /><text x="92" y="102" textAnchor="end" fontSize="12" fontWeight="800" fill="#2A2E3A">€ 780,00</text></g>
    <rect className="hi-scan" x="6" y="16" width="108" height="3" rx="1.5" fill="#7FE3F2" />
  </svg>
);
export const IllBord = () => (
  <svg className="hi hi-bord" viewBox="0 0 110 90" aria-hidden="true">
    {[0, 1, 2].map((i) => <rect key={i} x={8 + i * 33} y="8" width="28" height="74" rx="6" fill="rgba(255,255,255,.18)" />)}
    <rect x="11" y="14" width="22" height="14" rx="3" fill="#FBFAF6" /><rect x="44" y="14" width="22" height="14" rx="3" fill="#FBFAF6" /><rect x="77" y="14" width="22" height="14" rx="3" fill="#FBFAF6" />
    <rect x="44" y="32" width="22" height="14" rx="3" fill="#FBFAF6" />
    <rect className="hi-kaartje" x="11" y="50" width="22" height="14" rx="3" fill="#E9D5A1" />
  </svg>
);
export const IllFabriek = () => (
  <svg className="hi hi-fabriek" viewBox="0 0 110 90" aria-hidden="true">
    <circle className="hi-rook r1" cx="78" cy="20" r="6" fill="rgba(255,255,255,.6)" /><circle className="hi-rook r2" cx="78" cy="20" r="6" fill="rgba(255,255,255,.6)" />
    <rect x="72" y="22" width="12" height="30" fill="#E9D5A1" />
    <path d="M10 82V44l22 12V44l22 12V44l22 12v26z" fill="#FBFAF6" />
    {[18, 40, 62].map((x) => <rect key={x} x={x} y="62" width="10" height="10" rx="2" fill="#C9A45C" />)}
  </svg>
);
export const IllGrafiek = () => (
  <svg className="hi hi-grafiek" viewBox="0 0 110 90" aria-hidden="true">
    <rect x="6" y="6" width="98" height="78" rx="10" fill="#FBFAF6" />
    {[18, 30, 24, 42, 36, 54].map((h, i) => <rect key={i} className="hi-staaf" style={{ animationDelay: `${i * 0.12}s` }} x={16 + i * 14} y={74 - h} width="9" height={h} rx="2.5" fill={i === 5 ? "#B5161B" : "#0D6F82"} />)}
    <path className="hi-lijn" d="M16 50L30 40L44 46L58 30L72 34L86 18" fill="none" stroke="#C9A45C" strokeWidth="2.5" strokeLinecap="round" />
  </svg>
);
export const IllZoek = () => (
  <svg className="hi hi-zoek" viewBox="0 0 110 90" aria-hidden="true">
    <rect x="14" y="14" width="64" height="62" rx="8" fill="#FBFAF6" />{[26, 38, 50].map((y) => <rect key={y} x="24" y={y} width="44" height="5" rx="2.5" fill="#E4E1D8" />)}
    <g className="hi-loep"><circle cx="70" cy="46" r="16" fill="rgba(127,227,242,.25)" stroke="#E9D5A1" strokeWidth="5" /><path d="M82 58l14 14" stroke="#E9D5A1" strokeWidth="7" strokeLinecap="round" /></g>
  </svg>
);
export const IllVink = () => (
  <svg className="hi hi-vink" viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="40" fill="#FBFAF6" /><circle className="hi-draai" cx="50" cy="50" r="40" fill="none" stroke="#E9D5A1" strokeWidth="3" strokeDasharray="6 6" />
    <path className="hi-vinkje" d="M33 51l11 11 24-25" stroke="#1E9A5A" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </svg>
);
export const IllStoel = () => (
  <svg className="hi hi-stoel" viewBox="0 0 140 130" aria-hidden="true">
    <ellipse cx="70" cy="122" rx="56" ry="5" fill="rgba(0,0,0,.25)" />
    <g className="hi-zweef">
      <rect x="48" y="4" width="44" height="40" rx="15" fill="#FBFAF6" stroke="#E9D5A1" strokeWidth="2.5" /><rect x="58" y="42" width="5" height="18" fill="#E9D5A1" />
      <rect x="34" y="52" width="72" height="16" rx="8" fill="#FBFAF6" stroke="#E9D5A1" strokeWidth="2.5" /><rect className="hi-kolom" x="64" y="70" width="12" height="28" rx="3" fill="#E85A50" />
      {[[30, 112], [110, 110], [46, 100], [94, 98], [70, 116]].map(([x, y]) => <g key={x}><path d={`M70 98L${x} ${y}`} stroke="#7FE3F2" strokeWidth="5" strokeLinecap="round" /><circle cx={x} cy={y + 3} r="4.5" fill="#0E0F14" /></g>)}
    </g>
  </svg>
);

/** White Medipoint-style pictograms with a 3D extrusion, for the red Home blocks. */
const Picto = ({ children }: { children: React.ReactNode }) => (
  <span className="mp3-ic" aria-hidden="true">
    <svg viewBox="0 0 72 56">
      <g className="mp3-diep" transform="translate(3 4)">{children}</g>
      <g className="mp3-diep2" transform="translate(1.5 2)">{children}</g>
      <g className="mp3-voor">{children}</g>
    </svg>
  </span>
);
export const PictoMaand = () => (
  <Picto>
    <rect x="14" y="10" width="44" height="40" rx="5" /><rect x="14" y="10" width="44" height="11" rx="5" className="mp3-vlak" />
    <rect x="23" y="4" width="5" height="12" rx="2.5" /><rect x="44" y="4" width="5" height="12" rx="2.5" />
    <text x="36" y="44" textAnchor="middle" className="mp3-tekst">€</text>
  </Picto>
);
export const PictoTotaal = () => (
  <Picto>
    <ellipse cx="24" cy="46" rx="15" ry="5" /><rect x="9" y="38" width="30" height="8" /><ellipse cx="24" cy="38" rx="15" ry="5" className="mp3-rand" />
    <rect x="9" y="30" width="30" height="8" /><ellipse cx="24" cy="30" rx="15" ry="5" className="mp3-rand" />
    <rect x="9" y="22" width="30" height="8" /><ellipse cx="24" cy="22" rx="15" ry="5" className="mp3-rand" />
    <path d="M40 34l9-10 6 5 11-14" className="mp3-lijn" /><path d="M58 15h8v8" className="mp3-lijn" />
  </Picto>
);
export const PictoUit = () => (
  <Picto>
    <path d="M26 8h40a3 3 0 0 1 3 3v29H26z" /><path d="M44 8h10L42 40H32z" className="mp3-gat" />
    <path d="M4 40V27l8-11h14v24z" /><path d="M9 27l5-7h7v7z" className="mp3-gat" />
    <rect x="3" y="39" width="66" height="5" rx="2" />
    <circle cx="16" cy="45" r="7" className="mp3-wiel" /><circle cx="56" cy="45" r="7" className="mp3-wiel" />
  </Picto>
);
