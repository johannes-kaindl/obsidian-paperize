// vendored from obsidian-kit@0.174.0, src/apps/paperize/index.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
// Paperize als App im Kit (Welle 40, Umzugs-Pilot obsidian-paperize): der Einstieg `mountPaperize(plugin)`. Das Plugin trägt nur noch Manifest, `main.ts` (`extends Plugin`, ruft `mountPaperize`), `styles.css` (Kopie von
// `PAPERIZE_CSS` aus `css.ts`; der Einstieg reicht die Konstante nicht weiter, sonst stünde das CSS zusätzlich in `main.js`) und Doku; alles andere liegt hier und wird per `tools/kit-sync` nach `src/vendor/kit-app/paperize/` vendort. Kein Export über das Haupt-Barrel (eine App gehört einem Plugin).
//
// `mountPaperize` registriert die Texte und die Sprache, lädt die Einstellungen, legt Ribbon-Knopf, Befehle, die Befehle am Obsidian-CLI (`obsidian/cli.ts`; Ergebnis in `app.cli`) und den Settings-Tab an. Die Naht für Treiber (GUI-Smoke, Druck-Matrix) bleibt, wie sie am Plugin war:
// `plugin.settings`, `plugin.desktopPrint` (setzbar; `null` = Vektor-Weg pur), `plugin.exportActive(profile?)`, `plugin.saveSettings()`.
import { Platform, type Plugin } from "obsidian";
import { t } from "../../kit/i18n";
import { initPluginLanguage } from "../../kit-obsidian/plugin-language";
import { watchOutputTarget } from "../../kit-obsidian/output-destination-setting";
import { refreshSettingsTab } from "../../kit-obsidian/settings_walker";
import { exportCommands } from "../../kit/pdf/note-export-core";
import { PAPERIZE_STRINGS_DE, PAPERIZE_STRINGS_EN } from "./strings";
import { PaperizeApp } from "./obsidian/app";
import { PaperizeSettingTab } from "./obsidian/settings-tab";
import { registerPaperizeCli } from "./obsidian/cli";
import type { PaperizeSettings } from "./core/settings";
import type { DesktopProfile } from "../../kit/pdf/note-export-core";
import type { printHtmlToPdf } from "../../kit-obsidian/print-to-pdf";
import { watchExternalSettings } from "../../kit-obsidian/external-settings";

/** Was `mountPaperize` am Plugin-Objekt bereitstellt (die Naht für Treiber und Tests). */
export interface PaperizeSeam {
  settings: PaperizeSettings;
  desktopPrint: typeof printHtmlToPdf | null;
  exportActive(profile?: DesktopProfile): Promise<void>;
  saveSettings(): Promise<void>;
}

export async function mountPaperize(plugin: Plugin): Promise<PaperizeApp> {
  const app = new PaperizeApp(plugin);
  // Die Sprache vor jedem sichtbaren Text: Obsidian liest Befehlsnamen nur beim Registrieren.
  initPluginLanguage({ strings: { en: PAPERIZE_STRINGS_EN, de: PAPERIZE_STRINGS_DE } });
  // Vor dem ersten loadData: Sync vom anderen Gerät neu einlesen (Kit `external-settings`).
  const external = watchExternalSettings(plugin, () => app.settings, (data) => { app.reloadSettings(data); });
  await external.start(async () => {
    await app.loadSettings();
    Object.defineProperties(plugin, {
      settings: { get: () => app.settings, set: (v: PaperizeSettings) => { app.settings = v; }, configurable: true },
      desktopPrint: { get: () => app.desktopPrint, set: (v: typeof printHtmlToPdf | null) => { app.desktopPrint = v; }, configurable: true },
      exportActive: { value: (profile?: DesktopProfile) => app.exportActive(profile), configurable: true },
      saveSettings: { value: () => app.saveSettings(), configurable: true },
    });
    plugin.addRibbonIcon("file-down", t("cmd.export"), () => { void app.exportActive(); });
    for (const c of exportCommands(Platform.isDesktopApp)) {
      plugin.addCommand({ id: c.id, name: t(c.nameKey), callback: () => { void app.exportActive(c.profile ?? undefined); } });
    }
    app.cli = registerPaperizeCli(plugin, app);
    const tab = new PaperizeSettingTab(plugin.app, plugin, app);
    plugin.addSettingTab(tab);
    app.settingTab = tab;
    // Das gemeinsame Ausgabeziel (Settings Assistant) kann sich ändern, solange die Seite offen ist: die Zeilen zeigen den Wert, der gilt.
    watchOutputTarget(plugin.app, plugin, () => { refreshSettingsTab(tab); });
  });
  return app;
}

export { PAPERIZE_STRINGS_EN, PAPERIZE_STRINGS_DE } from "./strings";
export { DEFAULT_SETTINGS, type PaperizeSettings, type OutputMode } from "./core/settings";
