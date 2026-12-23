// vendored from obsidian-kit@0.164.0, src/apps/paperize/obsidian/cli.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/** Die Befehle von Paperize am Obsidian-CLI (Vertrag: code-kit `cli-contract`, Anmeldung: obsidian-kit `cli-actions`): `paperize:status`, `paperize:export` und lesend `paperize:check`. Der Handler übersetzt nur: Probelauf und Export sind
 *  dieselben wie bei Befehl und Ribbon (`PaperizeApp.planExport`, `exportNote`). Die Texte sind Englisch und laufen nicht über die Sprachtexte des Plugins.
 *
 *  Zwei Dinge macht das CLI anders als die Oberfläche, beide in der Beschreibung genannt: Die Rückfrage „Vorhandene PDF ersetzen?“ ist der Schalter `overwrite` (Schutzform `confirm`; er gilt je Aktion, also auch,
 *  wenn am Ziel noch nichts liegt), und die Einstellung „nach dem Speichern öffnen“ wirkt nicht. Das Ziel „Teilen/öffnen“ ist `refused`: Das Teilen-Blatt braucht eine Hand. */
import type { Plugin, TFile } from "obsidian";
import { cliTargetNote, registerCliActions, type CliAction, type CliCall, type CliRegistration } from "../../../kit-obsidian/cli-actions";
import { CliActionError, cliStateText, type CliOutcome, type CliParamSpec } from "../../../kit/cli-contract";
import { errorMessage } from "../../../kit/error-message";
import { normalizeDesktopProfile, type DesktopProfile } from "../../../kit/pdf/note-export-core";
import { CLI_DESTINATION_NAMES, cliAttachmentPathRefusal, cliShareRefusal } from "../../../kit-obsidian/cli-export";
import type { PaperizeSettings } from "../core/settings";
import { themeNoteText, type ExportEngine, type PaperizeApp } from "./app";

const PROFILE: CliParamSpec = { name: "profile", value: "<screen|color|mono>", description: "Print profile of the PDF on the desktop print path: screen (as in Obsidian), color (colors prepared for paper) or mono (black and white; paper is its former name). Without it the setting counts." };

/** Das Ziel, das gilt (gemeinsamer Wert des Settings Assistant vor dem eigenen, alter Name `nextToNote` gelesen), unter dem Namen des CLI. */
const outputName = (app: PaperizeApp, s: PaperizeSettings): string => CLI_DESTINATION_NAMES[app.outputTarget(s).destination];

/** Was `paperize:status` zeigt: Einstellungen und zwei Schalter des Laufs, nichts aus Notizen. */
export function paperizeCliState(app: PaperizeApp): Record<string, unknown> {
  const s = app.settings;
  return {
    output_destination: outputName(app, s),
    output_folder: cliStateText(app.outputTarget(s).folder),
    filename_template: cliStateText(String(s.filenameTemplate)),
    desktop_profile: cliStateText(String(s.printProfile)),
    theme: cliStateText(String(s.theme) || "standard"),
    page_size: cliStateText(String(s.pageSize)),
    margin_mm: s.marginMm,
    page_numbers: s.pageNumbers,
    open_after_saving: s.openAfter,
    desktop_print: app.desktopPrintReady,
    export_running: app.exportRunning,
  };
}

const emptyRefusal = (note: string): CliActionError => new CliActionError("refused", `${note} has nothing to export: it is empty apart from its properties`);

interface Asked {
  file: TFile;
  profile: DesktopProfile;
  /** Eine Lesung je Aufruf: Eine während des Renderns geänderte Einstellung lenkt den Lauf nicht um. */
  settings: PaperizeSettings;
}

// Nicht `cliChoiceParam`: der Altname `paper` wird noch angenommen, soll aber in der Fehlermeldung nicht als Wahl stehen.
function profileOf(app: PaperizeApp, settings: PaperizeSettings, given: string | undefined): DesktopProfile {
  if (given === undefined) return settings.printProfile;
  if (given !== "screen" && given !== "color" && given !== "mono" && given !== "paper") throw new CliActionError("usage", `profile "${given}" is not screen, color or mono`);
  if (!app.desktopPrintReady) throw new CliActionError("refused", "the desktop print path is not available, so profile= would have no effect", "Leave profile= out.");
  return normalizeDesktopProfile(given);
}

/** Was Probelauf und Lauf vorab prüfen: die Notiz, das Profil und ob das Ziel ein Ort im Vault ist. */
function asked(app: PaperizeApp, call: CliCall): Asked {
  const file = cliTargetNote(call);
  const settings = { ...app.settings };
  const profile = profileOf(app, settings, call.values.profile);
  if (app.outputTarget(settings).destination === "share") throw cliShareRefusal();
  return { file, profile, settings };
}

const lookData = (engine: ExportEngine, profile: DesktopProfile): { engine: ExportEngine; profile: DesktopProfile | null } => ({ engine, profile: engine === "theme" ? profile : null });

