// vendored from obsidian-kit@0.132.0, src/apps/paperize/obsidian/settings-tab.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
// Paperize — Settings-Tab (Welle 40, Umzugs-Pilot; gehoben aus obsidian-paperize@0.6.2 `src/obsidian/settings.ts`, Teil Tab). Deklarativ: `getSettingDefinitions()` ist die ganze Seite, Obsidian (Floor 1.15.1) zeichnet sie selbst;
// ein `display()` und der Nachzeichner der klassischen Setting-API sind entfallen (samt einklappbaren Sektionen, die es nur dort gab). Wer eine Einstellung hinzufügt, ergänzt `groups()`. Die Hilfe-Zeile ist die Kit-Zeile (`helpSettingDefinitionFor`).
import { App, Platform, Plugin, PluginSettingTab } from "obsidian";
import type { SettingControl, SettingDefinitionGroup, SettingDefinitionItem, SettingGroupItem } from "obsidian";
import { getLang, t } from "../../../kit/i18n";
import { refreshSettingsTab } from "../../../kit-obsidian/settings_walker";
import { helpSettingDefinitionFor } from "../../../kit-obsidian/help-setting";
import { DEFAULT_FILENAME_TEMPLATE, normalizeDesktopProfile } from "../../../kit/pdf/note-export-core";
import { resolveThemeSettingStrings, themeSettingDefinitions } from "../../../kit-obsidian/theme-settings";
import { exportThemeSettingStrings } from "../../../kit-obsidian/theme-export";
import type { ThemeSourceStore } from "../../../kit-obsidian/theme-source-store";
import { PDF_THEME_FRONTMATTER, pdfThemeStore } from "./theme";
import { SECTIONS, type PaperizeSettings } from "../core/settings";

/** GitHub-Repo-Name, nicht die Plugin-ID (`paperize`). */
export const PAPERIZE_REPO = "obsidian-paperize";

/** Das, was der Tab vom Besitzer der Einstellungen braucht. */
export interface PaperizeSettingsHost { settings: PaperizeSettings; saveSettings: () => Promise<void> }

function helpDefinition() {
  return helpSettingDefinitionFor({ repo: PAPERIZE_REPO, lang: getLang() });
}

/** Eine deklarative Gruppe, um ihren Sektions-Key erweitert (Obsidians eigener Typ hat kein Feld dafür; die Tests ordnen die Gruppen danach). Als typisierte Variable gebaut (nicht als Literal an einer
 *  SettingDefinitionItem-Position), damit die Zusatz-Eigenschaft kein Excess-Property-Fehler wird. Muster uebernommen aus kuro-gamification/src/settings/SettingsTab.ts, 2026-08-14. */
type PaperizeGroup = SettingDefinitionGroup & { key: string };

export class PaperizeSettingTab extends PluginSettingTab {
  private store: ThemeSourceStore | null = null;

  constructor(app: App, plugin: Plugin, private host: PaperizeSettingsHost) {
    super(app, plugin);
  }

  /** Theme, Themen-Ordner, Druckprofil und eigenes CSS (die Zeilen der Theme-Quelle). */
  private themeRows(): SettingGroupItem[] {
    const s = this.host.settings;
    this.store ??= pdfThemeStore(this.app, () => this.host.settings);
    const field = (key: "theme" | "themesFolder" | "customCss") => ({
      value: () => this.host.settings[key],
      onChange: async (v: string) => { this.host.settings[key] = v; await this.host.saveSettings(); },
    });
    const lang = getLang() === "de" ? "de" : "en";
    return themeSettingDefinitions({
      app: this.app, store: this.store, ownKey: PDF_THEME_FRONTMATTER,
      theme: field("theme"), folder: field("themesFolder"), customCss: field("customCss"),
      print: { value: () => s.printProfile, onChange: async (v) => { this.host.settings.printProfile = normalizeDesktopProfile(v); await this.host.saveSettings(); } },
      strings: {
        ...exportThemeSettingStrings(lang),
        themeDesc: t(Platform.isDesktopApp ? "settings.theme.desc" : "settings.theme.descMobile"),
        printDesc: t("settings.print.desc"),
        cssDesc: `${resolveThemeSettingStrings(exportThemeSettingStrings(lang)).cssDesc} ${t("settings.css.desc")}`,
      },
    });
  }

  getSettingDefinitions(): SettingDefinitionItem[] {
    return [helpDefinition(), ...this.groups()];
  }

  getControlValue(key: string): unknown {
    return (this.host.settings as unknown as Record<string, unknown>)[key];
  }

  async setControlValue(key: string, value: unknown): Promise<void> {
    (this.host.settings as unknown as Record<string, unknown>)[key] = value;
    await this.host.saveSettings();
    // Die Ordner-Zeile haengt am Ausgabemodus: Struktur geaendert, also die Definitionen neu lesen lassen.
    if (key === 'outputMode') refreshSettingsTab(this);
  }

  /* ── Gruppen-Definitionen ─────────────────────────────────────────────── */

