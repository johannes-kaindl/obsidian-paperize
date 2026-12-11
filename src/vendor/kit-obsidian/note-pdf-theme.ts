// vendored from obsidian-kit@0.149.0, src/obsidian/note-pdf-theme.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
import type { App } from "obsidian";
import { parseCssColor } from "../kit/css-color";
import type { ThemeCssFinding } from "../kit/theme-css-check";
import { mapThemeValues, type ThemeValues, type ThemeVariant } from "../kit/theme-roles";
import { CALLOUT_COLORS } from "../kit/pdf/callout-kinds";
import type { DesktopProfile, PageColors } from "../kit/pdf/note-export-core";
import type { LayoutOptions } from "../kit/pdf/options";
import { paperHex, themeRolesForPaper } from "../kit/theme-paper";
import type { DesktopNotePdfTheme } from "./note-pdf-export";
import { readActiveTheme } from "./obsidian-themes";
import type { ExportTheme } from "./theme-export";
import { ACTIVE_THEME_KEY, INSTALLED_THEME_PREFIX } from "./theme-source-store";

/** Das gewählte Theme eines Exports (`readExportTheme`) für die zwei Wege von `note-pdf-export` (Runde C, Welle 42, Entscheidung E7).
 *
 *  **Desktop-Druck:** Obsidians Dokument trägt das aktive Theme schon; ist es gewählt, kommt nur für den Farbdruck seine helle Seite dazu. Jedes andere Theme und jede
 *  Theme-Datei ersetzt das Stilblatt des aktiven durch den **rohen** Theme-Text (ein PDF trägt keinen CSS-Text). Findet `checkThemeCss` darin etwas, das laden würde, bleibt
 *  der Text draußen und es gelten nur seine wörtlichen Werte (`skippedRaw` nennt die Zeilen).
 *
 *  **Vektor-Weg** (iPhone, iPad, Rückfall): nur Farben, auf das weiße Blatt gerechnet (`theme-paper`); Schriften bleiben die Standardschriften des PDF.
 *
 *  Ohne Werte (eingebauter Stil, unlesbares Theme) ändert sich nichts außer dem eigenen CSS am Desktop. Wirft nie. */

export interface NotePdfVectorTheme {
  colors?: Partial<LayoutOptions["colors"]>;
  calloutColors?: Record<string, string>;
}

export interface NotePdfTheme {
  desktop: DesktopNotePdfTheme;
  vector: NotePdfVectorTheme;
  /** Der Theme-Text blieb draußen, weil er laden würde; `null`: nichts weggelassen. */
  skippedRaw: ThemeCssFinding[] | null;
}

const VARIANTS: readonly ThemeVariant[] = ["light", "dark"];

/** Die wörtlichen Werte beider Seiten als Regeln; was nicht sicher schreibbar ist (`var()`, `url()`), fehlt. */
function declarationsCss(values: ThemeValues): string {
  return VARIANTS.map((v) => {
    const mapping = Object.fromEntries([...values[v].keys()].map((n) => [n, n as `--${string}`]));
    const lines = mapThemeValues(values, mapping, v).entries.map(([n, value]) => `${n}: ${value};`);
    return lines.length === 0 ? "" : `body.theme-${v} {\n${lines.join("\n")}\n}`;
  }).filter((rule) => rule !== "").join("\n");
}

/** So viele Verweise (auch über Rückfallwerte) folgt {@link followVar}; die Grenze beendet auch jeden Zyklus. */
const VAR_MAX_DEPTH = 10;
const VAR_MAX_LENGTH = 1000;

/** `true`, wenn die Klammern in `text` für sich aufgehen: sonst gehört das Ende zu einem zweiten Ausdruck (`var(--a, red) var(--b)`). */
function balanced(text: string): boolean {
  let depth = 0;
  for (const c of text) {
    if (c === "(") depth++;
    else if (c === ")" && --depth < 0) return false;
  }
  return depth === 0;
}

/** Folgt `var(--name, rückfall)` innerhalb der Werte einer Seite des Themes bis zu einer Farbe; `null`, wenn dort keine steht. Das Probe-Element im Hauptfenster
 *  trüge die Variablen des aktiven und nicht des gewählten Themes. Nur ein Wert, der als Ganzes ein `var()` ist; `rgb(var(--x))` bleibt unaufgelöst. */
