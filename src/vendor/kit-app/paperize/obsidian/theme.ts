// vendored from obsidian-kit@0.149.0, src/apps/paperize/obsidian/theme.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
import type { App } from "obsidian";
import { readExportTheme, type ExportTheme } from "../../../kit-obsidian/theme-export";
import { ThemeSourceStore } from "../../../kit-obsidian/theme-source-store";
import { t } from "../../../kit/i18n";
import type { PaperizeSettings } from "../core/settings";

/** Die Theme-Quelle des PDF (Runde C): eingebaut ist der bisherige Weg (Desktop so, wie Obsidian die Notiz zeigt; Vektor-PDF in den festen Farben), dazu Themen-Ordner
 *  und Obsidian-Themes. Eine Notiz wählt mit `pdf-theme`, sonst `theme`. Gelesen wird nur beim Export und in den Einstellungen, nie beim Start. */

export const PDF_THEME_KEY = "standard";
export const PDF_THEME_FRONTMATTER = "pdf-theme";

export function pdfThemeStore(app: App, settings: () => PaperizeSettings): ThemeSourceStore {
  return new ThemeSourceStore({
    app,
    builtins: [{ key: PDF_THEME_KEY, label: t("theme.builtin") }],
    defaultKey: PDF_THEME_KEY,
    aliases: { default: PDF_THEME_KEY },
    folder: () => settings().themesFolder,
    customCss: () => settings().customCss,
    labelPrefix: "pdf",
  });
}

/** Das Theme eines Exports; `frontmatter` ist das der Notiz. */
export function readPdfTheme(app: App, settings: PaperizeSettings, frontmatter: Record<string, unknown>): Promise<ExportTheme> {
  return readExportTheme(pdfThemeStore(app, () => settings), { frontmatter, ownKey: PDF_THEME_FRONTMATTER, setting: settings.theme });
}
