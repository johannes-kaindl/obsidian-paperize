// vendored from obsidian-kit@0.164.0, src/apps/paperize/obsidian/settings-tab.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
// Paperize — Settings-Tab (Welle 40, Umzugs-Pilot; gehoben aus obsidian-paperize@0.6.2 `src/obsidian/settings.ts`, Teil Tab; Welle 43: Bereiche über die Kit-Übersicht). Deklarativ: `getSettingDefinitions()` ist die ganze Seite, Obsidian (Floor 1.15.1)
// zeichnet sie selbst; ein `display()` und der Nachzeichner der klassischen Setting-API sind entfallen (samt einklappbaren Sektionen, die es nur dort gab). Die Seite besteht aus Bereichen (`areas()`, Kit `settingsOverviewDefinitions`): die Fachbereiche des PDF
// (Seite, Typografie, Inhalt, Umbruch), dann Ablage (Ausgabeziel, Dateinamen-Schema) und Darstellung (Theme, Druckprofil, eigenes CSS, Schrift, Druckgröße). Wer eine Einstellung hinzufügt, ergänzt `areas()`. Die Hilfe-Zeile setzt die Übersicht.
import { App, Platform, Plugin, PluginSettingTab } from "obsidian";
import type { SettingControl, SettingDefinitionItem, SettingDefinitionRender } from "obsidian";
import { getLang, t } from "../../../kit/i18n";
import { refreshSettingsTab } from "../../../kit-obsidian/settings_walker";
import { rawSettingItem } from "../../../kit-obsidian/setting-rows";
import { filenameTemplateSettingDefinition } from "../../../kit-obsidian/filename-template-setting";
import { outputDestinationSettingDefinitions } from "../../../kit-obsidian/output-destination-setting";
import { installSettingsOverviewRefresh, settingsOverviewDefinitions, type SettingsArea } from "../../../kit-obsidian/settings-overview";
import { DEFAULT_FILENAME_TEMPLATE, normalizeDesktopProfile } from "../../../kit/pdf/note-export-core";
import { printSizeSettingDefinition, resolveThemeSettingStrings, themeSettingDefinitions } from "../../../kit-obsidian/theme-settings";
import { exportThemeSettingStrings } from "../../../kit-obsidian/theme-export";
import type { ThemeSourceStore } from "../../../kit-obsidian/theme-source-store";
import { PDF_THEME_FRONTMATTER, pdfThemeStore } from "./theme";
import { paperizeOutputTarget } from "./output-target";
import { FILENAME_OPTIONS, FILENAME_SAMPLE } from "../core/output";
import { DEFAULT_PRINT_SIZE_PT, DEFAULT_SETTINGS, type PaperizeSettings } from "../core/settings";

/** GitHub-Repo-Name, nicht die Plugin-ID (`paperize`). */
export const PAPERIZE_REPO = "obsidian-paperize";

/** Das, was der Tab vom Besitzer der Einstellungen braucht. */
export interface PaperizeSettingsHost { settings: PaperizeSettings; saveSettings: () => Promise<void> }

export class PaperizeSettingTab extends PluginSettingTab {
  private store: ThemeSourceStore | null = null;

  constructor(app: App, plugin: Plugin, private host: PaperizeSettingsHost) {
    super(app, plugin);
    installSettingsOverviewRefresh(this, () => this.areas(), plugin);
  }

  private get lang(): "en" | "de" { return getLang() === "de" ? "de" : "en"; }

  /** Theme, Themen-Ordner, Druckprofil und eigenes CSS (die Zeilen der Theme-Quelle). */
  private themeRows(): SettingDefinitionRender[] {
    const s = this.host.settings;
    this.store ??= pdfThemeStore(this.app, () => this.host.settings);
    const field = (key: "theme" | "themesFolder" | "customCss") => ({
      value: () => this.host.settings[key],
      onChange: async (v: string) => { this.host.settings[key] = v; await this.host.saveSettings(); },
    });
    return themeSettingDefinitions({
      app: this.app, store: this.store, ownKey: PDF_THEME_FRONTMATTER,
      theme: field("theme"), folder: field("themesFolder"), customCss: field("customCss"),
      print: { value: () => s.printProfile, onChange: async (v) => { this.host.settings.printProfile = normalizeDesktopProfile(v); await this.host.saveSettings(); } },
      strings: {
        ...exportThemeSettingStrings(this.lang),
        themeDesc: t(Platform.isDesktopApp ? "settings.theme.desc" : "settings.theme.descMobile"),
        printDesc: t("settings.print.desc"),
        cssDesc: `${resolveThemeSettingStrings(exportThemeSettingStrings(this.lang)).cssDesc} ${t("settings.css.desc")}`,
      },
    });
  }

