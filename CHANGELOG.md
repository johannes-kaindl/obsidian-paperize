# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html) (without a `v` prefix).

## [Unreleased]

## [0.13.0] — 2026-12-31

### Added

- On a computer, a Mermaid diagram that would be too small to read on one page is printed in several overlapping parts, with a dashed edge where it goes on and a count (“2/4”).
- After a PDF printed through the browser engine, a notice says how many images could not be loaded.
- A theme file of yours that refers to something outside (`@import`, a foreign `url()`) is reported, with the lines. Installed Obsidian themes are not reported.

### Changed

- If `data.json` is there but cannot be read (half written, empty, damaged), the plugin does not start instead of running with default settings. The file stays as it is, and a notice offers to start over.

### Fixed

- A note embedded in a list item or in a line of text is printed in full. Until now everything below a height of 4000 pixels was missing without a message.
- A note with a wide Mermaid diagram is no longer printed smaller as a whole.
- On iPhone, iPad and in the fallback on the desktop, a code block below a list item came out as a placeholder word instead of the code. It is now a code box of its own.
- Rare losses of settings are closed: changes made on a new device that receives a damaged `data.json` are no longer overwritten without a notice.

## [0.12.4] — 2026-12-24

### Fixed

- The diagram zoom buttons of Obsidian 1.16.2 no longer appear in the PDF.

## [0.12.3] — 2026-12-23

### Fixed

- Docs: share/open writes a copy to the hidden .paperize-export folder.

## [0.12.2] — 2026-12-23

### Changed

- Requires Obsidian 1.16.2 or later.

### Fixed

- Docs: the plugin description no longer says the PDF holds just the note's content.

### Documentation

- README, SECURITY and docs now describe network access, added page elements, simplified elements and dropped characters the way the plugin behaves.

## [0.12.1] — 2026-12-22

### Changed

- README: cropped the degradation screenshot.

## [0.12.0] — 2026-12-22

### Added

- New read-only command line action `paperize:check` (can this note be exported, where would the PDF go).

### Changed

- The plugin is built with obsidian-kit 0.161.1 and code-kit 0.131.1.

## [0.11.3] — 2026-12-17

### Fixed

- A theme whose page background is only set through var() (or rgb(var(--x))) now colors the PDF page margins in the Screen profile and no longer falls back to the built-in colors in the vector export.

## [0.11.2] — 2026-12-13

### Changed

- Paperize: the page margin is now a number field (12 to 50 mm), the default print size stays on one line on phones, and the notices about content that may be missing in the PDF use the same wording as the other exporters.

### Fixed

- The plain-style PDF draws an image at the width given in its wikilink, and embedded notes appear as separate blocks instead of running text.

## [0.11.1] — 2026-12-11

### Added

- The help row in the settings has a button to request a feature.

### Changed

- Strikethrough and underline now show in the plain-style PDF.
- Shared library update (obsidian-kit 0.149.0, code-kit 0.123.0).

### Fixed

- The plain style now also tells you when a note could not be fully drawn in time.
- Page margins of a chosen theme are filled with its page colour even when the theme defines that colour through another variable.
- An image whose path is written in a different Unicode form (for example by a Linux tool) is found for the plain-style PDF.
- On desktop, printing makes a second attempt when the print view is slow to start, before it falls back to the plain style.

## [0.11.0] — 2026-12-10

### Added

- Paperize now tells you when a note could not be fully drawn in time, so the PDF may be incomplete, and how many Mermaid diagrams are missing.

### Changed

- The notice about simplified elements no longer mentions callouts; it names formulas and diagrams.
- Smaller bundle.
- Shared library update (obsidian-kit 0.145.0, code-kit 0.120.0).

### Fixed

- Exporting to the attachment folder no longer leaves an empty folder behind after a cancelled or failed export.

## [0.10.0] — 2026-12-06

### Changed

