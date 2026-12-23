/**
 * GUI-Smoke-Treiber — fährt die mechanisch entscheidbaren Abnahmepunkte gegen ein
 * **laufendes** Obsidian statt von Hand.
 *
 * Warum getrackt (CORE-TEST-02 b): Paperize' teuerste Defekte lagen alle in der Naht
 * zwischen Obsidian und der puren Engine, wo kein Unit-Test hinsieht — das **Export-DOM
 * ist nicht das Preview-DOM**. Drei belegte Fälle: Formeln verschwanden am 2026-08-04
 * spurlos UND ungezählt aus dem PDF (MathJax rendert SVG ohne Textknoten, die Notice
 * schwieg, während Inhalt fehlte); Task-Listen verloren ihre `[ ]`/`[x]`; ein
 * Codeblock-Defekt schrieb `PAPERIZECODE0` als Fließtext ins PDF, während zwei Blöcke
 * ganz fehlten. Alle drei waren gegen den Obsidian-Mock unsichtbar und wären hier rot.
 *
 * Der Prüfgegenstand ist deshalb nicht das DOM, sondern **das erzeugte PDF**: der Treiber
 * liest die Datei, die im Vault landet, und misst ihren Text. Das ist das eine Versprechen
 * des Plugins („sauberes, textselektierbares Vektor-PDF") und zugleich der einzige Ort, an
 * dem sich Degradation von Verlust unterscheiden lässt.
 *
 * Was er **nicht** prüft: ob das PDF gut aussieht — Umbruchästhetik, Waisen-/Witwen-Wirkung,
 * Grauwert. Dafür bleibt der Blick ins Dokument. Der Lauf sagt das ausdrücklich, statt die
 * Lücke wie Abdeckung aussehen zu lassen.
 *
 * ## Voraussetzung
 *
 * Der Treiber läuft gegen eine **Zweitinstanz** mit eigenem Profil und eigenem Port — nie gegen
 * die reguläre Instanz (9222), an der andere Sessions hängen; ein `quit` träfe deren Zustand.
 * `--port` ist Pflicht, einen Standardport gibt es nicht.
 *
 * Lauf: `tools/obsidian-cdp/messlauf.sh` (Dach, README § Messlauf in einem Aufruf) startet die Zweitinstanz, hält den Lock (`--exclusive focus`, davor, mit `export`)
 * und räumt auf; das Rezept steht nur dort. Für diesen Treiber: `REPO=obsidian-paperize PORT=9391` (Port als Vorschlag, jeder freie geht).
 *
 * Besonderheiten dieses Treibers (aus dem früheren Rezept übernommen):
 *   Setup (`--setup`): Staging-Vault aus fixtures/vault/ ($STAGING_VAULTS_DIR)
 *
 * Vertrauensdialog und Restricted Mode des frischen Profils hebt der Treiber selbst auf
 * (`bereiteInstanzVor`). Je Messlauf ein frischer Prozess; der erste Lauf nach der Profilanlage
 * ist ein Aufwärmlauf und zählt nicht.
 *
 * Bilanz: vier Zustände nach CORE-TEST-19 (grün · rot · übersprungen · nichts gemessen), die
 * Soll-Liste `PUNKTE` ist der Nenner; Exit 1 bei Rot oder „nichts gemessen“, Exit 2 bei Abbruch.
 *
 * `--setup` baut `$STAGING_VAULTS_DIR/obsidian-paperize` neu aus dem getrackten Fixture.
 * Der Vault ist Wegwerfware; verloren heißt neu gebaut, nicht rekonstruiert.
 *
 * Typen: `tsconfig.scripts.json` (im `gate` über `npm run typecheck:scripts`).
 */

import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { cwd } from 'node:process';

import { createBilanz, parseArgs, runDriver } from '../../../tools/obsidian-cdp/bilanz.js';
import { Cdp, attachTo, alleZeilen, beimAbbruch, bereiteInstanzVor, clearNotices, closeExtraLeaves, istAbgebrochen, notices, oeffneBereich, oeffnePluginEinstellungen, openExisting, pollUntil, requireVisible, schliesseEinstellungen, zeilenAusdruck, zurUebersicht } from '../../../tools/obsidian-cdp/cdp.js';
import { buildVault, requireEigenerBuild, stagingVaultDir } from '../../../tools/obsidian-cdp/vault.js';

const REPO_NAME = 'obsidian-paperize';
/** Name des Staging-Vaults; `VAULT` (wie bei `messlauf.sh`) gibt parallelen Sessions eigene Vaults. */
const VAULT_NAME = process.env.VAULT || REPO_NAME;
const PLUGIN_ID = 'paperize';
const REPO_ROOT = cwd();
const FIXTURE_DIR = join(REPO_ROOT, 'fixtures/vault');

/* ---------------------------------------------------------------- Protokoll */

/** Soll-Liste aller Prüfpunkte — der Nenner der Bilanz (CORE-TEST-19). Ein Punkt, der nie
 *  aufgezeichnet wird, zählt als „nichts gemessen“ und setzt Exit 1. */
const PUNKTE = [
  'A0 Kein liegen gebliebener Test-Ausgabepfad aus einem abgebrochenen Vorlauf',
  'A1 Plugin geladen',
  'A2 Export-Befehl registriert',
  'A3 Ribbon-Knopf vorhanden',
  'A4 Drei Export-Befehle am Desktop: Einstellung, wie in Obsidian, Schwarz-Weiß',
  'B1 PDF entsteht neben der Notiz',
  'B2 Datei ist ein PDF',
  'B3 Notice nennt den gespeicherten Pfad',
  'B4 Text ist Vektor-Text in Core-14-Schriften',
  'C1 Überschriften, Auszeichnung, Inline-Code',
  'C2 Listen (verschachtelt, nummeriert) und Blockzitat',
  'C3 Tabellenzellen',
  'C4 Codeblöcke vollständig, keine Platzhalter im Fließtext',
  'C5 Task-Listen behalten [ ] und [x]',
  'C6 Bild als JPEG eingebettet',
  'C7 Sonderzeichen ueberleben die WinAnsi-Kodierung',
  'C9 Titel steht nicht doppelt, wenn die Notiz eine H1 hat',
  'C8 Link-Text bleibt erhalten',
  'D1 Export läuft trotz nicht unterstützter Elemente durch',
  'D2 Nicht Unterstütztes wird GEZÄHLT, nicht verschwiegen',
  'D3 Text um das Unbekannte herum bleibt erhalten',
  'D4 Callout: der Inhalt steht im PDF',
  'D6 Formel steht als Markierung mit LaTeX-Quelle im PDF, nicht als Glyphen-Rest',
  'D5 Notiz ohne Inhalt erzeugt Meldung statt leerem PDF',
  'E1 {version} zählt hoch statt zu überschreiben',
  'E2 ohne {version} wird überschrieben, nicht gezählt',
  'E5 Rückfrage vor dem Ersetzen: „Cancel“ lässt die Datei unverändert',
  'E6 Rückfrage vor dem Ersetzen: „Replace“ ersetzt sie',
  'E7 Während die Rückfrage offen ist, steht noch kein Fortschritts-Hinweis',
  'E3 eigener Ordner wird angelegt und beschrieben',
  'E4 verbotene Zeichen im Schema werden bereinigt',
  'G1 Wikilink-Embed, Markdown-Bild und Inline-Bild landen als Bilder im PDF',
  'G4 Bild im Listenpunkt wird Bildblock, Bild in der Tabellenzelle bleibt als Text sichtbar',
  'G2 entferntes Bild (http) wird über requestUrl geholt und eingebettet',
  'G3 nie antwortender Bild-Host: PDF entsteht mit Platzhalter, kein Hänger',
  'F1 getSettingDefinitions liefert die sechs Bereiche als Unterseiten',
  'F2 alle Einstellungen sind über die Definitionen erreichbar, jede in ihrem Bereich',
  'F3 schmale Zahlenbereiche sind Slider, der Rand (38 Stufen) ist ein Zahlenfeld mit den Grenzen 12 bis 50',
  'F4 der Tab zeigt die Übersicht mit sechs Bereichen',
  'F5 jede Unterseite zeichnet genau die Zeilen ihres Bereichs',
  'F6 die Hilfe-Zeile steht als erste Zeile oben im Settings-Tab',
  'F7 die Theme-Quelle steht unter Appearance: Theme, Themen-Ordner, Druckprofil (screen/color/mono, Standard mono) und eigenes CSS',
  'H1 Teilen: Fremddatei im Export-Ordner löst die Rückfrage aus, „Keep them“ lässt sie liegen',
  'H2 Teilen: „Delete them“ löscht die Fremddatei, eigene Reste verschwinden in beiden Fällen',
  'H3 Teilen: ohne Fremddatei keine Rückfrage, die Datei geht an die Standard-App (Stub)',
  'I1 Rückfall: wirft der Druck, entsteht das PDF im einfachen Stil und die Notice sagt es',
  'I2 Abbruch: kein Rückfall, keine Datei, weder Druck-Host noch Render-Container noch Webview im DOM',
  'I3 Ältere Shell: Chromium unter 131 zeigt die Notice zu Seitenzahlen und Fußzeile, ein aktuelles Chromium nicht',
  'J1 Mermaid am Vektor-Weg: Das Diagramm ist gezeichnet, die Notiz bricht nicht ab',
  'K1 Mermaid in Callout und Zitat am Vektor-Weg: das Diagramm ist gezeichnet',
  'K2 Desktop-Weg: Mermaid in Callout und Zitat wird gezeichnet, das PNG ist eingebettet',
  'K3 Desktop-Weg: der Codeblock von Muster.md steht im PDF (Kopier-Knopf: Bild mit --keep ansehen)',
] as const;

const bilanz = createBilanz({ punkte: PUNKTE });
const { record, unmeasured } = bilanz;

const warnungen: string[] = [];

/* ------------------------------------------------------- PDF ohne Bibliothek */

/**
 * Text aus einem Paperize-PDF.
 *
 * Geht ohne Parser, weil die Engine ihre Content-Streams **unkomprimiert** schreibt (kein
 * `/Filter /FlateDecode` auf Seiteninhalten) und jeden Textlauf als einzelnes
 * `(...) Tj` setzt — `writer.ts:29`. Escaped werden dort nur `(`, `)` und `\`
 * (`encoding.ts::pdfTextBytes`), mehr muss diese Funktion also nicht rückgängig machen.
 *
 * Gelesen wird als latin1: die Bytes sind WinAnsi, und jeder andere Weg (utf8) macht aus
 * einem Umlaut zwei Ersatzzeichen — genau der Punkt, den C7 prüft.
 */
function pdfText(bytes: Buffer): string {
  const roh = bytes.toString('latin1');
  const stuecke: string[] = [];
  const re = /\(((?:\\.|[^()\\])*)\)\s*Tj/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(roh)) !== null) {
    stuecke.push(m[1].replace(/\\([()\\])/g, '$1'));
  }
  return stuecke.join('\n');
}

