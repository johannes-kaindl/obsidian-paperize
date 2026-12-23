---
plugin: paperize
bereich: internal
summary: "Erfüllt CORE-TEST-02 (b): das getrackte Werkzeug, das die mechanisch entscheidbaren Abnahmepunkte gegen ein echtes Obsidian fährt statt gegen den Mock."
---

# GUI-Smoke — Abnahme gegen ein laufendes Obsidian

Erfüllt CORE-TEST-02 (b): das **getrackte** Werkzeug, das die mechanisch entscheidbaren Abnahmepunkte gegen ein echtes Obsidian fährt statt gegen den Mock.

```bash
npm run build
npm run smoke:gui -- --setup          # Staging-Vault aus fixtures/vault/ bauen
npm run smoke:gui                     # Lauf gegen Port 9222, Vault obsidian-paperize
npm run smoke:gui -- --port 9333      # gegen eine Zweitinstanz
npm run smoke:gui -- --keep           # erzeugte PDFs stehen lassen (Ansehen)
```

## Warum das PDF der Prüfgegenstand ist, nicht das DOM

Paperize' teuerste Defekte lagen alle in der Naht zwischen Obsidian und der puren Engine: **das Export-DOM ist nicht das Preview-DOM.** `MarkdownRenderer.render` in einen detached Container führt nicht alles aus, was die Live-Ansicht zeigt — ein am Preview-Markup geschriebener Test war am 2026-08-04 grün, während das PDF `[Grafik]` zeigte.

Der Treiber misst deshalb **die Datei, die im Vault landet**. Das ist zugleich der einzige Ort, an dem sich Degradation von Verlust unterscheiden lässt: ein PDF ohne die Formel und ohne Zähler sieht von innen genauso aus wie eines, in dem nie eine war.

