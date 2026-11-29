import { useId } from "react";

const BASIS: Array<[number, number]> = [[70, 262], [276, 258], [110, 226], [236, 222], [176, 274]];

/** The Vela-style chair as a glowing "digital twin": the column is lit as the broken part, the seat edged as wearing. */
export function VelaTwin({ scan = true, className }: { scan?: boolean; className?: string }) {
  const u = useId().replace(/:/g, "");
  const fr = `url(#fr${u})`, gl = `url(#gl${u})`;
  return (
    <svg className={className} viewBox="0 0 340 300" role="img" aria-label="Stoel met middenkolom; de kolom is gemarkeerd als kapot onderdeel" style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id={`fr${u}`} x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#3FB2C6" /><stop offset=".55" stopColor="#7C5AD6" /><stop offset="1" stopColor="#F6A0B6" /></linearGradient>
        <linearGradient id={`gl${u}`} x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".9" /><stop offset=".6" stopColor="#E9E2FA" stopOpacity=".6" /><stop offset="1" stopColor="#D6F1F5" stopOpacity=".65" /></linearGradient>
        <radialGradient id={`hot${u}`}><stop offset="0" stopColor="#D3261D" stopOpacity=".6" /><stop offset="1" stopColor="#D3261D" stopOpacity="0" /></radialGradient>
        <linearGradient id={`beam${u}`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#3FB2C6" stopOpacity="0" /><stop offset=".5" stopColor="#3FB2C6" stopOpacity=".55" /><stop offset="1" stopColor="#3FB2C6" stopOpacity="0" /></linearGradient>
        <clipPath id={`cl${u}`}><rect width="340" height="300" /></clipPath>
      </defs>
      <ellipse cx="172" cy="286" rx="150" ry="11" fill="rgba(40,30,90,.14)" />
      <ellipse cx="172" cy="286" rx="122" ry="7" fill="none" stroke="#3FB2C6" strokeOpacity=".5" strokeWidth="1.5" />
      <g strokeLinecap="round" strokeLinejoin="round">
        <rect x="118" y="66" width="12" height="60" rx="4" fill={fr} />
        <rect x="96" y="6" width="98" height="94" rx="34" fill={gl} stroke={fr} strokeWidth="4" /><path d="M110 22h70" stroke="#fff" strokeWidth="6" opacity=".9" />
        <path d="M90 120V86" stroke={fr} strokeWidth="7" fill="none" /><rect x="60" y="74" width="62" height="14" rx="7" fill={fr} />
        <rect x="126" y="142" width="90" height="16" rx="6" fill="#3E4A66" />
        <rect x="84" y="112" width="174" height="40" rx="20" fill={gl} stroke="#E8A91C" strokeWidth="4" /><path d="M100 122h140" stroke="#fff" strokeWidth="5" opacity=".9" />
        <path d="M252 116V82" stroke={fr} strokeWidth="7" fill="none" /><rect x="222" y="70" width="64" height="14" rx="7" fill={fr} />
        <rect x="150" y="154" width="42" height="26" rx="6" fill="#3E4A66" />
        <circle cx="171" cy="206" r="50" fill={`url(#hot${u})`} />
        <rect x="158" y="176" width="26" height="64" rx="6" fill="#D3261D" /><path d="M171 182V234" stroke="#fff" strokeWidth="2.5" strokeDasharray="4 7" />
        <g fill="none" stroke={fr} strokeWidth="12">{BASIS.map(([x, y]) => <path key={x} d={`M171 240L${x} ${y}`} />)}</g>
        {BASIS.map(([x, y]) => <g key={x}><circle cx={x} cy={y + 7} r="11" fill="#2A2A30" /><circle cx={x} cy={y + 7} r="4" fill="#8E9099" /></g>)}
        <path d="M80 252C48 220 44 160 34 104" fill="none" stroke={fr} strokeWidth="5" /><circle cx="34" cy="96" r="9" fill="#7C5AD6" />
      </g>
      {scan && <g clipPath={`url(#cl${u})`}><g className="vt-scan"><rect x="-10" y="-20" width="360" height="44" fill={`url(#beam${u})`} /><line x1="-10" y1="2" x2="350" y2="2" stroke="#3FB2C6" strokeWidth="1.5" /></g></g>}
    </svg>
  );
}