/** Seitenzahl aus dem `/Pages`-Objekt. */
function pdfSeiten(bytes: Buffer): number {
  const m = /\/Type\s*\/Pages\s*\/Count\s+(\d+)/.exec(bytes.toString('latin1'));
  return m ? Number(m[1]) : 0;
}

/** Die Core-14-Schriften, die das PDF als `/Type1`-Objekte führt. Ein eingebetteter
 *  Font-Stream hätte `/FontFile`; Paperize' bewusste Grenze ist, dass es keinen gibt. */
function pdfFonts(bytes: Buffer): string[] {
  const roh = bytes.toString('latin1');
  const namen = new Set<string>();
  const re = /\/BaseFont\s*\/([A-Za-z0-9-]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(roh)) !== null) namen.add(m[1]);
  return [...namen].sort();
}

/* ------------------------------------------------------------------ Helfer */

interface VaultInfo {
  basePath: string;
  configDir: string;
  name: string;
}

/** Wo liegt der Vault, gegen den DIESER Lauf fährt? Aus der laufenden Instanz gefragt,
 *  nicht aus `stagingVaultDir()` abgeleitet: ein Treiber dockt per `--vault` an ein
 *  beliebiges Fenster an, und ein Guard, der den konfigurierten statt des benutzten
 *  Gegenstands prüft, meldet grün über eine Datei, die mit dem Lauf nichts zu tun hat.
 *  Geprüft wird, was gemessen wird. */
async function vaultInfo(cdp: Cdp): Promise<VaultInfo> {
  return cdp.evaluate<VaultInfo>(`
    return {
      basePath: app.vault.adapter.basePath,
      configDir: app.vault.configDir,
      name: app.vault.getName(),
    };
  `);
}