Gelesen wird ohne PDF-Bibliothek: die Engine schreibt ihre Content-Streams unkomprimiert und jeden Textlauf als `(...) Tj` (`writer.ts:29`), escaped werden nur `(`, `)` und `\` (`encoding.ts::pdfTextBytes`). Das Fixture trägt dafür `MARK…`-Marker an jedem Markdown-Element — sie machen mechanisch entscheidbar, was den Weg durch `dom-to-ir` überstanden hat.

## Voraussetzung

⚠️ **Der Debug-Port ist geteilte Infrastruktur.** Vor jedem Lauf prüfen, wer sonst an Obsidian hängt — ein `quit` zerstört fremde Messreihen, und der eigene Lauf ist danach sauber grün:

```bash
lsof -nP -iTCP:9222 -sTCP:LISTEN >/dev/null && echo "läuft bereits — NICHT beenden"
curl -s http://127.0.0.1:9222/json/list | grep -o '"title":"[^"]*"'
python3 ~/.claude/hooks/obsidian-cdp-lock.py status
```

Hält eine fremde Session den Lock, ist die **Zweitinstanz** der richtige Ort statt einer Nachfrage — die Sperre hängt am Profil, nicht am Rechner:

```bash
UD=/tmp/obs-paperize; mkdir -p "$UD"
python3 -c 'import json,time;json.dump({"vaults":{"paperize0001":{"path":"'"$STAGING_VAULTS_DIR"'/obsidian-paperize","ts":int(time.time()*1000),"open":True}}},open("'"$UD"'/obsidian.json","w"))'
/Applications/Obsidian.app/Contents/MacOS/Obsidian --user-data-dir="$UD" --remote-debugging-port=9333 &
npm run smoke:gui -- --port 9333
```

ⓘ **Ein frisches Profil startet mit der gebündelten Obsidian-Version**, die unter dem Floor 1.15.1 liegen kann; dann lädt das Plugin nicht. Die `.asar` der regulären Instanz ins Profil kopieren (`../tools/obsidian-cdp/messlauf.sh` tut das). Ab Floor 1.15.1 zeichnet nur noch der Host die Einstellungen aus `getSettingDefinitions()`, in einem eigenen Dokument, das `notices()` und die F4-Messung über `activeDocument` mitlesen.

## Was er prüft (52 Punkte, zuletzt gegen 1.15.1 belegt)

| Abschnitt | Inhalt |
|---|---|
| **A** Grundlage | Plugin geladen, Export-Befehl registriert, Ribbon-Knopf da (Tooltip = Command-Name) |
| **B** Grundfall | PDF entsteht neben der Notiz · ist ein PDF · Notice nennt den Pfad · **Vektor-Text in Core-14-Schriften, kein `/FontFile`** |
| **C** DOM→IR | Überschriften/Auszeichnung · Listen + Blockzitat · Tabelle · **Codeblöcke ohne Platzhalter im Fließtext** · **Task-Kästchen** · Bild als `/DCTDecode` · WinAnsi-Kodierung (Latin-1, ASCII-Ersatz, Unmappbares weggelassen) · Linktext |
| **D** Degradation | Export läuft durch · **Nichtunterstütztes wird GEZÄHLT** · Text drumherum bleibt · Callout bleibt · leere Notiz meldet statt leerem PDF |
| **E** Dateiname | `{version}` zählt hoch · ohne `{version}` wird überschrieben, **aber erst nach Rückfrage** (Cancel lässt die Datei, Replace ersetzt sie; während sie offen ist, steht kein Fortschritts-Hinweis, E7) · eigener Ordner wird angelegt · verbotene Zeichen werden bereinigt (kein Phantom-Ordner) |
| **F** Settings | `getSettingDefinitions()` liefert sechs Unterseiten (Page, Typography, Content, Pagination, Storage, Appearance; F1) · genau 23 Einträge, **namentlich je Bereich** (F2; Soll-Tabelle `EINSTELLUNGEN` im Treiber) · fünf Zeilen tragen gezeichnet einen Regler (F3) · die Übersicht zeigt die sechs Bereiche (F4) · jede Unterseite zeichnet genau ihre Zeilen (F5) · Hilfe-Zeile oben (F6) · die Zeilen der Theme-Quelle unter Appearance, Druckprofil mit screen/color/mono und Standard mono (F7) |

**Nicht mechanisch geprüft und deshalb im Protokoll ausdrücklich genannt:** wie das PDF *aussieht* — Umbruchästhetik, Waisen-/Witwenwirkung, Grauwert, Bildqualität nach der JPEG-Re-Kodierung. Dafür bleibt der Blick ins Dokument (`--keep`).

## Durchläufe

### 2026-12-11 · Obsidian 1.15.1 (Zweitinstanz, Port 9995, `messlauf.sh`) · 52/52 grün, F1 bis F5 und F7 auf die Einstellungs-Übersicht umgestellt

Plugin 0.11.0 (`f034106`) plus Treiber, 122 s: 52 grün, 0 rot, 0 übersprungen, 0 nichts gemessen. Der Treiber öffnet die Unterseiten über `tools/obsidian-cdp/uebersicht.ts`; seit 0.10.0 hatten F1 bis F5 und F7 die alte Seite mit Abschnitten gesucht und waren rot. Gegenprobe über die vendorte Quelle (`settings-tab.ts`: Zeile „Print profile“ entfernt, Regler „Margins (mm)“ zum Textfeld): genau F2, F3, F5 und F7 rot, F1, F4 und F6 grün; Quelle danach wiederhergestellt. Im selben Gegenproben-Lauf (179 s) waren I2 rot und K2 rot bzw. nicht gemessen, im Lauf davor grün: die bekannte Lastempfindlichkeit dieser zwei Punkte, nicht Gegenstand der Probe.

### 2026-12-02 · Obsidian 1.15.1 (Zweitinstanz, Port 9787, `messlauf.sh`) · 52/52 grün, E7 neu, Plugin ist die vendorte Kit-App

Stand `fd2928e` (obsidian-kit 0.116.0, code-kit 0.97.0), Fokus-Lock, frisches Profil mit fremdem HOME, 77 s: 52 grün, 0 rot, 0 übersprungen, 0 nichts gemessen. Neu E7: während die Rückfrage „PDF ersetzen?“ offen ist, steht kein Fortschritts-Hinweis. F4 misst nur noch den nativen Tab (fünf Überschriften, 21 Zeilen = 20 + Hilfe). Gegenprobe zu E7 über die Quelle (`startExportProgress` vor die Zielauflösung geschoben, `src/vendor/kit-app/paperize/obsidian/app.ts`): genau E7 rot (1 Hinweis), 51 grün · 1 rot; danach `git checkout` der Datei. README-Aufnahme am selben Tag: `hero.png` ist byte-gleich zur Aufnahme mit dem Stand vor dem Umzug (`8b67973`), das Desktop-PDF-Layout hat sich also nicht geändert. Nicht gelaufen: die Druck-Matrix (`smoke:print`) und alles am iPhone.

### 2026-09-02 · Obsidian 1.12.4 (Zweitinstanz, Port 9333) · 29/29 grün

Erster Lauf des Treibers. Vault: `$STAGING_VAULTS_DIR/obsidian-paperize` aus dem getrackten Fixture; Herkunft des Builds per `requireEigenerBuild` gegen den frisch gebauten Repo-Stand belegt (nicht gegen `manifest.version` — die ist blind, weil Store- und Repo-Build dieselbe Nummer tragen).

**Gegenprobe: vier historische Defekte zurückgebaut, jedes Mal fiel genau der erwartete Punkt — und kein zweiter.**

| Rückbau | erwartet | gemessen |
|---|---|---|
| `taskMarker` liefert immer `null` (Vorzustand vor 2026-08-04) | C5 | **C5 rot**, 28/29 |
| `graphicPlaceholder` prüft nur `textContent` (Mathe-Fund 2026-08-04) | D2 | **D2 rot**, 28/29 — PDF entsteht, Notice schweigt |
| `resolvePlaceholder` liefert `null` (Codeblock-Fund 0.3.2) | C4 | **C4 rot**, „PAPERIZECODE-Platzhalter steht als Text im PDF" |
| `hasVersionPlaceholder` liefert `false` | E1 | **E1 rot**, „v1 da · v2 fehlt" |

Zwei Funde, die erst die Gegenprobe sichtbar gemacht hat:

1. **Ein still fehlgeschlagener Deploy macht jede Gegenprobe wertlos** — und `requireEigenerBuild` fängt das *nicht*. Die ersten beiden Rückbau-Versuche brachen im `tsc`-Schritt ab, `main.js` blieb der alte Stand, und der Guard war zufrieden, weil er Vault und Repo **gleich** vorfand: er prüft Gleichheit, nicht Aktualität. Der Smoke war grün, die Dateigröße byte-identisch, und beides sah wie ein Beleg aus. Seitdem gilt für jede Gegenprobe: den sha1 von `main.js` **vor und nach** dem Deploy vergleichen und bei Gleichstand abbrechen.
2. **Ein Werkzeug, dessen Fehlschlag die falsche Ursache nennt, blockiert die Fehlersuche.** F4 meldete zunächst „Settings-Tab nicht erreichbar (eigenes Fenster ab 1.13)" — die Begründung war unter 1.12.4 nachweislich falsch, das Modal stand im Hauptfenster. Der Selektor traf nur die Kit-Klasse nicht (`okit-collapsible`, nicht `kit-collapsible`). Die Messung trennt jetzt drei Ausgänge: kein Container (nicht messbar), Container ohne Sektionen (Befund), Sektionen da (grün).

### 2026-09-02 · Obsidian 1.13.7 (dieselbe Zweitinstanz, `.asar` kopiert) · 29/29 grün

Gefahren, um den **nativen** Settings-Pfad zu messen, den 1.12.4 nicht zeigt — ohne die reguläre Instanz anzufassen (deren CDP-Lock hielten den ganzen Nachmittag fremde Sessions). Der erste Lauf meldete **F4 rot**, und das war der Prüfpunkt, nicht das Plugin:

> **Ein Prüfpunkt, der nur einen richtigen Ausgang kennt, ist dauerhaft rot bei intaktem Code.** F4 verlangte fünf `.okit-collapsible`. Gemessen unter 1.13.7: **0 Collapsibles, 5 native `.setting-item-heading`, 23 `.setting-item`** und ein Markup aus `setting-group` + `setting-group-search` — der Host zeichnet selbst, und dass es dabei **kein** Collapse-Verhalten gibt, steht in `settings.ts` seit 0.3.3 als bewusst akzeptierter Unterschied. Der Punkt formuliert jetzt die **Menge** der zulässigen Ergebnisse: fünf Sektionen auf *einem* der beiden Pfade, und er nennt Version und benutzten Pfad im Protokoll. Falsch ist allein das stumme Dritte — **keine** Gliederung, und genau das war der Ausgangsdefekt von 0.3.0 (17 Einstellungen ohne einen einzigen Abschnitts-Header, in der das längst vorhandene „Ausgabeziel" unauffindbar war).

Zweite Korrektur aus demselben Lauf: F5 zählte `.setting-item` **inklusive** der Gruppen-Überschriften, die der native Renderer selbst als solche führt — 23 statt 18, der Vergleich mit der Definitionszahl ging um genau die fünf Gruppen daneben und war nur deshalb grün, weil er `>=` prüfte. Jetzt `:not(.setting-item-heading)` und `===`.

Gegenprobe der Umformulierung, zurück auf 1.12.4 (`.asar` entfernt): **29/29**, F4 meldet dort „Fallback (einklappbar) · 5 einklappbar / 0 native Header". Beide Pfade sind damit an ihrer jeweiligen Version belegt, nicht bloß behauptet.

## G · Bilder

Vier Prüfpunkte, alle am PDF gemessen (Zahl der `/Subtype /Image`-Objekte, nicht Dateigröße): G1 Wikilink-Embed, Markdown-Bild und Inline-Bild; G2 entferntes Bild über einen **treibereigenen** lokalen Server (kein Netz nötig); G3 ein Host, der nie antwortet — das PDF muss trotzdem entstehen, mit `[Bild: alt]`; G4 Bild im Listenpunkt und in der Tabellenzelle (Kit ≥ 0.42.0).

**Nicht getestet, nicht grün:** WebP und AVIF (auf dem Entwicklungsrechner gab es keinen Encoder, das Fixture enthält sie nicht) — ob Obsidians Renderer sie in den Canvas bekommt, ist offen. Gemessen sind PNG, JPEG, GIF, BMP und SVG sowie ein 8000×6000-PNG.

## H · Teilen-Modus

Drei Prüfpunkte für den Ausgabemodus „Share“ (Kit-Baustein `share-export`, Ordner `.paperize-export` im Vault-Stamm). Der Treiber ersetzt `app.openWithDefaultApp` und `navigator.canShare` im Renderer durch einen Stub, der die Pfade nur merkt: Auf dem Desktop würde der Baustein die fertige Datei sonst mit der PDF-App öffnen. Der Stub wird im `finally` und beim Abbruch zurückgenommen, der Ordner vor jedem Fall neu hergestellt (nicht erst danach). H1: Eine Fremddatei im Ordner löst die Rückfrage aus; „Keep them“ lässt sie liegen, ein Rest `alt.pdf` verschwindet trotzdem. H2: „Delete them“ löscht auch die Fremddatei. H3: Ohne Fremddatei bleibt die Rückfrage aus, und genau der Pfad `.paperize-export/Versionsnotiz.pdf` geht an den Stub.

Gegenproben: Mit `if (!clear && false) return;` im vendorten Baustein (Keep löscht trotzdem) wurde H1 rot, H2 und H3 blieben grün. Mit „alles ist fremd“ und „Rückfrage verneint immer“ wurden H2 und H3 rot. Zurückgesetzt per `git checkout` der Datei (sie trug keine eigenen Änderungen); danach 41 von 41 grün.

## K · Mermaid in Callout und Zitat, Bild im Desktop-PDF

`Mermaid-Rahmen.md` trägt je ein Mermaid-Diagramm in einem Callout und in einem Zitat und das PNG der Fixture (120×80). **K1** (Vektor-Weg): der Quelltext steht lesbar im PDF, beide Fences, «graph LR» zweimal (das PDF zeichnet kein Mermaid, J1). **K2** (echter Druck, `ladePluginFrisch`): Chromium zeichnet beide Diagramme, die vier Knotenbeschriftungen stehen als Text im PDF, der Quelltext «graph LR» nicht, und das PNG steht genau einmal als Rasterbild (`pdfimages`; ein nicht geladenes Bild druckt Chromium als Symbol 14×16 und zählt nicht). Mit `--keep` gehen die PDFs nach `$SMOKE_KEEP_DIR`. Stand 2026-11-14 (Obsidian 1.15.1, Port 9758): 50/50 grün; Gegenprobe: mit abgeschaltetem Einbetten (`inlineHostImages` nicht gerufen) steht statt des PNG nur das Symbol 14×16 im PDF, K2 rot (PNG 120×80 0×, 49/50).

## Desktop-Weg (Chromium, `<webview>.printToPDF`)

Der Treiber `gui-smoke.ts` misst den Vektor-Weg: Er schaltet nach `bereiteInstanzVor` die Druck-Naht ab (`plugin.desktopPrint = null`), denn Chromium-PDFs sind komprimiert und tragen kein `(…) Tj` im Klartext. Seit 2026-11-09 sind das 46 Punkte (D6 kam dazu, Formel mit LaTeX-Quelle im PDF); seit 2026-11-08 waren es 45: die 41 bisherigen, dazu A4 (drei Export-Befehle), I1 (Druck wirft: PDF im einfachen Stil, Notice nennt es), I2 (Abbruch: kein Rückfall, keine Datei, nichts im DOM) und J1 (Mermaid am Vektor-Weg). Abschnitt I lädt das Plugin neu, um den echten Druck wiederzuhaben.

Den Desktop-Weg misst `npm run smoke:print` (`scripts/print-matrix.ts`) am PDF mit Poppler (`pdftotext`, `pdffonts`, `pdftoppm`): Field Report dunkel und hell, Obsidian-Standard dunkel, je Profil Schwarz-Weiß, Farbdruck und Bildschirm, in den Armen Field Report dunkel und Standard zusätzlich die Theme-Quelle (TQ1 bis TQ10). Punkte: Weg ohne Rückfall, M1 Marker, M3 Schriften eingebettet, M4 Eckpixel, M5 Kontrast, M6 Tintendeckung (Schwarz-Weiß), je Lauf M2 Ein-Wort-Notiz, Mermaid-Fehler, M7 Seitenzahl, M9 Befehle, M11 verdecktes Fenster. Der Kontrast-Messer ist an den Mustern der Machbarkeitsmessung kalibriert (Papier `#1a1a1a` auf Weiß, Bildschirm-Text 12,41:1 wie dort gemessen).

