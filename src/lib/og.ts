import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';

/**
 * Vorschaubilder (Open Graph, 1200 × 630) im Arcade-Look.
 * Satori baut aus einem Element-Baum ein SVG, resvg macht daraus ein PNG.
 * Satori kann kein WOFF2, deshalb liegen die Schriften als TTF in src/assets/og-fonts.
 */

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

const colors = {
  bg: '#0a0a1a',
  fg: '#e4e4f0',
  strong: '#ffffff',
  muted: '#a3a3c2',
  border: '#34346a',
  c1: '#3cf0ff',
  c2: '#ff5ad9',
  c3: '#ffe14a',
  c4: '#7cff6b',
};

const fontDir = resolve(process.cwd(), 'src/assets/og-fonts');
let fontCache: Promise<{ name: string; data: Buffer; weight: 400 | 700 }[]> | undefined;

function loadFonts() {
  fontCache ??= Promise.all([
    readFile(resolve(fontDir, 'AtkinsonHyperlegible-Bold.ttf')).then((data) => ({
      name: 'Atkinson',
      data,
      weight: 700 as const,
    })),
    readFile(resolve(fontDir, 'Silkscreen-Regular.ttf')).then((data) => ({
      name: 'Silkscreen',
      data,
      weight: 400 as const,
    })),
  ]);
  return fontCache;
}

type Style = Record<string, string | number>;
type Child = Node | string;
interface Node {
  type: string;
  props: { style?: Style; children?: Child | Child[] };
}

function h(style: Style, ...children: Child[]): Node {
  return { type: 'div', props: { style: { display: 'flex', ...style }, children } };
}

/** Sternenhimmel: pro Bild gleich (Seed aus dem Titel), aber je Beitrag anders. */
function stars(seed: string): Node[] {
  let state = [...seed].reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const rand = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
  return Array.from({ length: 55 }, () => {
    const size = rand() < 0.8 ? 3 : 6;
    return h({
      position: 'absolute',
      left: Math.floor(rand() * OG_WIDTH),
      top: Math.floor(rand() * OG_HEIGHT),
      width: size,
      height: size,
      background: `rgba(255, 255, 255, ${(0.15 + rand() * 0.3).toFixed(2)})`,
    });
  });
}

function titleSize(title: string) {
  if (title.length <= 30) return 84;
  if (title.length <= 55) return 70;
  if (title.length <= 80) return 60;
  return 50;
}

export interface OgImageOptions {
  /** Große Zeile in der Mitte */
  title: string;
  /** Kleine Zeile über dem Titel, z. B. „Blog · 01.01.2027“ */
  label: string;
  /** Zeile unten links, z. B. Tags */
  footer?: string;
}

export async function renderOgImage({ title, label, footer = '' }: OgImageOptions) {
  const pixel = { fontFamily: 'Silkscreen', textTransform: 'uppercase' as const };

  const tree = h(
    {
      position: 'relative',
      width: OG_WIDTH,
      height: OG_HEIGHT,
      flexDirection: 'column',
      background: colors.bg,
      color: colors.fg,
      fontFamily: 'Atkinson',
    },
    ...stars(title),

    // HUD-Leiste wie im Seitenkopf
    h(
      { alignItems: 'center', gap: 22, padding: '48px 64px 0' },
      h({ ...pixel, padding: '4px 12px', fontSize: 28, color: colors.bg, background: colors.c2 }, 'B3N'),
      h({ ...pixel, fontSize: 34, color: colors.strong }, 'Benjamin Hirsch'),
    ),

    // Titel
    h(
      { flexGrow: 1, flexDirection: 'column', justifyContent: 'center', padding: '0 64px', gap: 26 },
      h({ ...pixel, fontSize: 28, color: colors.c4 }, label),
      h(
        {
          fontSize: titleSize(title),
          lineHeight: 1.12,
          color: colors.strong,
          textShadow: `5px 5px 0 ${colors.c2}`,
          maxWidth: 1060,
        },
        title,
      ),
    ),

    // Fußzeile
    h(
      { justifyContent: 'space-between', alignItems: 'center', padding: '0 64px 40px', fontSize: 24 },
      h({ ...pixel, color: colors.muted }, footer),
      h({ ...pixel, color: colors.c1 }, 'benjaminhirsch.net'),
    ),

    // Vier-Farben-Streifen
    h(
      { height: 14 },
      ...[colors.c1, colors.c2, colors.c3, colors.c4].map((c) => h({ flexGrow: 1, background: c })),
    ),
  );

  const svg = await satori(tree as unknown as Parameters<typeof satori>[0], {
    width: OG_WIDTH,
    height: OG_HEIGHT,
    fonts: await loadFonts(),
  });

  return new Uint8Array(new Resvg(svg, { fitTo: { mode: 'width', value: OG_WIDTH } }).render().asPng());
}

export function pngResponse(png: Uint8Array) {
  return new Response(png as BodyInit, { headers: { 'Content-Type': 'image/png' } });
}
