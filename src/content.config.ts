import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { z } from 'astro/zod';

const blog = defineCollection({
  // Dateiname = URL, z. B. src/content/blog/mein-artikel.md → /blog/mein-artikel
  loader: glob({ pattern: '*.md', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    // Format: 2026-12-29 oder 2026-12-29T18:00:00+01:00
    date: z.coerce.date(),
    teaser: z.string(),
    tags: z.array(z.string()).default([]),
    draft: z.boolean().default(false),
  }),
});

const pages = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/pages' }),
  schema: z.object({
    title: z.string(),
    description: z.string().optional(),
    heading: z.string().optional(),
  }),
});

const link = z.object({
  label: z.string(),
  href: z.string(),
});

const site = defineCollection({
  loader: glob({ pattern: 'site.yaml', base: './src/data' }),
  schema: z.object({
    name: z.string(),
    tagline: z.string(),
    description: z.string(),
    email: z.string(),
    // Mastodon-Konto für die Autorenzeile unter Link-Vorschauen, z. B. "@name@mastodon.social"
    fediverse: z.string().optional(),
    nav: z.array(link),
    footerNav: z.array(link),
    social: z.array(
      link.extend({
        icon: z.enum(['github', 'mastodon', 'bluesky', 'mail', 'threema', 'discord']),
        // z. B. "me" für die Mastodon-Verifizierung
        rel: z.string().optional(),
      }),
    ),
  }),
});

const skills = defineCollection({
  loader: glob({ pattern: 'skills.yaml', base: './src/data' }),
  schema: z.object({
    groups: z.array(
      z.object({
        title: z.string(),
        items: z.array(z.string()),
        // Hervorgehobene Einträge (z. B. Hauptsprache)
        highlight: z.array(z.string()).default([]),
      }),
    ),
  }),
});

// Rubrik „buffed“ – erzeugt mit scripts/import-buffed.mjs
const buffedShow = defineCollection({
  loader: file('src/data/buffed/show.json'),
  schema: z.object({
    videoId: z.string(),
    number: z.number().nullable(),
    order: z.number(),
    title: z.string(),
  }),
});

const buffedCast = defineCollection({
  loader: file('src/data/buffed/cast.json'),
  schema: z.object({
    number: z.number().nullable(),
    title: z.string(),
    date: z.coerce.date(),
    audio: z.url(),
    url: z.url(),
  }),
});

export const collections = { blog, pages, site, skills, buffedShow, buffedCast };