### 2026-12-05 · Obsidian 1.15.1 (macOS, Zweitinstanz) · Theme-Quelle · Druck-Matrix 106 grün, 6 übersprungen · Vektor-Lauf 52/52

Kit-Stand `28d8d618` (gemessen; danach nur noch eine Typ-Korrektur in `themeNoteText`, Pin `0ccc624a`). Druck-Matrix: 106 grün, 0 rot, 6 übersprungen, 0 nicht gemessen von 112 Punkten (übersprungen: fünfmal P4, wo die Info-Box in diesem Thema und Profil keine Rahmenlinie hat, und TQ10 im Arm ohne installiertes aktives Theme). TQ10 liest das Dokument mit, das an den Druck geht: mit Standard steht die Marke des aktiven Stilblatts darin, mit gewählter Theme-Datei fehlt sie und die Werte der Datei stehen darin; Gegenprobe mit verstelltem Stilblatt-Text: Marke wieder da, Warnung „not found“. Der erste Lauf des Tages hatte die Seitenzahl bei gewähltem Theme im Profil Bildschirm schwarz auf dunklem Grund (1,3:1, am PDF nachgemessen); seit dem Fix 11,7 bis 12,7:1, TQ1, TQ3 und TQ5 prüfen sie. Vektor-Lauf (`smoke:gui`, `messlauf.sh`, Stand vor dem Seitenzahl-Fix, der den Vektor-Weg nicht berührt): 52 grün von 52. Einstellungs-Tab in hell und dunkel, Desktop und mobil emuliert, angesehen. Nicht gemessen: Windows, iPhone und iPad, andere installierte Themes als Field Report und eine Probe-Datei, Themes, deren Hintergrund nur über `var()` steht (die Seitenränder bleiben dann ohne eigene Farbe).

