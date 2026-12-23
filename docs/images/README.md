# Aufnahme-Vertrag — README-Bilder

Was jedes Bild zeigen **muss**, damit es seinen Platz in der README verdient. Der Vertrag
steht vor der Aufnahme fest; ein Bild, das ihn nicht erfüllt, wird neu aufgenommen oder
fällt mit Begründung heraus — nicht stillschweigend ersetzt.

Erzeugt von `scripts/shots.ts` (`npm run shots`), geprüft von `npm run shots:check` gegen
den workspace-weiten Bild-Standard.

## Bilder

| Datei | Klasse | referenziert von | muss zeigen |
|---|---|---|---|
| `hero-clip.webp` | hero-video | README-Kopf, beide Sprachen | Der README-Clip aus clipwerk (`plugins/paperize`, gebaut mit `bin/plugin-stueck paperize`), aus der Aufnahme `export/` (§ Store listing): die Notiz, Klick auf das Symbol im Ribbon, das PDF erscheint in der Dateiliste, Klick darauf, Zoom. Notiz und PDF tragen **denselben** Text, dazwischen steht kein Druckdialog. Jede Handlung wird neben ihrer Stelle angesagt, bevor sie geschieht. 11,5 s, 1280 px breit, animiertes WebP. Nicht von `npm run shots` aufgenommen. |
| `settings-output.png` | feature (820) | „Configuration“ | Die Unterseite **Storage** im Auslieferungszustand: Ausgabeziel, „Open the PDF after export“ und **Filename template** mit Vorschau. ⚠️ Das *geöffnete* Dropdown mit allen vier Zielen ist nicht aufnehmbar — Obsidians Dropdown ist ein natives `<select>`, seine Liste ein OS-Menü. Grund für das eigene Bild: das Ausgabeziel existierte seit 0.1.0 und war in einer flachen Liste unauffindbar. |
| `settings-all.png` | feature (820) | „Configuration“ | Die **Übersicht** des Settings-Tabs: Hilfe-Zeile und die sechs Bereiche (Page, Typography, Content, Pagination, Storage, Appearance) mit Kurzbeschreibung, ganz im Bild. |
| `filename-versions.png` | feature (820) | „Filename scheme" | Den Datei-Explorer mit `Quarterly Field Report v1.pdf` **und** `… v2.pdf` neben der Notiz, beide als PDF erkennbar. Ohne das zweite PDF wäre das Bild leer von Aussage: der Punkt ist, dass zweimal exportieren **nicht** überschreibt. (Das Schema-Feld steht nicht mit im Bild — es liegt ab 1.13 in einem eigenen Fenster; `settings-output.png` zeigt es.) |
| `degradation.png` | feature (820) | „Standard Markdown scope & graceful degradation" | Links die Notiz mit Callout und Formel, rechts das PDF mit den Platzhaltern, **und die Notice mit der Anzahl**. Die Notice ist der Kern: nicht dass etwas vereinfacht wird, sondern dass es **gezählt** wird — stiller Verlust wäre der Defekt (gemessen am 2026-08-04, als Formeln spurlos und ungezählt verschwanden). |

## Fixture

`docs/images/fixture/` — getrennt vom Prüf-Fixture des GUI-Smoke (`fixtures/vault/`),
weil beide gegensätzliche Anforderungen haben: dort machen `MARK…`-Marker den PDF-Inhalt
mechanisch entscheidbar, hier soll der Inhalt gut aussehen und etwas erzählen.

- `notes/Quarterly Field Report.md` — die Schau-Notiz: Frontmatter, Absatz, Liste,
  Blockzitat, Tabelle, Bild. **Ohne eigene H1**, und das ist Absicht: bis zum 2026-09-02
  druckte Paperize über einer Notiz mit H1 zusätzlich den abgeleiteten Titel, sodass
  dieselben Worte zweimal auf Seite eins standen. Genau das hat die erste Fassung dieses
  Bildes gezeigt — der Befund kam aus dem Ansehen, nicht aus einem Test. Behoben; die
  Notiz bleibt trotzdem ohne H1, weil der Dateiname hier der bessere Titel ist.