  /** Ablage: die zwei Zeilen des Ausgabeziels (Kit), danach „PDF öffnen“ und das Dateinamen-Schema mit Vorschau (Kit). */
  private storageRows(): SettingDefinitionItem[] {
    const s = this.host.settings;
    return [
      ...outputDestinationSettingDefinitions({
        app: this.app, lang: this.lang, fallback: "besideNote", desc: t("settings.output.desc"),
        destination: { value: () => s.outputMode, onChange: async (value) => { s.outputMode = value; await this.host.saveSettings(); } },
        folder: { value: () => s.customFolder, onChange: async (value) => { s.customFolder = value.trim(); await this.host.saveSettings(); } },
        refresh: () => { refreshSettingsTab(this); },
      }),
      // Teilen hat keine Datei zum Öffnen. Die Zeile fehlt dann, statt ausgeblendet zu sein (die Definitionen werden bei jedem Zeichnen neu gelesen).
      ...(paperizeOutputTarget(this.app, s).destination !== "share"
        ? [rawSettingItem({ name: t("settings.openAfter.name"), control: { type: "toggle", key: "openAfter" } })]
        : []),
      // Vorschau und Export rechnen mit denselben Optionen (`FILENAME_OPTIONS`); das gespeicherte Schema wird nie umgeschrieben.
      filenameTemplateSettingDefinition({
        value: () => s.filenameTemplate,
        onChange: async (value) => { s.filenameTemplate = value; await this.host.saveSettings(); },
        sample: () => FILENAME_SAMPLE,
        filename: FILENAME_OPTIONS, extension: ".pdf", placeholder: DEFAULT_FILENAME_TEMPLATE,
        desc: t("settings.filename.desc"),
        lang: this.lang,
      }),
    ];
  }