### 2026-11-08 · Obsidian 1.15.1 (Shell Chromium 142, macOS, Zweitinstanz) · 41/41 grün

Stand 2026-11-08, frischer Lauf (Obsidian 1.15.1, `main.js` sha1 `c196b675`, Profile `paper` und `screen` je Arm eingestellt und im PDF gegengelesen): 63 grün, 0 rot, 2 übersprungen von 65 Punkten. Neu seit dem Nachlauf: P1 Callout-Text (Kontrast am Wort „Info-Kastens“), P2 Aufgaben-Kästchen (Tinte links neben „offene“ und „erledigte“, erledigt muss mehr tragen), P3 Mermaid-Knoten (Füllung hell im Papier-Profil, Knotentext lesbar), P4 rechter Rahmen der Info-Box gleich breit wie der linke (übersprungen, wo ein Thema der Box im Profil Bildschirm nur eine Fläche ohne Linie gibt). Gegenproben: Profil abgeschaltet, P2 rot; Callout-Text weiß, P1 rot; Knoten schwarz, P3 rot; die Läufe vor dem Randfix (`padding-right` am Wrapper) zeigen P4 rot (rechts 2 gegen links 4 bis 6 Spalten). Der volle `smoke:gui`-Lauf (Vektorweg) für den Stand `4b602b6` steht im nächsten Eintrag.

