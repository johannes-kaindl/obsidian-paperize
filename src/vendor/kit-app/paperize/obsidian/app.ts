// vendored from obsidian-kit@0.174.0, src/apps/paperize/obsidian/app.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
// Paperize — der Ablauf (Welle 40, Umzugs-Pilot; gehoben aus obsidian-paperize@0.6.2 `src/obsidian/main.ts` und `output.ts`): aktive Notiz lesen, Ziel auflösen, bei Bedarf fragen, Fortschritt zeigen, rendern (Desktop-Druck oder Vektor),
// schreiben. Die Wege selbst sind das Kit-Modul `note-pdf-export`; hier steht, was Paperize darüber legt.
//
// Unterschiede zum Träger, mit Grund:
//  1. **Ziel und Rückfrage kommen vor dem Fortschritt.** Der Träger startete „PDF wird erzeugt…“ zuerst und fragte danach „Vorhandene PDF ersetzen?“: der Hinweis stand schon, während der Dialog offen war (Task „Hinweis … steht schon“,
//     Besuchsliste Welle 40). Das Ziel hängt nur vom Namen, nicht von den Bytes ab, also geht die Frage voraus; ein Nein bricht ab, bevor gerendert wird.
//  2. **Fortschritt, Zielwahl, `{version}`-Zählung, Schreiben und Teilen sind die Kit-Bausteine** (`startExportProgress`, `resolveExportPath`, `writeExportOutput`, `shareExport`) statt der Eigenbauten `export-progress.ts` und `writePdf`; der Haltepunkt ist async (Atempause für die Oberfläche).
//     Der Text des Hinweises ist der des Kits („Exportiere…“), nicht mehr „PDF wird erzeugt…“. Das Schreiben ersetzt eine vorhandene Datei abbruchsicher (`.tmp`, Zurücklesen, `rename`), der Träger kürzte sie zuerst auf null Bytes.
//  3. **Notizen und Ordner:** das Anlegen des Ordners macht `writeExportOutput` (mehrstufig, `ensureDir`). Im Modus Anhangordner wird Obsidian erst beim Schreiben nach dem Pfad gefragt, weil die Frage den Ordner anlegt: Abbruch oder Renderfehler hinterlassen nichts.
//  4. **Ein Fristablauf beim Zeichnen ist eine Meldung**, nicht nur eine Konsolenzeile (`renderFindingNotice`, Wortlaut aus dem Kit): das PDF wird gespeichert, kann aber unvollständig sein.
//
// Befehl, Ribbon und CLI (`cli.ts`) rufen denselben Export, `exportNote`: er nimmt die Notiz und gibt das Ergebnis zurück, `exportActive` übersetzt es in die Hinweise der Oberfläche. `planExport` ist sein Probelauf
// (Ziel und „ersetzt?“), ohne zu rendern, zu schreiben oder den Anhangordner anzulegen (`peekAttachmentPath`).
import { Notice, normalizePath, type Plugin, type TFile } from "obsidian";
import { getLang, t } from "../../../kit/i18n";
import { localParts } from "../../../kit/local-stamp";
import { supportsPageMarginBoxes } from "../../../kit/print-document";
import { buildFilename, deriveTitle, stripFrontmatter, type DesktopProfile, normalizeDesktopProfile } from "../../../kit/pdf/note-export-core";
import type { PdfPlaceholders } from "../../../kit/pdf/dom-to-ir";
import { confirmAction } from "../../../kit-obsidian/confirm";
import { EXPORT_PROGRESS_STRINGS_DE, EXPORT_PROGRESS_STRINGS_EN, isExportCancelled, startExportProgress, type ExportProgress } from "../../../kit-obsidian/export-progress";
import { resolveExportPath, writeExportOutput } from "../../../kit-obsidian/export-output";
import { peekAttachmentPath } from "../../../kit-obsidian/attachment-path";
import { shareExportStrings, openWithDefaultApp } from "../../../kit-obsidian/share-export";
import { PrintToPdfError, isDesktopPrintAvailable, printHtmlToPdf } from "../../../kit-obsidian/print-to-pdf";
import { renderDesktopNotePdf, renderVectorNotePdf, type NotePdfWarn } from "../../../kit-obsidian/note-pdf-export";
import type { RenderNoteFinding } from "../../../kit-obsidian/render-note";
import { renderNoteFindingMessage } from "../../../kit-obsidian/render-note-strings";
import { notePdfTheme } from "../../../kit-obsidian/note-pdf-theme";
import { EXPORT_THEME_STRINGS_DE, EXPORT_THEME_STRINGS_EN, exportThemeProblemText, type ExportTheme, type ExportThemeProblem } from "../../../kit-obsidian/theme-export";
import type { CliRegistration } from "../../../kit-obsidian/cli-actions";
import { DEFAULT_PRINT_SIZE_PT, readPaperizeSettings, type PaperizeSettings } from "../core/settings";
import { normalizePrintSize } from "../../../kit-obsidian/theme-settings";
import type { NotePdfSettings } from "../../../kit/pdf/note-export-core";
import type { OutputTarget } from "../../../kit-obsidian/output-destination-setting";
import { paperizeOutputTarget } from "./output-target";
import { readPdfTheme } from "./theme";
import { PDF_EXTENSION, asksBeforeReplace, outputRequest } from "../core/output";
import { PAPERIZE_STRINGS_DE, PAPERIZE_STRINGS_EN } from "../strings";
import type { PaperizeSettingsHost } from "./settings-tab";
import { refreshSettingsTab } from "../../../kit-obsidian/settings_walker";
import type { PluginSettingTab } from "obsidian";

