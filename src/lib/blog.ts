import { getCollection } from 'astro:content';

/** Alle veröffentlichten Beiträge, neueste zuerst. */
export async function getPosts() {
  const posts = await getCollection('blog', ({ data }) => !data.draft);
  return posts.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}
