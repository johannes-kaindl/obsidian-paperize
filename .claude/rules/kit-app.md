---
paths:
  - "src/obsidian/main.ts"
  - "src/vendor/**"
  - "scripts/gui-smoke.ts"
  - "scripts/print-matrix.ts"
---

# Die App `paperize` im Kit — Gotchas

Der Code liegt in obsidian-kit (`src/apps/paperize`, Engine unter `src/pure/pdf`) und wird dort geändert, nie unter `src/vendor/`. Diese Fallen gelten für den, der ihn ändert oder hier misst.

## Desktop-Druckweg (die Messung hat sie gezeigt)

- **Ein leeres PDF entsteht ohne Fehler, und die Größe trennt es nicht von einem gesunden** (kaputt 786 bis 6495 Bytes, gesund 5780 bis 7603). Gründe: `body > :not(.print) { display: none }` aus Obsidians Druck-CSS, danach `contain` am `body`. Der Kit-Fühler `PRINT_CONTENT_PROBE` zählt sichtbaren Text und Medien; Text mit transparenter Farbe erkennt er nicht.
- **Obsidians Druck-CSS muss raus, und die Rücksetzung muss dasselbe leisten** (`obsidianPrintResetCss()` setzt u. a. `contain: initial`; ohne bleibt das PDF leer). **`@page` kennt keine CSS-Variablen:** Farben werden aus einem Probe-Element gelesen und ausgeschrieben.
- **Ein Ergebnis mit Field Report belegt kein anderes Theme;** die Druck-Matrix fährt deshalb auch Obsidian-Standard. **Thema und Modus vor dem Start in `appearance.json` setzen** und am `body` gegenlesen.
- **M11 (verdecktes Fenster) braucht die Kontrolle `visibilityState` `hidden`;** vor dem Verstecken `releaseFokusEmulation` rufen.
- **Der GUI-Smoke liest `(…) Tj` im Klartext und kann Chromium-PDFs nicht lesen:** er schaltet den Druck ab (`plugin.desktopPrint = null`), die Druck-Matrix liest mit Poppler.
- **Store-Lint:** `activeDocument`/`activeWindow`, kein `innerHTML`-Schreiben, keine Inline-Styles, kein CSS-Selektor `webview`, kein `require()`.

## Export-DOM

- **Das Export-DOM ist nicht das Preview-DOM.** In einem abgehängten Container bleibt ein Callout-Icon ein nacktes `<svg>` ohne Klasse; ein am Preview-Markup geschriebener Test war 2026-08-04 grün, während das PDF `[Grafik]` zeigte. Wer DOM-Verhalten für den Export prüft, misst am Export.

## Dateiname, Pfade, Einstellungen

- **Die Zeichenklasse `INVALID` in `filename-template` ist load-bearing** und steht byte-gleich in letterhead und yijing-oracle: ein Zeichen mehr oder weniger benennt bestehende Exporte still um. Nach jeder Hebung im Diff ansehen.
- **`{version}` zählt nur in `nextToNote` und `customFolder`;** im Anhang-Modus löst Obsidian Kollisionen selbst auf. **Ordner-Anteile normalisiert `vault-path`, der Dateiname nur das Schema:** `joinVaultPath` säubert den Namen nicht, und `vaultDirname` fängt die `-1`-Falle bei Dateien in der Vault-Wurzel.
- **Begrenzte Zahlenwerte gehören in einen Slider** (`displayFormat` zeigt den Wert), nicht in ein Textfeld, dessen Guard eine Eingabe still verwirft. **Bedingte Zeilen weglassen statt `visible` setzen** (gemessen unter 1.13.7 wertete der native Renderer `visible` am Gruppen-Item nicht aus; unter 1.15.1 nicht neu gemessen).
- **Die Obsidian-Version zur Laufzeit messen** (`require('electron').ipcRenderer.sendSync('version')`), nicht aus `Info.plist`.
