import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Set SITE_URL when deploying to your real domain.
const site = process.env.SITE_URL || 'https://arcvance-technologies.github.io';
const base = process.env.BASE_PATH || '/arcvance-skills';

export default defineConfig({ site, base, integrations: [sitemap()], build: { inlineStylesheets: 'auto' } });