/** Die Einstellungen, wie die Engines sie lesen: ohne eigene Druckgröße (`baseSizePt` ist `null`) gilt die Größe der Engine. Alles andere unverändert. */
export function exportSettings(s: PaperizeSettings): PaperizeSettings & NotePdfSettings {
  return { ...s, baseSizePt: normalizePrintSize(s.baseSizePt) ?? DEFAULT_PRINT_SIZE_PT };
}

/** Der Ordner, in den der Teilen-Modus schreibt (direkt im Vault-Stamm, vor jedem Export geleert). */
export const PAPERIZE_SHARE_DIR = ".paperize-export";

// Nur der Typ der Anhang-Auflösung, die die öffentlichen Typings nicht kennen.
interface FileManagerExt { getAvailablePathForAttachment?: (filename: string, sourcePath: string) => Promise<string> }

/** Lokales Datum und Uhrzeit für Fußzeile und Dateiname-Schema (der lokale Stempel des Kits; Obsidians globales `moment` wird nicht genutzt). */
function nowParts(): { date: string; time: string } {
  const p = localParts(new Date());
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}${p.minute}` };
}

/** Die Platzhalter stehen IM PDF und folgen deshalb der Oberflächensprache. Die Engine ist Obsidian- und i18n-frei, also reicht der Verbraucher die Texte durch (dasselbe Objekt dient `domToIrSync` und `resolveImages`).
 *  `mathSource` trägt die Klammern selbst; `{0}` bleibt stehen, weil `t()` ohne Argument ihn nicht ersetzt, die Engine setzt die LaTeX-Quelle ein. */
export function buildPdfPlaceholders(): PdfPlaceholders {
  return {
    math: t("pdf.placeholder.math"),
    mathSource: t("pdf.placeholder.mathSource"),
    graphic: t("pdf.placeholder.graphic"),
    image: t("pdf.placeholder.image"),
    imageFailed: t("pdf.placeholder.imageFailed"),
  };
}

/** Die Befundarten, nach denen im PDF etwas fehlen kann. Alles andere (etwa ein Bild, das sich nicht einbetten ließ) bleibt in der Konsole. */
const INCOMPLETE_KINDS: ReadonlySet<string> = new Set<RenderNoteFinding["kind"]>(["render-timeout", "render-failed", "not-settled", "mermaid-missing"]);

/** Der Satz zu einem Befund des Renderers (Kit `render-note-strings`, gemeinsam mit den anderen Exportern); `null`, wenn er keine Meldung wert ist. */
function renderFindingNotice(detail: unknown): string | null {
  const f = detail as RenderNoteFinding | undefined;
  return f && INCOMPLETE_KINDS.has(f.kind) ? renderNoteFindingMessage(f, { lang: getLang() === "de" ? "de" : "en" }) : null;
}

/** Der Satz zu einem Befund; `skipped` steht in den Texten des Plugins, alles andere ist der gemeinsame Wortlaut der Theme-Quelle. */
export function themeNoteText(note: ThemeNote, lang: "en" | "de"): string {
  if (note.kind === "skipped") return ((lang === "de" ? PAPERIZE_STRINGS_DE : PAPERIZE_STRINGS_EN)["notice.themeSkipped"] ?? "{0}").replace("{0}", () => note.label);
  return exportThemeProblemText(lang === "de" ? EXPORT_THEME_STRINGS_DE : EXPORT_THEME_STRINGS_EN, note);
}

/** Welcher Weg das PDF erzeugt hat: der Desktop-Druck im Stil des Themes oder die schlichte Vektor-Engine. */
export type ExportEngine = "theme" | "plain";

export interface ExportOptions {
  profile: DesktopProfile;
  /** Die Einstellungen dieses Laufs. Ohne Angabe die lebenden; das CLI reicht die Lesung durch, die es geprüft hat. */
  settings?: PaperizeSettings;
  /** Die Rückfrage vor dem Ersetzen (Oberfläche). Fehlt sie, hat der Aufrufer die Zustimmung schon (das CLI: der Schalter `overwrite`). */
  confirmReplace?: (path: string) => Promise<boolean>;
  /** Folgt der Einstellung „nach dem Speichern öffnen“; `false` öffnet nie (CLI). */
  mayOpen: boolean;
}

export interface SavedPdf {
  path: string;
  replaced: boolean;
  engine: ExportEngine;
  /** Der Desktop-Druck war vorgesehen und ist gescheitert; das PDF kommt aus der Vektor-Engine, das Profil wirkte nicht. */
  fellBack: boolean;
  /** Elemente, die die Vektor-Engine nur vereinfacht darstellt. */
  simplified: number;
  /** Zeichen, die der Standardschrift fehlen und nirgends im PDF stehen (nur Vektor-Engine). */
  droppedChars: number;
  /** Anzeigename des geltenden Themes. */
  theme: string;
  /** Was am Theme nicht so wirkte, wie gewählt. */
  themeNotes: ThemeNote[];
}

/** `skipped`: der Text eines Themes blieb draußen, weil er etwas laden würde. Er geht vor `theme-file`: hier fehlt der ganze Text, nicht nur die Stelle. */
export type ThemeNote = ExportThemeProblem | { kind: "skipped"; label: string };

/** Welche Befunde für den Weg gelten: am Desktop liefert das CSS des Dokuments oder der rohe Theme-Text die Farben, ein fehlendes Wertepaar ist dort keine Meldung.
 *  Nicht über `hasColors` von `readExportTheme`: das Theme wird vor dem Rendern gelesen, der Weg steht erst danach fest, und nach dem Rückfall auf die Vektor-Engine gilt der Befund. */
function themeNotes(theme: ExportTheme, engine: ExportEngine, skipped: boolean): ThemeNote[] {
  if (engine === "plain") return theme.problems;
  return [...theme.problems.filter((p) => p.kind !== "no-colors" && !(skipped && p.kind === "theme-file")), ...(skipped ? [{ kind: "skipped" as const, label: theme.label }] : [])];
}

export type ExportOutcome =
  | ({ status: "saved" } & SavedPdf)
  /** Der Teilen-Modus: nichts im Vault, das Teilen-Blatt hat das Ergebnis (auch seinen Fehler) selbst gemeldet. */
  | { status: "shared" }
  | { status: "busy" | "empty" | "cancelled" }
  /** `writing`: der Fehler kam beim Schreiben, vorher ist am Ziel nichts geschehen. */
  | { status: "failed"; error: unknown; writing: boolean };

export type ExportPreview =
  | { status: "planned"; path: string; replaces: boolean }
  /** `unknown-path`: der Pfad im Anhangordner lässt sich nicht sagen, ohne dass Obsidian den Ordner anlegt. */
  | { status: "empty" }
  | { status: "shared" }
  | { status: "unknown-path" };

export class PaperizeApp implements PaperizeSettingsHost {
  settings: PaperizeSettings = readPaperizeSettings(null);
  // Öffentliche Naht für Treiber: `null` heißt „kein Desktop-Weg, keine Notice“ (Vektor-Weg pur).
  desktopPrint: typeof printHtmlToPdf | null = printHtmlToPdf;
  // Ein Export zur Zeit: ein zweiter Klick auf den Ribbon-Knopf startete sonst einen parallelen Lauf.
  private exporting = false;
  // Die Notice zur älteren Shell kommt einmal je Sitzung, nicht bei jedem Export.
  private oldShellNoticed = false;
  /** Die Anmeldung am Obsidian-CLI, wie `mountPaperize` sie vorgenommen hat. */
  cli: CliRegistration | null = null;
  /** Die Einstellungsseite, gesetzt von `mountPaperize`. */
  settingTab: PluginSettingTab | null = null;

  constructor(private readonly plugin: Plugin) {}

  get app() { return this.plugin.app; }

  get exportRunning(): boolean { return this.exporting; }

  /** Gibt es den Desktop-Druckweg? Nein: das PDF kommt aus der Vektor-Engine, die Profile wirken nicht. */
  get desktopPrintReady(): boolean { return this.desktopPrint !== null && isDesktopPrintAvailable(); }

  async loadSettings(): Promise<void> {
    this.settings = readPaperizeSettings(await this.plugin.loadData());
  }

  /** data.json kam von außen (Sync): derselbe Prüfweg wie beim Start, ohne zu speichern. */
  reloadSettings(data: Record<string, unknown>): void {
    this.settings = readPaperizeSettings(data);
    if (this.settingTab) refreshSettingsTab(this.settingTab);
  }

  async saveSettings(): Promise<void> {
    await this.plugin.saveData(this.settings);
  }

  /** Ohne Angabe gilt die Einstellung: so folgen Ribbon und `export-pdf` dem gewählten Profil. */
  async exportActive(requested: DesktopProfile = this.settings.printProfile): Promise<void> {
    // Die Naht für Treiber und fremde Aufrufer kennt noch `paper`.
    const profile = normalizeDesktopProfile(requested);
    const file = this.app.workspace.getActiveFile();
    if (!file || file.extension !== "md") { new Notice(t("notice.noActiveNote")); return; }
    const outcome = await this.exportNote(file, { profile, confirmReplace: (path) => this.confirmReplace(path), mayOpen: true });
    if (outcome.status === "busy") new Notice(t("notice.exportBusy"));
    else if (outcome.status === "empty") new Notice(t("notice.nothingToExport"));
    else if (outcome.status === "cancelled") new Notice(t("notice.exportCancelled"));
    else if (outcome.status === "failed") {
      console.error("Paperize: export failed", outcome.error);
      new Notice(t("notice.exportFailed"));
    }
  }

  /** Der Export einer Notiz. Wirft nicht; Fortschritt, „gespeichert“ und „vereinfacht“ zeigt er selbst, alles andere sagt das Ergebnis. */
  async exportNote(file: TFile, options: ExportOptions): Promise<ExportOutcome> {
    if (this.exporting) return { status: "busy" };
    this.exporting = true;
    const s = options.settings ?? this.settings;
    const out = this.outputTarget(s);
    let progress: ExportProgress | null = null;
    let writing = false;
    try {
      const note = await this.readNote(file);
      if (note === null) return { status: "empty" };
      const { body, title } = note;
      const { date: dateStr, time: timeStr } = nowParts();

      const resolve = async () => this.resolveTarget(file, s, out, dateStr, timeStr, await this.attachmentPathFor(file, s, out, dateStr, timeStr));
      // Im Anhangordner steht das Ziel erst beim Schreiben fest (`attachmentPathFor` legt den Ordner an); eine Rückfrage gibt es dort nicht.
      const early = out.destination === "attachmentFolder" ? null : await resolve();
      // Standard-Schema {title}: der Name ändert sich nie, ein zweiter Export ersetzt die Datei — erst fragen, bevor irgendetwas gerendert wird.
      if (options.confirmReplace && early?.exists && early.path !== null && asksBeforeReplace(out.destination, s.filenameTemplate) && !(await options.confirmReplace(early.path))) {
        return { status: "cancelled" };
      }

      progress = startExportProgress({ strings: getLang() === "de" ? EXPORT_PROGRESS_STRINGS_DE : EXPORT_PROGRESS_STRINGS_EN });
      const checkpoint = (): Promise<void> => progress!.checkpoint();
      const theme = await readPdfTheme(this.app, s, this.app.metadataCache.getFileCache(file)?.frontmatter ?? {});
      const look = await notePdfTheme(this.app, theme, options.profile);
      const engineSettings = exportSettings(s);
      let bytes: Uint8Array | null = null;
      let totalUnsupported = 0;
      let droppedChars = 0;
      let missingImages = 0;
      let fellBack = false;
      const unfinished = new Set<string>();
      const warn: NotePdfWarn = (message, detail) => {
        console.warn(message, detail);
        const text = renderFindingNotice(detail);
        if (text !== null) unfinished.add(text);
      };
      if (this.desktopPrint && isDesktopPrintAvailable()) {
        this.noticeOldShell(s);
        try {
          bytes = await renderDesktopNotePdf({ app: this.app, file, body, title, profile: options.profile, settings: engineSettings, dateStr, checkpoint, print: this.desktopPrint, theme: look.desktop, warn, onMissingImages: (count) => { missingImages = count; } });
        } catch (e) {
          if (isExportCancelled(e) || (e instanceof PrintToPdfError && e.kind === "aborted")) throw e;
          console.warn("Paperize: desktop print path failed, using the plain style", e);
          new Notice(t("notice.desktopFallback"));
          fellBack = true;
          unfinished.clear(); // das PDF kommt aus dem anderen Weg
          missingImages = 0;
        }
      }
      const engine: ExportEngine = bytes ? "theme" : "plain";
      if (!bytes) {
        const vector = await renderVectorNotePdf({ app: this.app, file, body, title, settings: engineSettings, dateStr, checkpoint, placeholders: buildPdfPlaceholders(), theme: look.vector, warn });
        bytes = vector.bytes;
        totalUnsupported = vector.unsupported;
        droppedChars = vector.droppedChars;
      }

      progress.setPhase("writing");
      writing = true;
      const { request } = early ?? await resolve();
      const written = await this.write(bytes, s, request, options.mayOpen);
      progress.finish();
      for (const text of unfinished) new Notice(text);
      if (totalUnsupported > 0) new Notice(t("notice.simplified", totalUnsupported));
      if (missingImages > 0) new Notice(t("notice.missingImages", missingImages));
      if (droppedChars > 0) new Notice(t("notice.droppedChars", droppedChars));
      const notes = themeNotes(theme, engine, look.skippedRaw !== null);
      for (const n of notes) new Notice(themeNoteText(n, getLang() === "de" ? "de" : "en"));
      return written === null ? { status: "shared" } : { status: "saved", ...written, engine, fellBack, simplified: totalUnsupported, droppedChars, theme: theme.label, themeNotes: notes };
    } catch (e) {
      if (isExportCancelled(e)) return { status: "cancelled" };
      return { status: "failed", error: e, writing };
    } finally {
      progress?.close();
      this.exporting = false;
    }
  }

  /** Der Probelauf von `exportNote`: wohin er schriebe und ob dort schon eine Datei liegt. Rendert nicht, schreibt nicht, legt keinen Ordner an. Wirft, wenn die Notiz nicht lesbar ist. */
  async planExport(file: TFile, s: PaperizeSettings = this.settings): Promise<ExportPreview> {
    if (await this.readNote(file) === null) return { status: "empty" };
    const out = this.outputTarget(s);
    if (out.destination === "share") return { status: "shared" };
    const { date: dateStr, time: timeStr } = nowParts();
    const attachmentPath = await this.attachmentPathPeek(file, s, out, dateStr, timeStr);
    if (attachmentPath === null) return { status: "unknown-path" };
    const { path, exists } = await this.resolveTarget(file, s, out, dateStr, timeStr, attachmentPath);
    return path === null ? { status: "shared" } : { status: "planned", path, replaces: exists };
  }

  /** Text und Titel, wie der Export sie nimmt; `null`, wenn außer den Eigenschaften nichts da ist. */
  private async readNote(file: TFile): Promise<{ body: string; title: string } | null> {
    // Den rohen YAML-Block immer abtrennen (er würde als hässlicher Codeblock gerendert); das Frontmatter kommt bei Bedarf als sauberer Metadaten-Block zurück.
    const body = stripFrontmatter(await this.app.vault.read(file));
    return body.trim() ? { body, title: deriveTitle(body, file.basename) } : null;
  }

  /** Die Optionen für das Kit und, ohne etwas zu schreiben, der Pfad, den es wählen wird (`null` im Modus `share`). `attachmentPath` zählt nur im Modus Anhangordner. */
  private async resolveTarget(file: TFile, s: PaperizeSettings, out: OutputTarget, dateStr: string, timeStr: string, attachmentPath: string): Promise<{ request: ReturnType<typeof outputRequest>; path: string | null; exists: boolean }> {
    const noteDir = file.parent ? file.parent.path : "";
    const request = outputRequest(out.destination, s.filenameTemplate, this.nameValues(file, dateStr, timeStr), { noteDir: noteDir === "/" ? "" : noteDir, customFolder: out.folder, attachmentPath }, t("file.fallbackName"));
    const { path, exists } = await resolveExportPath(this.app, request);
    return { request, path, exists };
  }

  private nameValues(file: TFile, dateStr: string, timeStr: string): { title: string; date: string; time: string; folder: string } {
    return { title: file.basename, date: dateStr, time: timeStr, folder: file.parent ? file.parent.name : "" };
  }

  /** Der Dateiname eines Anhangs. {version} ist in diesem Modus wirkungslos (Obsidian löst Kollisionen selbst auf) — daher version: 1, kein Zirkel. */
  private attachmentName(file: TFile, s: PaperizeSettings, dateStr: string, timeStr: string): string {
    return `${buildFilename(s.filenameTemplate, { ...this.nameValues(file, dateStr, timeStr), version: 1 }, t("file.fallbackName"))}${PDF_EXTENSION}`;
  }

  /** Das geltende Ausgabeziel zu `s` (Vorgabe: die lebenden Einstellungen): gemeinsamer Wert vor eigenem, alte Namen gelesen. */
  outputTarget(s: PaperizeSettings = this.settings): OutputTarget {
    return paperizeOutputTarget(this.app, s);
  }

  /** Fragt vor dem Ersetzen einer vorhandenen PDF. `true` = ersetzen. */
  private confirmReplace(path: string): Promise<boolean> {
    return confirmAction(this.app, {
      title: t("confirm.overwrite.title"),
      message: t("confirm.overwrite.message", path),
      confirmLabel: t("confirm.overwrite.confirm"),
      cancelLabel: t("confirm.cancel"),
    });
  }

  /** Schreibt und meldet; `null` im Modus Teilen (nichts im Vault). Wirft, wenn der Vault-Weg scheitert. */
  private async write(bytes: Uint8Array, s: PaperizeSettings, request: ReturnType<typeof outputRequest>, mayOpen: boolean): Promise<{ path: string; replaced: boolean } | null> {
    // Mit `{version}` zählt das Kit beim Schreiben noch einmal und reserviert den Namen: zwei gleichzeitige Exporte überschreiben sich nicht.
    const result = await writeExportOutput(this.app, bytes, {
      ...request,
      // Der Kit-Baustein leert den Export-Ordner (eigene PDFs still, Fremdes nur nach Rückfrage), schreibt die Datei und bietet sie dem System an.
      share: { dir: PAPERIZE_SHARE_DIR, strings: shareExportStrings(getLang() === "de" ? "de" : "en") },
    });
    if (!result.ok) {
      // `shareExport` hat seine Fehlermeldung schon gezeigt; für den Vault-Weg meldet der Aufrufer.
      if (request.destination === "share") return null;
      throw new Error(result.message);
    }
    if (result.destination === "share") return null;
    if (mayOpen && s.openAfter) await openWithDefaultApp(this.app, result.path);
    new Notice(t("notice.saved", result.path));
    return { path: result.path, replaced: result.replaced };
  }

  // Chromium unter 131 kennt keine Seitenrand-Boxen: Seitenzahlen und Fußzeile fehlen dann (Spec § 5).
  private noticeOldShell(s: PaperizeSettings): void {
    if (this.oldShellNoticed) return;
    if (supportsPageMarginBoxes(activeWindow.navigator.userAgent)) return;
    if (!s.pageNumbers && !s.runningHeaderFooter) return;
    this.oldShellNoticed = true;
    new Notice(t("notice.oldShell"));
  }

  /** Der Pfad, den Obsidian für den Anhang wählt (`""` in anderen Modi). Obsidian legt dabei den Anhangordner an, wenn er fehlt: nur für den Lauf, der schreiben will. */
  private async attachmentPathFor(file: TFile, s: PaperizeSettings, out: OutputTarget, dateStr: string, timeStr: string): Promise<string> {
    if (out.destination !== "attachmentFolder") return "";
    // `getAvailablePathForAttachment` gibt es zur Laufzeit, nicht in den öffentlichen Typings.
    const fm = this.app.fileManager as FileManagerExt;
    const name = this.attachmentName(file, s, dateStr, timeStr);
    if (typeof fm.getAvailablePathForAttachment === "function") return normalizePath(await fm.getAvailablePathForAttachment(name, file.path));
    return this.besidePath(file, name);
  }

  /** Derselbe Pfad für den Probelauf, ohne den Ordner anzulegen; `null`, wenn er sich so nicht sagen lässt. */
  private async attachmentPathPeek(file: TFile, s: PaperizeSettings, out: OutputTarget, dateStr: string, timeStr: string): Promise<string | null> {
    if (out.destination !== "attachmentFolder") return "";
    const name = this.attachmentName(file, s, dateStr, timeStr);
    if (typeof (this.app.fileManager as FileManagerExt).getAvailablePathForAttachment !== "function") return this.besidePath(file, name);
    return peekAttachmentPath(this.app, name, file.path);
  }

  /** Ohne die Anhang-Auflösung der App landet die Datei neben der Notiz. */
  private besidePath(file: TFile, name: string): string {
    return normalizePath(`${file.parent ? file.parent.path : ""}/${name}`);
  }
}
