---
plugin: paperize
bereich: internal
summary: "Verdichtete Design-Essenz zu den Regeln im Kern (AGENTS.md)."
---

# Entscheidungen — das Warum

Verdichtete Design-Essenz zu den Regeln im Kern (`AGENTS.md`). Vor dem Übernehmen einer Altentscheidung gilt: Grund aufsuchen, messen, ob er heute trägt.

## Nicht Zero-Build, `main.js` nicht committet

Anders als Letterhead (Zero-Build-Vanilla-JS) ist Paperize ein TS+esbuild-Projekt. `main.js` ist ein Build-Artefakt (`.gitignore`); der Release-Workflow baut es serverseitig aus dem getaggten Commit und attestiert das Ergebnis.

## Core-14-Schriften only (nur im Vektor-Weg)

Der Font-Layer der eigenen Engine nutzt ausschließlich die Adobe-Core-14-Standardschriften (Helvetica/Times/Courier-Familien) — keine eingebetteten Schriften, keine Custom-Fonts. Das hält die PDFs klein und dependency-frei. Es ist eine bewusste Grenze, nicht „noch nicht implementiert“. Sie gilt seit 0.6.0 nur noch für den Vektor-Weg; der Desktop-Weg lässt Chromium die Schriften des Themes einbetten.

## Kein Import aus Electron oder Node im Laufzeitpfad

Das Plugin läuft auf iOS/iPad (`isDesktopOnly: false`) und erzeugt dort echte Vektor-PDF-Bytes. Deshalb gibt es keinen `import` aus `electron` oder `fs`, kein `require()`, kein `nodeintegration` und keine Electron-IPC; das hielte auch die Store-Note „Passed“. Der Desktop-Weg braucht nichts davon: Ein `<webview>` ist ein DOM-Element, seine Methode `printToPDF` läuft ohne `electron`-Import (gemessen 2026-11-08). Er ist hinter `Platform.isDesktopApp` und `isDesktopPrintAvailable()` verschlossen.

## Chromium am Desktop, Vektor-Engine als iPhone-Weg und Rückfall

Johannes verschickt PDFs und will, dass sie so aussehen wie die Notiz: Callouts mit Betonung, Mermaid-Diagramme, Farben und Schriften des Themes. Die eigene Engine kann das nicht (Callouts werden Fließtext, Mermaid kommt als Quelltext ins PDF, gemessen mit Punkt J1 im GUI-Smoke). Ein Ausbau der Engine dafür wäre ein eigener Browser; Chromium druckt es, mit eingebetteten Schriften und auswählbarem Text. Der Vormittags-Beschluss „kein Chromium“ vom 2026-11-08 ist deshalb aufgehoben, der Vektor-Ausbau fürs iPhone ist ein zweiter Schritt. Beide Wege bleiben: Scheitert der Desktop-Weg (kein `<webview>`, Zeitüberschreitung, leeres PDF), läuft der Vektor-Weg und eine Notice sagt es; ein Abbruch durch den Nutzer löst keinen Rückfall aus.

## Bilder fürs Desktop-PDF kommen aus dem Kit-Baustein `inlineImages` (2026-11-14)

Paperize und Letterhead hatten je einen Eigenbau, der Bilder als `data:`-URL in das Druckdokument bettet. Der Unterschied: Paperize holte https-Bilder über `requestUrl` und bettete sie ein (Frist 15 s je Bild), Letterhead ließ sie stehen und nahm an, das `<webview>` lade sie selbst. Gemessen am Letterhead-Eigenbau (Obsidian 1.15.1, ein https-Bild ohne künstlichen Verzug): das Webview lädt es rechtzeitig, die Annahme stimmte für den schnellen Fall, ist aber für ein langsames oder hängendes Bild ungemessen. obsidian-kit 0.86.0 hat den Baustein mit der Paperize-Fassung als Entscheidung geliefert, beide Plugins nehmen ihn (Paperize löscht `toDataUrl`, `imageSourceKind` und `mimeForBytes`; `withTimeout` bleibt in `core/image-source.ts`, weil Rendern und Schriften es brauchen). Folge für Paperize: WebP und SVG ohne passenden Header bekommen den richtigen Typ statt `application/octet-stream`. Der Vektor-Weg (`decodeImage` in `main.ts`) nimmt `imageSourceKind` und `imageMime` aus demselben Modul.

## Zwei Profile, Papier ist der Standard

Papier (weißer Grund, dunkler einfarbiger Text, dünne Linien, Diagramme in der hellen Fassung) spart Tinte und hängt von keinem Farbwert des Themes ab; Bildschirm lässt das Theme, wie es ist. Papier ist der Standard, weil ein Update Bestandsnutzern sonst plötzlich dunkle PDFs erzeugte. Die Einstellungen zu Schriftart, Größe und Zeilenabstand gelten am Desktop nicht mehr (die Schrift kommt aus dem Theme).

## Degradation statt Abbruch

Was die Engine nicht abbildet, wird vereinfacht dargestellt und gezählt, der Export scheitert nicht. Die Zusammenfassungs-Notice nennt die Zahl der vereinfachten Elemente, damit „vereinfacht“ von „verloren“ unterscheidbar bleibt.

## Begrenzte Zahlenwerte als Slider

Ein Textfeld mit Guard im `onChange` verwirft eine Eingabe außerhalb der Grenzen still, die Anzeige lügt. Ein Slider macht den ungültigen Wert unmöglich (Regel: `.claude/rules/kit-app.md`).

## Settings nur über Definitionen

`getSettingDefinitions()` ist die einzige Wahrheit; seit dem Floor 1.15.1 (2026-12-02) zeichnet allein der Host, der Fallback `display()` mit einklappbaren Sektionen ist entfallen.

## Das Plugin trägt keinen eigenen Code (2026-12-02)

Vorgabe Johannes: alles liegt im Kit, auch Fachlogik bei einem einzigen Verbraucher, Plugins vendoren nur. Paperize war einer von zwei Pilot-Repos des Umzugs. Preis: jede Fachänderung braucht Kit-Branch, Kit-Gate, Merge, Tag und Neu-Vendoring. Im Plugin bleiben Manifest, `main.ts`, `styles.css`, Doku, Build- und Release-Konfiguration, GUI-Treiber samt Fixtures und ein Verdrahtungstest.

## SDD-Artefakte außerhalb des Repos

Spezifikationen und Pläne (SDD-Artefakte) liegen nicht im öffentlichen Repo, sondern im Arbeitskontext des Maintainers (CORE-META-12/14): Sie tragen Interna von Schwester-Repos, die hier niemandem nützen. Das Repo behält die Design-Essenz in diesen beiden Dateien, die Gotchas unter `.claude/rules/` und `CHANGELOG.md`. Keine absoluten Pfade außerhalb des Repos in committete Dateien; im Zweifel Platzhalter (`<code-workspace>/…`, `$VAULT/…`).
