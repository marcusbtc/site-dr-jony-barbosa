// Build check: every page in src/data/pages.json was generated, and every
// same-site href/src in the generated HTML points at a file that exists in dist/.
import fs from 'node:fs';
import path from 'node:path';

const DIST = 'dist';
const pages = JSON.parse(fs.readFileSync('src/data/pages.json', 'utf8'));
const errors = [];
const exists = (url) => {
  const p = path.join(DIST, decodeURIComponent(url.split(/[?#]/)[0]));
  return fs.existsSync(p) && (fs.statSync(p).isFile() || fs.existsSync(path.join(p, 'index.html')));
};

for (const p of pages) if (!fs.existsSync(path.join(DIST, p.path, 'index.html'))) errors.push(`missing page ${p.path}`);
if (!fs.existsSync(path.join(DIST, '404.html'))) errors.push('missing 404.html');

let refs = 0;
const walk = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) walk(f);
    else if (e.name.endsWith('.html')) {
      for (const m of fs.readFileSync(f, 'utf8').matchAll(/\s(?:href|src)="(\/[^"/][^"]*|\/)"/g)) {
        refs++;
        if (!exists(m[1])) errors.push(`${f}: ${m[1]}`);
      }
    }
  }
};
walk(DIST);

console.log(`${pages.length} pages, ${refs} internal references, ${errors.length} errors`);
if (errors.length) {
  console.log(errors.slice(0, 50).join('\n'));
  process.exit(1);
}