### 2026-11-08 · Obsidian 1.15.1 (Zweitinstanz, Port 9391, `messlauf.sh`) · Vektor-Lauf 45/45 grün

Stand `4b602b6`, `main.js` sha1 `c196b675e5af`, Fokus-Lock, frisches Profil, 65 s: 45 grün, 0 rot, 0 übersprungen, 0 nichts gemessen; Einstellungen zurückgeschrieben, 9 erzeugte PDFs entfernt. Abschnitte A bis J, darunter A4 (drei Befehle), F1 bis F6 (20 Einträge, 21 Zeilen mit Hilfe-Zeile, nativer Settings-Pfad) und I1, I2, J1. Die zwei Renderer-Warnungen (`ERR_CONNECTION_REFUSED`, „desktop print path failed“) gehören zu G3 und I1. Grenze: Der Treiber hat keinen eigenen Punkt für die Einstellungszeile `desktopProfile` und keinen für die Notice der älteren Shell; F2 prüft nur `>= 17`. Die Wirkung der Einstellung misst M9 der Druck-Matrix.

Gegenproben, je mit sha1 von `main.js` vor und nach dem Rückbau: Befehl `export-pdf-paper` entfernt, A4 rot. Notice des Rückfalls entfernt, I1 rot. Rückfall auch bei Abbruch, I2 rot. `host.remove()` entfernt, I2 rot (zwei Reste im DOM). Papier-Profil abgeschaltet, M5 Papier rot (4,0:1). `printBackground` im Profil Bildschirm aus, M4, M5 und M9 rot. Seitenzahl ausgeschaltet, M7 rot. Befehl vertauscht, M9 rot. Ein Rückbau, der nicht baute (Typfehler), ließ `main.js` unverändert: der sha1-Vergleich hat es gezeigt, die Mutation wurde mit einer baubaren wiederholt.

