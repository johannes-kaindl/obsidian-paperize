// vendored from obsidian-kit@0.132.0, src/apps/paperize/core/settings.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
// Paperize — Einstellungen, reiner Teil (Welle 40, Umzugs-Pilot; gehoben aus obsidian-paperize@0.6.2 `src/obsidian/settings.ts`: Typ, Vorgaben, Sektionen).
// Die Einstellungen, die der Export liest, trägt `NotePdfSettings` (Kit-Modul `note-export-core`); hier kommen das Ausgabeziel, das Dateischema und der Auf-/Zu-Zustand der Sektionen dazu.
import { DEFAULT_FILENAME_TEMPLATE, normalizeDesktopProfile, type DesktopProfile, type NotePdfSettings } from "../../../kit/pdf/note-export-core";
import { mergeSettings } from "../../../kit/settings";

export type OutputMode = "nextToNote" | "attachmentFolder" | "customFolder" | "share";

export interface PaperizeSettings extends NotePdfSettings {
  /** Druckprofil (Runde C); löst `desktopProfile` ab, `paper` wurde `mono`. */
  printProfile: DesktopProfile;
  /** Schlüssel des Themes; `""` ist der eingebaute Weg. */
  theme: string;
  /** Eigener Themen-Ordner; der gemeinsame Wert des Settings Assistant geht vor. */
  themesFolder: string;
  /** Eigenes CSS des Desktop-PDF. */
  customCss: string;
  outputMode: OutputMode;
  customFolder: string;
  /** Gespeicherte PDF danach mit der Standard-App öffnen (nicht im Modus share). */
  openAfter: boolean;
  /** Dateiname-Schema, Platzhalter siehe `note-export-core` (`{title} {date} {time} {folder} {version}`). */
  filenameTemplate: string;
  /** Auf-/Zu-Zustand der Settings-Sektionen, Key = `SectionDef.key`. */
  uiCollapsed: Record<string, boolean>;
}

export const DEFAULT_SETTINGS: PaperizeSettings = {
  printProfile: "mono",
  theme: "",
  themesFolder: "",
  customCss: "",
  fontChoice: "sans",
  baseSizePt: 10.5,
  lineHeight: 1.45,
  pageSize: "A4",
  marginMm: 20,
  showFrontmatter: true,
  showTitle: true,
  pageNumbers: true,
  runningHeaderFooter: false,
  imageMaxWidthPct: 100,
  outputMode: "nextToNote",
  customFolder: "",
  openAfter: false,
  filenameTemplate: DEFAULT_FILENAME_TEMPLATE,
  uiCollapsed: {},
  pageBreakMarker: "\\pagebreak",
  keepTablesTogether: true,
  repeatTableHeader: true,
  keepImagesTogether: true,
  keepCodeTogether: true,
  headingKeepWithLines: 2,
};

/** Eine Settings-Sektion: sichtbarer Titel (i18n-Key), Persistenz-Key, Startzustand. Reihenfolge = Render-Reihenfolge. Pure Daten, damit ohne DOM testbar (UI-STANDARD §6). */
export interface SectionDef {
  key: string;
  titleKey: string;
  defaultCollapsed: boolean;
}

/** „Ausgabe“ startet als einzige offen: das Ausgabeziel existierte schon, war in der flachen 17-Settings-Liste aber unauffindbar. Danach gewinnt der persistierte User-Zustand. */
export const SECTIONS: SectionDef[] = [
  { key: "output", titleKey: "settings.section.output", defaultCollapsed: false },
  { key: "page", titleKey: "settings.section.page", defaultCollapsed: true },
  { key: "type", titleKey: "settings.section.type", defaultCollapsed: true },
  { key: "content", titleKey: "settings.section.content", defaultCollapsed: true },
  { key: "pagination", titleKey: "settings.section.pagination", defaultCollapsed: true },
];

/** Die gespeicherten Daten als Einstellungen. `mergeSettings` statt Spread: `{ ...DEFAULT_SETTINGS }` teilte die `uiCollapsed`-Referenz mit den Vorgaben, ein Zuklappen würde sie mutieren.
 *  Das frühere `desktopProfile` (bis 0.7.x) wird zum Druckprofil (`paper` → `mono`, dasselbe PDF) und verschwindet beim nächsten Speichern. */
export function readPaperizeSettings(stored: unknown): PaperizeSettings {
  const out = mergeSettings(DEFAULT_SETTINGS, stored) as PaperizeSettings & { desktopProfile?: unknown };
  const raw = (typeof stored === "object" && stored !== null ? stored : {}) as { printProfile?: unknown; desktopProfile?: unknown };
  out.printProfile = normalizeDesktopProfile(raw.printProfile ?? raw.desktopProfile);
  delete out.desktopProfile;
  return out;
}
