// vendored from obsidian-kit@0.145.0, src/apps/paperize/core/output.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
// Paperize — Ausgabeziel, reiner Teil (Welle 40, Umzugs-Pilot; gehoben aus obsidian-paperize@0.6.2 `src/obsidian/output.ts`). Pfad, `{version}`-Zählung und Schreiben macht das Kit (`export-output`:
// `resolveExportPath`, `writeExportOutput` mit `ifExists: "version"`); hier steht, was Paperize darüber legt: die Abbildung des gespeicherten Modus auf das Kit-Ziel, der Name je Fassung und die Regel, wann vor dem Ersetzen gefragt wird.
import type { OutputDestination } from "../../../kit/output-target";
import { DEFAULT_FILENAME_TEMPLATE, buildFilename, hasVersionPlaceholder, type FilenameValues } from "../../../kit/pdf/note-export-core";
import type { FilenameOptions } from "../../../kit/filename-template";

export const PDF_EXTENSION = ".pdf";

/** Die Optionen, mit denen die Vorschau der Zeile „Dateinamen-Schema“ rechnet, **gleich denen des Exports** (`buildFilename` in `note-export-core`: ein leeres oder weg-bereinigtes Schema fällt auf `{title}` zurück; die Platzhalter
 *  haben keine Aliase, einfache Klammern). Der Rückfall-Name `lastResort` greift nur, wenn auch der Titel nichts ergibt, und folgt beim Export der Oberflächensprache; die Vorschau rechnet mit einem Titel. Dass beide dasselbe ergeben, hält
 *  `tests/apps/paperize/output.test.ts` fest. */
export const FILENAME_OPTIONS: FilenameOptions = { fallbacks: [DEFAULT_FILENAME_TEMPLATE], lastResort: "Document" };

/** Beispielwerte der Vorschau: die Schlüssel sind die Platzhalter des Schemas (schon so kurz, wie sie im Namen stehen dürfen). */
export const FILENAME_SAMPLE: Readonly<Record<keyof FilenameValues, string>> = {
  title: "Quarterly report", date: "2026-03-05", time: "1435", folder: "Projects", version: "1",
};

export interface OutputContext { noteDir: string; customFolder: string; attachmentPath: string }

/** Die Optionen für `resolveExportPath` und `writeExportOutput`. Mit `{version}` im Schema zählt das Kit (`ifExists: "version"`), ohne es wird die vorhandene Datei ersetzt (nach Rückfrage, `asksBeforeReplace`);
 *  `baseName` ist die erste Fassung (im Ziel `share` und `attachmentFolder` gilt sie). */
export function outputRequest(destination: OutputDestination, template: string, vars: Omit<FilenameValues, "version">, ctx: OutputContext, fallbackName: string) {
  const nameFor = (version: number): string => buildFilename(template, { ...vars, version }, fallbackName);
  return {
    destination,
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
export function asksBeforeReplace(destination: OutputDestination, template: string): boolean {
  return destination !== "attachmentFolder" && destination !== "share" && !hasVersionPlaceholder(template);
}
