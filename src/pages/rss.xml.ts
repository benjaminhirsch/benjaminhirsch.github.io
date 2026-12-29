import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getEntry } from 'astro:content';
import { getPosts } from '../lib/blog';

export async function GET(context: APIContext) {
  const site = (await getEntry('site', 'site'))!.data;
  const posts = await getPosts();
  return rss({
    title: `${site.name} – Blog`,
    description: site.description,
    site: context.site!,
    customData: '<language>de-de</language>',
    items: posts.map((post) => ({
      title: post.data.title,
      pubDate: post.data.date,
      description: post.data.teaser,
      link: `/blog/${post.id}`,
      categories: post.data.tags,
    })),
  });
}