/** Die Rasterbilder eines PDFs, je Zeile die Spalten von `pdfimages -list` (Breite 3, Höhe 4). */
function pdfBildzeilen(pfad: string): string[][] {
  const r = spawnSync('pdfimages', ['-list', pfad], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error('pdfimages (Poppler) nicht verfügbar');
  return r.stdout.split('\n').slice(2).map((z) => z.trim().split(/\s+/)).filter((c) => c[2] === 'image');
}

async function setSettings(cdp: Cdp, patch: Record<string, unknown>): Promise<void> {
  await cdp.evaluate(`
    const p = app.plugins.plugins[${JSON.stringify(PLUGIN_ID)}];
    Object.assign(p.settings, ${JSON.stringify(patch)});
    await p.saveSettings();
    await new Promise((r) => setTimeout(r, 200));
    return true;
  `);
}

async function readSettings(cdp: Cdp): Promise<Record<string, unknown>> {
  return cdp.evaluate<Record<string, unknown>>(`
    return JSON.parse(JSON.stringify(app.plugins.plugins[${JSON.stringify(PLUGIN_ID)}].settings));
  `);
}

/**
 * Eine Notiz öffnen und den Export-Befehl auslösen; liefert den Notice-Text.
 *
 * Die Notice wird VOR dem Warten auf die Datei gelesen — sie verschwindet nach wenigen
 * Sekunden, und ein Punkt, der beides aus einem Aufruf braucht, hätte sonst je nach
 * Schreibdauer mal Text und mal nicht: sporadisch rot bei intaktem Code, und das ist
 * teurer als dauerhaft rot.
 */
/** Antwort auf die Rückfrage „Vorhandene PDF ersetzen?“ (seit Welle 22); ohne Angabe wie ein Nutzer: ersetzen. */
type Rueckfrage = 'ersetzen' | 'behalten';
/** Hat der letzte exportNote() die Rückfrage gesehen? */
let rueckfrageGesehen = false;
/** Zahl der Fortschritts-Hinweise (Notice mit Knopf), die standen, während die Rückfrage offen war; -1 = keine Rückfrage. */
let hinweiseBeiRueckfrage = -1;

async function exportNote(cdp: Cdp, notePath: string, antwort: Rueckfrage = 'ersetzen'): Promise<string> {
  rueckfrageGesehen = false;
  hinweiseBeiRueckfrage = -1;
  await clearNotices(cdp);
  const offen = await openExisting(cdp, notePath, 'preview');
  if (!offen) throw new Error(`Notiz ließ sich nicht öffnen oder rendern: ${notePath}`);
  await closeExtraLeaves(cdp);
  await cdp.evaluate(`
    app.commands.executeCommandById(${JSON.stringify(`${PLUGIN_ID}:export-pdf`)});
    return true;
  `);
  // Der Fortschritts-Hinweis („Exporting PDF…“ mit Cancel-Knopf) ist keine Ergebnis-Notice: er trägt einen <button>.
  // Steht stattdessen die Ersetzen-Rückfrage (Modal), wird sie wie ein Nutzer beantwortet (UI-STANDARD §2: Cancel links,
  // Bestätigen rechts) und danach weitergewartet.
  const ergebnis = `
    const modal = document.querySelector(".modal-container .modal-button-container");
    if (modal) return "__RUECKFRAGE__";
    const t = [...document.querySelectorAll(".notice")].filter((n) => !n.querySelector("button")).map((n) => n.textContent.trim()).join(" | ");
    return t || null;`;
  let text = await pollUntil<string>(cdp, ergebnis, 15_000, 250);
  if (text === '__RUECKFRAGE__') {
    rueckfrageGesehen = true;
    await new Promise((r) => setTimeout(r, 400));
    hinweiseBeiRueckfrage = await cdp.evaluate<number>(`return [...document.querySelectorAll(".notice")].filter((n) => n.querySelector("button")).length;`);
    await cdp.evaluate(`
      const knoepfe = [...document.querySelectorAll(".modal-container .modal-button-container button")];
      const ziel = ${antwort === 'ersetzen' ? 'knoepfe[knoepfe.length - 1]' : 'knoepfe[0]'};
      if (!ziel) throw new Error("Rückfrage ohne Knopf");
      ziel.click();
      return true;`);
    text = await pollUntil<string>(cdp, ergebnis.replace('if (modal) return "__RUECKFRAGE__";', ''), 15_000, 250);
  }
  // Der Schreibvorgang läuft asynchron weiter, auch wenn die Notice schon steht.
  await new Promise((r) => setTimeout(r, 600));
  return text ?? (await notices(cdp));
}

/** Auf eine Datei im Vault warten (Node-seitig — der Treiber liest sie danach selbst). */
async function warteAufDatei(pfad: string, fristMs = 10_000): Promise<boolean> {
  const ende = Date.now() + fristMs;
  while (Date.now() < ende) {
    if (existsSync(pfad)) return true;
    await new Promise((r) => setTimeout(r, 200));
  }
  return false;
}

/** Erzeugte PDFs wieder wegräumen. Der Staging-Vault ist Wegwerfware, aber ein Lauf, der
 *  seine Ausgabe stehen lässt, verfälscht den nächsten: die `{version}`-Zählung zählt
 *  weiter, und E1 wäre beim zweiten Mal grün aus dem falschen Grund. */
function raeumePdfs(vaultDir: string): number {
  let n = 0;
  const lauf = (dir: string): void => {
    if (!existsSync(dir)) return;
    for (const eintrag of readdirSync(dir, { withFileTypes: true })) {
      if (eintrag.name === '.obsidian') continue;
      const p = join(dir, eintrag.name);
      if (eintrag.isDirectory()) lauf(p);
      else if (eintrag.name.endsWith('.pdf')) { rmSync(p, { force: true }); n++; }
    }
  };
  lauf(vaultDir);
  return n;
}

/* ------------------------------------------------------------- Prüfpunkte */

async function pruefeGrundlage(cdp: Cdp, v: VaultInfo, hinweis: string): Promise<void> {
  console.log('\nA · Grundlage');

  const geladen = await cdp.evaluate<boolean>(
    `return Boolean(app.plugins.plugins[${JSON.stringify(PLUGIN_ID)}]);`,
  );
  record('A1 Plugin geladen', geladen, geladen ? `Vault ${v.name} (${hinweis})` : `app.plugins.plugins.paperize fehlt — ${hinweis}`);
  if (!geladen) throw new Error('Ohne geladenes Plugin ist jeder weitere Punkt gegenstandslos.');

  const cmd = await cdp.evaluate<{ id: string; name: string } | null>(`
    const c = app.commands.commands[${JSON.stringify(`${PLUGIN_ID}:export-pdf`)}];
    return c ? { id: c.id, name: c.name } : null;
  `);
  record('A2 Export-Befehl registriert', Boolean(cmd), cmd ? cmd.name : 'paperize:export-pdf nicht in app.commands');

  // Über den plugin-eigenen aria-label einsteigen, nicht über `.side-dock-ribbon-action`:
  // die Klasse gehört Obsidian, und dessen eigene Ribbon-Knöpfe stehen davor.
  const ribbon = await cdp.evaluate<boolean>(`
    const kandidaten = [...document.querySelectorAll(".side-dock-ribbon-action")];
    return kandidaten.some((el) => (el.getAttribute("aria-label") || "") === "Export active note as PDF");
  `);
  record('A3 Ribbon-Knopf vorhanden', ribbon, ribbon ? 'aria-label = Command-Name „Export active note as PDF“' : 'kein Ribbon-Knopf mit dem Command-Namen als Tooltip');

  // Spec § 5: am Desktop drei Befehle. Die Namen kommen aus der Obsidian-Befehlsliste, nicht aus dem Quelltext.
  const ids = ['export-pdf', 'export-pdf-screen', 'export-pdf-paper'];
  const namen = await cdp.evaluate<(string | null)[]>(`
    return ${JSON.stringify(ids)}.map((id) => { const c = app.commands.commands[${JSON.stringify(PLUGIN_ID + ':')} + id]; return c ? c.name : null; });
  `);
  const erwartet = ['Export active note as PDF', 'Export active note as PDF (as in Obsidian)', 'Export active note as PDF (black and white)'];
  record(
    'A4 Drei Export-Befehle am Desktop: Einstellung, wie in Obsidian, Schwarz-Weiß',
    namen.every((n, i) => n !== null && n.endsWith(erwartet[i] ?? '#')),
    ids.map((id, i) => `${id}: ${namen[i] ?? 'FEHLT'}`).join(' · '),
  );
}

async function pruefeGrundfall(cdp: Cdp, vaultDir: string): Promise<void> {
  console.log('\nB · Export-Grundfall (neben der Notiz)');

  await setSettings(cdp, { outputMode: 'nextToNote', filenameTemplate: '{title}' });
  const notice = await exportNote(cdp, 'Smoke.md');
  const ziel = join(vaultDir, 'Smoke.pdf');
  const da = await warteAufDatei(ziel);
  record('B1 PDF entsteht neben der Notiz', da, da ? `${ziel.replace(vaultDir, '<vault>')} · ${readFileSync(ziel).length} Bytes` : `keine Datei nach 10 s: ${ziel}` + ` · Notice: ${notice || '(keine)'}`);
  if (!da) throw new Error(`Ohne PDF ist der Rest gegenstandslos. Notice des Prüflings: ${notice || '(keine)'}`);

  const bytes = readFileSync(ziel);
  const magic = bytes.subarray(0, 5).toString('latin1') === '%PDF-';
  record('B2 Datei ist ein PDF', magic && bytes.length > 2000, `${bytes.subarray(0, 8).toString('latin1').replace(/\n/g, '')} · ${bytes.length} Bytes · ${pdfSeiten(bytes)} Seite(n)`);

  record(
    'B3 Notice nennt den gespeicherten Pfad',
    notice.includes('Smoke.pdf'),
    notice || '(keine Notice)',
  );

  // Das Kernversprechen: Vektor-PDF mit echtem Text, keine Rastergrafik einer Seite.
  const fonts = pdfFonts(bytes);
  const core14 = fonts.length > 0 && fonts.every((f) => /^(Helvetica|Times|Courier)/.test(f));
  const eingebettet = /\/FontFile\d?\b/.test(bytes.toString('latin1'));
  record(
    'B4 Text ist Vektor-Text in Core-14-Schriften',
    core14 && !eingebettet,
    `${fonts.join(', ') || 'keine /BaseFont-Objekte'}${eingebettet ? ' · WARNUNG: /FontFile gefunden' : ''}`,
  );
}

async function pruefeDomToIr(vaultDir: string): Promise<void> {
  console.log('\nC · DOM→IR am echten Export-DOM');

  const bytes = readFileSync(join(vaultDir, 'Smoke.pdf'));
  const text = pdfText(bytes);
  const roh = bytes.toString('latin1');

  const fehlt = (...marken: string[]): string[] => marken.filter((m) => !text.includes(m));

  const struktur = fehlt('MARKH1', 'MARKH2', 'MARKBOLD', 'MARKITAL', 'MARKINLINE');
  record('C1 Überschriften, Auszeichnung, Inline-Code', struktur.length === 0, struktur.length ? `fehlt im PDF: ${struktur.join(', ')}` : 'alle 5 Marker im PDF-Text');

  const listen = fehlt('MARKLIA', 'MARKLIB', 'MARKOLA', 'MARKQUOTE');
  record('C2 Listen (verschachtelt, nummeriert) und Blockzitat', listen.length === 0, listen.length ? `fehlt im PDF: ${listen.join(', ')}` : 'alle 4 Marker im PDF-Text');

  const tabelle = fehlt('MARKTABA', 'MARKTABB');
  record('C3 Tabellenzellen', tabelle.length === 0, tabelle.length ? `fehlt im PDF: ${tabelle.join(', ')}` : 'beide Zellen im PDF-Text');

  // Regression 0.3.2: ein Codeblock-Post-Prozessor eines anderen Plugins ersetzte das <pre>,
  // die Blöcke fehlten und die Platzhalter standen als Fließtext im PDF.
  const codeDa = fehlt('MARKCODEA', 'MARKCODEB');
  const platzhalter = /PAPERIZECODE\d/.test(text);
  record(
    'C4 Codeblöcke vollständig, keine Platzhalter im Fließtext',
    codeDa.length === 0 && !platzhalter,
    platzhalter ? 'PAPERIZECODE-Platzhalter steht als Text im PDF' : (codeDa.length ? `fehlt im PDF: ${codeDa.join(', ')}` : 'beide Blöcke im PDF, kein Platzhalter'),
  );

  // Regression 2026-08-04: Task-Listen verloren ihre Kästchen.
  const kaestchen = /\[\s?\]/.test(text) && /\[x\]/i.test(text);
  record(
    'C5 Task-Listen behalten [ ] und [x]',
    kaestchen && fehlt('MARKTASKOPEN', 'MARKTASKDONE').length === 0,
    kaestchen ? 'beide Kästchen im PDF-Text' : 'kein [ ] und/oder [x] im PDF-Text',
  );

  // Das Bild wird zu JPEG re-encodiert und als /DCTDecode-Stream eingebettet.
  const jpeg = /\/Filter\s*\/DCTDecode/.test(roh);
  record('C6 Bild als JPEG eingebettet', jpeg, jpeg ? '/DCTDecode-Stream im PDF' : 'kein /DCTDecode — Bild fehlt oder wurde verworfen');

  // Core-14 kann nicht alles, und die Engine hat dafuer drei abgestufte Antworten
  // (`encoding.ts`): Latin-1 direkt, haeufige Symbole als ASCII-Ersatz, Unmappbares
  // weglassen statt '?'. Alle drei sind hier eine eigene Behauptung — ein Punkt, der nur
  // "Marker vorhanden" prueft, waere gruen, waehrend die Zeile verstuemmelt im PDF steht.
  const umlaute = text.includes('äöüß');
  const pfeil = /MARKPFEIL:\s*->/.test(text);
  const emojiZeile = text.includes('MARKEMOJI');
  record(
    'C7 Sonderzeichen ueberleben die WinAnsi-Kodierung',
    umlaute && pfeil && emojiZeile,
    [
      umlaute ? 'äöüß als Latin-1' : 'Umlaute fehlen im PDF-Text',
      pfeil ? 'Pfeil als "->" ersetzt' : 'Pfeil nicht auf ASCII abgebildet',
      emojiZeile ? 'Zeile um das unmappbare Emoji bleibt' : 'Zeile mit Emoji ging verloren',
    ].join(' · '),
  );

  // Regression 2026-09-02: Traegt die Notiz ihren Titel als eigene H1, wurde er im PDF
  // ZWEIMAL gesetzt — einmal als Dokumenttitel, einmal als Ueberschrift. Kein Unit-Test sah
  // das (die Zusicherung „ein Titel wird gesetzt" war erfuellt), gefunden hat es der Blick
  // auf ein README-Bild. Gemessen wird deshalb die WIEDERHOLUNG, nicht die Existenz.
  const h1 = 'Ueberschrift Eins MARKH1';
  const male = text.split(h1).length - 1;
  record(
    'C9 Titel steht nicht doppelt, wenn die Notiz eine H1 hat',
    male === 1,
    male === 1 ? 'Ueberschrift genau einmal im PDF' : `Ueberschrift ${male}x im PDF — Dokumenttitel wiederholt die H1`,
  );

  record('C8 Link-Text bleibt erhalten', text.includes('MARKLINK'), text.includes('MARKLINK') ? 'Linktext im PDF' : 'MARKLINK fehlt im PDF');
}

async function pruefeDegradation(cdp: Cdp, vaultDir: string): Promise<void> {
  console.log('\nD · Degradation statt Abbruch');

  // Regression 2026-08-04, der teuerste Fund des Plugins: Formeln verschwanden spurlos UND
  // ungezählt — weder Block noch Zähler, die Notice schwieg, während Inhalt fehlte.
  const notice = await exportNote(cdp, 'Nur-Mathe.md');
  const ziel = join(vaultDir, 'Nur-Mathe.pdf');
  const da = await warteAufDatei(ziel);
  record('D1 Export läuft trotz nicht unterstützter Elemente durch', da, da ? 'PDF entstanden' : `keine Datei · Notice: ${notice || '(keine)'}`);

  const gezaehlt = /\b[1-9]\d*\b/.test(notice) && /(vereinfacht|simplified)/i.test(notice);
  record(
    'D2 Nicht Unterstütztes wird GEZÄHLT, nicht verschwiegen',
    gezaehlt,
    notice || '(keine Notice — genau der Fehlerfall vom 2026-08-04)',
  );

  if (da) {
    const text = pdfText(readFileSync(ziel));
    record(
      'D3 Text um das Unbekannte herum bleibt erhalten',
      text.includes('MARKMATHTEXT') && text.includes('MARKMATHH1'),
      text.includes('MARKMATHTEXT') ? 'Absatz und Überschrift im PDF' : 'Text um die Formel fehlt — Degradation hat mehr mitgenommen als sie sollte',
    );
    // 0.6.1: MathJax 4 schreibt die Glyphen als Text; das PDF zeigte „=2“ statt einer Markierung. Gemessen wird die
    // Markierung MIT der LaTeX-Quelle aus `mjx-math[data-latex]` und das Fehlen der Glyphen-Reste.
    const markiert = /\[(Formula|Formel): E = mc\^2\]/.test(text);
    record(
      'D6 Formel steht als Markierung mit LaTeX-Quelle im PDF, nicht als Glyphen-Rest',
      markiert && !text.includes('=2'),
      markiert ? 'Markierung „[Formula|Formel: E = mc^2]“ im PDF' : `Markierung fehlt (Glyphen-Rest „=2“: ${text.includes('=2') ? 'ja' : 'nein'})`,
    );
    record(
      'D4 Callout: der Inhalt steht im PDF',
      text.includes('MARKCALLOUT'),
      text.includes('MARKCALLOUT') ? 'Callout-Text im PDF' : 'MARKCALLOUT fehlt — der Callout-Inhalt ging verloren',
    );
  } else {
    const grund = 'Gegenstand nicht erreicht: kein PDF entstanden';
    unmeasured('D3 Text um das Unbekannte herum bleibt erhalten', grund);
    unmeasured('D6 Formel steht als Markierung mit LaTeX-Quelle im PDF, nicht als Glyphen-Rest', grund);
    unmeasured('D4 Callout: der Inhalt steht im PDF', grund);
  }

  // Leere Notiz: eine Meldung, kein leeres PDF.
  const leerNotice = await exportNote(cdp, 'Leer.md');
  const leerPdf = existsSync(join(vaultDir, 'Leer.pdf'));
  record(
    'D5 Notiz ohne Inhalt erzeugt Meldung statt leerem PDF',
    !leerPdf && /(Nichts zu exportieren|Nothing to export)/i.test(leerNotice),
    `${leerPdf ? 'Leer.pdf wurde angelegt' : 'kein PDF'} · Notice: ${leerNotice || '(keine)'}`,
  );
}

async function pruefeDateiname(cdp: Cdp, vaultDir: string): Promise<void> {
  console.log('\nE · Dateiname-Schema und Ausgabemodi');

  const notiz = 'Unterordner/Versionsnotiz.md';
  const dir = join(vaultDir, 'Unterordner');

  // {version} zählt hoch, statt zu überschreiben.
  await setSettings(cdp, { outputMode: 'nextToNote', filenameTemplate: '{title} v{version}' });
  await exportNote(cdp, notiz);
  await warteAufDatei(join(dir, 'Versionsnotiz v1.pdf'));
  await exportNote(cdp, notiz);
  const v2 = await warteAufDatei(join(dir, 'Versionsnotiz v2.pdf'));
  const v1 = existsSync(join(dir, 'Versionsnotiz v1.pdf'));
  record(
    'E1 {version} zählt hoch statt zu überschreiben',
    v1 && v2,
    `v1 ${v1 ? 'da' : 'fehlt'} · v2 ${v2 ? 'da' : 'fehlt'}`,
  );

  // Ohne {version} bleibt es bei einer Datei — sonst wäre die Zählschleife endlos, und
  // der hasVersionPlaceholder-Guard ist genau ihr Abbruch.
  await setSettings(cdp, { filenameTemplate: '{title}' });
  await exportNote(cdp, notiz);
  await warteAufDatei(join(dir, 'Versionsnotiz.pdf'));
  const vorher = statSync(join(dir, 'Versionsnotiz.pdf')).mtimeMs;
  await new Promise((r) => setTimeout(r, 1100)); // mtime-Auflösung
  await exportNote(cdp, notiz, 'behalten');
  const gefragt = rueckfrageGesehen;
  const hinweise = hinweiseBeiRueckfrage;
  await new Promise((r) => setTimeout(r, 800));
  const unveraendert = statSync(join(dir, 'Versionsnotiz.pdf')).mtimeMs === vorher;
  record('E5 Rückfrage vor dem Ersetzen: „Cancel“ lässt die Datei unverändert', gefragt && unveraendert, `Rückfrage ${gefragt ? 'erschien' : 'FEHLT'} · Datei ${unveraendert ? 'unverändert' : 'VERÄNDERT'}`);
  record('E7 Während die Rückfrage offen ist, steht noch kein Fortschritts-Hinweis', hinweise === 0, hinweise < 0 ? 'Rückfrage FEHLT' : `${hinweise} Hinweis(e) mit Knopf bei offener Rückfrage`);
  await exportNote(cdp, notiz, 'ersetzen');
  await new Promise((r) => setTimeout(r, 800));
  const ersetzt = statSync(join(dir, 'Versionsnotiz.pdf')).mtimeMs > vorher;
  record('E6 Rückfrage vor dem Ersetzen: „Replace“ ersetzt sie', rueckfrageGesehen && ersetzt, `Rückfrage ${rueckfrageGesehen ? 'erschien' : 'FEHLT'} · Datei ${ersetzt ? 'ersetzt' : 'NICHT ersetzt'}`);
  const anzahl = readdirSync(dir).filter((f) => f === 'Versionsnotiz.pdf').length;
  record(
    'E2 ohne {version} wird überschrieben, nicht gezählt',
    anzahl === 1 && !existsSync(join(dir, 'Versionsnotiz 1.pdf')),
    `${anzahl} Datei(en) namens Versionsnotiz.pdf`,
  );

  // Eigener Ordner: wird angelegt, wenn er fehlt.
  await setSettings(cdp, { outputMode: 'customFolder', customFolder: 'Export/PDF', filenameTemplate: '{title}' });
  await exportNote(cdp, notiz);
  const imOrdner = await warteAufDatei(join(vaultDir, 'Export/PDF/Versionsnotiz.pdf'));
  record('E3 eigener Ordner wird angelegt und beschrieben', imOrdner, imOrdner ? 'Export/PDF/Versionsnotiz.pdf' : 'Datei fehlt in Export/PDF/');

  // Freitext-Schema mit verbotenen Zeichen: sanitizeFilename muss greifen, sonst entsteht
  // ein Unterordner (Slash) oder gar nichts (Doppelpunkt).
  await setSettings(cdp, { outputMode: 'nextToNote', filenameTemplate: 'A/B:C {title}' });
  await exportNote(cdp, notiz);
  await new Promise((r) => setTimeout(r, 500));
  const dateien = readdirSync(dir).filter((f) => f.endsWith('.pdf'));
  const phantom = existsSync(join(dir, 'A'));
  const bereinigt = dateien.some((f) => f.includes('Versionsnotiz') && !f.includes('/') && !f.includes(':') && f !== 'Versionsnotiz.pdf');
  record(
    'E4 verbotene Zeichen im Schema werden bereinigt',
    bereinigt && !phantom,
    `${phantom ? 'Phantom-Ordner "A" angelegt · ' : ''}Dateien: ${dateien.join(', ') || '(keine)'}`,
  );
}

/* ------------------------------------------------------------ Teilen-Modus */

/** Der Ordner, in den der Teilen-Modus schreibt (Kit-App: `PAPERIZE_SHARE_DIR`, direkt im Vault-Stamm). */
const TEILEN_ORDNER = '.paperize-export';

/** Ersetzt `openWithDefaultApp` und `navigator.canShare` im Renderer für die Dauer der Teilen-Punkte: auf dem Desktop öffnet
 *  `shareExport` die fertige Datei mit der Standard-App (PDF-Programm), und das wäre ein fremdes Fenster auf dem Bildschirm des
 *  Nutzers. Der Stub merkt sich die Pfade statt dessen. Beides wird danach auf den Ausgangszustand gestellt (`stubAus`). */
const STUB_AN = `
  if (!window.__pzOrig) {
    window.__pzOrig = {
      hadOpen: Object.prototype.hasOwnProperty.call(app, 'openWithDefaultApp'), open: app.openWithDefaultApp,
      hadShare: Object.prototype.hasOwnProperty.call(navigator, 'canShare'), canShare: navigator.canShare,
    };
  }
  window.__pzOpened = [];
  app.openWithDefaultApp = async (pfad) => { window.__pzOpened.push(pfad); };
  navigator.canShare = () => false;
  return true;`;
const STUB_AUS = `
  const o = window.__pzOrig;
  if (o) {
    if (o.hadOpen) app.openWithDefaultApp = o.open; else delete app.openWithDefaultApp;
    if (o.hadShare) navigator.canShare = o.canShare; else delete navigator.canShare;
    delete window.__pzOrig;
  }
  delete window.__pzOpened;
  return true;`;

/** Export im Teilen-Modus auslösen. Antwortet auf die Rückfrage („Delete them“ rechts, „Keep them“ links, UI-STANDARD §2),
 *  falls sie erscheint; liefert, ob sie erschien, und die Pfade, die an die (Stub-)Standard-App gingen. */
async function exportTeilen(cdp: Cdp, notePath: string, antwort: 'loeschen' | 'behalten'): Promise<{ rueckfrage: boolean; geoeffnet: string[] }> {
  await cdp.evaluate(`window.__pzOpened = []; return true;`);
  await clearNotices(cdp);
  const offen = await openExisting(cdp, notePath, 'preview');
  if (!offen) throw new Error(`Notiz ließ sich nicht öffnen oder rendern: ${notePath}`);
  await closeExtraLeaves(cdp);
  await cdp.evaluate(`
    app.commands.executeCommandById(${JSON.stringify(`${PLUGIN_ID}:export-pdf`)});
    return true;
  `);
  // Entweder erscheint die Rückfrage, oder die Datei geht (ohne Rückfrage) an die Standard-App. Der Fortschritts-Hinweis
  // („Exporting PDF…“) trägt einen <button> in der Notice, nicht in `.modal-container`.
  const stand = await pollUntil<string>(
    cdp,
    `if (document.querySelector(".modal-container .modal-button-container")) return "rueckfrage";
     if (window.__pzOpened && window.__pzOpened.length) return "geoeffnet";
     return null;`,
    15_000,
    250,
  );
  let rueckfrage = false;
  if (stand === 'rueckfrage') {
    rueckfrage = true;
    await cdp.evaluate(`
      const knoepfe = [...document.querySelectorAll(".modal-container .modal-button-container button")];
      const ziel = ${antwort === 'loeschen' ? 'knoepfe[knoepfe.length - 1]' : 'knoepfe[0]'};
      if (!ziel) throw new Error("Rückfrage ohne Knopf");
      ziel.click();
      return true;`);
    await pollUntil<boolean>(cdp, `return window.__pzOpened && window.__pzOpened.length ? true : null;`, 15_000, 250);
  }
  await new Promise((r) => setTimeout(r, 400));
  const geoeffnet = await cdp.evaluate<string[]>(`return window.__pzOpened || [];`);
  return { rueckfrage, geoeffnet };
}

/** Zustand VOR dem Lauf herstellen, nicht erst im `finally`: ein abgebrochener Vorlauf lässt Reste im Ordner zurück. */
function stelleTeilenOrdnerHer(vaultDir: string, mitFremddatei: boolean): string {
  const ordner = join(vaultDir, TEILEN_ORDNER);
  rmSync(ordner, { recursive: true, force: true });
  mkdirSync(ordner, { recursive: true });
  writeFileSync(join(ordner, 'alt.pdf'), '%PDF-1.4 Rest eines früheren Exports');
  if (mitFremddatei) writeFileSync(join(ordner, 'fremd.txt'), 'gehört nicht dem Plugin');
  return ordner;
}

async function pruefeTeilen(cdp: Cdp, vaultDir: string): Promise<void> {
  console.log('\nH · Teilen-Modus (Fremddatei im Export-Ordner)');

  const notiz = 'Unterordner/Versionsnotiz.md';
  const erwartet = `${TEILEN_ORDNER}/Versionsnotiz.pdf`;
  await cdp.evaluate(STUB_AN);
  try {
    await setSettings(cdp, { outputMode: 'share' });

    // Fall 1 — Fremddatei, Antwort „Keep them“.
    let ordner = stelleTeilenOrdnerHer(vaultDir, true);
    const behalten = await exportTeilen(cdp, notiz, 'behalten');
    const inhalt1 = readdirSync(ordner).sort();
    record(
      'H1 Teilen: Fremddatei im Export-Ordner löst die Rückfrage aus, „Keep them“ lässt sie liegen',
      behalten.rueckfrage && inhalt1.includes('fremd.txt') && inhalt1.includes('Versionsnotiz.pdf') && !inhalt1.includes('alt.pdf'),
      `Rückfrage ${behalten.rueckfrage ? 'erschien' : 'FEHLT'} · Ordner: ${inhalt1.join(', ') || '(leer)'}`,
    );

    // Fall 2 — Fremddatei, Antwort „Delete them“.
    ordner = stelleTeilenOrdnerHer(vaultDir, true);
    const loeschen = await exportTeilen(cdp, notiz, 'loeschen');
    const inhalt2 = readdirSync(ordner).sort();
    record(
      'H2 Teilen: „Delete them“ löscht die Fremddatei, eigene Reste verschwinden in beiden Fällen',
      loeschen.rueckfrage && !inhalt2.includes('fremd.txt') && !inhalt2.includes('alt.pdf') && inhalt2.includes('Versionsnotiz.pdf'),
      `Rückfrage ${loeschen.rueckfrage ? 'erschien' : 'FEHLT'} · Ordner: ${inhalt2.join(', ') || '(leer)'}`,
    );

    // Fall 3 — nur eigene Reste: keine Rückfrage. Dazu der Beleg, dass die Standard-App nur über den Stub gerufen wurde.
    ordner = stelleTeilenOrdnerHer(vaultDir, false);
    const still = await exportTeilen(cdp, notiz, 'loeschen');
    const inhalt3 = readdirSync(ordner).sort();
    const nurErwartet = still.geoeffnet.length === 1 && still.geoeffnet[0] === erwartet;
    record(
      'H3 Teilen: ohne Fremddatei keine Rückfrage, die Datei geht an die Standard-App (Stub)',
      !still.rueckfrage && nurErwartet && inhalt3.length === 1 && inhalt3[0] === 'Versionsnotiz.pdf',
      `Rückfrage ${still.rueckfrage ? 'ERSCHIEN' : 'blieb aus'} · an die App: ${still.geoeffnet.join(', ') || '(nichts)'} · Ordner: ${inhalt3.join(', ') || '(leer)'}`,
    );
  } finally {
    await cdp.evaluate(STUB_AUS).catch(() => undefined);
    rmSync(join(vaultDir, TEILEN_ORDNER), { recursive: true, force: true });
  }
}

/** Bilder im PDF zaehlen: jedes eingebettete Bild ist ein `/Subtype /Image`-Objekt (JPEG,
 *  `/DCTDecode`). Zaehlt Bloecke der IR 1:1, weil der Renderer je Bildblock genau eins schreibt. */
function pdfBilder(bytes: Buffer): number {
  return (bytes.toString('latin1').match(/\/Subtype\s*\/Image/g) ?? []).length;
}

/** Lokaler Bild-Server: `/probe.png` liefert das Fixture-Bild, `/haengt.png` antwortet nie.
 *  Der Treiber bringt seinen Fake-Server selbst mit — ein Prüfpunkt gegen https://example.com
 *  hinge sonst am Netz des Rechners und meldete bei Offline-Betrieb rot ohne Befund. */
function starteBildServer(): Promise<{ server: Server; port: number }> {
  const png = readFileSync(join(FIXTURE_DIR, 'notes/assets/probe.png'));
  const server = createServer((req, res) => {
    if (req.url === '/probe.png') { res.writeHead(200, { 'content-type': 'image/png' }); res.end(png); return; }
    if (req.url === '/haengt.png') return; // nie antworten
    res.writeHead(404); res.end();
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ server, port: (server.address() as AddressInfo).port })));
}

