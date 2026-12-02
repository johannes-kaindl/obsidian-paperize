// vendored from obsidian-kit@0.116.0, src/apps/paperize/core/settings.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
// Paperize — Einstellungen, reiner Teil (Welle 40, Umzugs-Pilot; gehoben aus obsidian-paperize@0.6.2 `src/obsidian/settings.ts`: Typ, Vorgaben, Sektionen).
// Die Einstellungen, die der Export liest, trägt `NotePdfSettings` (Kit-Modul `note-export-core`); hier kommen das Ausgabeziel, das Dateischema und der Auf-/Zu-Zustand der Sektionen dazu.
import { DEFAULT_FILENAME_TEMPLATE, type NotePdfSettings } from "../../../kit/pdf/note-export-core";

export type OutputMode = "nextToNote" | "attachmentFolder" | "customFolder" | "share";

export interface PaperizeSettings extends NotePdfSettings {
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
  desktopProfile: "paper",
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
