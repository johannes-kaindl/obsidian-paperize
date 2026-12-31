// vendored from obsidian-kit@0.174.0, src/apps/paperize/strings.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
// Paperize — UI-Texte (EN kanonisch, DE Übersetzung; Kit-Konvention `…_STRINGS_EN/DE`). Aus obsidian-paperize@0.6.2 `src/i18n/strings.ts` gehoben (Welle 40, Umzugs-Pilot).
// Schlüssel-Namensräume: cmd.* · notice.* · confirm.* · file.* · pdf.placeholder.* · settings.*. EN und DE MÜSSEN dieselben Schlüssel tragen (Test `tests/apps/paperize/strings.test.ts`).
// Entfallen gegenüber dem Träger, mit Grund: die vier `settings.help.*` (die Hilfe-Zeile nimmt die Kit-Texte, `helpSettingDefinitionFor`), `notice.exporting` und `notice.exportCancel` (der Fortschritts-Hinweis des Kits trägt
// seine Texte, `EXPORT_PROGRESS_STRINGS_EN/DE`).
export const PAPERIZE_STRINGS_EN: Record<string, string> = {
  // commands / ribbon
  "cmd.export": "Export active note as PDF",
  "cmd.exportScreen": "Export active note as PDF (as in Obsidian)",
  "cmd.exportPaper": "Export active note as PDF (black and white)",
  "notice.oldShell": "Page numbers and footers need a newer Obsidian installation.",
  "theme.builtin": "Standard (as Obsidian shows it)",
  "settings.theme.desc": "The look of the PDF. A note can override it with the property {keys}. Standard prints what Obsidian shows. Another theme or theme file replaces the style sheet of the active theme for the PDF.",
  "settings.theme.descMobile": "The look of the PDF. A note can override it with the property {keys}. A chosen theme gives its colors to the PDF, the fonts stay the standard PDF fonts. Only the active Obsidian theme is read completely; other themes and theme files give only the values written literally in them.",
  "settings.print.desc": "How colors are prepared for paper. Black and white is the former “paper” look; pictures and diagrams keep their colors. Without a desktop print (iPhone, iPad, plain style) it applies to a chosen theme only.",
  "settings.css.desc": "It applies to the PDF printed on the desktop only.",
  "notice.themeSkipped": "Theme “{0}” would load files from outside, so only the values written literally in it were used.",
  "settings.vectorOnly.hint": "Applies on iPhone and iPad and to the plain style.",

  // notices
  "notice.noActiveNote": "No active Markdown note.",
  "notice.exportFailed": "PDF export failed (see console).",
  "notice.nothingToExport": "Nothing to export.",
  "notice.simplified": "PDF created. {0} element(s) were simplified (e.g. formulas, diagrams).",
  "notice.missingImages": "PDF created. {0} image(s) could not be loaded and show as broken images.",
  "notice.droppedChars": "PDF created. {0} character(s) are missing: the standard font does not have them.",
  "notice.saved": "PDF saved: {0}",
  "notice.exportCancelled": "PDF export cancelled.",
  "notice.exportBusy": "A PDF export is already running.",
  "notice.desktopFallback": "Exported in the plain style: the desktop print path was not available.",
  "confirm.overwrite.title": "Replace existing PDF?",
  "confirm.overwrite.message": "{0} already exists and will be replaced. Add {version} to the file name scheme to keep every export.",
  "confirm.overwrite.confirm": "Replace",
  "confirm.cancel": "Cancel",
  // Dateiname, wenn weder Schema noch Titel einen ergeben (steht im Dateinamen, folgt der Oberflaechensprache).
  "file.fallbackName": "Document",
  // Platzhalter fuer Elemente, die die Core-14-Engine nicht zeichnen kann. Sie stehen IM PDF,
  // nicht in der Oberflaeche — und waren bis Kit 0.30.0 dort deutsch festgeschrieben, auch fuer
  // englische Nutzer (gefunden 2026-09-02 auf einem README-Screenshot).
  "pdf.placeholder.math": "[Formula]",
  "pdf.placeholder.mathSource": "[Formula: {0}]",
  "pdf.placeholder.graphic": "[Graphic]",
  "pdf.placeholder.image": "Image",
  "pdf.placeholder.imageFailed": "[Image could not be embedded]",


  // settings — sections
  "settings.section.page": "Page",
  "settings.section.type": "Typography",
  "settings.section.content": "Content",
  "settings.section.pagination": "Pagination",

  // settings — Bereiche: Seite, Typografie, Inhalt, Umbruch sind die Fachbereiche des PDF (Ablage und Darstellung kommen aus dem Kit)
  "settings.area.page.desc": "Paper size and margins",
  "settings.area.type.desc": "Line height and images",
  "settings.area.content.desc": "Title, properties, page numbers and footer",
  "settings.area.pagination.desc": "Where pages break, and what stays together",
  "settings.output.desc": "Where the exported PDF is written. \"Share\" hands it to the share dialog of the system and saves nothing in the vault.",
  "settings.fontSize.desc": "Base font size of the PDF. Without a value of your own the standard size of the PDF applies.",
  "settings.fontSize.standard": "{size}\u00a0pt\u00a0(standard)",
  "settings.fontSize.reset": "Use the standard size",

  // settings — filename scheme
  "settings.filename.desc": "Placeholders: {title} {date} {time} {folder} {version}. Empty = {title} (the note's name). {version} counts up (1, 2, 3 …) instead of overwriting an existing PDF — it has no effect with the attachment folder as destination, where Obsidian resolves collisions itself.",

  // settings
  "settings.font.name": "Font family",
  "settings.font.desc": "Body typeface (standard fonts only).",
  "settings.lineHeight.name": "Line height",
  "settings.lineHeight.desc": "Multiple of the font size. 1.45 = comfortable reading.",
  "settings.imageWidth.name": "Maximum image width (%)",
  "settings.imageWidth.desc": "Share of the text width an image may occupy at most.",
  "settings.pageSize.name": "Page size",
  "settings.margins.name": "Margins (mm)",
  "settings.margins.desc": "From 12 to 50 mm.",
  "settings.frontmatter.name": "Show frontmatter as a metadata block",
  "settings.frontmatter.desc": "Frontmatter appears as a subtle metadata list at the top (instead of a raw YAML block). Off = omit entirely.",
  "settings.title.name": "Title on top",
  "settings.title.desc": "Print a title (the note's name) at the top. Skipped when the note already starts with its own heading — otherwise the same words would appear twice on page one.",
  "settings.pageNumbers.name": "Page numbers",
  "settings.footer.name": "Running footer (title/date)",
  "settings.openAfter.name": "Open the PDF after export (default app)",
  "settings.pagebreak.name": "Page-break marker",
  "settings.pagebreak.desc": "A paragraph matching exactly this text forces a page break. Empty = feature off.",
  "settings.keepTables.name": "Keep tables together",
  "settings.keepTables.desc": "A table that fits on one page is not broken across a page boundary.",
  "settings.repeatHeader.name": "Repeat table header",
  "settings.repeatHeader.desc": "For a table spanning multiple pages, repeat the header row on every following page.",
  "settings.keepImages.name": "Keep images together",
  "settings.keepImages.desc": "An image is not cut across a page boundary.",
  "settings.keepCode.name": "Keep code blocks together",
  "settings.keepCode.desc": "A code block that fits on one page is not broken across a page boundary.",
  "settings.orphan.name": "Heading orphan control (lines)",
  "settings.orphan.desc": "Minimum number of following lines that must stay with a heading on the same page. 0 = off.",
};