async function pruefeBilder(cdp: Cdp, vaultDir: string): Promise<void> {
  console.log('\nG · Bilder');

  // E4 laesst ein Schema mit Sonderzeichen stehen — die Ausgabedateien hiessen sonst `A_B_C Bilder.pdf`.
  await setSettings(cdp, { outputMode: 'nextToNote', filenameTemplate: '{title}' });

  // Messung 2026-09-25: Embeds stehen im losgelösten Container SOFORT als <img> da — ein Warten
  // ist unnötig. Dieser Punkt fasst die drei Wege, die Nutzer tatsächlich schreiben, in ein PDF.
  await exportNote(cdp, 'Bilder.md');
  const da = await warteAufDatei(join(vaultDir, 'Bilder.pdf'));
  const n = da ? pdfBilder(readFileSync(join(vaultDir, 'Bilder.pdf'))) : 0;
  record('G1 Wikilink-Embed, Markdown-Bild und Inline-Bild landen als Bilder im PDF', n >= 3, da ? `${n} Bild(er) im PDF (erwartet ≥ 3)` : 'Bilder.pdf fehlt');

  // Kit 0.42.0: ein Bild im Listenpunkt wird ein eigener Bildblock, in einer Tabellenzelle ein
  // sichtbares "[Bild: alt]". Bis dahin verschwand beides still (nur ein Zaehler stieg).
  await exportNote(cdp, 'Bilder-Liste.md');
  const lDa = await warteAufDatei(join(vaultDir, 'Bilder-Liste.pdf'));
  const lBytes = lDa ? readFileSync(join(vaultDir, 'Bilder-Liste.pdf')) : null;
  const lText = lBytes ? pdfText(lBytes) : '';
  record(
    'G4 Bild im Listenpunkt wird Bildblock, Bild in der Tabellenzelle bleibt als Text sichtbar',
    lBytes !== null && pdfBilder(lBytes) >= 1 && lText.includes('MARKPUNKT') && lText.includes('MARKZELLE') && /\[Bild: probe\.png\]|\[Image: probe\.png\]/.test(lText),
    lBytes ? `${pdfBilder(lBytes)} Bild(er) im PDF · Zelle: ${/\[(Bild|Image): probe\.png\]/.test(lText) ? 'Platzhalter da' : 'FEHLT'}` : 'Bilder-Liste.pdf fehlt',
  );

  const { server, port } = await starteBildServer();
  const remote = join(vaultDir, 'Bild-Remote.md');
  try {
    writeFileSync(remote, `# Remote\n\nMARKREMOTE\n\n![fern](http://127.0.0.1:${port}/probe.png)\n`);
    await new Promise((r) => setTimeout(r, 1200)); // Obsidian muss die neue Datei indizieren
    await exportNote(cdp, 'Bild-Remote.md');
    const rDa = await warteAufDatei(join(vaultDir, 'Bild-Remote.pdf'));
    const rn = rDa ? pdfBilder(readFileSync(join(vaultDir, 'Bild-Remote.pdf'))) : 0;
    record('G2 entferntes Bild (http) wird über requestUrl geholt und eingebettet', rn >= 1, rDa ? `${rn} Bild(er) im PDF` : 'Bild-Remote.pdf fehlt');

    // Ein Host, der nie antwortet, darf den Export nicht blockieren: Platzhalter statt Hänger.
    writeFileSync(remote, `# Remote\n\nMARKHAENGT\n\n![haengt](http://127.0.0.1:${port}/haengt.png)\n`);
    rmSync(join(vaultDir, 'Bild-Remote.pdf'), { force: true });
    await new Promise((r) => setTimeout(r, 1200));
    const t0 = Date.now();
    await exportNote(cdp, 'Bild-Remote.md');
    const hDa = await warteAufDatei(join(vaultDir, 'Bild-Remote.pdf'), 40_000);
    const dauer = Math.round((Date.now() - t0) / 1000);
    const text = hDa ? pdfText(readFileSync(join(vaultDir, 'Bild-Remote.pdf'))) : '';
    // Der Platzhalter folgt der Oberflächensprache (Kit pdf 0.44.0): Deutsch „Bild“, Englisch „Image“.
    const platzhalter = /\[(Bild|Image): haengt\]/.test(text);
    record('G3 nie antwortender Bild-Host: PDF entsteht mit Platzhalter, kein Hänger', hDa && text.includes('MARKHAENGT') && platzhalter, hDa ? `nach ${dauer} s · Platzhalter ${platzhalter ? 'da' : 'FEHLT'}` : 'kein PDF nach 40 s');
  } finally {
    server.closeAllConnections();
    server.close();
    rmSync(remote, { force: true });
  }
}

