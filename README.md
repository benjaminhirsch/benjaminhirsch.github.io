# benjaminhirsch.net

Persönliche Website und Blog von Benjamin Hirsch, gebaut mit [Astro](https://astro.build).
Bei jedem Push auf `main` baut GitHub Actions die Seite und veröffentlicht sie über GitHub Pages
unter [www.benjaminhirsch.net](https://www.benjaminhirsch.net).

## Inhalte bearbeiten

Alle Inhalte liegen als Markdown (`.md`) oder YAML (`.yaml`) unter `src/` und lassen sich auch direkt
im GitHub-Web-Editor bearbeiten.

| Was | Datei |
| --- | --- |
| Name, Tagline, E-Mail, Menü, Social-Links | `src/data/site.yaml` |
| Startseite (Begrüßungstext) | `src/content/pages/home.md` |
| Blog-Einleitung | `src/content/pages/blog.md` |
| Über mich | `src/content/pages/ueber-mich.md` |
| Skills („Inventar“ auf Über mich) | `src/data/skills.yaml` |
| Kontakt | `src/content/pages/kontakt.md` |
| Impressum, Datenschutz | `src/content/pages/impressum.md`, `datenschutz.md` |
| Blogbeiträge | `src/content/blog/*.md` |
| Farben, Schriften, Retro-Look | `src/styles/global.css` |

### Neuen Blogbeitrag anlegen

Neue Datei in `src/content/blog/` anlegen. Der Dateiname wird zur Adresse
(`mein-artikel.md` → `/blog/mein-artikel`):

```markdown
---
title: Überschrift des Beitrags
date: 2026-12-29
teaser: Kurzer Text für die Übersicht und den RSS-Feed.
tags: [PHP, Rust]   # optional
---

Hier steht der eigentliche Beitrag in **Markdown**.

## Zwischenüberschrift

- Aufzählung
- [Link](https://example.org)
```

Mit `draft: true` im Kopf wird ein Beitrag nicht veröffentlicht. Bilder am besten neben die
Datei legen (z. B. `src/content/blog/mein-artikel/bild.png`) und relativ einbinden:
`![Beschreibung](./mein-artikel/bild.png)`.

### Vorschaubilder für Social Media

Beim Build entsteht für jeden Beitrag automatisch ein Vorschaubild (`/og/<dateiname>.png`, 1200 × 630)
mit Titel, Datum und Tags – das zeigen Discord, Mastodon, Bluesky & Co. beim Teilen an. Alle anderen
Seiten nutzen `/og.png`. Das Aussehen steht in `src/lib/og.ts` (Satori + resvg); die dafür nötigen
Schriften liegen als TTF in `src/assets/og-fonts` (SIL Open Font License).

### Rubrik „buffed“ (buffedShow & buffedCast)

Die Folgenlisten liegen in `src/data/buffed/show.json` (YouTube-Playlist buffedShow[Retro]) und
`src/data/buffed/cast.json` (buffedCast bis Ende 2009). Erzeugt werden sie mit dem Import-Skript, das
nur bei Bedarf manuell läuft – das Ergebnis wird committet:

```sh
node scripts/import-buffed.mjs         # Show und Cast
node scripts/import-buffed.mjs show    # nur die Show
node scripts/import-buffed.mjs cast    # nur den Cast (dauert ein paar Minuten)
```

Übernommen werden nur die Folgen bis Ende 2009: beim Cast per Datum (`CAST_UNTIL`), bei der Show
per Folgennummer (`SHOW_UNTIL`, die Playlist enthält keine Originaldaten). Videos werden erst nach
einem Klick von YouTube (youtube-nocookie.com) geladen, MP3s erst beim Abspielen von cast.buffed.de.

## Lokale Entwicklung

Voraussetzung: Node.js 22.23.4 oder neuer (im CI läuft Node 24).

```sh
npm install
npm run dev      # http://localhost:4321
npm run check    # Typ- und Inhaltsprüfung
npm run build    # statische Seite nach dist/
```

## Veröffentlichung

Einmalig im Repository: **Settings → Pages → Source: „GitHub Actions“**. Danach wird bei jedem Push
auf `main` automatisch gebaut und veröffentlicht (`.github/workflows/deploy.yml`).
Die eigene Domain steht in `public/CNAME`.