  private groups(): PaperizeGroup[] {
    const s = this.host.settings;
    const group = (key: string, items: SettingGroupItem[]): PaperizeGroup => {
      const def = SECTIONS.find((d) => d.key === key);
      const g: PaperizeGroup = { type: 'group', heading: t(def!.titleKey), items, key };
      return g;
    };
    const slider = (
      key: string, min: number, max: number, step: number, unit = '',
    ): SettingControl => ({ type: 'slider', key, min, max, step,
      // Ersetzt setDynamicTooltip(): der Wert steht dauerhaft im Namen.
      displayFormat: (v: number) => `${v}${unit}` } as unknown as SettingControl);

    // Der Hinweis „gilt nur im Vektor-Weg“ ist nur am Desktop sinnvoll; dort wirken die Zeilen nicht.
    const vectorHint = Platform.isDesktopApp ? t('settings.vectorOnly.hint') : '';
    const withHint = (desc?: string): string | undefined => [desc, vectorHint].filter(Boolean).join(' ') || undefined;

    return [
      group('output', [
        ...this.themeRows(),
        { name: t('settings.output.name'), control: { type: 'dropdown', key: 'outputMode', options: {
          nextToNote: t('settings.output.nextToNote'),
          attachmentFolder: t('settings.output.attachmentFolder'),
          customFolder: t('settings.output.customFolder'),
          share: t('settings.output.share'),
        } } },
        // Nur im passenden Modus sichtbar — dadurch braucht es keinen Hilfetext „nur bei X".
        // Die Zeile wird WEGGELASSEN statt per `visible` ausgeblendet; getSettingDefinitions() wird bei
        // jedem update() neu ausgewertet. (Der Grund von 2026-08-14, 1.13.7 werte `visible` an einem
        // Gruppen-Item nicht aus, gilt an 1.15.1 nicht mehr: Pilot settings-ohne-display (b).)
        ...(s.outputMode === 'customFolder'
          ? [{ name: t('settings.customFolder.name'), control: { type: 'folder', key: 'customFolder' } }]
          : []),
        ...(s.outputMode !== 'share'
          ? [{ name: t('settings.openAfter.name'), control: { type: 'toggle', key: 'openAfter' } }]
          : []),
        { name: t('settings.filename.name'), desc: t('settings.filename.desc'),
          control: { type: 'text', key: 'filenameTemplate', placeholder: DEFAULT_FILENAME_TEMPLATE } },
      ] as unknown as SettingGroupItem[]),

      group('page', [
        { name: t('settings.pageSize.name'), control: { type: 'dropdown', key: 'pageSize', options: { A4: 'A4', Letter: 'Letter' } } },
        // Untergrenze 12mm, nicht das theoretische Engine-Minimum: unter ~11mm unterem Rand
        // fallen die Fusszeilen-/Seitenzahl-Zeichnungen mit festem Offset von der Seite.
        { name: t('settings.margins.name'), control: slider('marginMm', 12, 50, 1, ' mm') },
      ] as unknown as SettingGroupItem[]),

      group('type', [
        { name: t('settings.font.name'), desc: withHint(t('settings.font.desc')), control: { type: 'dropdown', key: 'fontChoice', options: {
          sans: 'Sans (Helvetica)', serif: 'Serif (Times)', mono: 'Mono (Courier)',
        } } },
        { name: t('settings.fontSize.name'), desc: withHint(), control: slider('baseSizePt', 6, 24, 0.5, ' pt') },
        { name: t('settings.lineHeight.name'), desc: withHint(t('settings.lineHeight.desc')), control: slider('lineHeight', 1.0, 2.0, 0.05) },
        { name: t('settings.imageWidth.name'), desc: t('settings.imageWidth.desc'), control: slider('imageMaxWidthPct', 25, 100, 5, ' %') },
      ] as unknown as SettingGroupItem[]),

      group('content', [
        { name: t('settings.title.name'), desc: t('settings.title.desc'), control: { type: 'toggle', key: 'showTitle' } },
        { name: t('settings.frontmatter.name'), desc: t('settings.frontmatter.desc'), control: { type: 'toggle', key: 'showFrontmatter' } },
        { name: t('settings.pageNumbers.name'), control: { type: 'toggle', key: 'pageNumbers' } },
        { name: t('settings.footer.name'), control: { type: 'toggle', key: 'runningHeaderFooter' } },
      ] as unknown as SettingGroupItem[]),

      group('pagination', [
        { name: t('settings.pagebreak.name'), desc: t('settings.pagebreak.desc'), control: { type: 'text', key: 'pageBreakMarker' } },
        { name: t('settings.keepTables.name'), desc: t('settings.keepTables.desc'), control: { type: 'toggle', key: 'keepTablesTogether' } },
        { name: t('settings.repeatHeader.name'), desc: t('settings.repeatHeader.desc'), control: { type: 'toggle', key: 'repeatTableHeader' } },
        { name: t('settings.keepImages.name'), desc: t('settings.keepImages.desc'), control: { type: 'toggle', key: 'keepImagesTogether' } },
        { name: t('settings.keepCode.name'), desc: t('settings.keepCode.desc'), control: { type: 'toggle', key: 'keepCodeTogether' } },
        { name: t('settings.orphan.name'), desc: t('settings.orphan.desc'), control: slider('headingKeepWithLines', 0, 10, 1) },
      ] as unknown as SettingGroupItem[]),
    ];
  }
}