function followVar(side: ReadonlyMap<string, string>, value: string, depth = 0): string | null {
  const v = value.trim();
  if (v.length > VAR_MAX_LENGTH) return null;
  const ref = /^var\(\s*(--[^\s,()]+)\s*(?:,([\s\S]*))?\)$/i.exec(v);
  if (ref === null) return parseCssColor(v) !== null ? v : null;
  const [, name = "", fallback] = ref;
  if (depth >= VAR_MAX_DEPTH || (fallback !== undefined && !balanced(fallback))) return null;
  const target = side.get(name);
  const found = target === undefined ? null : followVar(side, target, depth + 1);
  return found ?? (fallback === undefined ? null : followVar(side, fallback, depth + 1));
}

function pageColorsOf(app: App, values: ThemeValues): PageColors {
  const dark = app.workspace.containerEl.ownerDocument.body.classList.contains("theme-dark");
  const side = values[dark ? "dark" : "light"];
  const literal = (name: string): string | null => {
    const value = side.get(name);
    return value === undefined ? null : followVar(side, value);
  };
  // Ohne eigenen gedämpften Ton trägt die Textfarbe des Themes die Seitenzahl: sie ist auf seinem Grund lesbar.
  return { background: literal("--background-primary"), muted: literal("--text-muted") ?? literal("--text-normal") };
}

const CALLOUT_SIGNALS: readonly (readonly ["info" | "good" | "warning" | "error", readonly string[]])[] = [
  ["info", ["note", "info", "todo"]], ["good", ["success"]], ["warning", ["question", "warning"]], ["error", ["failure", "danger", "bug"]],
];
const MONO_OTHER = "#555555";

function vectorTheme(values: ThemeValues, profile: DesktopProfile): NotePdfVectorTheme {
  const roles = themeRolesForPaper(values, profile);
  if (roles === null) return {};
  const found: Partial<LayoutOptions["colors"]> = {
    text: paperHex(roles.text), muted: paperHex(roles.textMuted), rule: paperHex(roles.border), tableBorder: paperHex(roles.border),
    codeBg: paperHex(roles.codeBackground ?? roles.surface),
  };
  const colors = Object.fromEntries(Object.entries(found).filter(([, v]) => v !== undefined)) as Partial<LayoutOptions["colors"]>;
  const calloutColors: Record<string, string> = {};
  if (profile === "mono") for (const kind of Object.keys(CALLOUT_COLORS)) calloutColors[kind] = MONO_OTHER;
  for (const [role, kinds] of CALLOUT_SIGNALS) {
    const hex = paperHex(roles[role]);
    if (hex !== undefined) for (const kind of kinds) calloutColors[kind] = hex;
  }
  return { colors, ...(Object.keys(calloutColors).length > 0 ? { calloutColors } : {}) };
}

export async function notePdfTheme(app: App, theme: ExportTheme, profile: DesktopProfile): Promise<NotePdfTheme> {
  const desktop: DesktopNotePdfTheme = theme.custom === "" ? {} : { custom: theme.custom };
  const values = theme.values;
  if (values === null) return { desktop, vector: {}, skippedRaw: null };
  desktop.light = values.light;
  const vector = vectorTheme(values, profile);

  let activeName = "";
  let activeCss = "";
  try {
    const active = await readActiveTheme(app.vault.adapter, app.vault.configDir);
    if (active.installed !== null) {
      activeName = active.installed.name;
      activeCss = await app.vault.adapter.read(active.installed.cssPath);
    }
  } catch { /* unbekannt, was aktiv ist: das gewählte Theme legt sich darüber */ }
  if (theme.key === ACTIVE_THEME_KEY || (activeName !== "" && theme.key === `${INSTALLED_THEME_PREFIX}${activeName}`)) return { desktop, vector, skippedRaw: null };

  if (activeCss !== "") desktop.dropActiveCss = activeCss;
  const raw = values.raw;
  const loads = raw !== undefined && values.findings.length > 0;
  desktop.css = raw !== undefined && !loads ? raw : declarationsCss(values);
  desktop.pageColors = pageColorsOf(app, values);
  return { desktop, vector, skippedRaw: loads ? [...values.findings] : null };
}
