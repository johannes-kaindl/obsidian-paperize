// vendored from obsidian-kit@0.116.0, src/apps/paperize/obsidian/app.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
// Paperize — der Ablauf (Welle 40, Umzugs-Pilot; gehoben aus obsidian-paperize@0.6.2 `src/obsidian/main.ts` und `output.ts`): aktive Notiz lesen, Ziel auflösen, bei Bedarf fragen, Fortschritt zeigen, rendern (Desktop-Druck oder Vektor),
// schreiben. Die Wege selbst sind das Kit-Modul `note-pdf-export`; hier steht, was Paperize darüber legt.
//
// Unterschiede zum Träger, mit Grund:
//  1. **Ziel und Rückfrage kommen vor dem Fortschritt.** Der Träger startete „PDF wird erzeugt…“ zuerst und fragte danach „Vorhandene PDF ersetzen?“: der Hinweis stand schon, während der Dialog offen war (Task „Hinweis … steht schon“,
//     Besuchsliste Welle 40). Das Ziel hängt nur vom Namen, nicht von den Bytes ab, also geht die Frage voraus; ein Nein bricht ab, bevor gerendert wird.
//  2. **Fortschritt, Zielwahl, `{version}`-Zählung, Schreiben und Teilen sind die Kit-Bausteine** (`startExportProgress`, `resolveExportPath`, `writeExportOutput`, `shareExport`) statt der Eigenbauten `export-progress.ts` und `writePdf`; der Haltepunkt ist async (Atempause für die Oberfläche).
//     Der Text des Hinweises ist der des Kits („Exportiere…“), nicht mehr „PDF wird erzeugt…“. Das Schreiben ersetzt eine vorhandene Datei abbruchsicher (`.tmp`, Zurücklesen, `rename`), der Träger kürzte sie zuerst auf null Bytes.
//  3. **Notizen und Ordner:** das Anlegen des Ordners macht `writeExportOutput` (mehrstufig, `ensureDir`).
import { Notice, normalizePath, type Plugin, type TFile } from "obsidian";
import { getLang, t } from "../../../kit/i18n";
import { mergeSettings } from "../../../kit/settings";
import { localParts } from "../../../kit/local-stamp";
import { supportsPageMarginBoxes } from "../../../kit/print-document";
import { buildFilename, deriveTitle, stripFrontmatter, type DesktopProfile } from "../../../kit/pdf/note-export-core";
import type { PdfPlaceholders } from "../../../kit/pdf/dom-to-ir";
import { confirmAction } from "../../../kit-obsidian/confirm";
import { EXPORT_PROGRESS_STRINGS_DE, EXPORT_PROGRESS_STRINGS_EN, isExportCancelled, startExportProgress, type ExportProgress } from "../../../kit-obsidian/export-progress";
import { resolveExportPath, writeExportOutput } from "../../../kit-obsidian/export-output";
import { SHARE_EXPORT_STRINGS_DE, SHARE_EXPORT_STRINGS_EN } from "../../../kit-obsidian/share-export";
import { PrintToPdfError, isDesktopPrintAvailable, printHtmlToPdf } from "../../../kit-obsidian/print-to-pdf";
import { renderDesktopNotePdf, renderVectorNotePdf } from "../../../kit-obsidian/note-pdf-export";
import { DEFAULT_SETTINGS, type PaperizeSettings } from "../core/settings";
import { PDF_EXTENSION, asksBeforeReplace, outputRequest } from "../core/output";
import type { PaperizeSettingsHost } from "./settings-tab";

/** Der Ordner, in den der Teilen-Modus schreibt (direkt im Vault-Stamm, vor jedem Export geleert). */
export const PAPERIZE_SHARE_DIR = ".paperize-export";

// Nur der Typ der optionalen Plattform-Funktion und der Anhang-Auflösung, die die öffentlichen Typings nicht kennen.
interface AppWithDefaultApp { openWithDefaultApp?: (path: string) => Promise<void> }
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