/**
 * Soll der Einstellungen, Bereich für Bereich, Zeile für Zeile (englische Oberfläche, Ausgabeziel „neben der Notiz“ — nur dann fehlt
 * die Zeile für den eigenen Ordner und steht die Zeile „PDF öffnen“). Namentlich statt gezählt: fehlt eine Einstellung, nennt der rote
 * Punkt sie, und eine zweite, neu hinzugekommene gleicht den Verlust nicht aus.
 */
const EINSTELLUNGEN: ReadonlyArray<readonly [bereich: string, zeilen: readonly string[]]> = [
  ['Page', ['Page size', 'Margins (mm)']],
  ['Typography', ['Line height', 'Maximum image width (%)']],
  ['Content', ['Title on top', 'Show frontmatter as a metadata block', 'Page numbers', 'Running footer (title/date)']],
  ['Pagination', ['Page-break marker', 'Keep tables together', 'Repeat table header', 'Keep images together', 'Keep code blocks together', 'Heading orphan control (lines)']],
  ['Storage', ['Output destination', 'Open the PDF after export (default app)', 'Filename template']],
  ['Appearance', ['Theme', 'Themes folder', 'Print profile', 'Custom CSS', 'Font family', 'Print size', 'Settings layout']],
];

/** Begrenzte Zahlenwerte bis etwa 20 Stufen: jede dieser Zeilen muss gezeichnet einen Regler tragen. */
const REGLER: ReadonlyArray<readonly [bereich: string, zeile: string]> = [
  ['Typography', 'Line height'],
  ['Typography', 'Maximum image width (%)'],
  ['Pagination', 'Heading orphan control (lines)'],
  ['Appearance', 'Print size'],
];

const F1 = 'F1 getSettingDefinitions liefert die sechs Bereiche als Unterseiten';
const F2 = 'F2 alle Einstellungen sind über die Definitionen erreichbar, jede in ihrem Bereich';
const F3 = 'F3 schmale Zahlenbereiche sind Slider, der Rand (38 Stufen) ist ein Zahlenfeld mit den Grenzen 12 bis 50';
const F4 = 'F4 der Tab zeigt die Übersicht mit sechs Bereichen';
const F5 = 'F5 jede Unterseite zeichnet genau die Zeilen ihres Bereichs';
const F6 = 'F6 die Hilfe-Zeile steht als erste Zeile oben im Settings-Tab';
const F7 = 'F7 die Theme-Quelle steht unter Appearance: Theme, Themen-Ordner, Druckprofil (screen/color/mono, Standard mono) und eigenes CSS';

/** Was in `soll` steht und in `ist` fehlt, und umgekehrt, je Bereich; leer = gleich (Reihenfolge zählt mit). */
function abweichung(ist: ReadonlyMap<string, readonly string[]>): string {
  const befunde: string[] = [];
  for (const [bereich, soll] of EINSTELLUNGEN) {
    const da = ist.get(bereich);
    if (!da) {
      befunde.push(`Bereich „${bereich}“ fehlt`);
      continue;
    }
    const fehlt = soll.filter((n) => !da.includes(n));
    const zuviel = da.filter((n) => !soll.includes(n));
    if (fehlt.length) befunde.push(`${bereich}: es fehlt ${fehlt.join(', ')}`);
    if (zuviel.length) befunde.push(`${bereich}: unbekannt ${zuviel.join(', ')}`);
    if (!fehlt.length && !zuviel.length && da.join('|') !== soll.join('|')) befunde.push(`${bereich}: Reihenfolge ${da.join(', ')}`);
  }
  return befunde.join(' · ');
}