  /** Die Bereiche der Seite (Kit `settingsOverviewDefinitions`): die Fachbereiche des PDF, dann Ablage und Darstellung. Verbindung und Erweitert haben keine Zeilen und entfallen. Bei jedem Zeichnen frisch aufgerufen. */
  private areas(): SettingsArea[] {
    const slider = (
      key: string, min: number, max: number, step: number, unit = "",
    ): SettingControl => ({ type: "slider", key, min, max, step,
      // Ersetzt setDynamicTooltip(): der Wert steht dauerhaft im Namen.
      displayFormat: (v: number) => `${v}${unit}` } as unknown as SettingControl);

    // Der Hinweis „gilt nur im Vektor-Weg“ ist nur am Desktop sinnvoll; dort wirken die Zeilen nicht.
    const vectorHint = Platform.isDesktopApp ? t("settings.vectorOnly.hint") : "";
    const withHint = (desc?: string): string | undefined => [desc, vectorHint].filter(Boolean).join(" ") || undefined;
    const area = (key: "page" | "type" | "content" | "pagination", items: SettingDefinitionItem[]): SettingsArea =>
      ({ kind: "fach", name: t(`settings.section.${key}`), desc: t(`settings.area.${key}.desc`), items });

    return [
      area("page", [
        { name: t("settings.pageSize.name"), control: { type: "dropdown", key: "pageSize", options: { A4: "A4", Letter: "Letter" } } },
        // Untergrenze 12mm, nicht das theoretische Engine-Minimum: unter ~11mm unterem Rand
        // fallen die Fusszeilen-/Seitenzahl-Zeichnungen mit festem Offset von der Seite.
        // 38 Stufen: ein Zahlenfeld statt Schieber (UI-STANDARD §8), Grenzen und Einheit in der Beschreibung; außerhalb speichert Obsidian nichts.
        { name: t("settings.margins.name"), desc: t("settings.margins.desc"), control: { type: "number", key: "marginMm", min: 12, max: 50, step: 1, defaultValue: DEFAULT_SETTINGS.marginMm } },
      ].map(rawSettingItem)),

      area("type", [
        { name: t("settings.lineHeight.name"), desc: withHint(t("settings.lineHeight.desc")), control: slider("lineHeight", 1.0, 2.0, 0.05) },
        { name: t("settings.imageWidth.name"), desc: t("settings.imageWidth.desc"), control: slider("imageMaxWidthPct", 25, 100, 5, " %") },
      ]),

      area("content", [
        { name: t("settings.title.name"), desc: t("settings.title.desc"), control: { type: "toggle", key: "showTitle" } },
        { name: t("settings.frontmatter.name"), desc: t("settings.frontmatter.desc"), control: { type: "toggle", key: "showFrontmatter" } },
        { name: t("settings.pageNumbers.name"), control: { type: "toggle", key: "pageNumbers" } },
        { name: t("settings.footer.name"), control: { type: "toggle", key: "runningHeaderFooter" } },
      ].map(rawSettingItem)),

      area("pagination", [
        { name: t("settings.pagebreak.name"), desc: t("settings.pagebreak.desc"), control: { type: "text", key: "pageBreakMarker" } },
        { name: t("settings.keepTables.name"), desc: t("settings.keepTables.desc"), control: { type: "toggle", key: "keepTablesTogether" } },
        { name: t("settings.repeatHeader.name"), desc: t("settings.repeatHeader.desc"), control: { type: "toggle", key: "repeatTableHeader" } },
        { name: t("settings.keepImages.name"), desc: t("settings.keepImages.desc"), control: { type: "toggle", key: "keepImagesTogether" } },
        { name: t("settings.keepCode.name"), desc: t("settings.keepCode.desc"), control: { type: "toggle", key: "keepCodeTogether" } },
        { name: t("settings.orphan.name"), desc: t("settings.orphan.desc"), control: slider("headingKeepWithLines", 0, 10, 1) },
      ].map(rawSettingItem)),

      { kind: "storage", items: this.storageRows() },
      {
        kind: "appearance",
        items: [
          ...this.themeRows(),
          // Schrift und Druckgröße gehören zur Darstellung (wie bei letterhead), nicht zu einem Fachbereich.
          { name: t("settings.font.name"), desc: withHint(t("settings.font.desc")), control: { type: "dropdown", key: "fontChoice", options: {
            sans: "Sans (Helvetica)", serif: "Serif (Times)", mono: "Mono (Courier)",
          } } },
          // Ein PDF-Theme trägt keine Größe (nur Farben): ohne eigenen Wert gilt die Größe der Engine, und der Regler zeigt sie als „Standard“.
          printSizeSettingDefinition({
            value: () => this.host.settings.baseSizePt,
            onChange: async (value) => { this.host.settings.baseSizePt = value; await this.host.saveSettings(); },
            themeSize: () => DEFAULT_PRINT_SIZE_PT,
            desc: withHint(t("settings.fontSize.desc")),
            lang: this.lang,
            texts: { themeValue: t("settings.fontSize.standard"), reset: t("settings.fontSize.reset") },
          }),
        ],
      },
    ];
  }

  /** Die ganze Seite: Hilfe-Zeile und Bereiche (Kit). Bei jedem Zeichnen neu gelesen. */
  getSettingDefinitions(): SettingDefinitionItem[] {
    return settingsOverviewDefinitions({ help: { repo: PAPERIZE_REPO }, areas: this.areas(), lang: this.lang, layout: {
      tab: this,
      value: () => this.host.settings.settingsLayout,
      onChange: async (value) => {
        const before = this.host.settings.settingsLayout;
        this.host.settings.settingsLayout = value;
        try { await this.host.saveSettings(); } catch (e) { this.host.settings.settingsLayout = before; throw e; }
      },
    } });
  }

  getControlValue(key: string): unknown {
    return (this.host.settings as unknown as Record<string, unknown>)[key];
  }

  async setControlValue(key: string, value: unknown): Promise<void> {
    (this.host.settings as unknown as Record<string, unknown>)[key] = value;
    await this.host.saveSettings();
  }
}