- `notes/Release Notes.md` — Callout, Formel, Task-Liste: das Material für `degradation.png`.
- `make-assets.mjs` — erzeugt `assets/chart.png` (Balkendiagramm). Als Generator statt als
  eingecheckte Binärdatei, damit die Zahlen im Bild und die Zahlen in der Tabelle nicht
  still auseinanderlaufen.
- `obsidian/` — Vault-Konfiguration: nur Paperize aktiv (sonst malen fremde Ribbon-Icons
  ins Bild), helles Theme, `showInlineTitle: false` (sonst steht der Titel doppelt).

**Alle Inhalte sind generisch und englisch.** Keine echten Personen, Firmen oder Zahlen —
was in einem Bild lesbar ist, geht mit dem Repo um die Welt. `README.md` ist die
kanonische Fassung, `README.de.md` bettet dieselben Bilder ein.

## Reproduktion

```bash
npm run build
npm run shots -- --setup        # Vault aus diesem Fixture bauen
# Obsidian neu starten, Vault öffnen, Plugin aktivieren
npm run deploy                  # der Treiber nimmt auf, was im Vault liegt — nicht den Arbeitsbaum
npm run shots -- --only degradation.png    # ein Bild pro Obsidian-Start
npm run shots:check
```

⚠️ **`npm run shots` baut und deployt nicht selbst.** Wer den Deploy auslässt, bebildert
den vorigen Stand — und der Lauf meldet dabei Erfolg.

## Status

**Alle fünf Motive stehen**, zuletzt am 2026-12-13 unter Obsidian 1.15.1 neu aufgenommen (`tools/obsidian-cdp/messlauf.sh` mit `RUNNER=shots`, `VAULT`/`SHOTS_VAULT` gleich, `SETUP_BEFEHL='npm run shots -- --setup'`, Lock `--exclusive focus`).

**Schwarzer Streifen unten und rechts (bis 2026-12-13):** `boxOf` gibt 10 px Luft um das Element; liegt es am Fensterrand, reicht der Ausschnitt darüber hinaus, und `captureBeyondViewport` liefert dort Schwarz. `imFenster` in `scripts/shots.ts` kappt den Ausschnitt an `window.innerWidth/innerHeight`.

Die beiden Settings-Motive zeigen seit der Einstellungs-Übersicht (0.10.0) die Übersicht und eine Unterseite; das frühere Stapeln der überlangen Seite in Kacheln ist entfallen. Die Abschnitte unten sind die Geschichte älterer Aufnahmen.


### `degradation.png` — erst blockiert, dann erledigt

Das Bild war beim ersten Anlauf **fertig und richtig** — und zeigte im PDF den Platzhalter
`[Formel]`, **deutsch, in einer englischen Oberfläche**. Ein README-Bild, das einen Defekt
prominent zeigt, bewirbt ihn; deshalb blieb es zunächst draußen und der Befund ging
stromaufwärts.

**Behoben am selben Tag:** Kit 0.30.0 reicht die Platzhalter als Option durch
(`domToIrSync(el, { placeholders })`, rein additiv), Paperize setzt sie aus seinem eigenen
i18n (`pdf.placeholder.math` / `.graphic`). Das Bild zeigt jetzt `[Formula]`.

Zwei Dinge, die dabei fast durchgerutscht wären:

1. **Die Aufnahme lief unter deutscher Oberfläche, und der Guard hat es durchgelassen.**
   Er las `localStorage["language"]` — der Schlüssel ist ungesetzt, solange niemand die
   Sprache ausdrücklich wählt, und Obsidian folgt dann der Systemsprache. Ein `|| "en"`
   darüber macht aus „unbekannt" ein „englisch". Im Bild stand „von 1" statt „of 1", und
   `[Formel]` war unter dieser Oberfläche sogar **richtig** — der Fix hätte also als
   wirkungslos gegolten, obwohl er wirkte. Der Guard misst jetzt
   `document.documentElement.lang`.
