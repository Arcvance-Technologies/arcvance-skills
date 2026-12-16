# Arcvance skills website

The public page for the Arcvance plugin: the flow, the models, and every skill explained step by step, with scroll animations. Built with [Astro](https://astro.build) as static pages, with a sitemap, JSON-LD and Open Graph tags for search engines.

The content lives in `src/data/skills.ts`. Update it whenever a skill in `../skills/` changes.

```bash
npm ci
npm run dev        # http://localhost:4321/arcvance-skills/
npm run build      # writes dist/
```

Set `SITE_URL` and `BASE_PATH` when deploying to a real domain, for example `SITE_URL=https://skills.example.com BASE_PATH=/ npm run build`.

Animations respect the reader's "reduce motion" setting.
