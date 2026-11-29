import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://drjonybarbosa.com.br',
  output: 'static',
  trailingSlash: 'ignore',
  build: { format: 'directory', inlineStylesheets: 'never' },
  // Whitespace between inline elements affects layout: keep the HTML as written.
  compressHTML: false,
});