async function pruefeSettings(cdp: Cdp): Promise<void> {
  console.log('\nF · Settings — Definitionen und gezeichnete Unterseiten');
  // Die Punkte messen die Unterseiten; Vorgabe ist seit dem wählbaren Aufbau das Sprungmenü.
  await setSettings(cdp, { outputMode: 'nextToNote', filenameTemplate: '{title}', settingsLayout: 'pages' });
  const gesamt = EINSTELLUNGEN.reduce((n, [, z]) => n + z.length, 0);
  const sollBereiche = EINSTELLUNGEN.map(([b]) => b);

  // Der native Pfad ab 1.13: der Host fragt die Definitionen selbst ab und nimmt die Zeilen
  // in die Settings-SUCHE auf. Der Obsidian-Mock kann das nicht prüfen (`Setting` ist dort
  // eine leere Klasse) — deshalb steht der Punkt hier.
  const defs = await cdp.evaluate<{ bereiche: { name: string; zeilen: string[]; slider: string[] }[]; profilStandard: string } | null>(`
    const tab = (app.setting.pluginTabs || []).find((t) => t.id === ${JSON.stringify(PLUGIN_ID)});
    if (!tab || typeof tab.getSettingDefinitions !== "function") return null;
    const sichtbar = (i) => (typeof i.visible === "function" ? i.visible() : i.visible !== false);
    const flach = (items) => items.flatMap((i) => (i.type === "group" ? flach(i.items || []) : [i])).filter(sichtbar);
    return {
      bereiche: tab.getSettingDefinitions().filter((d) => d.type === "page").map((d) => ({
        name: String(d.name),
        zeilen: flach(d.items || []).map((i) => String(i.name || "")),
        slider: flach(d.items || []).filter((i) => i.control && i.control.type === "slider").map((i) => String(i.name || "")),
      })),
      profilStandard: String(app.plugins.plugins[${JSON.stringify(PLUGIN_ID)}].settings.printProfile),
    };
  `);

  if (!defs) {
    const grund = 'Gegenstand nicht erreicht: kein pluginTab mit getSettingDefinitions (Obsidian < 1.13?)';
    unmeasured(F1, grund);
    unmeasured(F2, grund);
  } else {
    const namen = defs.bereiche.map((b) => b.name);
    record(F1, namen.join('|') === sollBereiche.join('|'), `${namen.length} Unterseite(n): ${namen.join(' · ') || 'keine'}`);
    const diff = abweichung(new Map(defs.bereiche.map((b) => [b.name, b.zeilen])));
    const anzahl = defs.bereiche.reduce((n, b) => n + b.zeilen.length, 0);
    record(F2, diff === '' && anzahl === gesamt, diff || `${anzahl} Einträge (Soll genau ${gesamt}; die Settings-Suche findet genau diese)`);
  }

  // Der gezeichnete Tab: ab Floor 1.15.1 zeichnet allein der Host aus `getSettingDefinitions()`, im Desktop in einem eigenen
  // Fenster. Den Weg dorthin und in die Unterseiten trägt die Brücke (`tools/obsidian-cdp/uebersicht.ts`).
  let e: Awaited<ReturnType<typeof oeffnePluginEinstellungen>>;
  try {
    e = await oeffnePluginEinstellungen(cdp, PLUGIN_ID);
  } catch (fehler) {
    const grund = `Gegenstand nicht erreicht: ${(fehler as Error).message}`;
    for (const punkt of [F3, F4, F5, F6, F7] as const) unmeasured(punkt, grund);
    await schliesseEinstellungen(cdp);
    return;
  }
  // Ein Wurf (Bereich fehlt, Seite wechselt nicht) ist ein Befund am Prüfling und macht den Punkt rot, ohne die übrigen mitzunehmen.
  const pruefe = async (punkt: (typeof PUNKTE)[number], lauf: () => Promise<[boolean, string]>): Promise<void> => {
    try {
      record(punkt, ...(await lauf()));
    } catch (fehler) {
      record(punkt, false, (fehler as Error).message);
    }
  };
  try {
    await pruefe(F4, async () => {
      const oben = await zurUebersicht(e.sicht);
      const namen = oben.bereiche.map((b) => b.name);
      return [oben.art === 'uebersicht' && namen.join('|') === sollBereiche.join('|'), `Lage ${oben.art}, ${namen.length} Bereiche: ${namen.join(' · ') || 'keine'}`];
    });
    // Gemessen am DOM des offenen Tabs, nicht an den Definitionen — der Host kann umsortieren.
    // Geklickt wird nicht (der Klick öffnete einen Browser); die URLs deckt der Kit-Test tests/apps/paperize/help-row.test.ts.
    await pruefe(F6, async () => {
      await zurUebersicht(e.sicht);
      const zeile = await e.sicht.evaluate<{ erste: string | null; knopf: string | null; bug: string | null }>(`
        const alle = [...(document.querySelector(".modal.mod-settings") ?? document.body).querySelectorAll(".vertical-tab-content .setting-item")].filter((i) => i.getClientRects().length > 0);
        return {
          erste: alle[0]?.querySelector(".setting-item-name")?.textContent?.trim() ?? null,
          knopf: alle[0]?.querySelector("button")?.textContent?.trim() ?? null,
          bug: alle[0]?.querySelector(".extra-setting-button")?.getAttribute("aria-label") ?? null,
        };
      `);
      return [(zeile.erste === 'Help' || zeile.erste === 'Hilfe') && !!zeile.knopf && !!zeile.bug, `erste Zeile „${zeile.erste}“, Knopf „${zeile.knopf}“, bug-Tooltip „${zeile.bug}“`];
    });
    await pruefe(F5, async () => {
      const gezeichnet = await alleZeilen(e.sicht);
      const unterseiten = new Map(gezeichnet.filter((b) => b.bereich !== '').map((b) => [b.bereich, b.zeilen]));
      const diff = abweichung(unterseiten);
      const anzahl = [...unterseiten.values()].reduce((n, z) => n + z.length, 0);
      return [diff === '' && anzahl === gesamt, diff || `${anzahl} gezeichnete Zeilen auf ${unterseiten.size} Unterseiten (Soll ${gesamt})`];
    });
    // Bis etwa 20 Stufen ein Slider, darüber ein Zahlenfeld (UI-STANDARD §8). Das Zahlenfeld speichert außerhalb der Grenzen
    // nichts; deshalb stehen die Grenzen in der Beschreibung.
    await pruefe(F3, async () => {
      const ohne: string[] = [];
      for (const [bereich, zeile] of REGLER) {
        await oeffneBereich(e.sicht, bereich);
        const da = await e.sicht.evaluate<boolean>(`return Boolean(${zeilenAusdruck(zeile)}?.querySelector('input[type="range"]'));`);
        if (!da) ohne.push(`${bereich} › ${zeile}`);
      }
      await oeffneBereich(e.sicht, 'Page');
      const rand = await e.sicht.evaluate<string>(`
        const z = ${zeilenAusdruck('Margins (mm)')};
        const i = z?.querySelector('input[type="number"]');
        return i ? [i.getAttribute("min"), i.getAttribute("max"), z.querySelector(".setting-item-description")?.textContent ?? ""].join("|") : "kein Zahlenfeld";
      `);
      const randOk = rand.startsWith('12|50|') && rand.includes('12 to 50 mm');
      return [ohne.length === 0 && randOk, `${ohne.length ? `ohne Regler: ${ohne.join(', ')}` : `${REGLER.length} Zeilen mit Regler`} · Rand: ${rand}`];
    });
    // F7 — die Zeilen selbst (ihre Wirkung messen M9 und TQ1 bis TQ10 der Druck-Matrix). Die Druckprofil-Zeile ist eine
    // render-Zeile: ihre Optionen stehen nur im gezeichneten Dropdown.
    await pruefe(F7, async () => {
      const lage = await oeffneBereich(e.sicht, 'Appearance');
      const fehlend = ['Theme', 'Themes folder', 'Print profile', 'Custom CSS'].filter((n) => !lage.zeilen.includes(n));
      const optionen = await e.sicht.evaluate<string>(`
        const sel = ${zeilenAusdruck('Print profile')}?.querySelector("select");
        return sel ? [...sel.options].map((o) => o.value).join(",") + " gewählt " + sel.value : "";
      `);
      const standard = defs?.profilStandard ?? '?';
      return [
        fehlend.length === 0 && standard === 'mono' && optionen === 'screen,color,mono gewählt mono',
        `fehlende Zeilen ${fehlend.join(', ') || 'keine'} · Standard ${standard} · Dropdown „${optionen}“`,
      ];
    });
  } finally {
    await e.schliessen();
  }
}

/* ------------------------------------------------------------------- Lauf */

function setupVault(): void {
  const vaultDir = stagingVaultDir(VAULT_NAME);
  const log = buildVault({ repoRoot: REPO_ROOT, vaultDir, fixtureDir: FIXTURE_DIR, pluginId: PLUGIN_ID });
  console.log(`Staging-Vault gebaut: ${vaultDir}`);
  for (const zeile of log) console.log(`  · ${zeile}`);
  console.log('\nDen Vault in Obsidian öffnen (registriert ihn zugleich):');
  console.log(`  open "obsidian://open?path=${encodeURIComponent(join(vaultDir, 'Smoke.md'))}"`);
}

/* ------------------------------------------------------ Desktop-Weg: Rückfall, Abbruch */

/** Ersetzt die Druck-Naht des Plugins im Renderer; `orig` ist darin der echte `printHtmlToPdf` (nur nach `ladePluginFrisch`). */
async function setzeDruck(cdp: Cdp, quelltext: string, orig = false): Promise<void> {
  await cdp.evaluate(`
    const p = app.plugins.plugins[${JSON.stringify(PLUGIN_ID)}];
    const orig = ${orig ? 'p.desktopPrint' : 'null'};
    p.desktopPrint = ${quelltext};
    return true;
  `);
}

/** Plugin aus- und einschalten: die frische Instanz trägt wieder den echten Druck (der Treiber hat ihn mit `null` abgeschaltet). */
async function ladePluginFrisch(cdp: Cdp): Promise<boolean> {
  return cdp.evaluate<boolean>(`
    await app.plugins.disablePlugin(${JSON.stringify(PLUGIN_ID)});
    await app.plugins.enablePlugin(${JSON.stringify(PLUGIN_ID)});
    const p = app.plugins.plugins[${JSON.stringify(PLUGIN_ID)}];
    return Boolean(p) && typeof p.desktopPrint === 'function';
  `);
}

const DRUCK_HOSTS = '.okit-print-host, .okit-render-note-host, webview';

