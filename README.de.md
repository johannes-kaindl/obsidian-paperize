# Paperize – sauberes Markdown → PDF

> [🇬🇧 English](https://github.com/johannes-kaindl/obsidian-paperize/blob/main/README.md) · 🇩🇪 Deutsch

Ein Obsidian-Plugin, das die aktive Notiz als sauberes, textselektierbares **PDF** exportiert — der Inhalt deiner Notiz, standardmäßig mit ihrem Namen als Titel (außer sie beginnt mit einer eigenen Überschrift), ihren Eigenschaften und Seitenzahlen. Am Desktop folgt das PDF deinem Theme, auf iPhone und iPad ist es ein schlichtes Vektor-PDF.

[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0--or--later-blue.svg)](https://github.com/johannes-kaindl/obsidian-paperize/blob/main/LICENSE) [![Docs: CC BY-SA 4.0](https://img.shields.io/badge/docs-CC%20BY--SA%204.0-lightgrey.svg)](https://github.com/johannes-kaindl/obsidian-paperize/blob/main/LICENSE-DOCS) [![Release](https://img.shields.io/github/v/release/johannes-kaindl/obsidian-paperize?label=release)](https://github.com/johannes-kaindl/obsidian-paperize/releases) ![Platform](https://img.shields.io/badge/platform-Obsidian%20(Desktop%20%7C%20iOS)-lightgrey)

<p align="center"><img src="https://raw.githubusercontent.com/johannes-kaindl/obsidian-paperize/main/docs/images/hero-clip.webp" width="800" alt="Die Notiz „Trail Notes“ in Obsidian; ein Klick auf das Symbol im Ribbon exportiert sie, „Trail Notes.pdf“ erscheint in der Dateiliste, ein Klick öffnet es als weiße Seite, dann wird hineingezoomt"></p>

## Funktionen

- **Ein Befehl, ein PDF:** **Aktive Notiz als PDF exportieren** ausführen (Befehlspalette oder Ribbon-Icon) — die aktive Notiz wird zu einem echten, textselektierbaren PDF. Kein Druckdialog des Browsers, kein Screenshot-Umweg.
- **Am Desktop sieht das PDF aus wie deine Notiz.** Callouts behalten ihren Kasten, Mermaid-Diagramme und Formeln werden gezeichnet, Schriften und Farben deines Themes werden übernommen, die Schriften eingebettet. Du wählst, wie die Farben für Papier aufbereitet werden (**Druckprofil**: Schwarz-Weiß als Standard, Farbe auf weißem Blatt oder wie am Bildschirm), und auf Wunsch ein anderes Theme oder eine eigene Theme-Datei. Siehe [Aussehen und Themes](#aussehen-und-themes).
- **Zweisprachige Oberfläche (Deutsch / Englisch):** Befehle, Einstellungen und Hinweise folgen automatisch der Anzeigesprache von Obsidian — keine separate Einstellung.
- **Standard-Markdown-Umfang:** Überschriften, Absätze, Bold/Italic/Inline-Code, verschachtelte geordnete und ungeordnete Listen, Blockquotes, Trennlinien, Links, Bilder (zu JPEG re-encodiert), Codeblöcke und einfache Tabellen.
- **Graceful Degradation, nie ein gescheiterter Export:** Elemente außerhalb dieses Umfangs (Mathe, Embeds und andere Obsidian-spezifische Renderings) werden nicht kommentarlos verworfen, sondern vereinfacht dargestellt (eingebettete Notizen als eigene Blöcke, andere Widgets mit ihrem Text, eine Formel als Markierung mit ihrer LaTeX-Quelle) — der Export scheitert nie. Callouts werden als Kasten mit Titel gezeichnet. Eine Zusammenfassungs-Notice nach dem Export zeigt, wie viele Elemente vereinfacht wurden, damit du bei Bedarf gegen die Notiz prüfen kannst.
- **Vier Ausgabeziele**, wählbar in den Einstellungen: neben der Notiz (Standard), der Obsidian-Anhangordner, ein eigener Ordner, oder Teilen/Öffnen außerhalb des Vaults (mobiles Teilen-Menü bzw. Standard-App des Betriebssystems am Desktop). Dafür wird das PDF zuerst in den versteckten Vault-Ordner `.paperize-export` geschrieben und ersetzt dort deine früheren Exporte.
- **Zwei Ergebnisse, ein Plugin.** Am Desktop lässt Paperize die Browser-Engine von Obsidian die Notiz drucken (so sieht sie aus wie die Notiz). Auf iPhone und iPad und überall, wo das nicht verfügbar ist, schreibt `main.js` das Vektor-PDF mit der kleinen Engine unten selbst (`isDesktopOnly: false`). Scheitert der Desktop-Weg, sagt Paperize es in einer Notice und exportiert im einfachen Stil.
- **Zur Laufzeit abhängigkeitsfrei, keine Telemetrie.** Der Code des Plugins samt dem kleinen, puren PDF-Writer ist aus `obsidian-kit` nach `src/vendor/` vendort (Stände in den `VENDOR.json`) — keine Drittanbieter-PDF-Bibliothek. Netzzugriffe: Web-Bilder (`http`/`https`), die deine Notiz einbettet, und am Desktop möglicherweise Web-Adressen in den Stilen der laufenden App. Vollständige Erklärung: [`SECURITY.de.md`](https://github.com/johannes-kaindl/obsidian-paperize/blob/main/SECURITY.de.md).

## Voraussetzungen

- **Obsidian 1.16.2** oder neuer.
- Desktop **und** iPhone/iPad — auf beiden ein echtes PDF; das PDF im Theme-Stil ist ein Desktop-Feature.
- Sonst nichts: keine externe PDF-Bibliothek und keine Begleit-App. Netzzugriffe nur für das, was [Datenschutz & Sicherheit](#datenschutz--sicherheit) nennt.

## Installation

Repository: [github.com/johannes-kaindl/obsidian-paperize](https://github.com/johannes-kaindl/obsidian-paperize) (Quell-Mirror: [git.jkaindl.de/jkaindl/obsidian-paperize](https://git.jkaindl.de/jkaindl/obsidian-paperize))

### Aus dem Community-Plugins-Browser von Obsidian (empfohlen)

Paperize ist im Community-Plugins-Browser gelistet:

1. **Einstellungen → Community-Plugins → Durchsuchen** öffnen.
2. Nach **„Paperize"** suchen und **Installieren** wählen.
3. Paperize **aktivieren** — keine Konfiguration nötig, die Standardwerte funktionieren sofort.

### Von Hand

```bash
# Plugin in den Vault kopieren
cp manifest.json main.js styles.css \
   "<dein-vault>/.obsidian/plugins/paperize/"

# …oder mit gesetztem OBSIDIAN_PLUGIN_DIR:
npm run deploy
```

Oder lade `paperize.zip` aus dem [Release](https://github.com/johannes-kaindl/obsidian-paperize/releases/latest) — es enthält genau diese Dateien (`main.js`, `manifest.json`, `styles.css`) — und entpacke es nach `.obsidian/plugins/`; mit `checksums.sha256` prüfst du den Download.

Dann: Obsidian → Einstellungen → Community-Plugins → neu laden → **Paperize** aktivieren.

## Nutzung

1. Beliebige Markdown-Notiz öffnen.
2. **Aktive Notiz als PDF exportieren** ausführen (Befehlspalette) oder das Ribbon-Icon klicken. Am Desktop gibt es zwei weitere Befehle, **… (wie in Obsidian)** und **… (Schwarz-Weiß)**, die das Druckprofil für diesen Export wählen; der erste folgt der Einstellung **Aussehen am Desktop**.
3. Das PDF erscheint am konfigurierten Ausgabeziel (siehe **Konfiguration → Ausgabeziel** unten). Wurden Elemente beim Export vereinfacht, meldet eine Notice die Anzahl.

Der rohe YAML-Frontmatter-Block wird nie gedruckt; standardmäßig erscheinen seine Felder stattdessen als kleine Metadaten-Liste oben (**Frontmatter als Metadaten-Block zeigen**, einstellbar). Die erste Überschrift (oder der Dateiname, falls keine vorhanden ist) wird zum Titel.

Beginnt die Notiz mit einer **eigenen Überschrift**, bleibt diese stehen und darüber wird kein zusätzlicher Titel gedruckt — sonst stünde dasselbe zweimal auf Seite eins. Eine Notiz ohne führende Überschrift bekommt wie bisher ihren Dateinamen als gedruckten Titel.

## Kommandozeile

Das Plugin ergänzt zwei Befehle an Obsidians Kommandozeile (sie muss in Obsidians allgemeinen Einstellungen eingeschaltet sein; es gibt sie seit Obsidian 1.12.2, und dieses Plugin braucht ohnehin 1.16.2). Aufruf als `obsidian <befehl>`, gegen die laufende Desktop-App, die Antworten sind englisch. `vault=<name>` steht **vor** dem Befehl und wählt den Vault: In einem Vault, der nicht der Standard-Vault ist, antwortet ein Plugin-Befehl ohne diese Angabe `Error: Command … not found`. Der Exit-Code der Kommandozeile ist auch bei Fehlern 0; ein Fehler ist eine Zeile, die mit `Error:` beginnt, oder mit `format=json` eine Antwort mit `"ok":false`.

| Befehl | Parameter | Wirkung |
| --- | --- | --- |
| `paperize:status` | `format=json` | Liest: die Befehle und die Einstellungen, die einen Export bestimmen |
| `paperize:check` | genau eines von `path=`, `file=`; `format=json` | Liest: ob diese Notiz exportiert werden kann, wohin die PDF ginge und ob dort schon eine Datei liegt; rendert und schreibt nichts |
| `paperize:export` | genau eines von `path=`, `file=`; `overwrite` oder `dry-run`; `profile=screen`, `profile=color` oder `profile=mono`; `format=json` | Schreibt eine Notiz als PDF an das **Ausgabeziel** der Einstellungen |

`path=` ist ein genauer Pfad ab der Vault-Wurzel, `file=` wird wie ein Wikilink aufgelöst. `dry-run` schreibt nichts und nennt die Datei, die der echte Aufruf schriebe:

```text
$ obsidian paperize:export path=shelf/Garden.md dry-run
(dry run, nothing written) Would export shelf/Garden.md to shelf/Garden.pdf (replacing the file there).
```

**Jeder echte Lauf braucht den Schalter `overwrite`**, auch wenn dort noch keine Datei liegt: Mit dem Standard-Dateinamenschema ersetzt ein zweiter Export das PDF, und die Kommandozeile kann nicht fragen. Ohne den Schalter wird nichts geschrieben, und die Ablehnung trägt die Vorschau (Antworten auf die tragenden Felder gekürzt):

```text
$ obsidian paperize:export path=shelf/Garden.md format=json
{"ok":false,"error":{"code":"refused","message":"\"paperize:export\" runs only with the switch overwrite; it would do this: Would export shelf/Garden.md to shelf/Garden.pdf (no file is there yet).", …},"data":{"planned":{"effect":"created","paths":["shelf/Garden.pdf"]}, …}}

$ obsidian paperize:export path=shelf/Garden.md overwrite format=json
{"ok":true,"effect":"created","paths":["shelf/Garden.pdf"],"data":{"engine":"theme","profile":"mono","theme":"standard","fell_back":false,"simplified":0, …}, …}
```

Ein Export an dieselbe Stelle antwortet `"effect":"changed"`: Die Datei wurde ersetzt. Beim Ziel *Aus Vault teilen/öffnen* wird der Export abgelehnt, weil er in einem Dialog des Systems endet:

```text
$ obsidian paperize:export path=shelf/Garden.md overwrite format=json
{"ok":false,"error":{"code":"refused","message":"the output destination is \"Share/open out of the vault\", which opens a dialog of the system","hint":"Change \"Output destination\" in the settings of the plugin to a place in the vault."}, …}
```

Abgelehnt wird außerdem eine Notiz, die außer ihren Eigenschaften leer ist, und ein Aufruf, während ein anderer Export läuft.

- **Neben der Datei in `paths`** legt ein Export die Ordner an, die auf dem Weg zum Ziel fehlen (eigener Ordner, Anhangordner). Die App zeigt ihre gewohnten Hinweise; geöffnet wird das PDF danach **nicht**, gleich was **PDF nach dem Export öffnen (Standard-App)** sagt.
- **Anhangordner:** Der Probelauf legt nichts an, auch den Ordner nicht. Lässt sich der Pfad nicht nennen, ohne dass Obsidian den Ordner anlegt, wird der Probelauf abgelehnt und sagt das.
- **Desktop-Druckweg:** Scheitert er, entsteht das PDF im schlichten Stil; die Antwort sagt das mit `"fell_back":true`, `profile=` wirkte dann nicht.
- **Dateiname-Schema:** Mit `{time}` kann der echte Lauf eine andere Datei benennen als der Probelauf eine Minute davor.
- **Dauer:** Die Antwort kommt, wenn die Datei geschrieben ist. Im Testlauf (macOS, Obsidian 1.16.0, Wegwerf-Vault) dauerten die meisten Exporte einer kurzen Notiz etwa eine Sekunde, eine Notiz mit 40 Abschnitten und 8 Diagrammen etwa vier und ein Export mit `profile=screen` etwa fünfzehn. Gemessen ist, dass die Kommandozeile bis zu 300 Sekunden auf eine Antwort wartet.

## Konfiguration

Der Einstellungen-Tab beginnt mit einer Übersicht aus sechs Bereichen: **Seite**, **Typografie**, **Inhalt**, **Umbruch**, **Ablage** (Ausgabeziel und Dateinamen-Schema) und **Darstellung** (Theme, Druckprofil, eigenes CSS, Schrift). Jeder Bereich öffnet eine eigene Seite.

Obsidian zeichnet die Einstellungen selbst, dadurch findet die Einstellungs-Suche jede Zeile.

<img src="https://raw.githubusercontent.com/johannes-kaindl/obsidian-paperize/main/docs/images/settings-all.png" alt="Die Übersicht im Einstellungs-Tab (englische Oberfläche): eine Hilfe-Zeile, darunter die sechs Bereiche Page, Typography, Content, Pagination, Storage und Appearance, jeder mit Kurzbeschreibung" width="600">

<img src="https://raw.githubusercontent.com/johannes-kaindl/obsidian-paperize/main/docs/images/settings-output.png" alt="Die Seite Storage der Einstellungen (englische Oberfläche): Ausgabeziel neben der Notiz, der Schalter zum Öffnen nach dem Export und das Dateinamen-Schema mit Vorschau" width="600">

| Bereich | Einstellung | Beschreibung | Standard |
| --- | --- | --- | --- |
| Seite | **Seitenmaß** | A4 oder Letter. | A4 |
| Seite | **Ränder (mm)** | Seitenrand auf allen vier Seiten, 12–50 mm. | 20 mm |
| Typografie | **Zeilenabstand** | Vielfaches der Schriftgröße, 1,0–2,0. Gilt am iPhone und iPad sowie im einfachen Stil. | 1,45 |
| Typografie | **Maximale Bildbreite (%)** | Anteil der Textbreite, den ein Bild höchstens einnimmt, 25–100 %. | 100 % |
| Inhalt | **Titel oben** | Druckt den Namen der Notiz als Titel über dem Inhalt. Entfällt, wenn die Notiz schon mit einer eigenen Überschrift beginnt — dann ist die Überschrift der Titel. | An |
| Inhalt | **Frontmatter als Metadaten-Block zeigen** | Frontmatter erscheint als dezente Metadaten-Liste oben statt als roher YAML-Block. | An |
| Inhalt | **Seitenzahlen** | Druckt eine Seitenzahl auf jede Seite. | An |
| Inhalt | **Laufende Fußzeile (Titel/Datum)** | Wiederholt Titel und heutiges Datum in der Fußzeile jeder Seite. | Aus |
| Ablage | **Ausgabeziel** | Wohin das PDF geschrieben wird: *neben der Notiz*, *Obsidian-Anhangordner*, *eigener Ordner* oder *Teilen/Öffnen außerhalb des Vaults*. | Neben der Notiz |
| Ablage | **Eigener Ordner** | Vault-relativer Ordner, mit Ordnervorschlägen beim Tippen. Nur sichtbar, wenn das Ausgabeziel *eigener Ordner* ist. | *(leer)* |
| Ablage | **PDF nach dem Export öffnen (Standard-App)** | Öffnet die gespeicherte Datei in deiner Standard-PDF-App. Im Modus *Teilen/öffnen* ausgeblendet, der immer öffnet oder teilt. | Aus |
| Ablage | **Dateinamen-Schema** | Siehe [unten](#dateiname-schema). | `{title}` |
| Darstellung | **Theme** | Das Aussehen des PDF: *Standard (wie Obsidian es zeigt)*, das aktive Obsidian-Theme, ein installiertes Theme oder eine Datei aus deinem Themen-Ordner. Eine Notiz kann es mit der Eigenschaft `pdf-theme` (oder `theme`) überschreiben. | Standard |
| Darstellung | **Themen-Ordner** | Vault-Ordner mit eigenen Theme-Dateien (`.css`). | *(leer)* |
| Darstellung | **Druckprofil** | *Wie am Bildschirm*, *Farbdruck, tintensparend* oder *Schwarz-Weiß-Druck*. | Schwarz-Weiß |
| Darstellung | **Eigenes CSS** | Wird hinter das Theme gehängt, nur im am Desktop gedruckten PDF. CSS, das etwas von außen laden würde, bleibt weg. | *(leer)* |
| Darstellung | **Schriftfamilie** | Basis-Schriftart — Sans (Helvetica), Serif (Times) oder Mono (Courier). Nur Adobe-Core-14-Standardschriften, siehe [Schriften](#schriften--die-core-14-grenze) unten. | Sans |
| Darstellung | **Druckgröße** | Basis-Textgröße; ohne eigenen Wert gilt die Standardgröße. Gilt am iPhone und iPad sowie im einfachen Stil. | 10,5 pt |

Die Umbruch-Einstellungen (Seitenumbruch-Marker, Tabellen/Bilder/Code zusammenhalten, Überschriften-Waisenschutz) liegen im Bereich **Umbruch**.

### Dateiname-Schema

Standardmäßig heißt das PDF wie die Notiz (`{title}`). Das Schema kennt diese Platzhalter:

| Platzhalter | Bedeutung | Beispiel |
| --- | --- | --- |
| `{title}` | Name der Notiz | `Bericht` |
| `{date}` | Export-Datum | `2026-07-16` |
| `{time}` | Export-Uhrzeit | `1435` |
| `{folder}` | Ordner, in dem die Notiz liegt | `Projekte` |
| `{version}` | Export-Zähler | `1`, `2`, `3` … |

`{date} {title}` ergibt `2026-07-16 Bericht.pdf`. Ein unbekannter Platzhalter bleibt stehen — so wird ein Tippfehler im Dateinamen sichtbar, statt still zu verschwinden; ein leeres Schema fällt auf `{title}` zurück.

**Mit `{version}` überschreibst du nichts mehr.** Ohne ihn ersetzt der zweite Export die vorherige PDF — Paperize fragt vorher nach. Mit ihm zählt jeder Export auf den nächsten freien Namen hoch (`Bericht v1.pdf`, `Bericht v2.pdf`, …). Im Modus *Anhangordner* ist er wirkungslos — dort löst Obsidian Kollisionen selbst auf.

<img src="https://raw.githubusercontent.com/johannes-kaindl/obsidian-paperize/main/docs/images/filename-versions.png" alt="Der Datei-Explorer mit Quarterly Field Report v1.pdf und v2.pdf neben der Notiz, nachdem zweimal mit dem Schema {title} v{version} exportiert wurde" width="600">

## Aussehen und Themes

Am Desktop rendert Paperize deine Notiz so, wie Obsidian sie zeigt, und druckt sie dann mit der eingebauten Browser-Engine von Obsidian (Chromium). Der Text bleibt markierbar, die Schriften deines Themes werden eingebettet. Das **Druckprofil** (oder der Befehl) sagt, wie die Farben für Papier aufbereitet werden:

- **Schwarz-Weiß-Druck** (Standard; das frühere Aussehen *Papier*): weißer Grund, dunkler einfarbiger Text, dünne Linien statt Flächen, Links unterstrichen, Diagramme in der hellen Fassung. Ein dunkles Theme kostet nie Tinte. Bilder und Zeichnungen behalten ihre Farben.
- **Farbdruck, tintensparend:** weißes Blatt, die hellen Farben des Themes für Papier aufbereitet, Links unterstrichen.
- **Wie am Bildschirm:** das Theme, wie es ist, mit Seitenhintergrund und den Farben von Callouts und Code.

**Theme** wählt, woher das Aussehen kommt. *Standard* druckt, was Obsidian zeigt. Ein anderes installiertes Theme oder eine `.css`-Datei aus dem **Themen-Ordner** ersetzt für das PDF das Stilblatt des aktiven Themes. Würde ihr Text etwas von außen laden (`@import`, Web-Adressen), gelten nur die wörtlich darin stehenden Werte, und eine Meldung sagt es. Vollständig gelesen wird nur das aktive Obsidian-Theme; die anderen liefern die Werte, die wörtlich darin stehen. Am iPhone, iPad und im einfachen Stil gibt ein gewähltes Theme dem PDF seine Farben, die Schriften bleiben die Standardschriften des PDF. Eine Theme-Datei wird beim Export gelesen und geht nirgendwohin.

Seitenmaß, Ränder, Titel, Metadaten, Seitenzahlen, Fußzeile, Umbruch-Marker und die Umbruch-Schalter gelten für jedes Profil. Seitenzahlen und Fußzeile brauchen Obsidian auf Chromium 131 oder neuer; auf einer älteren Installation bleibt es beim Theme-Stil, ohne sie, und Paperize sagt es einmal je Sitzung.

**Wo das geprüft wurde:** siehe [docs/SMOKE.md](https://github.com/johannes-kaindl/obsidian-paperize/blob/main/docs/SMOKE.md). **Nicht geprüft:** Windows, iPhone und iPad mit gewähltem Theme, Obsidian-Installationen unter Chromium 131.

## Funktionsweise

Auf iPhone und iPad (und am Desktop als Rückfall) rendert Obsidian die Notiz so, wie es das immer tut; Paperize wandelt dieses Ergebnis anschließend in eine kleine, plattformunabhängige Beschreibung der Seite um (Überschriften, Absätze, Listen, Tabellen, Bilder) und schreibt daraus direkt das PDF — ohne Druckdialog des Browsers, ohne externe Bibliothek; geholt werden nur Web-Bilder der Notiz. Deshalb ist das Ergebnis auf dem Desktop und unter iOS identisch, und deshalb bleibt der Text markierbar, statt zum Bild von Text zu werden.

Zwei Konsequenzen folgen aus diesem Aufbau, beide bewusst:

- **Was Obsidian als Grafik statt als Text zeichnet** (Formeln), lässt sich nicht als Text übernehmen. Paperize markiert die Stelle, statt sie stillschweigend wegzulassen, und zählt sie in der Notice nach dem Export mit. Eine Formel steht als `[Formel: E = mc^2]` mit ihrer LaTeX-Quelle (nach 120 Zeichen gekürzt), oder als `[Formel]`, wenn die Quelle fehlt. Ein Mermaid-Diagramm steht als Quelltext in einem Codeblock im PDF. Ein Callout wird als Kasten mit Titel gezeichnet.
- **Live-Ansichten** wie Bases- oder Dataview-Blöcke sind kein statisches Markdown; sie rendern als Bedienoberfläche und lassen sich in einem Dokument nicht sinnvoll abbilden.

### Standard-Markdown-Umfang & Graceful Degradation

Dieser Abschnitt beschreibt den einfachen Stil (iPhone, iPad, Rückfall). Am Desktop wird gedruckt, was Obsidian zeichnet, Diagramme und Formeln erscheinen also gezeichnet.

Paperize deckt einen bewusst begrenzten, gut getesteten Markdown-Umfang ab, siehe **Funktionen** oben. Alles, was Obsidian rendert und außerhalb dieses Umfangs liegt — Mathe-Blöcke, Embeds und andere Plugin- oder Obsidian-spezifische Widgets — wird nicht kommentarlos verworfen, der Export läuft immer durch (Ausnahme sind Zeichen, die den Standardschriften fehlen, siehe unten). Solche Elemente zeigen ihren Textinhalt als reinen Text im PDF (Callouts werden als Kasten gezeichnet); eine Formel ist mit ihrer LaTeX-Quelle markiert, etwa `[Formel: E = mc^2]`. Nach dem Export meldet eine Notice, wie viele Elemente auf diese Weise vereinfacht wurden, damit du weißt, wann sich ein Abgleich mit der Notiz lohnt.

<img src="https://raw.githubusercontent.com/johannes-kaindl/obsidian-paperize/main/docs/images/degradation.png" alt="Links eine Notiz mit Callout und Formel, rechts das erzeugte PDF mit dem Callout-Text und der Formel als Markierung [Formula: c = \sqrt{a^2 + b^2}] samt LaTeX-Quelle, dazu die Notice über ein vereinfachtes Element" width="600">

## Schriften & die Core-14-Grenze

Das gilt für den einfachen Stil (iPhone, iPad, Rückfall). Am Desktop bettet das PDF die Schriften deines Themes ein.

Paperize nutzt ausschließlich die **Adobe-Core-14-PDF-Standardschriften** (die Helvetica-, Times- und Courier-Familien) — die Schriften, die jeder PDF-Reader ohne eingebettete Schriftdatei darstellen kann. Das ist eine bewusste Abwägung, kein fehlendes Feature:

- PDFs bleiben winzig (keine eingebetteten Schriftdaten).
- Keine Custom-Fonts, keine Theme-Schriften, keine nicht-lateinischen Schriften über die WinAnsi-Abdeckung hinaus. Emoji, CJK und andere Zeichen außerhalb davon **entfallen ohne Platzhalter und ohne Meldung** (einige Pfeile und Vergleichszeichen stehen als `->`, `>=` und Ähnliches).
- Jedes PDF öffnet identisch in jedem Viewer, auf jeder Plattform.

Wer eingebettete Custom-Fonts oder volle Unicode-Abdeckung braucht, ist bei Paperize an der falschen Adresse.

## Datenschutz & Sicherheit

Paperize läuft auf deinem Gerät: keine Telemetrie, kein Tracking. Bilder werden lokal dekodiert und neu kodiert; Netzzugriffe gibt es für Web-Bilder (`http`/`https`), die deine Notiz einbettet, und am Desktop möglicherweise für Web-Adressen in den Stilen der laufenden App. Die PDF-Engine ist ein kleines, abhängigkeitsfreies Modul, das ins Plugin vendort wurde — vollständige Erklärung inklusive Build- und Attestations-Verfahren (das ausgelieferte `main.js` ist ein esbuild-Bundle aus `src/`, keine committete Quelldatei — die Attestation deckt das gebaute Artefakt ab) in [`SECURITY.de.md`](https://github.com/johannes-kaindl/obsidian-paperize/blob/main/SECURITY.de.md).

## Entwicklung

```bash
npm run typecheck   # tsc --noEmit
npm test            # vitest run --passWithNoTests
npm run check:pure  # verweigert 'obsidian'-Imports im puren vendorten Code
npm run build       # typecheck + esbuild --production → main.js
npm run gate        # typecheck + test + check:pure + build — vor jedem Commit
npm run deploy      # build + cp manifest.json main.js styles.css → $OBSIDIAN_PLUGIN_DIR
```

Architektur-Hinweise und Release-Prozess: [`AGENTS.md`](https://github.com/johannes-kaindl/obsidian-paperize/blob/main/AGENTS.md).

## Dokumentation

- [Dokumentations-Index](https://github.com/johannes-kaindl/obsidian-paperize/blob/main/docs/README.md) — alle Anleitungen an einem Ort (englisch).
- [Getting started](https://github.com/johannes-kaindl/obsidian-paperize/blob/main/docs/getting-started.md) — von der Installation zum ersten PDF.
- [Troubleshooting](https://github.com/johannes-kaindl/obsidian-paperize/blob/main/docs/troubleshooting.md) — was du siehst, was es bedeutet, was zu tun ist.

## Lizenz

Code: **AGPL-3.0-or-later** — siehe [`LICENSE`](https://github.com/johannes-kaindl/obsidian-paperize/blob/main/LICENSE).
