// vendored from obsidian-kit@0.131.0, src/pure/theme-paper.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
import { themeRoleValues, type ThemeRole, type ThemeValues, type ThemeVariant } from "./theme-roles";
import { printTheme, type PrintMode } from "./print-profile";
import { contrastRatio, mixOver, parseCssColor, rgbToHex, type Rgba } from "./css-color";

/** Theme-Werte für ein **weißes Blatt**, das der Verbraucher selbst malt (Brief, Vektor-PDF; Runde C, Welle 42). Gehoben aus `apps/letterhead/core/letter-theme`,
 *  seit paperize denselben Weg geht.
 *
 *  Gelesen wird die helle Seite; liefert sie kein Paar aus Grund und Text, die dunkle, für Papier aufbereitet (`print-profile` dreht die Helligkeit). „Wie am
 *  Bildschirm“ (`screen`) gilt nur, wenn die helle Seite das Paar hat **und** ihr Text auf Weiß mindestens 4,5:1 erreicht, sonst wie Farbdruck. */

const WHITE: Rgba = { r: 255, g: 255, b: 255, a: 1 };
const MIN_CONTRAST = 4.5;

function onPaper(value: string | undefined): Rgba | null {
  const c = value === undefined ? null : parseCssColor(value);
  return c === null ? null : mixOver(c, WHITE);
}

/** Eine Farbe als `#rrggbb`, über Weiß gelegt; `undefined`, wenn der Wert keine einzelne Farbe ist. */
export function paperHex(value: string | undefined): string | undefined {
  const c = onPaper(value);
  return c === null ? undefined : rgbToHex([c.r, c.g, c.b]);
}

const hasPair = (values: ThemeValues, side: ThemeVariant): boolean => {
  const r = themeRoleValues(values, side);
  return onPaper(r.text) !== null && onPaper(r.background) !== null;
};

/** Die Rollen des Themes für ein weißes Blatt (siehe Modulkopf); `null`: das Theme gibt keine Farben. Die Werte sind ungeprüft: nur über {@link paperHex} verwenden. */
export function themeRolesForPaper(values: ThemeValues, profile: PrintMode | "screen"): Partial<Record<ThemeRole, string>> | null {
  const side: ThemeVariant | null = hasPair(values, "light") ? "light" : hasPair(values, "dark") ? "dark" : null;
  if (side === null) return null;
  const read = themeRoleValues(values, side);
  const text = onPaper(read.text) ?? WHITE;
  const asScreen = side === "light" && profile === "screen" && contrastRatio(text, WHITE) >= MIN_CONTRAST;
  return asScreen ? read : themeRoleValues(printTheme(values, profile === "screen" ? "color" : profile, side), "light");
}