Grenzen: M11 misst nur, wenn `visibilityState` nach dem Verstecken `hidden` ist. Die Fokus-Emulation der Brücke hielt das Fenster für Chromium sichtbar (Prozess `visible=false`, `visibilityState` `visible`, `hasFocus` true); der Treiber schaltet sie vor dem Verstecken ab (`releaseFokusEmulation`), sonst ist der Punkt „nichts gemessen“. M12 lief im Container mit Obsidian 1.15.0 (Electron 43, Chromium 150), weil für 1.15.1 kein arm64-AppImage veröffentlicht ist; nur der Arm Field Report dunkel, 16 grün, M11 übersprungen (kein Prozess zu verstecken). Nicht gemessen: Windows, Chromium unter 131, Pop-out-Fenster, ein Theme mit anderen Selektoren, eine CI-Schrift im Original.

Seit 2026-12-05 versteckt der Treiber die Zweitinstanz per Electron `app.hide()` im Renderer und liest `isHidden()` zurück, statt über System Events: ohne die macOS-Berechtigung „Automation“ war M11 nicht messbar (-1743, früher -1712). Gemessen im Arm Field Report dunkel (Obsidian 1.15.1): 25 grün von 25, M11 `hidden`, dokumentierter Rückfall, 11 von 11 Markern. Der volle Lauf über alle Arme ist mit diesem Weg noch nicht gefahren; der volle Lauf davor (Stand `35a8cf6`, vor Release 0.8.0) hatte 62 grün, 2 übersprungen, 1 nicht gemessen (M11).

