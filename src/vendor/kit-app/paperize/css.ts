// vendored from obsidian-kit@0.136.0, src/apps/paperize/css.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
// Paperize — das CSS des Plugins, zusammengesetzt aus den Kit-Konstanten (Welle 40, Umzugs-Pilot). Das Kit injiziert kein CSS: das Plugin kopiert diese Konstante in seine `styles.css` mit Kopf; der Verdrahtungstest des Plugins
// vergleicht `styles.css` gegen diese Konstante, so driftet die Kopie nicht still). Nur Theme-Variablen (UI-STANDARD §3).
import { COLLAPSIBLE_CSS } from "../../kit-obsidian/collapsible";
import { PRINT_TO_PDF_CSS } from "../../kit-obsidian/print-to-pdf";
import { RENDER_NOTE_CSS } from "../../kit-obsidian/render-note";
import { NOTE_PDF_CSS } from "../../kit-obsidian/note-pdf-export";
import { SETTING_STATUS_CSS } from "../../kit-obsidian/setting-status";
import { SETTINGS_OVERVIEW_CSS } from "../../kit-obsidian/settings-overview";
import { THEME_SETTINGS_CSS } from "../../kit-obsidian/theme-settings";
import { STATUS_INDICATOR_CSS } from "../../kit-obsidian/status-indicator";
import { SETTING_BODY_HOST_CSS } from "../../kit-obsidian/setting-body-host";

export const PAPERIZE_CSS: string = [
  "/* Einklappbare Settings-Sektionen (Kit: COLLAPSIBLE_CSS). */",
  COLLAPSIBLE_CSS.trim(),
  "/* Unsichtbarer Host für den Desktop-Druckweg (Kit: PRINT_TO_PDF_CSS). Kein Selektor „webview“ (Store-Lint). */",
  PRINT_TO_PDF_CSS.trim(),
  "/* Unsichtbarer Render-Host im Sichtbereich (Kit: RENDER_NOTE_CSS). */",
  RENDER_NOTE_CSS.trim(),
  "/* Probe-Element für die Seitenfarben (Kit: NOTE_PDF_CSS). */",
  NOTE_PDF_CSS.trim(),
  "/* Blockzeile in den Einstellungen: Innenabstand und Trennlinie in der Kartengruppe (Kit: SETTING_BODY_HOST_CSS). */",
  SETTING_BODY_HOST_CSS.trim(),
  "/* Einstellungszeilen der Theme-Quelle (Kit: THEME_SETTINGS_CSS, STATUS_INDICATOR_CSS). */",
  THEME_SETTINGS_CSS.trim(),
  STATUS_INDICATOR_CSS.trim(),
  "/* Einstellungsseite aus Bereichen: Warnzeile unter der Schwelle (Kit: SETTINGS_OVERVIEW_CSS) und Vorschau des Dateinamen-Schemas (Kit: SETTING_STATUS_CSS). */",
  SETTINGS_OVERVIEW_CSS.trim(),
  SETTING_STATUS_CSS.trim(),
].join("\n") + "\n";
