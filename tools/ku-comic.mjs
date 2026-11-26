// Renders the "Fifty-Five" comic (khadakwasla-ultra/comic.js) to PNG:
//   khadakwasla-ultra/comic/01-night-before.png … 05-finish.png  (1080×1080)
//   khadakwasla-ultra/comic/fifty-five-strip.png                  (all five)
// each with a .webp twin that the page shows inline.
// Usage: node tools/ku-comic.mjs   (needs network for Google Fonts)
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { chromium } from './lib/browser.mjs';
import { REPO, serve } from './lib/serve.mjs';

const OUT = join(REPO, 'khadakwasla-ultra', 'comic');
const FONTS = 'https://fonts.googleapis.com/css2?family=Caveat:wght@500;700&family=IBM+Plex+Mono:wght@400;500&family=Instrument+Serif&family=Newsreader:opsz,wght@6..72,400&display=block';

const sharp = createRequire(import.meta.url)('sharp');
/** Palette PNG for download/sharing + a webp twin the page shows inline. */
async function save(file, buf) {
  await sharp(buf).png({ palette: true, quality: 92, effort: 10 }).toFile(file);
  await sharp(buf).webp({ quality: 80, effort: 6 }).toFile(file.replace(/\.png$/, '.webp'));
}

const { server, url } = await serve();
const base = url.replace(/\/$/, '');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 800, height: 800 }, deviceScaleFactor: 1.35 });
page.on('pageerror', (e) => console.error('page error:', e.message));

async function load(body) {
  await page.setContent(`<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="${FONTS}">
    <style>html,body{margin:0;background:#e6dcc4}</style><body>${body}
    <script src="${base}/khadakwasla-ultra/runner.js"></script><script src="${base}/khadakwasla-ultra/comic.js"></script>`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
}

await load('<div id="p"></div>');
const panels = await page.evaluate(() => window.KUComic.panels.map((p) => p.id));
for (let i = 0; i < panels.length; i++) {
  await page.evaluate((i) => { document.getElementById('p').innerHTML = window.KUComic.panels[i].fn(); }, i);
  await page.evaluate(() => document.fonts.ready);
  const file = join(OUT, `${String(i + 1).padStart(2, '0')}-${panels[i]}.png`);
  await save(file, await page.locator('#p svg').screenshot());
  console.log('wrote', file);
}

// the strip: five panels in a row under a title, with a pointer to the blog
await page.setViewportSize({ width: 2120, height: 560 });
await load(`<div id="s" style="width:2120px;padding:28px 30px 26px;box-sizing:border-box;background:#e6dcc4;font-family:'IBM Plex Mono',monospace;color:#2b2620">
  <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:16px">
    <span style="font:400 46px/1 'Instrument Serif',serif">Fifty-Five <i style="color:#c4642f">— Khadakwasla Ultra, 55 km</i></span>
    <span style="font-size:15px;letter-spacing:.14em">THE FULL STORY → SANKETTAMBARE.SUBSTACK.COM</span></div>
  <div id="row" style="display:grid;grid-template-columns:repeat(5,1fr);gap:16px"></div></div>`);
await page.evaluate(() => {
  const row = document.getElementById('row');
  window.KUComic.panels.forEach((p) => { const d = document.createElement('div'); d.innerHTML = p.fn(); const svg = d.firstElementChild; svg.setAttribute('width', '100%'); svg.setAttribute('height', 'auto'); svg.style.display = 'block'; row.appendChild(svg); });
});
await page.evaluate(() => document.fonts.ready);
const strip = join(OUT, 'fifty-five-strip.png');
await save(strip, await page.locator('#s').screenshot());
console.log('wrote', strip);

await browser.close();
server.close();
