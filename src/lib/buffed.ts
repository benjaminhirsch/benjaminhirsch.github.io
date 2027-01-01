import { getCollection, type CollectionEntry } from 'astro:content';

export type CastEpisode = CollectionEntry<'buffedCast'>;
export type ShowEpisode = CollectionEntry<'buffedShow'>;

/* ---------- buffedCast: eine Seite pro Jahr ---------- */

const yearFormat = new Intl.DateTimeFormat('de-DE', { year: 'numeric', timeZone: 'Europe/Berlin' });

/** Jahr einer Folge in deutscher Zeit (wie die angezeigten Daten) */
const castYear = (e: CastEpisode) => Number(yearFormat.format(e.data.date));

export interface CastYear {
  year: number;
  href: string;
  episodes: CastEpisode[];
}

/** Alle buffedCast-Folgen chronologisch, gruppiert nach Jahr (aufsteigend) */
export async function getCastYears(): Promise<CastYear[]> {
  const episodes = (await getCollection('buffedCast')).sort((a, b) => a.data.date.getTime() - b.data.date.getTime());
  return [...Map.groupBy(episodes, castYear)].map(([year, list]) => ({
    year,
    href: `/buffed/cast/${year}`,
    episodes: list,
  }));
}

/** z. B. "#1–#15" bzw. leer, wenn keine Folge eine Nummer hat */
export function numberRange(list: CastEpisode[]) {
  const numbers = list.map((e) => e.data.number).filter((n): n is number => n !== null);
  return numbers.length ? `#${Math.min(...numbers)}–#${Math.max(...numbers)}` : '';
}

/* ---------- buffedShow: eine Seite pro 50 Folgen ---------- */

const BLOCK = 50;

export const pad = (n: number) => String(n).padStart(3, '0');

export interface ShowBlock {
  /** z. B. "001-050" (URL) */
  slug: string;
  /** z. B. "001–050" (Anzeige) */
  label: string;
  href: string;
  episodes: ShowEpisode[];
}

/**
 * Alle Videos nach Folgennummer (die Playlist ist nicht ganz in Reihenfolge, Teile in
 * Playlist-Reihenfolge), gruppiert in feste Nummernblöcke (stabile URLs) – die Playlist enthält
 * keine Originaldaten.
 */
export async function getShowBlocks(): Promise<ShowBlock[]> {
  const videos = (await getCollection('buffedShow')).sort(
    (a, b) => (a.data.number ?? 0) - (b.data.number ?? 0) || a.data.order - b.data.order,
  );
  const last = Math.max(...videos.map((v) => v.data.number ?? 0));
  return [...Map.groupBy(videos, (v) => Math.floor(((v.data.number ?? 1) - 1) / BLOCK))].map(([block, list]) => {
    const from = block * BLOCK + 1;
    // Letzter Block endet bei der letzten übernommenen Folge (SHOW_UNTIL im Import-Skript)
    const to = Math.min((block + 1) * BLOCK, last);
    const slug = `${pad(from)}-${pad(to)}`;
    return { slug, label: `${pad(from)}–${pad(to)}`, href: `/buffed/show/${slug}`, episodes: list };
  });
}
