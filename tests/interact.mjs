// Behaviour parity: same clicks/inputs on live and Astro, screenshots must match.
// usage: node tests/interact.mjs   (needs `pnpm build`)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';

const SITES = { live: 'https://drjonybarbosa.com.br', astro: 'http://localhost:4321' };
const OUT = 'tests/out';
const pages = JSON.parse(fs.readFileSync('src/data/pages.json', 'utf8'));
const calcs = pages.filter((p) => p.path.startsWith('/calculadoras/') && p.slug !== 'calculadoras');
const FREEZE = '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important} iframe{visibility:hidden!important}';

async function fillAndSubmit(page) {
  return page.evaluate(() => {
    const form = document.querySelector('main form');
    if (!form) return 'no form';
    form.querySelectorAll('input, select').forEach((el) => {
      if (el.type === 'date') el.value = '2026-09-01';
      else if (el.type === 'number') el.value = el.min && Number(el.min) > 30 ? el.min : (el.name || el.id).match(/alt|height/i) ? '165' : '30';
      else if (el.type === 'radio' || el.type === 'checkbox') el.checked = el.checked || el === form.querySelector(`[name="${el.name}"]`);
      else if (el.tagName === 'SELECT' && el.options.length > 1) el.selectedIndex = 1;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    });
    (form.querySelector('[type=submit]') || form.querySelector('button')).click();
    return 'submitted';
  });
}

const scenarios = [
  ...calcs.map((p) => ({ name: `calc-${p.slug.split('/')[1]}`, path: p.path, width: 1440, act: fillAndSubmit })),
  { name: 'menu-mobile', path: '/', width: 390, act: async (page) => { await page.click('.nav-toggle'); return 'menu opened'; }, viewportOnly: true },
  { name: 'dropdown-desktop', path: '/', width: 1440, act: async (page) => { await page.click('.menu-dropdown__button'); return 'dropdown opened'; }, viewportOnly: true },
];

const server = spawn('pnpm', ['exec', 'astro', 'preview', '--port', '4321'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 3000));
const browser = await chromium.launch();
let pass = 0;
try {
  for (const s of scenarios) {
    const files = {}; let note = '';
    for (const [k, base] of Object.entries(SITES)) {
      const ctx = await browser.newContext({ viewport: { width: s.width, height: 900 }, reducedMotion: 'reduce', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
      const page = await ctx.newPage();
      await page.clock.setFixedTime(new Date('2026-11-29T15:00:00-03:00'));
      await page.goto(base + s.path, { waitUntil: 'load' });
      await page.addStyleTag({ content: FREEZE });
      await page.evaluate(() => document.fonts.ready);
      note = await s.act(page);
      await page.waitForTimeout(400);
      files[k] = `${OUT}/i-${s.name}.${k}.png`;
      await page.screenshot({ path: files[k], fullPage: !s.viewportOnly });
      await ctx.close();
    }
    const A = PNG.sync.read(fs.readFileSync(files.live)), B = PNG.sync.read(fs.readFileSync(files.astro));
    const same = A.width === B.width && A.height === B.height && pixelmatch(A.data, B.data, null, A.width, A.height, { threshold: 0.1 }) === 0;
    if (same) pass++;
    console.log(`${same ? 'PASS' : 'FAIL'} ${s.name} (${note}) ${A.width}x${A.height} vs ${B.width}x${B.height}`);
  }
} finally { await browser.close(); server.kill(); }
console.log(`\n${pass} of ${scenarios.length} interaction scenarios identical`);
process.exit(pass === scenarios.length ? 0 : 1);
