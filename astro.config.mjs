// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://www.benjaminhirsch.net',
  trailingSlash: 'ignore',
  // Adressen der alten Hugo-Seite
  redirects: {
    '/imprint': '/impressum',
    '/privacy-policy': '/datenschutz',
  },
  markdown: {
    // Farben der Code-Blöcke kommen aus dem Farbschema (src/styles/global.css)
    shikiConfig: { theme: 'css-variables' },
  },
  integrations: [sitemap()],
});
