import type { APIRoute, GetStaticPaths } from 'astro';
import type { CollectionEntry } from 'astro:content';
import { getPosts } from '../../lib/blog';
import { formatDate } from '../../lib/dates';
import { pngResponse, renderOgImage } from '../../lib/og';

// Ein Vorschaubild pro Blogbeitrag: /og/<slug>.png
export const getStaticPaths = (async () =>
  (await getPosts()).map((entry) => ({ params: { slug: entry.id }, props: { entry } }))) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props }) => {
  const { data } = (props as { entry: CollectionEntry<'blog'> }).entry;
  return pngResponse(
    await renderOgImage({
      title: data.title,
      label: `Blog · ${formatDate(data.date)}`,
      footer: data.tags.map((t) => `#${t}`).join(' '),
    }),
  );
};