export class PaperizeApp implements PaperizeSettingsHost {
  // `mergeSettings` statt Spread: `{ ...DEFAULT_SETTINGS }` teilt die `uiCollapsed`-Referenz mit den Vorgaben, ein Zuklappen würde sie mutieren.
  settings: PaperizeSettings = mergeSettings(DEFAULT_SETTINGS, null);
  // Öffentliche Naht für Treiber: `null` heißt „kein Desktop-Weg, keine Notice“ (Vektor-Weg pur).
  desktopPrint: typeof printHtmlToPdf | null = printHtmlToPdf;
  // Ein Export zur Zeit: ein zweiter Klick auf den Ribbon-Knopf startete sonst einen parallelen Lauf.
  private exporting = false;
  // Die Notice zur älteren Shell kommt einmal je Sitzung, nicht bei jedem Export.
  private oldShellNoticed = false;

  constructor(private readonly plugin: Plugin) {}

  get app() { return this.plugin.app; }

  async loadSettings(): Promise<void> {
    this.settings = mergeSettings(DEFAULT_SETTINGS, await this.plugin.loadData());
  }

  async saveSettings(): Promise<void> {
    await this.plugin.saveData(this.settings);
  }

  /** Ohne Angabe gilt die Einstellung: so folgen Ribbon und `export-pdf` dem gewählten Profil. */
  async exportActive(profile: DesktopProfile = this.settings.desktopProfile): Promise<void> {
    const file = this.app.workspace.getActiveFile();
    if (!file || file.extension !== "md") { new Notice(t("notice.noActiveNote")); return; }
    if (this.exporting) { new Notice(t("notice.exportBusy")); return; }
    this.exporting = true;
    let progress: ExportProgress | null = null;
    try {
      const raw = await this.app.vault.read(file);
      // Den rohen YAML-Block immer abtrennen (er würde als hässlicher Codeblock gerendert); das Frontmatter kommt bei Bedarf als sauberer Metadaten-Block zurück.
      const body = stripFrontmatter(raw);
      if (!body.trim()) { new Notice(t("notice.nothingToExport")); return; }
      const title = deriveTitle(body, file.basename);
      const { date: dateStr, time: timeStr } = nowParts();

      const target = await this.resolveTarget(file, dateStr, timeStr);
      // Standard-Schema {title}: der Name ändert sich nie, ein zweiter Export ersetzt die Datei — erst fragen, bevor irgendetwas gerendert wird.
      if (target.exists && target.path !== null && asksBeforeReplace(this.settings.outputMode, this.settings.filenameTemplate) && !(await this.confirmReplace(target.path))) {
        new Notice(t("notice.exportCancelled"));
        return;
      }

      progress = startExportProgress({ strings: getLang() === "de" ? EXPORT_PROGRESS_STRINGS_DE : EXPORT_PROGRESS_STRINGS_EN });
      const checkpoint = (): Promise<void> => progress!.checkpoint();
      let bytes: Uint8Array | null = null;
      let totalUnsupported = 0;
      if (this.desktopPrint && isDesktopPrintAvailable()) {
        this.noticeOldShell();
        try {
          bytes = await renderDesktopNotePdf({ app: this.app, file, body, title, profile, settings: this.settings, dateStr, checkpoint, print: this.desktopPrint });
        } catch (e) {
          if (isExportCancelled(e) || (e instanceof PrintToPdfError && e.kind === "aborted")) throw e;
          console.warn("Paperize: desktop print path failed, using the plain style", e);
          new Notice(t("notice.desktopFallback"));
        }
      }
      if (!bytes) {
        const vector = await renderVectorNotePdf({ app: this.app, file, body, title, settings: this.settings, dateStr, checkpoint, placeholders: buildPdfPlaceholders() });
        bytes = vector.bytes;
        totalUnsupported = vector.unsupported;
      }

      progress.setPhase("writing");
      await this.write(bytes, target.request);
      progress.finish();
      if (totalUnsupported > 0) new Notice(t("notice.simplified", totalUnsupported));
    } catch (e) {
      if (isExportCancelled(e)) { new Notice(t("notice.exportCancelled")); return; }
      console.error("Paperize: export failed", e);
      new Notice(t("notice.exportFailed"));
    } finally {
      progress?.close();
      this.exporting = false;
    }
  }