async function pruefeDesktopWeg(cdp: Cdp, vaultDir: string): Promise<void> {
  console.log('\nI · Desktop-Weg: Rückfall und Abbruch (Druck-Naht im Renderer ersetzt)');
  await setSettings(cdp, { outputMode: 'nextToNote', filenameTemplate: '{title}' });
  const ziel = join(vaultDir, 'Smoke.pdf');

  // I1 — der Druck wirft: das PDF entsteht über den Vektor-Weg, die Notice benennt den Rückfall.
  try {
    rmSync(ziel, { force: true });
    await setzeDruck(cdp, `async () => { throw new Error('Druck blockiert (Smoke I1)'); }`);
    const notice = await exportNote(cdp, 'Smoke.md');
    const da = await warteAufDatei(ziel);
    const bytes = da ? readFileSync(ziel) : Buffer.alloc(0);
    const vektor = da && pdfText(bytes).includes('MARKH1');
    const fallback = /plain style/i.test(notice);
    record(
      'I1 Rückfall: wirft der Druck, entsteht das PDF im einfachen Stil und die Notice sagt es',
      da && vektor && fallback,
      `Datei ${da ? `${bytes.length} Bytes, Vektor-Marker MARKH1 ${vektor ? 'da' : 'FEHLT'}` : 'fehlt'} · Notice: ${notice || '(keine)'}`,
    );
  } catch (e) { unmeasured('I1 Rückfall: wirft der Druck, entsteht das PDF im einfachen Stil und die Notice sagt es', (e as Error).message); }

  // I2 — der Nutzer bricht ab, während der echte Druck läuft: weder Rückfall noch Datei, nichts bleibt im DOM zurück.
  try {
    rmSync(ziel, { force: true });
    if (!(await ladePluginFrisch(cdp))) throw new Error('Plugin ließ sich nicht frisch laden: kein echter Druck');
    await setzeDruck(cdp, `async (d, h, o) => { const b = document.querySelector('.notice button'); if (b) b.click(); return await orig(d, h, o); }`, true);
    const notice = await exportNote(cdp, 'Smoke.md');
    await new Promise((r) => setTimeout(r, 1500));
    const rest = await cdp.evaluate<number>(`return document.querySelectorAll(${JSON.stringify(DRUCK_HOSTS)}).length;`);
    const datei = existsSync(ziel);
    const abgebrochen = /cancel/i.test(notice) && !/plain style/i.test(notice);
    record(
      'I2 Abbruch: kein Rückfall, keine Datei, weder Druck-Host noch Render-Container noch Webview im DOM',
      abgebrochen && !datei && rest === 0,
      `Notice: ${notice || '(keine)'} · Datei ${datei ? 'DA' : 'keine'} · Reste im DOM: ${rest}`,
    );
  } catch (e) { unmeasured('I2 Abbruch: kein Rückfall, keine Datei, weder Druck-Host noch Render-Container noch Webview im DOM', (e as Error).message); }
  finally { await setzeDruck(cdp, 'null').catch(() => undefined); rmSync(ziel, { force: true }); }

  // I3 — Chromium unter 131 kennt keine Seitenrand-Boxen: Seitenzahlen und Fußzeile fehlen, das Plugin sagt es einmal (Spec § 5).
  // Beide Richtungen in einem Punkt: mit vorgetäuschtem Chromium 120 erscheint die Notice, mit dem echten Chromium nicht
  // (ein Prüfer, der immer „Notice da“ sähe, wäre grün bei kaputter Version-Weiche). Je Arm ein frisch geladenes Plugin,
  // weil `oldShellNoticed` die Notice je Instanz nur einmal zulässt. Der Druck wirft, damit der Rückfall den Lauf beendet.
  const alteShell = /newer Obsidian/i;
  try {
    await setSettings(cdp, { pageNumbers: true, runningHeaderFooter: false });
    const arm = async (userAgent: string | null): Promise<string> => {
      if (!(await ladePluginFrisch(cdp))) throw new Error('Plugin ließ sich nicht frisch laden');
      await setzeDruck(cdp, `async () => { throw new Error('Druck blockiert (Smoke I3)'); }`);
      await cdp.evaluate(userAgent === null
        ? `delete activeWindow.navigator.userAgent; return true;`
        : `Object.defineProperty(activeWindow.navigator, 'userAgent', { get: () => ${JSON.stringify(userAgent)}, configurable: true }); return true;`);
      rmSync(ziel, { force: true });
      return exportNote(cdp, 'Smoke.md');
    };
    const mitAlt = await arm('Mozilla/5.0 (Macintosh) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Electron/28.0.0');
    const mitEcht = await arm(null);
    record(
      'I3 Ältere Shell: Chromium unter 131 zeigt die Notice zu Seitenzahlen und Fußzeile, ein aktuelles Chromium nicht',
      alteShell.test(mitAlt) && !alteShell.test(mitEcht),
      `Chromium 120: ${alteShell.test(mitAlt) ? 'Notice da' : 'KEINE Notice'} · echtes Chromium: ${alteShell.test(mitEcht) ? 'Notice DA' : 'keine Notice'}`,
    );
  } catch (e) { unmeasured('I3 Ältere Shell: Chromium unter 131 zeigt die Notice zu Seitenzahlen und Fußzeile, ein aktuelles Chromium nicht', (e as Error).message); }
  finally {
    await cdp.evaluate(`delete activeWindow.navigator.userAgent; return true;`).catch(() => undefined);
    await setzeDruck(cdp, 'null').catch(() => undefined);
    rmSync(ziel, { force: true });
  }

  // J1 — misst, was der Vektor-Weg (iPhone, iPad, Rückfall) mit einem Mermaid-Diagramm tut: es wird als Bild gezeichnet. Das PDF entscheidet.
  const muster = join(vaultDir, 'Muster.pdf');
  try {
    rmSync(muster, { force: true });
    await exportNote(cdp, 'Muster.md');
    const da = await warteAufDatei(muster);
    const text = da ? pdfText(readFileSync(muster)) : '';
    const quelltext = /flowchart LR/.test(text) && /MARK-KNOTEN/.test(text);
    const platzhalter = /\[(Grafik|Graphic)\]/.test(text);
    const bilder = da ? pdfBildzeilen(muster).length : 0;
    record(
      'J1 Mermaid am Vektor-Weg: Das Diagramm ist gezeichnet, die Notiz bricht nicht ab',
      da && !quelltext && !platzhalter && bilder > 0,
      da ? `Quelltext ${quelltext ? 'STEHT im PDF' : 'nicht im PDF'} · Platzhalter „[Grafik]“ ${platzhalter ? 'STEHT da' : 'nicht'} · Bilder ${bilder}` : 'kein PDF',
    );
  } catch (e) { unmeasured('J1 Mermaid am Vektor-Weg: Das Diagramm ist gezeichnet, die Notiz bricht nicht ab', (e as Error).message); }
  finally { rmSync(muster, { force: true }); }
}

/** K — Mermaid in Callout und Zitat (Kit 0.86.0, `dom-to-ir`) und Bild im Desktop-PDF (Kit `inlineImages`).
 *  Am Vektor-Weg wird das Diagramm seit obsidian-kit 0.164.0 als Bild gezeichnet (J1, K1).
 *  Am Desktop-Weg zeichnet Obsidian das Diagramm (`waitForMermaid`), und das Chromium-PDF trägt dessen Beschriftung als Text,
 *  nicht den Quelltext «graph LR» (K2); das PNG der Fixture (120×80, `assets/probe.png`) steht genau einmal als Rasterbild (`pdfimages`, Poppler;
 *  ein nicht geladenes Bild druckt Chromium als Symbol 14×16 und zählt nicht). `--keep`: die PDFs gehen nach `$SMOKE_KEEP_DIR`. */
async function pruefeMermaidRahmen(cdp: Cdp, vaultDir: string, behalten: boolean): Promise<void> {
  console.log('\nK · Mermaid in Callout und Zitat, Bild im Desktop-PDF');
  await setSettings(cdp, { outputMode: 'nextToNote', filenameTemplate: '{title}' });
  const ziel = join(vaultDir, 'Mermaid-Rahmen.pdf');
  const rahmen = ['MARK-RAHMEN-H1', 'MARK-RAHMEN-ANFANG', 'MARK-RAHMEN-CTEXT', 'MARK-RAHMEN-ZITAT', 'MARK-RAHMEN-ENDE'];
  const knoten = ['MARK-KNOTEN-A', 'MARK-KNOTEN-B', 'MARK-KNOTEN-C', 'MARK-KNOTEN-D'];
  const bewahre = (name: string): void => {
    if (!behalten || !existsSync(ziel)) return;
    const dir = process.env.SMOKE_KEEP_DIR ?? join(tmpdir(), 'paperize-smoke-keep');
    mkdirSync(dir, { recursive: true });
    copyFileSync(ziel, join(dir, name));
    console.log(`  behalten: ${join(dir, name)}`);
  };
  const K1 = 'K1 Mermaid in Callout und Zitat am Vektor-Weg: das Diagramm ist gezeichnet';
  const K2 = 'K2 Desktop-Weg: Mermaid in Callout und Zitat wird gezeichnet, das PNG ist eingebettet';

  try {
    rmSync(ziel, { force: true });
    await setzeDruck(cdp, 'null');
    const notice = await exportNote(cdp, 'Mermaid-Rahmen.md');
    if (!(await warteAufDatei(ziel))) { unmeasured(K1, `Gegenstand nicht erreicht: keine Datei · Notice: ${notice || '(keine)'}`); }
    else {
      const text = pdfText(readFileSync(ziel));
      const fehlt = rahmen.filter((m) => !text.includes(m));
      const kopf = text.split('graph LR').length - 1;
      // Die Diagramme sind Bilder; das PNG der Fixture (120×80) zählt nicht mit.
      const diagramme = pdfBildzeilen(ziel).filter((c) => !(c[3] === '120' && c[4] === '80')).length;
      record(K1, fehlt.length === 0 && kopf === 0 && diagramme === 2,
        `Rahmentexte ${fehlt.length ? `FEHLEN: ${fehlt.join(', ')}` : 'alle da'} · «graph LR» ${kopf}× (erwartet 0) · Diagrammbilder ${diagramme} (erwartet 2)`);
    }
    bewahre('Mermaid-Rahmen-Vektor.pdf');
  } catch (e) { unmeasured(K1, (e as Error).message); }
  finally { rmSync(ziel, { force: true }); }

  try {
    if (!(await ladePluginFrisch(cdp))) throw new Error('Plugin ließ sich nicht frisch laden: kein echter Druck');
    const notice = await exportNote(cdp, 'Mermaid-Rahmen.md');
    if (!(await warteAufDatei(ziel, 30_000))) { unmeasured(K2, `Gegenstand nicht erreicht: keine Datei nach 30 s · Notice: ${notice || '(keine)'}`); }
    else {
      const t = spawnSync('pdftotext', ['-layout', ziel, '-'], { encoding: 'utf8' });
      const im = spawnSync('pdfimages', ['-list', ziel], { encoding: 'utf8' });
      if (t.status !== 0 || im.status !== 0) { unmeasured(K2, 'pdftotext oder pdfimages (Poppler) nicht verfügbar'); }
      else {
        const text = t.stdout;
        const fehlt = rahmen.filter((m) => !text.includes(m));
        const gezeichnet = knoten.filter((k) => text.includes(k)).length;
        const quelltext = text.includes('graph LR');
        const zeilen = im.stdout.split('\n').slice(2).map((z) => z.trim().split(/\s+/)).filter((c) => c[2] === 'image');
        const probe = zeilen.filter((c) => c[3] === '120' && c[4] === '80').length;
        record(K2, fehlt.length === 0 && gezeichnet === knoten.length && !quelltext && probe === 1,
          `Rahmentexte ${fehlt.length ? `FEHLEN: ${fehlt.join(', ')}` : 'alle da'} · Knotenbeschriftung ${gezeichnet}/${knoten.length} · Quelltext «graph LR» ${quelltext ? 'STEHT (nicht gezeichnet)' : 'steht nicht'} · PNG 120×80 ${probe}× (erwartet 1; Rasterbilder ${zeilen.length})`);
      }
    }
    bewahre('Mermaid-Rahmen-Desktop.pdf');
  } catch (e) { unmeasured(K2, (e as Error).message); }
  finally { await setzeDruck(cdp, 'null').catch(() => undefined); rmSync(ziel, { force: true }); }
}

