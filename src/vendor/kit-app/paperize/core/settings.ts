// vendored from obsidian-kit@0.164.0, src/apps/paperize/core/settings.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
// Paperize — Einstellungen, reiner Teil (Welle 40, Umzugs-Pilot; gehoben aus obsidian-paperize@0.6.2 `src/obsidian/settings.ts`: Typ, Vorgaben, Sektionen).
// Die Einstellungen, die der Export liest, trägt `NotePdfSettings` (Kit-Modul `note-export-core`); hier kommen das Ausgabeziel, das Dateischema und die Druckgröße dazu.
import { DEFAULT_FILENAME_TEMPLATE, normalizeDesktopProfile, type DesktopProfile, type NotePdfSettings } from "../../../kit/pdf/note-export-core";
import { DEFAULT_OPTIONS } from "../../../kit/pdf/options";
import type { OutputDestination } from "../../../kit/output-target";
import { mergeSettings } from "../../../kit/settings";
import { isPlainObject } from "../../../kit/settings_schema";

/** Das gespeicherte Ausgabeziel: die Werte des Kits (`OutputDestination`) und der Name aus der Zeit vor der Angleichung (`nextToNote` heißt jetzt `besideNote`). Gelesen wird immer über `readOutputTarget`. */
export type OutputMode = OutputDestination | "nextToNote";

/** Die Größe, mit der die Engine ohne eigenen Wert setzt. Ein PDF-Theme trägt keine Größe (nur Farben), also ist sie der „Wert des Themes“ der Druckgröße. */
export const DEFAULT_PRINT_SIZE_PT: number = DEFAULT_OPTIONS.fonts.baseSizePt;

export interface PaperizeSettings extends Omit<NotePdfSettings, "baseSizePt"> {
  /** Eigene Grundschriftgröße in pt; `null` = die Größe der Engine (`DEFAULT_PRINT_SIZE_PT`). Eine Installation, die den Schlüssel nie hatte, bekommt beim Laden 10,5 als eigenen Wert (`readPaperizeSettings`); `null` gibt es nur für Neuinstallationen. Der Export liest sie über `exportSettings`. */
  baseSizePt: number | null;
  /** Druckprofil (Runde C); löst `desktopProfile` ab, `paper` wurde `mono`. */
  printProfile: DesktopProfile;
  /** Schlüssel des Themes; `""` ist der eingebaute Weg. */
  theme: string;
  /** Eigener Themen-Ordner; der gemeinsame Wert des Settings Assistant geht vor. */
  themesFolder: string;
  /** Eigenes CSS des Desktop-PDF. */
  customCss: string;
  /** Das eigene Ausgabeziel; ein gemeinsamer Wert des Settings Assistant geht vor (`readOutputTarget`). */
  outputMode: OutputMode;
  customFolder: string;
  /** Gespeicherte PDF danach mit der Standard-App öffnen (nicht im Modus share). */
  openAfter: boolean;
  /** Dateiname-Schema, Platzhalter siehe `note-export-core` (`{title} {date} {time} {folder} {version}`). */
  filenameTemplate: string;
  /** Aufbau der Einstellungsseite (Kit `settings-overview`); ein gemeinsamer Wert des Settings Assistant geht vor. */
  settingsLayout: string;
}

export const DEFAULT_SETTINGS: PaperizeSettings = {
  printProfile: "mono",
  theme: "",
  themesFolder: "",
  customCss: "",
  fontChoice: "sans",
  baseSizePt: null,
  lineHeight: 1.45,
  pageSize: "A4",
  marginMm: 20,
  showFrontmatter: true,
  showTitle: true,
  pageNumbers: true,
  runningHeaderFooter: false,
  imageMaxWidthPct: 100,
  outputMode: "besideNote",
  customFolder: "",
  openAfter: false,
  filenameTemplate: DEFAULT_FILENAME_TEMPLATE,
  pageBreakMarker: "\\pagebreak",
  keepTablesTogether: true,
  repeatTableHeader: true,
  keepImagesTogether: true,
  keepCodeTogether: true,
  headingKeepWithLines: 2,
  settingsLayout: "jump",
};

// Bewusst `mergeSettings` statt `validateSettings`: unbekannte Schlüssel (aus einer neueren Version, per Sync) bleiben erhalten, und die Migrationen lesen die Altschlüssel.
/** Die gespeicherten Daten als Einstellungen. `mergeSettings` statt Spread: `{ ...DEFAULT_SETTINGS }` teilte verschachtelte Werte mit den Vorgaben.
 *  Das frühere `uiCollapsed` (Auf-/Zu-Zustand der einklappbaren Sektionen, die es seit der deklarativen Seite nicht mehr gibt) wird beim Laden verworfen und fehlt nach dem nächsten Speichern.
 *  Das frühere `desktopProfile` (bis 0.7.x) wird zum Druckprofil (`paper` → `mono`, dasselbe PDF) und verschwindet beim nächsten Speichern.
 *  Die Druckgröße: Gab es gespeicherte Daten, aber ohne den Schlüssel, galt bisher die Vorgabe 10,5; sie wird jetzt der eigene Wert (`null` hieße „Größe der Engine“, derselbe Wert, aber ohne Zurücksetzen-Anzeige). */
export function readPaperizeSettings(stored: unknown): PaperizeSettings {
  const out = mergeSettings(DEFAULT_SETTINGS, stored) as PaperizeSettings & { desktopProfile?: unknown };
  const raw = (isPlainObject(stored) ? stored : {}) as { printProfile?: unknown; desktopProfile?: unknown };
  out.printProfile = normalizeDesktopProfile(raw.printProfile ?? raw.desktopProfile);
  delete out.desktopProfile;
  delete (out as { uiCollapsed?: unknown }).uiCollapsed;
  if (isPlainObject(stored) && !Object.prototype.hasOwnProperty.call(stored, "baseSizePt")) out.baseSizePt = DEFAULT_PRINT_SIZE_PT;
  return out;
}