- **Settings page:** the settings open as one overview with sections and a short value per row. The output destination is the row shared with the other exporters, the file name pattern has a live preview, and the print size and the font moved into the Appearance sub-page; Typography keeps the line height and the image width. No stored value changes.

## [0.9.0] — 2026-12-05

### Added

- **Theme source for the PDF:** a new setting **Theme** picks the look: *Standard* (as before), the active Obsidian theme, another installed theme, or a `.css` file from the new **Themes folder**. A note chooses its own with the property `pdf-theme` (or `theme`). A theme whose text would load something from outside only gives the values written literally in it, and a notice says so.
- **Print profile** *Print in color, saving ink* (white page, the theme's light colours prepared for paper).
- **Custom CSS** for the PDF printed on the desktop.
- At the command line, `paperize:status` and the answer of `paperize:export` name the theme.

### Changed

- **The setting “Look on desktop” is now “Print profile”** with *Like on screen*, *Print in color, saving ink* and *Print in black and white*. A saved *Paper* becomes *Print in black and white*, which gives the same PDF; the default stays that look.
- The command **Export active note as PDF (paper)** is now **… (black and white)**; its id is unchanged. At the command line, `profile=screen|color|mono`; `profile=paper` is still accepted and means `mono`.
- The print profile now also applies to a chosen theme in the PDF for iPhone, iPad and the plain style. With *Standard* that PDF is unchanged.
- Shared library update (obsidian-kit 0.132.0, code-kit 0.112.0).

## [0.8.0] — 2026-12-05

### Added

- **Commands at the Obsidian CLI** (Obsidian 1.12.2 or newer): `paperize:status` shows the settings an export uses, and `paperize:export` writes one note as a PDF to the output destination of the settings. `dry-run` names the target and whether a file is there, without writing or creating a folder; every real run needs the switch `overwrite`; `profile=paper|screen` picks the look on desktop. The destination “Share/open out of the vault” is not offered at the CLI, and the CLI never opens the PDF afterwards.

### Changed

- Shared library update (obsidian-kit 0.126.0, code-kit 0.105.0). An error answer at the command line always follows the answer contract (no change is claimed without a path).

## [0.7.0] — 2026-12-02

### Changed

- **Requires Obsidian 1.15.1 or newer** (before: 1.8.7). The settings tab is drawn by Obsidian itself; the collapsible fallback for older versions is gone.
- **Callouts in the plain-style PDF** (iPhone, iPad, fallback) are drawn as boxes with a tinted background, a side bar and the title, instead of plain text lines.
- **The question whether to replace an existing PDF now comes before anything is rendered**, and the progress notice appears only after you have answered it. Its text is now “Exporting…”.
- **Replacing an existing PDF is crash-safe:** the new file is written next to it first and then moved into place, instead of truncating the old one. Two exports running at once with `{version}` no longer overwrite each other.
- A byte-order mark in front of the opening frontmatter fence no longer counts as part of the block.
- Internal: the plugin's code now lives in the shared library (obsidian-kit 0.116.0, code-kit 0.97.0) and is vendored into `src/vendor/`.
- **Images in the desktop PDF are embedded by the shared kit module, and web and local images now behave the same as in Letterhead.** `https` images are fetched in the main process and embedded (15 seconds per image; one that cannot be loaded stays as it was), an image of unknown type is recognised from its bytes, now including WebP and SVG that arrive without a proper content type (before, those two were embedded with the generic type `application/octet-stream`). Nothing changes for normal PNG, JPEG or GIF images.
- **A Mermaid diagram inside a callout, a quote or an embed is marked as a graphic in the vector PDF** (the PDF for iPhone, iPad and as fallback) instead of its labels printed as one word without spaces, whenever such a diagram has been drawn. The ordinary case stays as before: the vector PDF shows the diagram source as a code block.

## [0.6.2] — 2026-11-12

### Fixed

- **The arrow after an external link now shows in the desktop PDF**, in both looks (Paper and As in Obsidian). Before, the PDF left a blank gap behind the link text: Obsidian draws the arrow as a background image with a relative address that does not exist in the print document, and the Paper look prints without backgrounds anyway. The arrow is now drawn as content after the link.

## [0.6.1] — 2026-11-09

### Fixed

- On iPhone and iPad (and in the plain-style fallback on desktop), a formula no longer comes out as stray glyphs such as `=2`. It is now marked as `[Formula: E = mc^2]` with its LaTeX source (cut after 120 characters), or as `[Formula]` when the source is not available, and it is counted in the notice after export, as the documentation always said. Obsidian 1.15 draws formulas with MathJax 4, which writes the glyphs as real text; the old check took that text for ordinary content.
- Corrected the documentation: the plain style shows a callout as plain text lines without its box, and a Mermaid diagram as its source code.

### Changed

- Internal: the PDF engine is now vendored from obsidian-kit 0.82.2 (the other library pins are unchanged).

## [0.6.0] — 2026-11-09

### Added

- On desktop, the PDF now follows your theme: callouts keep their box, Mermaid diagrams and formulas are drawn, and the fonts and colours of the theme carry over, with the fonts embedded. The text stays selectable. iPhone and iPad keep the plain vector PDF.
- Two looks for the desktop PDF: **Paper** (white page, dark text, thin lines, saves ink; the default) and **As in Obsidian** (the theme as it is). New setting **Look on desktop**, and two new commands, **Export active note as PDF (as in Obsidian)** and **… (paper)**.
- If the desktop path fails (no print engine, timeout, an empty page), Paperize exports in the plain style and says so in a notice. Cancelling an export does not trigger that fallback.
- On an Obsidian installation older than Chromium 131, page numbers and the footer are left out of the desktop PDF, with a notice once per session.

### Changed

- The settings **Font family**, **Font size** and **Line height** now apply on iPhone and iPad and to the plain style only (on desktop the font comes from the theme); their descriptions say so.
- Corrected the documentation: a Mermaid diagram appears as its source code in the plain style (it said the spot is marked).
- Internal: the plugin now builds on the shared library at obsidian-kit 0.66.1 and code-kit 0.34.0 (it was 0.60.2 and 0.27.1). Nothing changes for you: the PDF engine and the settings helpers are byte-identical to before. The only code change is how the "share/open" mode checks the exported file name; it now also refuses a name made of `.` or `..` with spaces around it, which Paperize never produces (names are cleaned first and end in `.pdf`).

## [0.5.1] — 2026-10-18

### Changed

- The README now describes installing from the Community Plugins directory, where Paperize is listed (it said "once listed"). Same in the German README.

## [0.5.0] — 2026-10-14

### Added

- Paperize asks before it replaces an existing PDF. This happens with a file name scheme that has no `{version}`, where the second export used to overwrite the first without a word. Choose *Replace*, or add `{version}` to keep every export.
- While a PDF is being created, a notice shows "Exporting PDF…" with a **Cancel** button. A second export started meanwhile is refused with a message instead of running in parallel.
- New setting **Open the PDF after export (default app)**, off by default (not shown in the share/open mode).

### Changed

- "Share/open out of the vault": files in the hidden `.paperize-export` folder that Paperize did not write are no longer deleted without asking. PDFs from earlier exports are still replaced silently; anything else asks first, and if you say no it stays and the export goes on.
- The custom output folder suggests existing folders as you type.
- The ribbon icon's tooltip is now the command name, "Export active note as PDF".
- The file name used when neither the scheme nor the note title gives one is "Document" in the English interface (it was always "Dokument").
- Test files are now type-checked in the gate.
- Internal: the plugin now builds on the shared library at obsidian-kit 0.60.2 and code-kit 0.27.1. The PDF engine and the settings helpers are unchanged; the file-name builder only gained an optional length limit that paperize does not use. Nothing changes for you. One visible detail: an embedded image whose data cannot be decoded is now skipped with a placeholder in the PDF instead of being turned into garbage bytes.

## [0.4.2] — 2026-10-03

### Changed

- The README explains the first install from the release zip, including the checksum check.

## [0.4.1] — 2026-09-27

### Added

- The GitHub release now also carries a ready-to-unpack `paperize.zip` (the plugin folder with `main.js`, `manifest.json` and `styles.css`) and a `checksums.sha256` file. For a manual install, download the zip and unpack it into `.obsidian/plugins/` instead of creating the folder and saving three files by hand.

### Fixed

- The placeholder text for an image that could not be decoded now follows the interface language instead of always showing the German default.

## [0.4.0] — 2026-09-26

### Added

- Help row at the top of the settings with links to the documentation and the issue tracker.

## [0.3.4] — 2026-09-25

### Changed

- **The `[Formula]` / `[Graphic]` placeholders now follow the interface language.** They are printed *inside the PDF* for elements the Core-14 engine cannot draw, and until now they were hard-coded in German in the vendored engine — an English user got `[Formel]` in their document. The pure engine cannot carry translations (it is Obsidian-free by design), so since `obsidian-kit@0.30.0` it takes them as an option and the plugin supplies them from its own catalogue. Found on a README screenshot, not by a test.

- **The title is no longer printed twice.** A note that starts with its own heading keeps that heading and gets **no** separate title line above it; a note without one still gets its filename as the printed title. Until now `Title on top` (on by default) added the derived title in both cases, so every note with a leading `# Heading` showed the same words twice on page one. **This changes how existing notes with a leading heading are exported** — one line less at the top. The running footer is unaffected: there the title is a page marker, not a repetition. Found by looking at the first README screenshot, not by a test: the assertion „a title is set" held, only the result was wrong.

### Fixed

- **Images inside list items and table cells no longer vanish from the PDF.** A picture in a bullet or numbered item is now printed as its own image block behind the item's text; in a table cell, which has no room for a picture, it shows as a visible `[Image: name]` text instead of disappearing (the export notice used to count them as "simplified" while the PDF silently lacked them). **Visible change:** notes with images in lists now get larger PDFs, and tables with images show `[Image: …]` where the cell used to be empty. From `obsidian-kit` 0.42.0 (`pdf/dom-to-ir`); the word comes from the plugin's own catalogue (`pdf.placeholder.image`), so it follows the interface language.

- **Images from the web (`![](https://…)`) are now embedded in the PDF instead of being replaced by `[Bild: …]`.** The export loaded them into a canvas straight from the remote host, which the browser refuses for images without CORS headers ("Tainted canvases may not be exported"); the image silently degraded to its placeholder. They are now fetched with Obsidian's `requestUrl` and rasterised from the received bytes. **Visible change:** notes with web images now show them in the PDF, and the export needs network access for those images (offline, the placeholder is printed as before).

- **A remote image on a host that never answers can no longer freeze the export.** Rendering waited for every embed and loading had no limit; now rendering is cut off after 10 s and each image load after 15 s, and the placeholder is printed for what did not arrive. Found while measuring the report "images are not rendered": embeds (`![[image.png]]`, also with size, subfolder or spaces in the name) and local Markdown images were already fine — measured, not assumed.

- **A filename template containing `{toString}` (or any other built-in JavaScript object member) wrote source code into the filename instead of leaving the placeholder alone.** Both READMEs promise that an unknown placeholder stays literal, and the template is a free text field in the settings — so the way into this was typing, not code. `{toString}` produced `function toString() { _native code_ }`, `{__proto__}` produced `_object Object_`; every name that exists on `Object.prototype` was affected (measured: at least twelve, among them `{constructor}`, `{valueOf}`, `{hasOwnProperty}`, `{isPrototypeOf}`, `{toLocaleString}`, `{propertyIsEnumerable}` and the four `__define*__`/`__lookup*__` accessors). They now all stay literal, exactly like any other unknown placeholder. Fixed upstream in `obsidian-kit` 0.27.0 (`pure/filename-template.ts`, which checks `Object.hasOwn` instead of relying on `undefined`) and vendored here.

### Changed

- **The “custom folder” setting now tolerates typed slash noise.** It is a free text field, and its value used to reach the vault only with leading and trailing slashes removed. Backslashes are now turned into `/` and repeated inner slashes are collapsed, so `Export//PDF` and `Export\PDF` both become `Export/PDF` — the shape Obsidian's vault adapter expects. From `obsidian-kit` 0.27.0 (`pure/vault-path.ts`).

## [0.3.3] — 2026-08-14

### Added

- **Plugin settings now appear in Obsidian's settings search** (Obsidian 1.13.0 and later). The tab implements the declarative `getSettingDefinitions()` API, which the host also uses to render the settings natively. `display()` remains as the imperative fallback for Obsidian below 1.13 and draws the *same* definitions, so `minAppVersion` stays at 1.8.7 — no user is left behind. One deliberate difference between the paths: the collapsible sections exist only in the fallback, because the native renderer has no notion of collapsing. From 1.13 on, the settings search replaces collapsing as the remedy for a long list.

## [0.3.2] — 2026-08-14

### Fixed

- **A code block vanished from the PDF when its fence hugged the preceding line of text.** A fenced code block may interrupt a paragraph in CommonMark/Obsidian; without a blank line above it, the internal placeholder ended up inside that paragraph as a soft break. Only a lone placeholder is resolved back into code, so the block silently fell out of the PDF and the raw placeholder text (`PAPERIZECODE0`) was printed as body text instead. Fixed upstream in `obsidian-kit` 0.26.1 and re-vendored here (0.22.0 → 0.26.1; apart from this correction the vendored kit sources are unchanged).

## [0.3.1] — 2026-08-04

### Fixed

- **Formulas no longer disappear from the PDF.** Block and inline math (`$$…$$`, `$…$`) left no trace at all: MathJax renders to SVG without any text node, so the converter dropped it *and* the counter stayed at zero — meaning the summary notice kept quiet too. The PDF gave no hint that anything was missing. Math now shows as `[Formel]` and is counted. The same gap affected Mermaid diagrams and any other SVG-rendered element.
- **Task lists keep their state.** `- [ ]` and `- [x]` rendered as visually identical bullets; "done" was indistinguishable from "open". They now carry `[ ]` / `[x]`.
- **A heading is no longer stranded above an image.** The orphan guard measured *text lines* of the following block — meaningless for an image, which never splits. The heading fit next to two notional lines, then the whole image moved to the next page and left it behind above a third of a blank page.

Found during the device acceptance run of 0.3.0 (2026-08-04) and fixed upstream in `obsidian-kit` 0.22.0; vendored here.

### Changed

- `tools/sync-kit.sh` stamps every vendored file with its kit version instead of only `i18n.ts` — a plain `cp` had been dropping the "do not hand-edit" marker from `pdf/*.ts`. It now also carries `settings.ts` and rewrites `VENDOR.json`, so re-vendoring is one command.
- `pdf/layout.ts` and `pdf/options.ts` are no longer pinned behind the rest of the vendor (they hung back at kit 0.14.0); the whole `pdf/` tree tracks one kit version.
- `check:pure` is a script (`scripts/check-pure.mjs`) rather than a grep one-liner. The old pattern only matched single quotes — the project's own style — and was therefore blind to the double-quoted imports the vendored kit actually uses.

## [0.3.0] — 2026-07-16

### Added

- **Filename scheme** — the exported PDF no longer has to be named after the note. The scheme accepts `{title}` `{date}` `{time}` `{folder}` and `{version}`; the default `{title}` keeps the previous behaviour unchanged. An unknown placeholder is left as-is so a typo shows up in the filename instead of silently disappearing, and an empty scheme falls back to `{title}`.
- **`{version}` prevents overwriting.** Without it, exporting a note twice replaces the previous PDF (unchanged behaviour). With it, each export counts up to the next free name (`Report v1.pdf`, `Report v2.pdf`, …). It has no effect in the *attachment folder* mode, where Obsidian resolves collisions itself.
- **Line height** and **maximum image width** are now adjustable. Both settings already existed and were already honoured by the PDF engine, but had no control in the Settings tab — they could only be changed by editing `data.json` by hand.

### Changed

- **The Settings tab is now grouped into five collapsible sections** (Output, Page, Typography, Content, Pagination) instead of seventeen settings in one flat list. **Output** starts expanded; the others remember whether you left them open. If you ever went looking for where the PDF is saved and did not find it: it was always there, just buried — it is now the first thing the tab shows.
- **Font size, margins and heading orphan control are sliders.** As text fields, a value outside the allowed range was silently discarded: nothing was saved, nothing was said, and the field kept showing the value you typed while the old one stayed in effect. The sliders make an invalid value impossible and show the limits up front.
- The custom output folder only appears when the output destination is actually *custom folder* — so it no longer needs a line of text explaining when it applies.

### Fixed

- Settings are merged with the shared kit's `mergeSettings` instead of a flat `Object.assign`. With the new section states, a flat merge would have shared a reference with the defaults, and collapsing a section for the first time would have mutated them.
- Both READMEs listed the default font size as 11 pt; it has always been 10.5 pt.

## [0.2.0] — 2026-07-11

### Added

- **Bilingual UI (English / German):** commands, settings, and notices now follow the Obsidian display language automatically — no separate setting. Built on the shared kit i18n module, vendored under `src/vendor/kit/i18n.ts` with the plugin's string tables in `src/i18n/strings.ts`.

### Changed

- **Minimum Obsidian version raised to 1.8.7** — required by the native `getLanguage()` API used to detect the display language (matching the other plugins in the family).
- Reworded the tagline and plugin description (dropped the "no letterhead, no branding" phrasing) in both READMEs and `manifest.json`.

## [0.1.1] — 2026-07-11

### Fixed

- Image rasterization now uses `activeDocument` instead of `document`, so canvas creation works correctly in Obsidian popout windows.

### Changed

- Internal type-safety and hygiene cleanup addressing the Obsidian community plugin review: removed the unused `builtin-modules` dev dependency, replaced `any` casts on runtime-only APIs (`fileManager.getAvailablePathForAttachment`, `navigator.share`, `app.openWithDefaultApp`) with precise local interfaces, and dropped redundant type assertions. No behavior change.

## [0.1.0] — 2026-07-11

Initial release.

### Added

- **Clean Markdown → PDF export**: one command (`Aktive Notiz als PDF exportieren`, also bound to a ribbon icon) turns the active note into a real, text-selectable vector PDF — no letterhead, no branding, just the note content.
- **Standard markdown scope**: headings, paragraphs, bold/italic/inline code, nested ordered/unordered lists, blockquotes, horizontal rules, links, images (re-encoded as JPEG), fenced code blocks, and simple tables.
- **Graceful degradation**: elements outside the Standard scope (callouts, math, embeds, …) are simplified rather than dropped silently — a single summary Notice reports how many elements were simplified. Paperize always produces a PDF.
- **Four output modes**: next to the note (default), the Obsidian attachment folder, a custom folder, or share/open out of the vault (mobile share sheet / system default app).
- **Settings**: font family (Sans/Serif/Mono — Adobe Core-14 standard fonts only, no embedding), base font size, page size (A4/Letter), margins, frontmatter stripping, title display, page numbers, running header/footer, and output mode.
- **Cross-platform**: produces real vector PDF bytes identically on desktop and iPhone/iPad (`isDesktopOnly: false`).
- **Dependency-free at runtime**: no external PDF library, no network calls, no telemetry — the PDF engine is a small, pure, vendored writer (`src/vendor/kit/pdf/`, from `obsidian-kit@0.8.0`).