/** K3 — der Codeblock von `Muster.md` im Desktop-PDF. Mechanisch gemessen wird nur, dass der Quelltext da ist (`pdftotext`); ob Obsidians
 *  Kopier-Knopf (`copy-code-button`) mitgedruckt wird, entscheidet das Bild: mit `--keep` liegt `Muster-Desktop.pdf` in `$SMOKE_KEEP_DIR`
 *  (Vorgabe: Temp-Ordner), `pdftoppm -png -r 70` macht die Seite sichtbar. Letterhead druckte den Knopf als grauen Kasten mit (Welle 34). */
async function pruefeKopierKnopf(cdp: Cdp, vaultDir: string, behalten: boolean): Promise<void> {
  const K3 = 'K3 Desktop-Weg: der Codeblock von Muster.md steht im PDF (Kopier-Knopf: Bild mit --keep ansehen)';
  const ziel = join(vaultDir, 'Muster.pdf');
  try {
    rmSync(ziel, { force: true });
    if (!(await ladePluginFrisch(cdp))) throw new Error('Plugin ließ sich nicht frisch laden: kein echter Druck');
    const notice = await exportNote(cdp, 'Muster.md');
    if (!(await warteAufDatei(ziel, 30_000))) { unmeasured(K3, `Gegenstand nicht erreicht: keine Datei nach 30 s · Notice: ${notice || '(keine)'}`); return; }
    const t = spawnSync('pdftotext', ['-layout', ziel, '-'], { encoding: 'utf8' });
    if (t.status !== 0) { unmeasured(K3, 'pdftotext (Poppler) nicht verfügbar'); return; }
    const code = t.stdout.includes('mark_code');
    record(K3, code, `Quelltext «mark_code» ${code ? 'steht im PDF' : 'FEHLT'}${behalten ? '' : ' · ohne --keep kein Bild zum Ansehen'}`);
    if (behalten) {
      const dir = process.env.SMOKE_KEEP_DIR ?? join(tmpdir(), 'paperize-smoke-keep');
      mkdirSync(dir, { recursive: true });
      copyFileSync(ziel, join(dir, 'Muster-Desktop.pdf'));
      console.log(`  behalten: ${join(dir, 'Muster-Desktop.pdf')}`);
    }
  } catch (e) { unmeasured(K3, (e as Error).message); }
  finally { await setzeDruck(cdp, 'null').catch(() => undefined); rmSync(ziel, { force: true }); }
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  if (args.has('setup')) {
    setupVault();
    return;
  }

  // Kein Standardport: 9222 gehört der regulären Instanz, an der andere Sessions hängen.
  const portArg = args.value('port');
  if (!portArg || !Number.isInteger(Number(portArg))) {
    throw new Error('--port <Port> ist Pflicht (Zweitinstanz, z. B. --port 9391) — kein Standardport.');
  }
  const port = Number(portArg);
  const vaultFilter = args.value('vault') ?? VAULT_NAME;
  const behalten = args.has('keep');

  const cdp = await attachTo('workspace', port, vaultFilter);
  if (!cdp) throw new Error(`Kein Obsidian-Fenster für Vault "${vaultFilter}" auf Port ${port}.`);

  let vorher: Record<string, unknown> | null = null;
  let vaultDir = '';
  // Die Test-Einstellungen (data.json des Vaults) und die erzeugten PDFs gehen als EIN Schritt beim Abbruch-Modul der
  // Bruecke zurueck (`beimAbbruch`, angemeldet VOR der ersten Aenderung). Ctrl-C/SIGTERM: das Modul sperrt den
  // Hauptzweig, faehrt den Schritt, druckt die Bilanz, Exit 130 — der fruehere lokale Handler lief neben dem `finally`
  // her (Rennen). `vorher` ist zum Zeitpunkt des Signals der jeweils aktuelle Wert (per closure, kein Snapshot).
  const zustandZurueck = async (): Promise<void> => {
    await cdp.evaluate(STUB_AUS).catch(() => undefined);
    if (vorher) await setSettings(cdp, vorher);
    if (vaultDir) rmSync(join(vaultDir, TEILEN_ORDNER), { recursive: true, force: true });
    if (vaultDir && !behalten) raeumePdfs(vaultDir);
  };
  const zustand = beimAbbruch(zustandZurueck, 'Einstellungen und erzeugte PDFs zurücksetzen');

  try {
    await cdp.mitschnitt((zeile) => { if (/error|exception/i.test(zeile)) warnungen.push(`Renderer: ${zeile}`); });
    await requireVisible(cdp);

    const v = await vaultInfo(cdp);
    vaultDir = v.basePath;
    console.log(`Vault: ${v.name} (${v.basePath})`);

    // Läuft dieser Lauf gegen den eigenen Stand? `manifest.version` ist dagegen blind:
    // Store-Build und Repo-Build tragen dieselbe Nummer. Der Pfad kommt aus der LAUFENDEN
    // Instanz, nicht aus stagingVaultDir() — sonst prüfte der Guard eine andere Datei als
    // die benutzte.
    requireEigenerBuild(
      join(v.basePath, v.configDir, 'plugins', PLUGIN_ID, 'main.js'),
      join(REPO_ROOT, 'main.js'),
      (m) => warnungen.push(m),
    );

    // Frisches Profil: Vertrauensdialog bestätigen, Restricted Mode aufheben, Plugin laden — nur im
    // eigenen Staging-Vault. Muss VOR dem Lesen der Einstellungen laufen (sie liegen im Plugin).
    const klar = await bereiteInstanzVor(cdp, { pluginIds: [PLUGIN_ID], nurVault: VAULT_NAME, sprache: 'en' });

    // Der Treiber misst den Vektor-Weg (Core-14-Engine, `(…) Tj` im Klartext); Chromium-PDFs sind komprimiert und
    // gehören der Druck-Matrix (`npm run smoke:print`). Abschnitt I lädt das Plugin neu, um den echten Druck wiederzuhaben.
    await cdp.evaluate(`
      const p = app.plugins.plugins[${JSON.stringify(PLUGIN_ID)}];
      p.desktopPrint = null;
      return true;
    `);

    vorher = await readSettings(cdp);
    // A0 — ein per Ctrl-C abgebrochener Vorlauf haette `vorher` NIE zurueckgeschrieben; der
    // hier gelesene Wert waere dann bereits ein Test-Patch statt des echten Ausgangszustands
    // (E3 setzt zuletzt customFolder:'Export/PDF', OHNE es je zurueckzusetzen — das ueberlebt
    // sogar einen normal durchgelaufenen Testlauf bis zum `finally`). Ohne diese Reparatur
    // wuerde JEDER kuenftige Lauf den kaputten Wert als "Original" uebernehmen und dauerhaft
    // auf sich selbst zurueckschreiben — eine Korruption, die sich selbst verewigt.
    const kaputtesVorher = vorher.outputMode === 'customFolder' || vorher.outputMode === 'share' || vorher.customFolder === 'Export/PDF';
    record(
      'A0 Kein liegen gebliebener Test-Ausgabepfad aus einem abgebrochenen Vorlauf',
      !kaputtesVorher,
      kaputtesVorher
        ? 'outputMode/customFolder trugen einen Testwert (E3 oder H) — auf Plugin-Default (nextToNote/"") zurueckgesetzt'
        : 'Ausgangszustand unauffaellig',
    );
    if (kaputtesVorher) {
      vorher = { ...vorher, outputMode: 'nextToNote', customFolder: '', filenameTemplate: '{title}' };
    }
    raeumePdfs(vaultDir);

    await pruefeGrundlage(cdp, v, klar.hinweis);
    await pruefeGrundfall(cdp, vaultDir);
    await pruefeDomToIr(vaultDir);
    await pruefeDegradation(cdp, vaultDir);
    await pruefeDateiname(cdp, vaultDir);
    await pruefeBilder(cdp, vaultDir);
    await pruefeSettings(cdp);
    await pruefeTeilen(cdp, vaultDir);
    await pruefeDesktopWeg(cdp, vaultDir);
    await pruefeMermaidRahmen(cdp, vaultDir, behalten);
    await pruefeKopierKnopf(cdp, vaultDir, behalten);
  } finally {
    // Nach Ctrl-C räumt das Abbruch-Modul auf, druckt die Bilanz und beendet den Prozess; dieser Zweig darf dann weder ein
    // zweites Mal aufräumen noch die Bilanz ein zweites Mal drucken.
    if (istAbgebrochen()) return;
    // Normalweg: Vorwert zurück. Die Settings des Prüflings sind das Einzige, was
    // dieser Lauf am Wirt verändert — die PDFs sind seine eigene Ausgabe.
    if (vorher) {
      try {
        await setSettings(cdp, vorher);
        const nachher = await readSettings(cdp);
        const gleich = JSON.stringify(nachher) === JSON.stringify(vorher);
        console.log(`\nEinstellungen zurückgeschrieben: ${gleich ? 'gleich' : 'ABWEICHUNG — von Hand prüfen'}`);
      } catch (e) {
        console.error(`Einstellungen NICHT zurückgeschrieben: ${(e as Error).message}`);
      }
    }
    if (vaultDir && !behalten) {
      const n = raeumePdfs(vaultDir);
      console.log(`Erzeugte PDFs entfernt: ${n}`);
    }
    // Abmelden, sonst liefe ein SPAETES Signal (nach normalem Abschluss, cdp schon zu) gegen eine tote Verbindung.
    zustand();
    cdp.close();
  }

  bilanz.abschluss();
  for (const w of warnungen) console.log(`WARNUNG: ${w}`);
  console.log(
    'Nicht mechanisch geprüft: wie das PDF AUSSIEHT — Umbruchästhetik, Waisen-/Witwenwirkung,\n' +
    'Grauwert, Bildqualität nach der JPEG-Re-Kodierung. Dafür bleibt der Blick ins Dokument.',
  );
}

runDriver(main);