2. **Backticks in einem Kommentar innerhalb eines Template-Literals** beenden es
   vorzeitig. Kostet einen Syntaxfehler, der auf eine Zeile zeigt, an der nichts falsch
   ist.

### `settings-all.png` — blockiert durch eine Werkzeuggrenze

Der Settings-Tab ist 1754 px hoch, der Bildschirm gibt 949 her. Vier Wege gemessen, keiner
trägt: `withMetrics` (Emulation vergrößert den Viewport, nicht die gezeichnete Fläche),
Zoom auf Faktor 0.48 (verkleinert das Layout, ändert nichts am Compositing-Surface), den
Scroll-Container per DOM aufklappen (obwohl `capture()` `captureBeyondViewport: true`
setzt — der harte Grund ist Electron: die gezeichnete Fläche eines BrowserWindow **ist**
das Fenster), und schließlich Kacheln zu stapeln (`langerAusschnitt`, liegt im Treiber).
Der Stapel liefert ein Bild ohne schwarze Ränder, aber mit **falschen Versätzen** — im
Ergebnis fehlten ganze Einstellungszeilen, während unter „Page" die Zeilen von
„Typography" standen. Ein Bild, das die Oberfläche falsch wiedergibt, ist schlechter als
keines.

**Fünfter Anlauf am 2026-09-03: der Anker-Versatz ist gebaut, hat die vermutete Ursache
aber widerlegt.** `langerAusschnitt` nimmt den Versatz jetzt aus der gemessenen Position
einer `.setting-group` statt aus `scrollTop` — und liefert damit **korrekte** Werte
(0, 670, 1117 px bei 1786 px Inhalt; die dritte Kachel ist sauber gekappt). Das Bild ist
trotzdem falsch zusammengesetzt: unter „Page" stehen weiterhin die Zeilen von
„Typography", ganze Einstellungen fehlen.

Damit ist die Diagnose eine andere geworden: **es liegt nicht am Versatz beim
Zusammensetzen, sondern daran, dass die Aufnahme den gescrollten Zustand des inneren
Containers nicht zeigt.** `Page.captureScreenshot` mit `clip` fotografiert offenbar nicht,
was nach dem Setzen von `container.scrollTop` sichtbar ist. Wer den nächsten Anlauf fährt,
sollte dort ansetzen und nicht wieder am Stapeln — die zwei naheliegenden Proben sind:
eine Kachel einzeln aufnehmen und **ansehen**, ob sie überhaupt den erwarteten Bereich
zeigt, und `Element.scrollIntoView()` statt `scrollTop` versuchen.

Der Anker-Code bleibt im Treiber: er ist nachweislich besser als der `scrollTop`-Versatz
und wird bei der Lösung gebraucht. Nur löst er das Problem nicht allein.

Die Aussage „der Tab ist in fünf Sektionen gegliedert" trägt vorerst die Tabelle in der
README, und `settings-output.png` zeigt die wichtigste Sektion.

### Korrigierte Vertragszeile

Der Vertrag versprach für `settings-output.png` ursprünglich das **geöffnete**
Ausgabeziel-Dropdown mit allen vier Zielen. Das ist mit CDP nicht aufnehmbar: Obsidians
Dropdown ist ein natives `<select>`, seine geöffnete Liste ein OS-Menü, das in keinem
Screenshot erscheint. Die Zeile oben sagt das jetzt, statt es zu versprechen.

### `settings-all.png` — der Fehler saß im Maßstab, nicht im Versatz