export const PAPERIZE_STRINGS_DE: Record<string, string> = {
  // commands / ribbon
  "cmd.export": "Aktive Notiz als PDF exportieren",
  "cmd.exportScreen": "Aktive Notiz als PDF exportieren (wie in Obsidian)",
  "cmd.exportPaper": "Aktive Notiz als PDF exportieren (Schwarz-Weiß)",
  "notice.oldShell": "Seitenzahlen und Fußzeile brauchen eine neuere Obsidian-Installation.",
  "theme.builtin": "Standard (wie Obsidian es zeigt)",
  "settings.theme.desc": "Das Aussehen des PDF. Eine Notiz kann es mit der Eigenschaft {keys} überschreiben. Standard druckt, was Obsidian zeigt. Ein anderes Theme oder eine Theme-Datei ersetzt für das PDF das Stilblatt des aktiven Themes.",
  "settings.theme.descMobile": "Das Aussehen des PDF. Eine Notiz kann es mit der Eigenschaft {keys} überschreiben. Ein gewähltes Theme gibt dem PDF seine Farben, die Schriften bleiben die Standardschriften des PDF. Vollständig gelesen wird nur das aktive Obsidian-Theme; andere Themes und Theme-Dateien liefern nur die Werte, die wörtlich darin stehen.",
  "settings.print.desc": "Wie die Farben für Papier aufbereitet werden. Schwarz-Weiß ist das frühere Aussehen „Papier“; Bilder und Zeichnungen behalten ihre Farben. Ohne Desktop-Druck (iPhone, iPad, einfacher Stil) gilt es nur für ein gewähltes Theme.",
  "settings.css.desc": "Es gilt nur für das am Desktop gedruckte PDF.",
  "notice.themeSkipped": "Theme „{0}“ würde Dateien von außen laden, deshalb galten nur die wörtlich darin stehenden Werte.",
  "settings.vectorOnly.hint": "Gilt am iPhone und iPad sowie im einfachen Stil.",

  // notices
  "notice.noActiveNote": "Keine aktive Markdown-Notiz.",
  "notice.exportFailed": "PDF-Export fehlgeschlagen (siehe Konsole).",
  "notice.nothingToExport": "Nichts zu exportieren.",
  "notice.simplified": "PDF erstellt. {0} Element(e) wurden vereinfacht dargestellt (z. B. Formeln, Diagramme).",
  "notice.missingImages": "PDF erstellt. {0} Bild(er) ließen sich nicht laden und stehen als kaputtes Bild darin.",
  "notice.droppedChars": "PDF erstellt. {0} Zeichen fehlen: Die Standardschrift hat sie nicht.",
  "notice.saved": "PDF gespeichert: {0}",
  "notice.exportCancelled": "PDF-Export abgebrochen.",
  "notice.exportBusy": "Ein PDF-Export läuft bereits.",
  "notice.desktopFallback": "Im einfachen Stil exportiert: Der Desktop-Druckweg war nicht verfügbar.",
  "confirm.overwrite.title": "Vorhandene PDF ersetzen?",
  "confirm.overwrite.message": "{0} existiert bereits und wird ersetzt. Mit {version} im Dateinamen-Schema bleibt jeder Export erhalten.",
  "confirm.overwrite.confirm": "Ersetzen",
  "confirm.cancel": "Abbrechen",
  "file.fallbackName": "Dokument",
  "pdf.placeholder.math": "[Formel]",
  "pdf.placeholder.mathSource": "[Formel: {0}]",
  "pdf.placeholder.graphic": "[Grafik]",
  "pdf.placeholder.image": "Bild",
  "pdf.placeholder.imageFailed": "[Bild konnte nicht eingebettet werden]",


  // settings — sections
  "settings.section.page": "Seite",
  "settings.section.type": "Typografie",
  "settings.section.content": "Inhalt",
  "settings.section.pagination": "Umbruch",

  // settings — Bereiche: Seite, Typografie, Inhalt, Umbruch sind die Fachbereiche des PDF (Ablage und Darstellung kommen aus dem Kit)
  "settings.area.page.desc": "Papierformat und Ränder",
  "settings.area.type.desc": "Zeilenabstand und Bilder",
  "settings.area.content.desc": "Titel, Eigenschaften, Seitenzahlen und Fußzeile",
  "settings.area.pagination.desc": "Wo Seiten umbrechen und was zusammenbleibt",
  "settings.output.desc": "Wohin die exportierte PDF geschrieben wird. „Teilen“ gibt sie an den Teilen-Dialog des Systems und speichert nichts im Vault.",
  "settings.fontSize.desc": "Grundschriftgröße im PDF. Ohne eigenen Wert gilt die Standardgröße des PDF.",
  "settings.fontSize.standard": "{size}\u00a0pt\u00a0(Standard)",
  "settings.fontSize.reset": "Standardgröße verwenden",

  // settings — filename scheme
  "settings.filename.desc": "Platzhalter: {title} {date} {time} {folder} {version}. Leer = {title} (Name der Notiz). {version} zählt hoch (1, 2, 3 …), statt eine vorhandene PDF zu überschreiben — beim Ziel Anhang-Ordner wirkungslos, dort löst Obsidian Kollisionen selbst auf.",

  // settings
  "settings.font.name": "Schriftfamilie",
  "settings.font.desc": "Basis-Font (nur Standardschriften).",
  "settings.lineHeight.name": "Zeilenabstand",
  "settings.lineHeight.desc": "Vielfaches der Schriftgröße. 1,45 = komfortabel lesbar.",
  "settings.imageWidth.name": "Maximale Bildbreite (%)",
  "settings.imageWidth.desc": "Anteil der Textbreite, den ein Bild höchstens einnehmen darf.",
  "settings.pageSize.name": "Seitenmaß",
  "settings.margins.name": "Ränder (mm)",
  "settings.margins.desc": "Von 12 bis 50 mm.",
  "settings.frontmatter.name": "Frontmatter als Metadaten-Block zeigen",
  "settings.frontmatter.desc": "Frontmatter erscheint als dezente Metadaten-Liste oben (statt als roher YAML-Block). Aus = ganz weglassen.",
  "settings.title.name": "Titel oben",
  "settings.title.desc": "Druckt oben einen Titel (den Namen der Notiz). Entfällt, wenn die Notiz schon mit einer eigenen Überschrift beginnt — sonst stünde dasselbe zweimal auf Seite eins.",
  "settings.pageNumbers.name": "Seitenzahlen",
  "settings.footer.name": "Laufende Fußzeile (Titel/Datum)",
  "settings.openAfter.name": "PDF nach dem Export öffnen (Standard-App)",
  "settings.pagebreak.name": "Seitenumbruch-Marker",
  "settings.pagebreak.desc": "Ein Absatz, der genau diesem Text entspricht, erzwingt einen Seitenumbruch. Leer = Funktion aus.",
  "settings.keepTables.name": "Tabellen zusammenhalten",
  "settings.keepTables.desc": "Eine Tabelle, die auf eine Seite passt, wird nicht mittendrin umbrochen.",
  "settings.repeatHeader.name": "Tabellenkopf wiederholen",
  "settings.repeatHeader.desc": "Bei einer Tabelle, die über mehrere Seiten läuft, wird die Kopfzeile auf jeder Folgeseite wiederholt.",
  "settings.keepImages.name": "Bilder zusammenhalten",
  "settings.keepImages.desc": "Ein Bild wird nicht über eine Seitengrenze hinweg abgeschnitten.",
  "settings.keepCode.name": "Codeblöcke zusammenhalten",
  "settings.keepCode.desc": "Ein Codeblock, der auf eine Seite passt, wird nicht mittendrin umbrochen.",
  "settings.orphan.name": "Überschriften-Waisenschutz (Zeilen)",
  "settings.orphan.desc": "Mindestanzahl Folgezeilen, die mit einer Überschrift auf derselben Seite bleiben müssen. 0 = aus.",
};
