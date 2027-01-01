import type { APIRoute } from 'astro';
import { getEntry } from 'astro:content';
import { pngResponse, renderOgImage } from '../lib/og';

// Standard-Vorschaubild für alle Seiten ohne eigenes Bild: /og.png
export const GET: APIRoute = async () => {
  const site = (await getEntry('site', 'site'))!.data;
  return pngResponse(await renderOgImage({ title: site.tagline, label: 'Blog · Über mich · Kontakt' }));
};
