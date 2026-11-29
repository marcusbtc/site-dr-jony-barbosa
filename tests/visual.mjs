// Visual parity check: live WordPress site vs. the built Astro site.
// usage: node tests/visual.mjs [--only=<substring>] [--widths=390,768,1440]
// Needs `pnpm build` first; starts its own static preview on port 4321.
// Pass = same page height and < THRESHOLD of pixels different, per page and width.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';

const LIVE = 'https://drjonybarbosa.com.br';
const LOCAL = 'http://localhost:4321';
const THRESHOLD = 0.005;
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || `=${d}`).split('=')[1];
const WIDTHS = arg('widths', '390,768,1440').split(',').map(Number);
const ONLY = arg('only', '');
const OUT = path.resolve('tests/out');
const pages = JSON.parse(fs.readFileSync('src/data/pages.json', 'utf8')).filter((p) => p.path.includes(ONLY));

const FREEZE = `
*, *::before, *::after { animation: none !important; transition: none !important; scroll-behavior: auto !important; caret-color: transparent !important; }
iframe { visibility: hidden !important; }
`;

async function shot(ctx, url, file) {
  const page = await ctx.newPage();
  try {
    for (let attempt = 1; ; attempt++) {
      const res = await page.goto(url, { waitUntil: 'load', timeout: 60000 });
      if (res && res.status() === 200) break;
      if (attempt === 4) throw new Error(`HTTP ${res && res.status()} ${url}`);
      await page.waitForTimeout(5000 * attempt);
    }
    await page.addStyleTag({ content: FREEZE });
    // trigger lazy images, then wait for images and fonts
    await page.evaluate(async () => {
      for (let y = 0; y < document.documentElement.scrollHeight; y += 600) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 40));
      }
      window.scrollTo(0, 0);
      await Promise.all([...document.images].map((i) => (i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; }))));
      await document.fonts.ready;
    });
    await page.waitForTimeout(250);
    await page.screenshot({ path: file, fullPage: true });
  } finally {
    await page.close();
  }
}

function compare(a, b, diffFile) {
  const A = PNG.sync.read(fs.readFileSync(a));
  const B = PNG.sync.read(fs.readFileSync(b));
  if (A.width !== B.width || A.height !== B.height) {
    return { ok: false, ratio: 1, note: `size ${A.width}x${A.height} vs ${B.width}x${B.height}` };
  }
  const diff = new PNG({ width: A.width, height: A.height });
  const n = pixelmatch(A.data, B.data, diff.data, A.width, A.height, { threshold: 0.1 });
  const ratio = n / (A.width * A.height);
  if (n) fs.writeFileSync(diffFile, PNG.sync.write(diff));
  return { ok: ratio < THRESHOLD, ratio, note: '' };
}

fs.mkdirSync(OUT, { recursive: true });
const server = spawn('pnpm', ['exec', 'astro', 'preview', '--port', '4321'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 3000));
const browser = await chromium.launch();
const results = [];
try {
  for (const width of WIDTHS) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
    for (const p of pages) {
      const name = `${p.slug.replaceAll('/', '__') || 'index'}-${width}`;
      const live = `${OUT}/${name}.live.png`, local = `${OUT}/${name}.astro.png`;
      let r;
      try {
        await shot(ctx, LIVE + p.path, live);
        await shot(ctx, LOCAL + p.path, local);
        r = compare(live, local, `${OUT}/${name}.diff.png`);
      } catch (e) {
        r = { ok: false, ratio: 1, note: String(e.message).slice(0, 120) };
      }
      results.push({ page: p.path, width, ...r });
      console.log(`${r.ok ? 'PASS' : 'FAIL'} ${width} ${p.path} ${(r.ratio * 100).toFixed(3)}% ${r.note}`);
    }
    await ctx.close();
  }
} finally {
  await browser.close();
  server.kill();
}
const pass = results.filter((r) => r.ok).length;
fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(results, null, 1));
console.log(`\n${pass} of ${results.length} passed (threshold ${THRESHOLD * 100}%)`);
process.exit(pass === results.length ? 0 : 1);