Die Kacheln waren richtig versetzt (der Anker-Versatz stimmte in jedem Lauf), aber beim Zusammensetzen galt ein festes `dpr = 2`. `capture(…, 2)` liefert auf einem Retina-Display jedoch 4 Pixel je CSS-Pixel (Geräte-Skalierung 2 mal `clip.scale` 2), die Kacheln lagen dadurch nur halb so weit auseinander, überlappten und ließen ganze Zeilen fehlen. Der Maßstab wird jetzt aus der Kachelbreite gemessen. Gefunden, indem eine einzelne Kachel aufgenommen und ihre Pixelmaße mit dem Layout verglichen wurden — nicht durch weiteres Drehen am Stapeln. Das Bild ist noch nicht in die README eingebettet (Klasse `detail`, klickbare Vorschau).

## Store listing

The pictures for the Obsidian store and the README clip are composed in clipwerk (`plugins/paperize/`) from recordings of this repo, made by `scripts/listing.ts` (`npm run listing`). It does not touch the images above. The output (`out/listing/`) is not tracked; next to each picture lies a JSON file with its size, the font size of the main spot, commit, versions and date.

State: default theme in dark, no status bar, plugin settings as shipped. The PDF is shown in Obsidian's own PDF viewer and is a white page (print profile *black and white*). The sample note is `fixture/listing/Trail Notes.md` (invented, about 20 characters per line). The driver moves the other files of the staging vault aside, writes this note, and puts everything back at the end. One recording, `diagramm`, uses a variant of the note: the Mermaid block has two nodes (`Start --> Hut`) and `rankSpacing: 25`, because two nodes at the default spacing do not fit the store tile at a readable size. The driver goes red if the nodes end up further apart.

**Every PDF is checked before a picture of it is taken** (`pdftotext`, `pdffonts`, Poppler): it contains the title *Trail Notes* and the sentence *Three short walks.* A desktop PDF embeds all its fonts, carries the labels of the diagram and no Mermaid or LaTeX source; a mobile PDF uses the unembedded Helvetica of the vector engine. A recording whose state does not come about writes nothing, and the run ends red.

**The phone pictures are not taken on a phone.** They come from Obsidian's mobile emulation (440 × 956, iPhone Pro Max). The emulation is still the desktop app, so the driver **forces the vector path** (`desktopPrint = null`, as `shots.ts` does for `degradation.png`) and removes the two desktop-only commands (*as in Obsidian*, *black and white*), which the plugin does not register on iPhone and iPad. The comparison with a real iPhone is made by hand before these pictures are used.

| Recording | Must show |
|---|---|
| `ergebnis` | The exported PDF in the viewer, title and first lines. |
| `vorher`, `nachher` | The note in reading view (dark), and the same content as PDF page. |
| `callout`, `tabelle`, `formel`, `diagramm` | The desktop PDF scrolled to the callout, the table, the formula, the Mermaid diagram. Formula and diagram are used only if they look clean in the picture. |
| `palette` | The command palette with the three export commands, over the note. |
| `export/` | Sequence: note with ribbon and file explorer, click the ribbon icon, the notice, *PDF saved* and the new file in the explorer, click the file, the PDF page. |
| `ergebnis-mobil`, `vorher-mobil` | PDF page and note on the phone (vector path). |
| `callout-mobil`, `tabelle-mobil`, `aufgaben-mobil` | The vector PDF scrolled to the callout, the table, the task list. |
| `palette-mobil` | The command palette with the one export command of the phone. |

The clip needs the text of the PDF page at 26 px or more. The driver measures it and takes the first step that reaches it: a narrower window, then a click on **Zoom in** as a visible, announced part of the sequence. The font of the export itself stays as shipped: a larger one would show what no user sees with the default settings. `export/sequenz.json` records whether it zoomed (`zoom_in`), the measured waiting time (`wartezeit_ms`) and the rectangles of the clicked spots in image pixels (`stellen`).

```bash
npm run build && npm run shots -- --setup
npm run listing -- --port <port>                  # everything; --only ergebnis,export for a selection
```
