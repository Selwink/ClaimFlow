/** Small moving drawings for Home, in the same style as the Nieuwe claim screen. */
export const IllMunten = () => (
  <svg className="hi hi-munten" viewBox="0 0 110 100" aria-hidden="true">
    {[0, 1, 2, 3].map((i) => <ellipse key={i} className={`hi-munt m${i}`} cx="44" cy={80 - i * 11} rx="28" ry="9" fill={i % 2 ? "#C9A45C" : "#E9D5A1"} stroke="#9C7A35" strokeWidth="1.5" />)}
    {[0, 1, 2].map((i) => <ellipse key={i} cx="80" cy={84 - i * 11} rx="22" ry="7" fill={i % 2 ? "#C9A45C" : "#E9D5A1"} stroke="#9C7A35" strokeWidth="1.5" />)}
    <g className="hi-valt"><ellipse cx="44" cy="20" rx="28" ry="9" fill="#E9D5A1" stroke="#9C7A35" strokeWidth="1.5" /><text x="44" y="24" textAnchor="middle" fontSize="11" fontWeight="800" fill="#9C7A35">€</text></g>
  </svg>
);
export const IllDoos = () => (
  <svg className="hi hi-doos" viewBox="0 0 120 110" aria-hidden="true">
    <ellipse className="hi-schaduw" cx="60" cy="102" rx="34" ry="5" fill="rgba(0,0,0,.3)" />
    <g className="hi-zweef">
      <path d="M20 40l40-18 40 18v44l-40 18-40-18z" fill="#C9A45C" /><path d="M20 40l40 18 40-18" fill="none" stroke="#9C7A35" strokeWidth="2" /><path d="M60 58v44" stroke="#9C7A35" strokeWidth="2" />
      <path d="M20 40l40-18 40 18-40 18z" fill="#E9D5A1" /><path d="M40 31l40 18" stroke="#FBFAF6" strokeWidth="6" opacity=".7" />
    </g>
  </svg>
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
