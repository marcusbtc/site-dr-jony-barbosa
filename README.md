# drjonybarbosa.com.br

Static Astro build of drjonybarbosa.com.br, generated from the rendered WordPress site so the
output matches it pixel for pixel.

## Commands

```bash
pnpm install
pnpm dev        # local dev server
pnpm build      # static site in dist/
pnpm check      # every page built, no broken internal references
pnpm visual     # screenshot diff against the live site (needs: pnpm exec playwright install chromium)
```

## How it is put together

- `src/content/*.html` holds the inner HTML of `<main>` for each page; `src/data/pages.json` holds
  the per-page title, head tags, body class and stylesheets.
- `src/components/_header.html` and `_footer.html` are the shared chrome, identical on every page.
- `public/wp-content/...` keeps the theme CSS, JS and images at their original URLs.
- `scripts/import-from-wp.py` produced all of the above from the WordPress site. It is a one-time
  importer: once WordPress is switched off, edit the files in `src/` directly.

## Things that will bite you

- `compressHTML` is off on purpose. Whitespace between inline elements affects layout, and
  minifying breaks the visual match.
- `pnpm visual` compares against the live domain. After the domain points at this build it
  compares the site with itself and proves nothing.
- `<html lang="en-US">` is copied from the WordPress site. It should be `pt-BR`; changing it is a
  separate, deliberate change.
- Deploy is not wired up. `.github/workflows/deploy-openship.yml` is manual-only until the hosting
  target is decided.
