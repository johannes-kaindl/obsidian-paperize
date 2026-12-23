---
plugin: paperize
bereich: how-to
summary: "Each entry starts with what you see — the wording is the plugin's own English text — then the cause and what to do."
---

# Troubleshooting

Each entry starts with what you see — the wording is the plugin's own English text — then the cause and what to do. If yours is not here, see [Getting help](#getting-help).

## No active Markdown note

> No active Markdown note.

**Cause:** the command ran while no Markdown note had focus — a PDF, an image, a canvas or an empty pane is in front.

**Fix:** click into the note you want to export, then run **Export active note as PDF** again.

## Nothing to export

> Nothing to export.

**Cause:** the note has no content besides its frontmatter.

**Fix:** add some text to the note and export again.

## PDF export failed

> PDF export failed (see console).

**Cause:** something unexpected went wrong while building the PDF.

**Fix:** open the developer console (Ctrl+Shift+I, or Cmd+Option+I on macOS), repeat the export and look at the error. Then [open an issue](#getting-help) with that text and, if you can, the note or a reduced version of it.

## Something in the PDF is replaced by [Formula] or [Graphic]

> PDF created. 2 element(s) were simplified (e.g. formulas, diagrams).

**Cause:** on iPhone and iPad, and when the desktop print path is not available, Paperize writes the PDF itself, as text. What Obsidian draws as a picture — formulas — cannot be carried over, so the PDF shows **[Formula]** or **[Graphic]** at that spot instead of dropping it silently. A Mermaid diagram appears as its source code (one drawn inside an embedded note becomes [Graphic]). Callouts are drawn as boxes with their title, embedded notes appear as their own blocks. The notice counts the placeholders, not Mermaid diagrams that stay as source code. On desktop the normal path prints what Obsidian draws, so this only happens after the notice *Exported in the plain style*.

**Fix:** there is none inside Paperize; this is the deliberate scope. If the element matters, export it as an image yourself and put the image in the note.

## The new PDF replaced the old one

**Cause:** the **Filename scheme** is `{title}` (the default), so every export of the same note writes the same file name.

**Fix:** under **Settings → Community plugins → Paperize → Storage** use a scheme with `{version}`, for example `{title} v{version}`, or with `{date}`. `{version}` has no effect in the *Obsidian attachment folder* mode, where Obsidian resolves name collisions itself.

## My font or a non-Latin character looks wrong

**Cause:** Paperize uses only the standard PDF fonts (Helvetica, Times, Courier). That keeps the PDFs small and identical in every viewer, but it means no custom fonts and no scripts beyond the Latin range. Emoji, CJK and other characters outside Windows-1252 are left out without a placeholder or a notice; a few arrows and comparison signs are written as `->`, `>=` and the like.

**Fix:** pick a different **Font family** (Sans, Serif or Mono) under **Appearance**. For custom fonts or full Unicode Paperize is not the right tool.

## Getting help

Still stuck? [Open an issue](https://github.com/johannes-kaindl/obsidian-paperize/issues) with your Obsidian version, the plugin version (Settings → Community plugins) and what you expected to happen.

## "Exported in the plain style: the desktop print path was not available"

**Cause:** on desktop, Paperize prints with Obsidian's browser engine. Something stopped that (the print engine did not answer in time, produced an empty page, or is not available), so Paperize wrote the plain vector PDF instead. The export is complete, it just does not carry the theme.

**Fix:** run the export again. If it keeps happening, note which theme you use, since a theme with unusual page styles can produce an empty print, and open an issue.

## Page numbers or the footer are missing on desktop

**Cause:** they need Obsidian on Chromium 131 or newer. On an older installation Paperize leaves them out and shows *Page numbers and footers need a newer Obsidian installation* once per session.

**Fix:** update Obsidian (the installer, not only the app's automatic update, brings the browser engine).