  /** Die Optionen für das Kit und, ohne etwas zu schreiben, der Pfad, den es wählen wird (`null` im Modus `share`). */
  private async resolveTarget(file: TFile, dateStr: string, timeStr: string): Promise<{ request: ReturnType<typeof outputRequest>; path: string | null; exists: boolean }> {
    const s = this.settings;
    const noteDir = file.parent ? file.parent.path : "";
    const vars = { title: file.basename, date: dateStr, time: timeStr, folder: file.parent ? file.parent.name : "" };
    const fallbackName = t("file.fallbackName");
    // Der Anhang-Pfad braucht den fertigen Dateinamen. {version} ist in diesem Modus wirkungslos (Obsidian löst Kollisionen selbst auf) — daher version: 1, kein Zirkel.
    const attachmentPath = s.outputMode === "attachmentFolder"
      ? await this.attachmentPathFor(file, buildFilename(s.filenameTemplate, { ...vars, version: 1 }, fallbackName))
      : "";
    const request = outputRequest(s.outputMode, s.filenameTemplate, vars, { noteDir: noteDir === "/" ? "" : noteDir, customFolder: s.customFolder, attachmentPath }, fallbackName);
    const { path, exists } = await resolveExportPath(this.app, request);
    return { request, path, exists };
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

  private async write(bytes: Uint8Array, request: ReturnType<typeof outputRequest>): Promise<void> {
    const s = this.settings;
    // Mit `{version}` zählt das Kit beim Schreiben noch einmal und reserviert den Namen: zwei gleichzeitige Exporte überschreiben sich nicht.
    const result = await writeExportOutput(this.app, bytes, {
      ...request,
      // Der Kit-Baustein leert den Export-Ordner (eigene PDFs still, Fremdes nur nach Rückfrage), schreibt die Datei und bietet sie dem System an.
      share: { dir: PAPERIZE_SHARE_DIR, strings: getLang() === "de" ? SHARE_EXPORT_STRINGS_DE : SHARE_EXPORT_STRINGS_EN },
    });
    if (!result.ok) {
      // `shareExport` hat seine Fehlermeldung schon gezeigt; für den Vault-Weg meldet der Aufrufer.
      if (s.outputMode === "share") return;
      throw new Error(result.message);
    }
    if (result.destination === "share") return;
    const openWith = (this.app as unknown as AppWithDefaultApp).openWithDefaultApp;
    if (s.openAfter && typeof openWith === "function") { try { await openWith.call(this.app, result.path); } catch { /* ignore */ } }
    new Notice(t("notice.saved", result.path));
  }

  // Chromium unter 131 kennt keine Seitenrand-Boxen: Seitenzahlen und Fußzeile fehlen dann (Spec § 5).
  private noticeOldShell(): void {
    if (this.oldShellNoticed) return;
    if (supportsPageMarginBoxes(activeWindow.navigator.userAgent)) return;
    if (!this.settings.pageNumbers && !this.settings.runningHeaderFooter) return;
    this.oldShellNoticed = true;
    new Notice(t("notice.oldShell"));
  }

  /** Der Pfad, den Obsidian für einen Anhang namens `<baseName>.pdf` wählen würde. */
  private async attachmentPathFor(file: TFile, baseName: string): Promise<string> {
    // `getAvailablePathForAttachment` gibt es zur Laufzeit, nicht in den öffentlichen Typings.
    const fm = this.app.fileManager as FileManagerExt;
    if (typeof fm.getAvailablePathForAttachment === "function") {
      return normalizePath(await fm.getAvailablePathForAttachment(`${baseName}${PDF_EXTENSION}`, file.path));
    }
    return normalizePath(`${file.parent ? file.parent.path : ""}/${baseName}${PDF_EXTENSION}`);
  }
}