Aufruf: `npm run smoke:print -- --port <Port>` unter `--exclusive focus`; für M12 `--container-setup --arm fr-dark`, danach Container nach `tools/obsidian-cdp/container/README.md` und `--container --arm fr-dark`.

### 2026-11-09 · Obsidian 1.15.1 (Zweitinstanz, Port 9395, `messlauf.sh`) · Vektor-Lauf 46/46 grün, D6 neu

Stand 9d3ae34 (Kit 0.82.2), `main.js` sha1 `d835594b`, Fokus-Lock, frisches Profil, 66 s: 46 grün, 0 rot. D6 liest `Nur-Mathe.pdf` und verlangt `[Formula: E = mc^2]` (bzw. `[Formel: …]`) und keinen Glyphen-Rest `=2`. Am Mac läuft der Vektor-Weg also mit dem Formel-DOM von MathJax 4 und findet `mjx-math[data-latex]`; das DOM selbst ist nicht ausgegeben, gemessen ist die Wirkung im PDF. Gegenprobe: Quelle ohne `mathSource` im Platzhalter-Objekt gebaut (sha1 `6f7e1a74`), D6 rot, 45 von 46; danach zurückgebaut (sha1 `d835594b`). Der erste Lauf des Tages zeigte G3 einmal rot (26 s, Platzhalter fehlte); der zweite Lauf mit demselben Build war grün, `resolveImages` ist gegenüber 0.6.0 unverändert, gedeutet als einmaliges Timing und nicht weiter verfolgt. Der Treiber kennt `--mutiertes-main` nicht (`MUTMAIN` im Lauf-Skript wirkt hier nicht, der Lauf blieb grün); die Gegenprobe läuft über eine mutierte Quelle.

### 2026-11-12 · Obsidian 1.15.1 (Zweitinstanz, Port 9757) · Vektor-Lauf 48/48 grün, F7 und I3 neu, F2 auf genau 20

Stand `cc66167` plus Treiber, `main.js` sha1 `d835594b`, Fokus-Lock, frisches Profil, 68 s: 48 grün, 0 rot, 0 übersprungen, 0 nichts gemessen. **F7** liest die Zeile `desktopProfile` aus den Definitionen (Dropdown, Optionen `paper` und `screen`, Standard `paper`); bisher las sie keiner, M9 der Druck-Matrix misst nur die Wirkung der Einstellung. **I3** misst die Notice der älteren Shell in beide Richtungen: mit vorgetäuschtem Chromium 120 (`navigator.userAgent` überschrieben, je Arm ein frisch geladenes Plugin, weil `oldShellNoticed` die Notice je Instanz einmal zulässt) erscheint «Page numbers and footers need a newer Obsidian installation.», mit dem echten Chromium nicht. **F2** verlangt jetzt genau 23 Einträge statt mindestens 17.

Gegenproben, je mit sha1 von `main.js` vor und nach dem Rückbau (gleich, `d835594b`): Zeile `desktopProfile` aus `groups()` genommen: genau F2 (19 Einträge) und F7 rot, 46 grün · 2 rot. `supportsPageMarginBoxes` auf immer wahr: genau I3 rot («Chromium 120: KEINE Notice»), 47 grün · 1 rot.

### 2026-12-23 · Obsidian 1.16.2 auf der Installation 1.7.7 (Electron 32.2.5, Chromium 128, macOS, Zweitinstanz) · ältere Shell

Paperize 0.12.3, Befehl `paperize:export` am CLI, Notiz mit Eigenschaften, 40 Abschnitten und Callout: `engine theme`, `fell_back false`, 5 Seiten A4, Schriften eingebettet, Anfangs- und Endmarke im Text, Ränder und Callout angesehen. Seitenzahlen fehlen wie beschrieben, die Notice „Page numbers and footers need a newer Obsidian installation.“ erscheint. Nicht gemessen: Windows, Linux, iPhone und iPad auf älteren Shells.
