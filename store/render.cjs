// Renders the app icons (into apps/mobile/assets) and the store images (into store/).
// Run from the repo root: node store/render.cjs
const path = require("path");
const { chromium } = require(path.resolve("apps/mobile/node_modules/playwright"));
const assets = path.resolve("apps/mobile/assets"), store = path.resolve("store");

const bg = `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0b3d2e"/><stop offset="1" stop-color="#1f7a5a"/></linearGradient></defs><rect width="100" height="100" fill="url(#g)"/>`;
// Contour lines around a summit and a dotted track to it, in a 100x100 box; `s` scales it.
function mark(s, mono) {
  const line = mono ? "#fff" : "rgba(255,255,255,0.92)", dot = mono ? "#fff" : "#ff7a3d";
  const contour = (r, k) => { let d = "";
    for (let a = 0; a <= 360; a += 5) { const t = a * Math.PI / 180;
      const q = r * (1 + 0.12 * Math.sin(2 * t + k) + 0.07 * Math.cos(3 * t + 2 * k));
      d += (a ? "L" : "M") + (52 + q * 1.25 * Math.cos(t)).toFixed(2) + " " + (42 + q * Math.sin(t) + (r - 8) * 0.18).toFixed(2); }
    return `<path d="${d}Z" fill="none" stroke="${line}" stroke-width="3.4" stroke-linejoin="round"/>`; };
  return `<g transform="translate(50 50) scale(${s}) translate(-50 -51)">
    ${contour(30, 0.3)}${contour(19.5, 0.9)}${contour(9.5, 1.6)}
    <path d="M26 88 C36 82 46 80 47 68 S52 54 52 46" fill="none" stroke="${dot}" stroke-width="5.5" stroke-linecap="round" stroke-dasharray="0.1 9"/>
    <circle cx="52" cy="42" r="6.5" fill="${dot}" stroke="${mono ? "none" : "#fff"}" stroke-width="2.6"/></g>`;
}
const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100%" height="100%">${body}</svg>`;
// [file, size px, svg, transparent background]. Adaptive icon foreground: mark inside the 66% safe zone.
const icons = [
  [`${assets}/icon.png`, 1024, svg(bg + mark(0.8)), false],
  [`${assets}/android-icon-background.png`, 512, svg(bg), false],
  [`${assets}/android-icon-foreground.png`, 512, svg(mark(0.62)), true],
  [`${assets}/android-icon-monochrome.png`, 432, svg(mark(0.62, true)), true],
  [`${assets}/favicon.png`, 48, svg(bg + mark(0.85)), false],
  [`${store}/icon-512.png`, 512, svg(bg + mark(0.8)), false],
];

(async () => {
  const b = await chromium.launch();
  for (const [file, px, s, alpha] of icons) {
    const p = await b.newPage({ viewport: { width: px, height: px } });
    await p.setContent(`<html><body style="margin:0;background:transparent">${s}</body></html>`);
    await p.screenshot({ path: file, omitBackground: alpha });
    await p.close();
  }
  const p = await b.newPage({ viewport: { width: 1024, height: 500 } });
  await p.goto(`file://${store}/feature.html`);
  await p.screenshot({ path: `${store}/feature-graphic.png` });
  await b.close();
})();
