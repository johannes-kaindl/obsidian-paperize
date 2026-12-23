# Paperize – clean Markdown → PDF

> 🇬🇧 English · [🇩🇪 Deutsch](https://github.com/johannes-kaindl/obsidian-paperize/blob/main/README.de.md)

An Obsidian plugin that exports the active note as a clean, text-selectable **PDF** — your note's content, by default with its name as title (unless the note opens with its own heading), its properties and page numbers. On desktop the PDF follows your theme; on iPhone and iPad it is a plain vector PDF.

[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0--or--later-blue.svg)](https://github.com/johannes-kaindl/obsidian-paperize/blob/main/LICENSE) [![Docs: CC BY-SA 4.0](https://img.shields.io/badge/docs-CC%20BY--SA%204.0-lightgrey.svg)](https://github.com/johannes-kaindl/obsidian-paperize/blob/main/LICENSE-DOCS) [![Release](https://img.shields.io/github/v/release/johannes-kaindl/obsidian-paperize?label=release)](https://github.com/johannes-kaindl/obsidian-paperize/releases) ![Platform](https://img.shields.io/badge/platform-Obsidian%20(Desktop%20%7C%20iOS)-lightgrey)

<p align="center"><img src="https://raw.githubusercontent.com/johannes-kaindl/obsidian-paperize/main/docs/images/hero-clip.webp" width="800" alt="The note Trail Notes in Obsidian; a click on the ribbon icon exports it, Trail Notes.pdf appears in the file list, a click opens it as a white page and the view zooms in"></p>

## Features

- **One command, one PDF:** run **Export active note as PDF** (command palette or the ribbon icon) and the active note becomes a real, text-selectable PDF — no browser print dialog, no screenshot detour.
- **On desktop, the PDF looks like your note.** Callouts keep their box, Mermaid diagrams and formulas are drawn, and the fonts and colours of your theme carry over, with the fonts embedded. You choose how colours are prepared for paper (**Print profile**: black and white by default, colour on a white page, or like on screen) and, if you want, another theme or your own theme file. See [Looks and themes](#looks-and-themes).
- **Bilingual UI (English / German):** commands, settings, and notices follow your Obsidian display language automatically — no separate setting.
- **Standard Markdown scope:** headings, paragraphs, bold/italic/inline code, nested ordered and unordered lists, blockquotes, horizontal rules, links, images (re-encoded as JPEG), fenced code blocks, and simple tables.
- **Graceful degradation, never a failed export:** on iPhone and iPad (and when the desktop path is not available), elements outside that scope (math, embeds, and other Obsidian-specific rendering) are simplified instead of breaking the export: embedded notes appear as their own blocks, other widgets become their text, a formula becomes a marker with its LaTeX source. Callouts are drawn as boxes with their title. A single summary notice tells you how many elements were simplified so you can check the source note if it matters.

<img src="https://raw.githubusercontent.com/johannes-kaindl/obsidian-paperize/main/docs/images/degradation.png" alt="A note with a callout and a formula on the left, the exported PDF on the right showing the callout text and the formula marked as [Formula: c = \sqrt{a^2 + b^2}] with its LaTeX source, with the notice reporting that one element was simplified" width="600">

- **Four output destinations**, chosen in settings: next to the note (default), the Obsidian attachment folder, a custom folder, or share/open out of the vault (the mobile share sheet, or the OS default app on desktop). For that last one the PDF is first written to the hidden vault folder `.paperize-export`, replacing your earlier exports there.
- **Two results, one plugin.** On desktop Paperize lets Obsidian's own browser engine print the note (so it looks like the note). On iPhone and iPad, and whenever that is not available, `main.js` writes the vector PDF itself with the small engine below (`isDesktopOnly: false`). If the desktop path fails, Paperize says so in a notice and exports in the plain style instead.
- **Dependency-free at runtime, no telemetry.** The plugin's code, including the small pure PDF writer, is vendored from `obsidian-kit` into `src/vendor/` (versions in the `VENDOR.json` files) — no third-party PDF library. Network access: web images (`http`/`https`) that your note embeds, and on desktop possibly web addresses in the styles of the running app. See [`SECURITY.md`](https://github.com/johannes-kaindl/obsidian-paperize/blob/main/SECURITY.md) for the full statement.

## Requirements

- **Obsidian 1.16.2** or newer.
- Desktop **and** iPhone/iPad — a real PDF on both; the theme-style PDF is a desktop feature.
- Nothing else: no external PDF library and no companion app. Network access only for what [Privacy & security](#privacy--security) names.

## Install

Repository: [github.com/johannes-kaindl/obsidian-paperize](https://github.com/johannes-kaindl/obsidian-paperize) (source mirror: [git.jkaindl.de/jkaindl/obsidian-paperize](https://git.jkaindl.de/jkaindl/obsidian-paperize))

### From Obsidian's Community plugins browser (recommended)

Paperize is listed in the Community plugins browser:

1. Open **Settings → Community plugins → Browse**.
2. Search for **"Paperize"** and select **Install**.
3. **Enable** Paperize — no configuration is required to get started; the defaults work out of the box.

### Manually

```bash
# Copy the plugin into your vault
cp manifest.json main.js styles.css \
   "<your-vault>/.obsidian/plugins/paperize/"

# …or, with OBSIDIAN_PLUGIN_DIR exported:
npm run deploy
```

Or download `paperize.zip` from the [release](https://github.com/johannes-kaindl/obsidian-paperize/releases/latest) — it contains exactly these files (`main.js`, `manifest.json`, `styles.css`) — and unpack it into `.obsidian/plugins/`; `checksums.sha256` lets you verify the download.

Then: Obsidian → Settings → Community plugins → reload → enable **Paperize**.

## Usage

1. Open any Markdown note.
2. Run **Export active note as PDF** (command palette) or click the ribbon icon. On desktop there are two more commands, **… (as in Obsidian)** and **… (black and white)**, which pick the print profile for this export; the first one follows the setting **Print profile**.
3. The PDF appears at the configured output location (see **Configuration → Output destination** below). If any elements were simplified during export, a notice tells you how many.

The raw YAML frontmatter block is never printed; by default its fields appear as a small metadata list at the top instead (**Show frontmatter as a metadata block**, configurable). The first heading (or the note's filename, if there is none) becomes the title.

If the note **starts with its own heading**, that heading stays where it is and no separate title is printed above it — otherwise the same words would appear twice on page one. A note without a leading heading gets its filename as the printed title, as before.

## Command line

The plugin adds two commands to Obsidian's command line interface (it has to be switched on in Obsidian's general settings; the interface exists since Obsidian 1.12.2, and this plugin needs 1.16.2 anyway). They run as `obsidian <command>`, work against the running desktop app and answer in English. Put `vault=<name>` **in front of** the command to pick a vault: in a vault that is not the default one, a plugin command without it answers `Error: Command … not found`. The exit code of the command line is 0 also when a call fails; an error is a line that starts with `Error:`, or with `format=json` an answer with `"ok":false`.

| Command | Parameters | What it does |
| --- | --- | --- |
| `paperize:status` | `format=json` | Reads: the commands and the settings that decide what an export does |
| `paperize:check` | exactly one of `path=`, `file=`; `format=json` | Reads: whether that note can be exported, where the PDF would go and whether a file is there; renders and writes nothing |
| `paperize:export` | exactly one of `path=`, `file=`; `overwrite` or `dry-run`; `profile=screen`, `profile=color` or `profile=mono`; `format=json` | Writes one note as a PDF to the **Output destination** of the settings |

`path=` is an exact path from the vault root, `file=` is resolved like a wikilink. `dry-run` writes nothing and names the file the real call would write:

```text
$ obsidian paperize:export path=shelf/Garden.md dry-run
(dry run, nothing written) Would export shelf/Garden.md to shelf/Garden.pdf (replacing the file there).
```

**Every real run needs the switch `overwrite`**, also when no file is there yet: with the default filename scheme a second export replaces the PDF, and the command line cannot ask. Without the switch nothing is written, and the refusal carries the preview (answers shortened to the fields that carry the result):

```text
$ obsidian paperize:export path=shelf/Garden.md format=json
{"ok":false,"error":{"code":"refused","message":"\"paperize:export\" runs only with the switch overwrite; it would do this: Would export shelf/Garden.md to shelf/Garden.pdf (no file is there yet).", …},"data":{"planned":{"effect":"created","paths":["shelf/Garden.pdf"]}, …}}

$ obsidian paperize:export path=shelf/Garden.md overwrite format=json
{"ok":true,"effect":"created","paths":["shelf/Garden.pdf"],"data":{"engine":"theme","profile":"mono","theme":"standard","fell_back":false,"simplified":0, …}, …}
```

An export to the same place answers `"effect":"changed"`: the file was replaced. With the destination *share/open out of the vault* the export is refused, because it ends in a dialog of the system:

```text
$ obsidian paperize:export path=shelf/Garden.md overwrite format=json
{"ok":false,"error":{"code":"refused","message":"the output destination is \"Share/open out of the vault\", which opens a dialog of the system","hint":"Change \"Output destination\" in the settings of the plugin to a place in the vault."}, …}
```

It is also refused for a note that is empty apart from its properties, and while another export is running.

- **Besides the file in `paths`**, an export creates the folders that are missing on the way to its destination (custom folder, attachment folder). The app shows its usual notices; the PDF is **not** opened afterwards, whatever **Open the PDF after export (default app)** says.
- **Attachment folder:** the dry run creates nothing, not even the folder. Where the path cannot be told without Obsidian creating it, the dry run is refused and says so.
- **Desktop print path:** if it fails, the PDF is written in the plain style; the answer says so with `"fell_back":true`, and `profile=` then had no effect.
- **Filename scheme:** with `{time}` the real run can name another file than the dry run did a minute earlier.
- **Duration:** the answer comes when the file is written. In the test run (macOS, Obsidian 1.16.0, throwaway vault) most exports of a short note took about a second, a note with 40 sections and 8 diagrams about four, and one export with `profile=screen` about fifteen. The command line was measured to wait up to 300 seconds for an answer.

## Configuration

The settings tab opens with an overview of six areas: **Page**, **Typography**, **Content**, **Pagination**, **Storage** (output destination and filename template) and **Appearance** (theme, print profile, custom CSS, font). Each area opens as its own page.

Obsidian renders the settings itself, so every row is findable through the settings search.

<img src="https://raw.githubusercontent.com/johannes-kaindl/obsidian-paperize/main/docs/images/settings-all.png" alt="The overview of the settings tab: a help row, then the six areas Page, Typography, Content, Pagination, Storage and Appearance, each with a short description" width="600">

<img src="https://raw.githubusercontent.com/johannes-kaindl/obsidian-paperize/main/docs/images/settings-output.png" alt="The Storage page of the settings: output destination next to the note, the switch to open the PDF after export, and the filename template with its preview" width="600">

| Area | Setting | Description | Default |
| --- | --- | --- | --- |
| Page | **Page size** | A4 or Letter. | A4 |
| Page | **Margins (mm)** | Page margin on all four sides, 12–50 mm. | 20 mm |
| Typography | **Line height** | Multiple of the font size, 1.0–2.0. Applies on iPhone and iPad and to the plain style. | 1.45 |
| Typography | **Maximum image width (%)** | Share of the text width an image may occupy at most, 25–100 %. | 100 % |
| Content | **Title on top** | Print the note's name as a title above the content. Skipped when the note already starts with its own heading — the heading is the title then. | On |
| Content | **Show frontmatter as a metadata block** | Frontmatter appears as a subtle metadata list at the top instead of a raw YAML block. | On |
| Content | **Page numbers** | Print a page number on every page. | On |
| Content | **Running footer (title/date)** | Repeat the title and today's date in the page footer. | Off |
| Storage | **Output destination** | Where the PDF is written: *next to the note*, *Obsidian attachment folder*, *custom folder*, or *share/open out of the vault*. | Next to the note |
| Storage | **Custom folder** | Vault-relative folder, with folder suggestions as you type. Only shown when the destination is *custom folder*. | *(empty)* |
| Storage | **Open the PDF after export (default app)** | Opens the saved file in your default PDF app. Hidden in the *share/open* mode, which always opens or shares. | Off |
| Storage | **Filename template** | See [below](#filename-scheme). | `{title}` |
| Appearance | **Theme** | The look of the PDF: *Standard (as Obsidian shows it)*, the active Obsidian theme, an installed theme or a file from your themes folder. A note can override it with the property `pdf-theme` (or `theme`). | Standard |
| Appearance | **Themes folder** | Vault folder with your own theme files (`.css`). | *(empty)* |
| Appearance | **Print profile** | *Like on screen*, *Print in color, saving ink* or *Print in black and white*. | Black and white |
| Appearance | **Custom CSS** | Added after the theme, in the PDF printed on the desktop only. CSS that would load something from outside is left out. | *(empty)* |
| Appearance | **Font family** | Body typeface — Sans (Helvetica), Serif (Times), or Mono (Courier). Adobe Core-14 standard fonts only, see [Fonts](#fonts--the-core-14-limitation) below. Applies on iPhone and iPad and to the plain style; on desktop the font comes from the theme. | Sans |
| Appearance | **Print size** | Base body text size; without a value of your own the standard size applies. Applies on iPhone and iPad and to the plain style. | 10.5 pt |

Pagination settings (page-break marker, keeping tables/images/code together, heading orphan control) live in the **Pagination** area.

### Filename scheme

By default the PDF is named after the note (`{title}`). The scheme accepts these placeholders:

| Placeholder | Meaning | Example |
| --- | --- | --- |
| `{title}` | The note's name | `Report` |
| `{date}` | Export date | `2026-07-16` |
| `{time}` | Export time | `1435` |
| `{folder}` | Folder the note lives in | `Projects` |
| `{version}` | Export counter | `1`, `2`, `3` … |

`{date} {title}` yields `2026-07-16 Report.pdf`. An unknown placeholder is left as-is, so a typo shows up in the filename instead of silently disappearing; an empty scheme falls back to `{title}`.

**`{version}` is how you avoid overwriting.** Without it, exporting twice replaces the previous PDF — Paperize asks before it does. With it, each export counts up to the next free name (`Report v1.pdf`, `Report v2.pdf`, …). It has no effect in the *attachment folder* mode, where Obsidian resolves collisions itself.

<img src="https://raw.githubusercontent.com/johannes-kaindl/obsidian-paperize/main/docs/images/filename-versions.png" alt="The file explorer showing Quarterly Field Report v1.pdf and v2.pdf side by side with the note, after exporting twice with the {title} v{version} scheme" width="600">

## Looks and themes

On desktop, Paperize renders your note the way Obsidian shows it, then prints it with Obsidian's built-in browser engine (Chromium). The text stays selectable, and the fonts of your theme are embedded. **Print profile** (or the command) says how colours are prepared for paper:

- **Print in black and white** (default; the former *Paper* look): white page, dark single-colour text, thin lines instead of filled areas, links underlined, diagrams in their light version. A dark theme never costs you ink. Pictures and drawings keep their colours.
- **Print in color, saving ink:** white page, the light colours of the theme prepared for paper, links underlined.
- **Like on screen:** the theme as it is, including the page background and the colours of callouts and code.

**Theme** picks where the look comes from. *Standard* prints what Obsidian shows. Another installed theme or a `.css` file from the **Themes folder** replaces the style sheet of the active theme for the PDF. If its text would load something from outside (`@import`, web addresses), only the values written literally in it are used, and a notice says so. Only the active Obsidian theme is read completely; the others give the values written literally in them. On iPhone, iPad and in the plain style, a chosen theme gives its colours to the PDF, the fonts stay the standard PDF fonts. A theme file never ends up in your vault or goes anywhere; it is read at export time.

Page size, margins, title, metadata, page numbers, footer, page-break marker and the pagination switches apply to every profile. Page numbers and the footer need Obsidian on Chromium 131 or newer; on an older installation Paperize still uses the theme-style path, leaves them out and says so once per session.

**Where this was checked:** see [docs/SMOKE.md](https://github.com/johannes-kaindl/obsidian-paperize/blob/main/docs/SMOKE.md). **Not checked:** Windows, iPhone and iPad with a chosen theme, Obsidian installations older than Chromium 131.

## How it works

On iPhone and iPad (and as the fallback on desktop), Obsidian renders your note the way it always does; Paperize then converts that rendered output into a small, platform-independent description of the page (headings, paragraphs, lists, tables, images) and writes the PDF from it directly — no browser print dialog, no external library; web images in the note are the one thing it fetches. That is why the result is identical on desktop and on iOS, and why the text stays selectable rather than becoming a picture of text.

Two consequences follow from this design, and both are deliberate:

- **Anything Obsidian draws as a graphic rather than as text** (formulas) cannot be carried over as text. Paperize marks the spot instead of dropping it silently, and counts it in the notice you get after export. A formula appears as `[Formula: E = mc^2]` with its LaTeX source (cut after 120 characters), or as `[Formula]` when the source is not available. A Mermaid diagram appears as its source code, in a code block. A callout is drawn as a box with its title.
- **Live views** such as Bases or Dataview blocks are not static Markdown; they render as interface chrome and cannot be reproduced meaningfully in a document.

### Standard Markdown scope & graceful degradation

This section describes the plain style (iPhone, iPad, fallback). On desktop, Obsidian's own rendering is printed, so diagrams and formulas are drawn.

Paperize targets a deliberately bounded, well-tested scope of Markdown, listed under **Features** above. Anything Obsidian renders that falls outside that scope — math blocks, embeds, and other plugin- or Obsidian-specific widgets — is not silently dropped, and the export always completes (characters the standard fonts lack are the exception, see below). Such elements show their text content as plain text in the PDF (callouts are drawn as boxes); a formula is marked with its LaTeX source, for example `[Formula: E = mc^2]`. After export, a notice reports how many elements were simplified this way, so you know when to double-check a note against the PDF.

## Fonts & the Core-14 limitation

This applies to the plain style (iPhone, iPad, fallback). On desktop the PDF embeds the fonts of your theme.

Paperize uses only the **Adobe Core-14 standard PDF fonts** (the Helvetica, Times, and Courier families) — the fonts every PDF reader can render without any font file being embedded in the document. This is a deliberate trade-off, not a missing feature:

- PDFs stay tiny (no embedded font data).
- No custom fonts, no theme fonts, no non-Latin scripts beyond WinAnsi coverage. Emoji, CJK and other characters outside it are **left out without a placeholder or a notice** (a few arrows and comparison signs are written as `->`, `>=` and the like).
- Every PDF opens identically in any viewer, on any platform.

If you need embedded custom fonts or full Unicode coverage, Paperize is not the right tool for that note.

## Privacy & security

Paperize runs on your device: no telemetry, no tracking. Images are decoded and re-encoded locally; network access happens for web images (`http`/`https`) that your note embeds and, on desktop, possibly for web addresses in the styles of the running app. The PDF engine is a small, dependency-free module vendored into the plugin — see [`SECURITY.md`](https://github.com/johannes-kaindl/obsidian-paperize/blob/main/SECURITY.md) for the full statement, including how releases are built and attested (the shipped `main.js` is an esbuild bundle of `src/`, not a committed source file — the attestation covers the built artifact).

## Development

```bash
npm run typecheck   # tsc --noEmit
npm test            # vitest run --passWithNoTests
npm run check:pure  # refuses 'obsidian' imports in the pure vendored code
npm run build       # typecheck + esbuild --production → main.js
npm run gate        # typecheck + test + check:pure + build — run before every commit
npm run deploy      # build + copy manifest.json main.js styles.css → $OBSIDIAN_PLUGIN_DIR
```

See [`AGENTS.md`](https://github.com/johannes-kaindl/obsidian-paperize/blob/main/AGENTS.md) for architecture notes and release process.

## Documentation

- [Documentation index](https://github.com/johannes-kaindl/obsidian-paperize/blob/main/docs/README.md) — all guides in one place.
- [Getting started](https://github.com/johannes-kaindl/obsidian-paperize/blob/main/docs/getting-started.md) — from the install to your first PDF.
- [Troubleshooting](https://github.com/johannes-kaindl/obsidian-paperize/blob/main/docs/troubleshooting.md) — what you see, what it means, what to do.

## License

Code: **AGPL-3.0-or-later** — see [`LICENSE`](https://github.com/johannes-kaindl/obsidian-paperize/blob/main/LICENSE).
