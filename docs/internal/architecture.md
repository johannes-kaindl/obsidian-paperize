---
plugin: paperize
bereich: internal
summary: "Modul-Layout und Schnittstellen."
---

# Aufbau von Paperize

Modul-Layout und Schnittstellen. Das Warum steht in `docs/internal/decisions.md`, die Regeln im Kern (`AGENTS.md`).

## Schichten

Das Plugin trägt keinen eigenen Fachcode (seit 2026-12-02). `src/obsidian/main.ts` ruft `mountPaperize(this)`; alles andere ist vendort und wird im obsidian-kit geändert (`src/apps/paperize`, dort auch die Tests `tests/apps/paperize/`).

- `src/vendor/kit-app/paperize/`: die App. `index.ts` (Einstieg, Befehle, Ribbon, Settings-Tab, Naht für Treiber: `plugin.settings`, `plugin.desktopPrint`, `plugin.exportActive`, `plugin.saveSettings`), `obsidian/app.ts` (Export-Ablauf, Rückfall), `obsidian/settings-tab.ts`, `core/` (pure: Einstellungs-Vorgaben, Ausgabeziel und Name), `strings.ts`, `css.ts` (`PAPERIZE_CSS`).
- `src/vendor/kit/` ist die vendorte pure Schicht (obsidian-kit und code-kit), `src/vendor/kit-obsidian/` die Obsidian-gekoppelte. Den Stand nennen die `VENDOR.json`, die Konfiguration steht in `tools/kit-sync.json`.
- Im Plugin selbst: `styles.css` (Kopie von `PAPERIZE_CSS`, `tests/wiring.test.ts` vergleicht sie), `scripts/` (GUI-Smoke, Druck-Matrix, Aufnahmen, Gate-Wächter), `fixtures/`.

## Vendor-Schichtung

`npm run check:pure` prüft `src/vendor` ohne `kit-obsidian` und `kit-app`, dazu `kit-app/paperize/core` (`scripts/check-pure.mjs`). Die Grenze verläuft bei „pure“, nicht bei „vendored“. Die PDF-Engine (`src/vendor/kit/pdf/`: Layout, Metrics, Writer, IR) ist die pure Engine aus obsidian-kit.

## Desktop-Weg (Chromium)

Das Kit-Modul `note-pdf-export` (`renderDesktopNotePdf`) rendert die Notiz über `withRenderedNote` (`.okit-render-note-host`), wartet auf die Diagramme, bettet Bilder und relative Schrift-URLs als `data:` ein, sammelt das CSS und baut ein eigenständiges Druck-Dokument, das `printHtmlToPdf` in einem unsichtbaren `<webview>` druckt. `app.ts` hält die Naht `desktopPrint` (Treiber setzen `null` und messen den Vektor-Weg) und fällt bei jedem Fehler außer Abbruch auf `renderVectorNotePdf` zurück. Ablauf und Messpunkte: `docs/SMOKE.md`.

## DOM→IR-Seam

`src/vendor/kit/pdf/dom-to-ir.ts` wandelt Obsidians gerenderten Markdown-DOM in die pure Block/Inline-IR um, der einzige Ort, an dem Obsidian-DOM und pure Engine sich berühren. Nicht unterstützte Elemente werden zu `{ type: 'unsupported' }`-Blöcken (Degradation, kein Abbruch); der Zähler treibt die Zusammenfassungs-Notice.

## Markdown-Umfang

Überschriften, Absätze, Bold/Italic/Inline-Code, verschachtelte Listen, Blockquotes, Callouts als Kasten, HR, Links, Bilder (zu JPEG re-encodiert), Codeblöcke, einfache Tabellen. Alles außerhalb (Mathe, Embeds, …) wird im Vektor-Weg vereinfacht dargestellt statt den Export scheitern zu lassen. Der Desktop-Weg druckt, was Obsidian zeichnet.

## Settings-Tab

`getSettingDefinitions()` ist die einzige Wahrheit; Obsidian zeichnet nativ (Floor 1.15.1). `SECTIONS` in `core/settings.ts` speist den Gruppen-Aufbau.

## Release-Weg

Releases entstehen auf GitHub Actions (`.github/workflows/release.yml`): ein SemVer-Tag ohne `v`-Präfix löst den Lauf aus, der das Plugin frisch aus dem getaggten Commit baut (`npm run gate`, inkl. `build`) und das Build-Ergebnis (`main.js`, `manifest.json`, `styles.css`) attestiert. Das attestierte Subjekt ist also kein committeter Quelltext, sondern der reproduzierbar erzeugte Output (Einordnung: `SECURITY.md`). `npm run release -- <version>` ruft das zentrale Tooling im Dach (`../tools/release/release.mjs`).