async function previewExport(app: PaperizeApp, call: CliCall): Promise<CliOutcome> {
  const { file, profile, settings } = asked(app, call);
  const plan = await app.planExport(file, settings);
  if (plan.status === "empty") throw emptyRefusal(file.path);
  if (plan.status === "shared") throw cliShareRefusal();
  if (plan.status === "unknown-path") {
    throw cliAttachmentPathRefusal({ run: "Run it with overwrite and without dry-run" });
  }
  return {
    summary: `Would export ${file.path} to ${plan.path} (${plan.replaces ? "replacing the file there" : "no file is there yet"}).`,
    effect: plan.replaces ? "changed" : "created",
    paths: [plan.path],
    data: { note: file.path, output_destination: outputName(app, settings), replaces: plan.replaces, ...lookData(app.desktopPrintReady ? "theme" : "plain", profile) },
  };
}

async function runExport(app: PaperizeApp, call: CliCall): Promise<CliOutcome> {
  const { file, profile, settings } = asked(app, call);
  const result = await app.exportNote(file, { profile, settings, mayOpen: false });
  switch (result.status) {
    case "busy":
      throw new CliActionError("refused", "an export is already running", "Ask the status command until export_running is false.");
    case "empty":
      throw emptyRefusal(file.path);
    case "cancelled":
      throw new CliActionError("refused", "the export was cancelled in the app; nothing was written");
    case "shared":
      throw new CliActionError("failed", "the export went to the share dialog of the system instead of the vault", undefined, { effect: "unknown" });
    case "failed":
      console.error("Paperize: export failed", result.error);
      throw new CliActionError(
        "failed",
        `the export of ${file.path} failed${result.writing ? " while writing the file" : ""}: ${errorMessage(result.error)}`,
        "The developer console of Obsidian has the details.",
        { effect: result.writing ? "unknown" : "unchanged" },
      );
    case "saved":
      return {
        summary: `Exported ${file.path} to ${result.path}${result.replaced ? " (replacing the file there)" : ""}.`,
        details: [
          ...(result.fellBack ? ["The desktop print path failed: written in the plain style, the profile had no effect."] : []),
          ...(result.simplified > 0 ? [`Simplified in the plain style: ${result.simplified} element(s).`] : []),
          ...(result.droppedChars > 0 ? [`Characters missing from the PDF (not in the standard font): ${result.droppedChars}.`] : []),
          ...result.themeNotes.map((n) => themeNoteText(n, "en")),
        ],
        effect: result.replaced ? "changed" : "created",
        paths: [result.path],
        data: { note: file.path, output_destination: outputName(app, settings), replaced: result.replaced, theme: cliStateText(result.theme), ...lookData(result.engine, profile), fell_back: result.fellBack, simplified: result.simplified, dropped_chars: result.droppedChars },
      };
  }
}

/** `paperize:check`: whether this note can be exported and where the PDF would go. Reads only. */
async function check(app: PaperizeApp, call: CliCall): Promise<CliOutcome> {
  const file = cliTargetNote(call);
  const settings = { ...app.settings };
  const plan = await app.planExport(file, settings);
  const destination = outputName(app, settings);
  const engine: ExportEngine = app.desktopPrintReady ? "theme" : "plain";
  const path = plan.status === "planned" ? plan.path : null;
  const replaces = plan.status === "planned" ? plan.replaces : null;
  const summary = plan.status === "empty"
    ? `${file.path} has nothing to export: it is empty apart from its properties.`
    : plan.status === "shared"
      ? `${file.path} can be exported in the app only: the output destination is "Share / open in another app".`
      : plan.status === "unknown-path"
        ? `${file.path} can be exported; the place in the attachment folder is only known when writing.`
        : `${file.path} would be exported to ${plan.path} (${plan.replaces ? "replacing the file there" : "no file is there yet"}).`;
  return {
    summary,
    effect: "none",
    data: { note: file.path, empty: plan.status === "empty", output_destination: destination, path, replaces, ...lookData(engine, settings.printProfile) },
  };
}

export function paperizeCliActions(app: PaperizeApp): CliAction[] {
  return [
    {
      name: "export",
      description: "Export one Markdown note as a PDF to the output destination of the settings (beside the note, the attachment folder or the custom folder). "
        + "Every real run needs overwrite: with the default file name scheme a second export replaces the file, and the app asks before it does; the dry run says whether a file is there. "
        + "The file is not opened afterwards. The destination \"Share / open in another app\" is refused. The answer comes when the file is written.",
      writes: true,
      dryRun: true,
      confirm: "overwrite",
      scope: ["path", "file"],
      params: [PROFILE],
      writesTo: { description: "The output destination of the settings (beside the note, the attachment folder, or the custom folder).", state: "output_destination" },
      preview: (call) => previewExport(app, call),
      run: (call) => runExport(app, call),
    },
    {
      name: "check",
      description: "Say whether one note (path= or file=) can be exported and where the PDF would go, with what the settings say now. Reads only: renders nothing, writes nothing, creates no folder.",
      writes: false,
      scope: ["path", "file"],
      run: (call) => check(app, call),
    },
  ];
}

export function registerPaperizeCli(plugin: Plugin, app: PaperizeApp): CliRegistration {
  return registerCliActions(plugin, paperizeCliActions(app), { state: () => paperizeCliState(app) });
}
