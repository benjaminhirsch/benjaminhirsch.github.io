#!/usr/bin/env node
/**
 * Importiert die Daten für die Rubrik „buffed“:
 *   - buffedShow[Retro] (bis Folge SHOW_UNTIL): YouTube-Playlist → src/data/buffed/show.json
 *   - buffedCast (bis CAST_UNTIL): Archiv auf buffed.de → src/data/buffed/cast.json
 *
 * Wird manuell ausgeführt (nicht im CI), das Ergebnis wird committet:
 *   node scripts/import-buffed.mjs            # beides
 *   node scripts/import-buffed.mjs show       # nur die Show
 *   node scripts/import-buffed.mjs cast       # nur den Cast
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const PLAYLIST_ID = 'PL5EixOSLVhkjTXYIFFeiEjg17g7tmqqT4';
const CAST_ARCHIVE = 'https://www.buffed.de/buffedCast-Thema-235271/Archiv/';
// Nur die Folgen bis Ende 2009. Die Playlist enthält keine Originaldaten (Neu-Upload 2016):
// Folge 171 ist das Outtake-Special zum Jahresende, Folge 172 behandelt bereits WoW-Inhalte von Januar 2010.
const SHOW_UNTIL = 171;
const CAST_UNTIL = '2009-12-31T23:59:59';
const DELAY_MS = 500;
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';
const OUT_DIR = resolve(import.meta.dirname, '../src/data/buffed');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url, init = {}) {
  const res = await fetch(url, { ...init, headers: { 'User-Agent': UA, 'Accept-Language': 'de', ...init.headers } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res;
}

const decode = (s) =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .trim();

/* ------------------------------------------------------------------ Show */

/** Sucht Videos (lockupViewModel) und Continuation-Tokens im YouTube-JSON. */
function scanPlaylist(node, videos, tokens) {
  if (Array.isArray(node)) {
    for (const n of node) scanPlaylist(n, videos, tokens);
    return;
  }
  if (!node || typeof node !== 'object') return;

  const lockup = node.lockupViewModel;
  if (lockup?.contentType === 'LOCKUP_CONTENT_TYPE_VIDEO') {
    videos.push({ videoId: lockup.contentId, title: lockup.metadata?.lockupMetadataViewModel?.title?.content ?? '' });
  }
  const renderer = node.playlistVideoRenderer;
  if (renderer) {
    videos.push({ videoId: renderer.videoId, title: renderer.title?.runs?.map((r) => r.text).join('') ?? '' });
  }
  const cmd = node.continuationCommand;
  if (cmd?.token && cmd.request === 'CONTINUATION_REQUEST_TYPE_BROWSE') tokens.push(cmd.token);

  for (const value of Object.values(node)) scanPlaylist(value, videos, tokens);
}

async function importShow() {
  const html = await (await get(`https://www.youtube.com/playlist?list=${PLAYLIST_ID}&hl=de`)).text();
  const initial = JSON.parse(html.match(/var ytInitialData = (\{.*?\});<\/script>/s)[1]);
  const clientVersion = html.match(/"INNERTUBE_CLIENT_VERSION":"([^"]+)"/)[1];

  const videos = [];
  let tokens = [];
  // Nur die Liste selbst scannen (nicht Kopf/Seitenleiste)
  const list =
    initial.contents?.twoColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents?.[0] ??
    initial;
  scanPlaylist(list, videos, tokens);

  const seen = new Set();
  while (tokens.length) {
    const token = tokens.shift();
    if (seen.has(token)) continue;
    seen.add(token);
    await sleep(DELAY_MS);
    const res = await get('https://www.youtube.com/youtubei/v1/browse?prettyPrint=false', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ context: { client: { clientName: 'WEB', clientVersion, hl: 'de' } }, continuation: token }),
    });
    const json = await res.json();
    const next = [];
    scanPlaylist(json.onResponseReceivedActions ?? json, videos, next);
    tokens = next;
    process.stdout.write(`\r  Show: ${videos.length} Videos`);
  }
  process.stdout.write('\n');

  const unique = [...new Map(videos.map((v) => [v.videoId, v])).values()];
  const show = unique.map((v, index) => {
    const title = v.title.replace(/^Retro:\s*/i, '').trim();
    const number = Number(title.match(/buffed\s*Show\s*(\d+)/i)?.[1] ?? 0) || null;
    const part = title.match(/Teil\s*(\d+)\s*\//i)?.[1];
    // Anker für Links wie /buffed/show#folge-042 bzw. #folge-389-teil-2
    const id = number ? `folge-${String(number).padStart(3, '0')}${part ? `-teil-${part}` : ''}` : `video-${v.videoId}`;
    return { id, videoId: v.videoId, number, order: index + 1, title };
  }).filter((s) => s.number !== null && s.number <= SHOW_UNTIL);

  // Falls trotzdem doppelt: Suffix anhängen
  const counts = new Map();
  for (const s of show) {
    const n = (counts.get(s.id) ?? 0) + 1;
    counts.set(s.id, n);
    if (n > 1) s.id = `${s.id}-${n}`;
  }
  return show;
}

