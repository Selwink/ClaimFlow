// Draws the product pictures for the repair card as PNG (line drawings in house colours).
const { chromium } = require("playwright");
const INK = "#1A1A20", PET = "#0D6F82", BOR = "#9E1B1F", GOUD = "#C9A45C";
const L = `fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"`;
const wiel = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="${INK}" stroke-width="7"/><circle cx="${x}" cy="${y}" r="${Math.max(3, r / 4)}" fill="${GOUD}"/>`;
const ICONEN = {
  rolstoel: `<path d="M70 40v70h60l20 45" ${L}/><path d="M70 40h-18" ${L}/><path d="M78 110h56" stroke="${BOR}" stroke-width="14" stroke-linecap="round"/><path d="M74 62h-4v46" stroke="${PET}" stroke-width="12" stroke-linecap="round"/>${wiel(88, 140, 42)}<circle cx="88" cy="140" r="30" fill="none" stroke="${INK}" stroke-width="3"/>${wiel(160, 172, 12)}<path d="M150 155l16 4" ${L}/>`,
  rollator: `<path d="M60 40l-22 132M150 40l22 132M60 40l-12-6M150 40l12-6" ${L}/><path d="M50 100h110" ${L}/><rect x="70" y="104" width="70" height="34" rx="6" fill="${PET}" opacity=".9"/><path d="M58 60h94" stroke="${BOR}" stroke-width="12" stroke-linecap="round"/>${wiel(38, 172, 14)}${wiel(172, 172, 14)}`,
  bed: `<path d="M24 60v100M176 80v80" ${L}/><path d="M24 120h152" ${L}/><rect x="30" y="100" width="140" height="18" rx="7" fill="${PET}"/><path d="M40 98v-14h96v14" stroke="${BOR}" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M50 84v14M70 84v14M90 84v14M110 84v14" stroke="${BOR}" stroke-width="4"/><path d="M24 30h40v18" ${L}/><path d="M56 48l-6 10h14z" fill="${GOUD}"/><path d="M60 120v24h80v-24" ${L}/>${wiel(36, 170, 11)}${wiel(164, 170, 11)}`,
  douchestoel: `<path d="M56 36v84M144 72v48" ${L}/><path d="M56 70h88" ${L}/><path d="M50 120h100" stroke="${PET}" stroke-width="14" stroke-linecap="round"/><path d="M56 40h50" stroke="${BOR}" stroke-width="12" stroke-linecap="round"/><path d="M60 128l-10 40M140 128l10 40" ${L}/><path d="M84 128h32v18H84z" fill="none" stroke="${INK}" stroke-width="5"/>${wiel(48, 172, 11)}${wiel(152, 172, 11)}`,
  bedleestafel: `<path d="M64 52l84-12" stroke="${PET}" stroke-width="14" stroke-linecap="round"/><path d="M76 56v104" ${L}/><path d="M76 92h12v40H76" ${L}/><path d="M40 162h120" ${L}/><circle cx="96" cy="104" r="6" fill="${GOUD}"/>${wiel(44, 172, 10)}${wiel(156, 172, 10)}`,
  lift: `<path d="M64 168V40l76 -10" ${L}/><path d="M64 120l40 -40" stroke="${BOR}" stroke-width="10" stroke-linecap="round"/><path d="M140 30v34" ${L}/><path d="M118 64h44" stroke="${PET}" stroke-width="10" stroke-linecap="round"/><path d="M122 64l-4 14M158 64l4 14" stroke="${INK}" stroke-width="4"/><path d="M30 168h130" ${L}/>${wiel(34, 174, 10)}${wiel(156, 174, 10)}<rect x="56" y="134" width="16" height="22" rx="4" fill="${GOUD}"/>`,
  tilband: `<path d="M48 50q0 100 52 100t52-100" fill="${PET}" opacity=".9"/><path d="M48 50q0 100 52 100t52-100" fill="none" stroke="${INK}" stroke-width="7"/><path d="M48 50l-8-22M152 50l8-22M70 70l-14-40M130 70l14-40" stroke="${BOR}" stroke-width="7" stroke-linecap="round"/><path d="M66 100q34 18 68 0" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="40" cy="26" r="7" fill="${GOUD}"/><circle cx="160" cy="26" r="7" fill="${GOUD}"/>`,
  trippelstoel: `<rect x="66" y="24" width="68" height="62" rx="20" fill="${PET}"/><path d="M100 86v20" ${L}/><rect x="52" y="104" width="96" height="20" rx="10" fill="${BOR}"/><path d="M44 96h22M134 96h22M56 96v10M144 96v10" ${L}/><path d="M100 124v34" stroke="${INK}" stroke-width="12"/><path d="M100 158l-56 12M100 158l56 12M100 158v16" ${L}/><path d="M86 150q-34 -4 -46 -60" stroke="${INK}" stroke-width="4" fill="none"/><circle cx="40" cy="88" r="7" fill="${GOUD}"/>${wiel(44, 172, 9)}${wiel(156, 172, 9)}${wiel(100, 178, 9)}`,
  overig: `<rect x="34" y="72" width="132" height="92" rx="10" fill="${PET}"/><path d="M34 100h132" stroke="#fff" stroke-width="5"/><path d="M78 72V54h44v18" ${L}/><rect x="88" y="92" width="24" height="18" rx="4" fill="${GOUD}"/><path d="M140 40l20 20M150 30l-16 16" stroke="${BOR}" stroke-width="8" stroke-linecap="round"/>`,
};
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 240, height: 240 } });
  for (const [n, svg] of Object.entries(ICONEN)) {
    await p.setContent(`<html><body style="margin:0;background:transparent"><svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 200 200">${svg}</svg></body></html>`);
    await p.locator("svg").screenshot({ path: `${__dirname}/plaatjes/${n}.png`, omitBackground: true });
  }
  await b.close();
})();
