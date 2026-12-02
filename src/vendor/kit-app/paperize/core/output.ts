// vendored from obsidian-kit@0.116.0, src/apps/paperize/core/output.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
// Paperize — Ausgabeziel, reiner Teil (Welle 40, Umzugs-Pilot; gehoben aus obsidian-paperize@0.6.2 `src/obsidian/output.ts`). Pfad, `{version}`-Zählung und Schreiben macht das Kit (`export-output`:
// `resolveExportPath`, `writeExportOutput` mit `ifExists: "version"`); hier steht, was Paperize darüber legt: die Abbildung des gespeicherten Modus auf das Kit-Ziel, der Name je Fassung und die Regel, wann vor dem Ersetzen gefragt wird.
import type { OutputDestination } from "../../../kit/output-target";
import { buildFilename, hasVersionPlaceholder, type FilenameValues } from "../../../kit/pdf/note-export-core";
import type { OutputMode } from "./settings";

export const PDF_EXTENSION = ".pdf";

/** Der gespeicherte Modus (`nextToNote`, gespeichert seit 0.1.0) auf das Kit-Ziel; die Werte in den Daten der Nutzer bleiben. */
export function destinationOf(mode: OutputMode): OutputDestination {
  return mode === "nextToNote" ? "besideNote" : mode;
}

export interface OutputContext { noteDir: string; customFolder: string; attachmentPath: string }

/** Die Optionen für `resolveExportPath` und `writeExportOutput`. Mit `{version}` im Schema zählt das Kit (`ifExists: "version"`), ohne es wird die vorhandene Datei ersetzt (nach Rückfrage, `asksBeforeReplace`);
 *  `baseName` ist die erste Fassung (im Modus `share` und `attachmentFolder` gilt sie). */
export function outputRequest(mode: OutputMode, template: string, vars: Omit<FilenameValues, "version">, ctx: OutputContext, fallbackName: string) {
  const nameFor = (version: number): string => buildFilename(template, { ...vars, version }, fallbackName);
  return {
    destination: destinationOf(mode),
    baseName: nameFor(1),
    extension: PDF_EXTENSION,
    mime: "application/pdf",
    noteDir: ctx.noteDir,
    customFolder: ctx.customFolder,
    attachmentPath: ctx.attachmentPath,
    fallbackName,
    ifExists: hasVersionPlaceholder(template) ? ("version" as const) : ("replace" as const),
    nameFor,
  };
}

/** Ein Schema ohne `{version}` schreibt jeden Export auf denselben Namen: eine vorhandene Datei wird ersetzt, also wird gefragt. `attachmentFolder` und `share` sind ausgenommen (Obsidian löst die Kollision selbst, `share` hat kein Vault-Ziel). */
export function asksBeforeReplace(mode: OutputMode, template: string): boolean {
  return mode !== "attachmentFolder" && mode !== "share" && !hasVersionPlaceholder(template);
}
