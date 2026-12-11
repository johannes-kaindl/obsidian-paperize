// vendored from obsidian-kit@0.149.0, src/apps/paperize/obsidian/output-target.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
// Paperize — das geltende Ausgabeziel. Gelesen wird es immer hier: der gemeinsame Wert des Settings Assistant geht vor dem eigenen (Kit `readOutputTarget`), und der gespeicherte `outputMode` darf noch einen alten Namen tragen (`nextToNote`).
// Export, Probelauf, CLI und Einstellungsseite fragen diese eine Stelle, nicht die Felder.
import type { App } from "obsidian";
import { readOutputTarget, type OutputTarget } from "../../../kit-obsidian/output-destination-setting";
import type { PaperizeSettings } from "../core/settings";

export function paperizeOutputTarget(app: App, settings: Pick<PaperizeSettings, "outputMode" | "customFolder">): OutputTarget {
  return readOutputTarget(app, { destination: settings.outputMode, folder: settings.customFolder }, "besideNote");
}