/* ------------------------------------------------------------------ Cast */

function parseArchivePage(html) {
  const items = [];
  for (const block of html.split('<article class="teaserItem').slice(1)) {
    const href = block.match(/href="(\/buffedCast-Thema-235271\/[^"]+)"/)?.[1];
    const date = block.match(/<time datetime="([^"]+)"/)?.[1];
    const title = block.match(/<h3 class="teaserItemHdl[^"]*">([^<]*)<\/h3>/)?.[1];
    if (href && date && title) items.push({ url: `https://www.buffed.de${href}`, date, title: decode(title) });
  }
  return items;
}

function cleanCastTitle(title) {
  return title
    .replace(/^buffed intern:\s*/i, '')
    .replace(/[:\s–-]*jetzt\s+(downloaden|anhören|reinhören|herunterladen)!?\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Nummer, Anker-ID und Titel einer Folge */
export function castMeta(rawTitle, url) {
  const title = cleanCastTitle(rawTitle);
  const number = Number(title.match(/(?:buffedCast|Episode|Folge)\s*(\d+)/i)?.[1] ?? 0) || null;
  const id = number ? `folge-${String(number).padStart(3, '0')}` : `artikel-${url.match(/-(\d+)\/?$/)?.[1]}`;
  return { id, number, title };
}

async function resolveAudio(articleUrl) {
  const html = await (await get(articleUrl)).text();
  const src = html.match(/<source[^>]+src="([^"]+\.mp3[^"]*)"/i)?.[1] ?? html.match(/<audio[^>]+src="([^"]+\.mp3[^"]*)"/i)?.[1];
  if (!src) return null;
  const absolute = new URL(src, articleUrl).href;
  // Weiterleitung (buffed.de/podcast/… → cast.buffed.de/media/…) auflösen
  const res = await fetch(absolute, { method: 'HEAD', redirect: 'manual', headers: { 'User-Agent': UA } });
  const location = res.headers.get('location');
  return (location ? new URL(location, absolute).href : absolute).replace(/^http:/, 'https:');
}

async function importCast() {
  const first = await (await get(CAST_ARCHIVE)).text();
  const lastPage = Math.max(...[...first.matchAll(/Archiv\/(\d+)\//g)].map((m) => Number(m[1])), 1);

  const articles = [];
  for (let page = lastPage; page >= 1; page--) {
    await sleep(DELAY_MS);
    const items = parseArchivePage(await (await get(`${CAST_ARCHIVE}${page}/`)).text());
    articles.push(...items.filter((i) => i.date <= CAST_UNTIL));
    process.stdout.write(`\r  Cast: Archivseite ${page}, ${articles.length} Folgen`);
    if (items.some((i) => i.date > CAST_UNTIL)) break;
  }
  process.stdout.write('\n');

  articles.sort((a, b) => a.date.localeCompare(b.date));
  const cast = [];
  const missing = [];
  for (const [i, a] of articles.entries()) {
    await sleep(DELAY_MS);
    process.stdout.write(`\r  Cast: MP3 ${i + 1}/${articles.length}`);
    const audio = await resolveAudio(a.url).catch(() => null);
    if (!audio) {
      missing.push(a);
      continue;
    }
    cast.push({ ...castMeta(a.title, a.url), date: a.date, audio, url: a.url });
  }
  process.stdout.write('\n');

  // Doppelte IDs (z. B. zwei Artikel zur selben Folge) eindeutig machen
  const counts = new Map();
  for (const c of cast) {
    const n = (counts.get(c.id) ?? 0) + 1;
    counts.set(c.id, n);
    if (n > 1) c.id = `${c.id}-${n}`;
  }

  if (missing.length) {
    console.warn(`  Warnung: ${missing.length} Artikel ohne MP3 übersprungen:`);
    for (const m of missing) console.warn(`    ${m.date.slice(0, 10)} ${m.title} – ${m.url}`);
  }
  return cast;
}

/* ------------------------------------------------------------------ Main */

const isMain = import.meta.url === `file://${process.argv[1]}`;
const what = isMain ? (process.argv[2] ?? 'all') : 'none';
await mkdir(OUT_DIR, { recursive: true });

if (what === 'all' || what === 'show') {
  const show = await importShow();
  await writeFile(resolve(OUT_DIR, 'show.json'), `${JSON.stringify(show, null, 2)}\n`);
  console.log(`✓ show.json: ${show.length} Videos (${show[0]?.title} … ${show.at(-1)?.title})`);
}

if (what === 'all' || what === 'cast') {
  const cast = await importCast();
  await writeFile(resolve(OUT_DIR, 'cast.json'), `${JSON.stringify(cast, null, 2)}\n`);
  console.log(`✓ cast.json: ${cast.length} Folgen (${cast[0]?.date.slice(0, 10)} … ${cast.at(-1)?.date.slice(0, 10)})`);
}
