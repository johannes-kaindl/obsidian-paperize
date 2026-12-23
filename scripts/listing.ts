/**
 * Aufnahmen für die Store-Bilder und den README-Clip: dunkle Oberfläche, weiße PDF-Seite in Obsidians eigenem Viewer.
 * Die README-Bilder bleiben bei `shots.ts`. Vertrag: `docs/images/README.md` § Store listing.
 * Gemeinsame Schritte (dunkel, Maße, Herkunft, Bild samt JSON, Sequenz): `tools/obsidian-cdp/` im Dach.
 *
 * ```bash
 * npm run build && npm run shots -- --setup
 * # Zweitinstanz mit eigenem Profil und Port starten, Lock holen (Kopf von `shots.ts`), Arbeitsbaum committet
 * npm run listing -- --port <port> [--only ergebnis,export]
 * ```
 *
 * Jedes PDF wird mit `pdftotext` und `pdffonts` (Poppler) geprüft, bevor ein Bild davon entsteht. Ein Motiv, dessen Zustand
 * nicht zustande kommt, schreibt nichts, und der Lauf endet rot.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, rmdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { argv, cwd, exit } from 'node:process';

import { type Cdp, attachTo, bereiteInstanzVor, closeExtraLeaves, openExisting, pollUntil, requireVisible } from '../../../tools/obsidian-cdp/cdp.js';
import { mobilAus, mobilEin } from '../../../tools/obsidian-cdp/chat-layout.js';
import { bereichSetzen, dunkelBereit, herkunftAus, nimmMotiv, sequenzSchrift, type Herkunft, type Motiv } from '../../../tools/obsidian-cdp/listing.js';
import type { Schritt } from '../../../tools/obsidian-cdp/sequenz.js';
import { aufnehmen, ergebnisSchreiben } from '../../../tools/obsidian-cdp/sequenz-aufnahme.js';
import type { Rect } from '../../../tools/obsidian-cdp/shot.js';
import { requireEigenerBuild, stagingVaultDir } from '../../../tools/obsidian-cdp/vault.js';
import { CLIP_MINDEST_PX, clipPx, kompaktesDiagramm, leseSchriften, pdfBefunde, SATZ, STUFEN, TITEL, type Stufe, type Weg } from './listing-pruefung.js';

const PLUGIN_ID = 'paperize';
const REPO_NAME = 'obsidian-paperize';
const OUT_DIR = 'out/listing';
const DATEN = 'docs/images/fixture/listing';
const NOTIZ = `${TITEL}.md`;
const PDF = `${TITEL}.pdf`;
const SEQUENZ = 'export';
const ZOOM = 2;
/** Inhalt des Blatts in CSS-Pixeln bei 200 %; den Ausschnitt wählt clipwerk. */
const BLATT = [420, 340] as const;
const BLATT_PALETTE = [520, 340] as const;
/** iPhone Pro Max. */
const TELEFON: Rect = { x: 0, y: 0, width: 440, height: 956 };
/** Breite des Datei-Explorers im Clip: schmal, weil die PDF-Seite mit dem Blatt wächst. */
const EXPLORER = 170;
const HAUPTSTELLE_PDF = '[data-listing-satz]';
const BEFEHL = `${PLUGIN_ID}:export-pdf`;
/** Was `exportCommands(false)` auf iPhone und iPad nicht anmeldet. */
const NUR_DESKTOP = [`${PLUGIN_ID}:export-pdf-screen`, `${PLUGIN_ID}:export-pdf-paper`];

const P = `app.plugins.plugins[${JSON.stringify(PLUGIN_ID)}]`;
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const flag = (name: string): string | undefined => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
};

let vaultDir = '';

/* ------------------------------------------------------------ Vault und PDF */

/** Alles außer `.obsidian` beiseitelegen, nur die Beispielnotiz hineinschreiben: Im Datei-Explorer des Clips steht sonst das README-Fixture. */
async function vaultRichten(cdp: Cdp): Promise<() => Promise<void>> {
  const beiseite = `${vaultDir}.listing-beiseite`;
  const eintraege = (ordner: string): string[] => readdirSync(ordner).filter((e) => e !== '.obsidian' && e !== '.DS_Store');
  const zurueck = async (): Promise<void> => {
    if (!existsSync(beiseite)) return;
    // Gelöscht wird nur, was der Lauf geschrieben hat, oder was aus dem Beiseitegelegten zurückkommt.
    for (const e of [NOTIZ, PDF]) rmSync(join(vaultDir, e), { force: true });
    for (const e of eintraege(beiseite)) {
      rmSync(join(vaultDir, e), { recursive: true, force: true });
      renameSync(join(beiseite, e), join(vaultDir, e));
    }
    rmSync(join(beiseite, '.DS_Store'), { force: true });
    rmdirSync(beiseite);
  };
  await zurueck(); // Rest eines abgebrochenen Laufs
  mkdirSync(beiseite);
  for (const e of eintraege(vaultDir)) renameSync(join(vaultDir, e), join(beiseite, e));
  const text = readFileSync(join(cwd(), DATEN, NOTIZ), 'utf-8');
  const steht = await pollUntil<boolean>(cdp, `
    if (app.vault.getRoot().children.some((f) => f.path !== ${JSON.stringify(NOTIZ)})) return null;
    let f = app.vault.getAbstractFileByPath(${JSON.stringify(NOTIZ)});
    if (!f) f = await app.vault.create(${JSON.stringify(NOTIZ)}, ${JSON.stringify(text)});
    return (await app.vault.read(f)) === ${JSON.stringify(text)};
  `, 15_000, 500);
  if (!steht) { await zurueck(); throw new Error(`${NOTIZ} steht nicht im Vault`); }
  return zurueck;
}

async function pdfWeg(cdp: Cdp): Promise<void> {
  await cdp.evaluate(`
    for (const l of app.workspace.getLeavesOfType("pdf")) l.detach();
    const f = app.vault.getAbstractFileByPath(${JSON.stringify(PDF)});
    if (f) await app.vault.delete(f);
    return true;
  `);
}

function pdfPruefen(weg: Weg): void {
  const pfad = join(vaultDir, PDF);
  const lies = (werkzeug: string, args: string[]): string => execFileSync(werkzeug, args, { encoding: 'utf-8' });
  const befunde = pdfBefunde(weg, lies('pdftotext', ['-layout', pfad, '-']), leseSchriften(lies('pdffonts', [pfad])));
  if (befunde.length) throw new Error(`PDF (${weg}): ${befunde.join('; ')}`);
}

/** Einstellungen wie ausgeliefert; `plain` schaltet den Desktop-Druck ab wie `shots.ts` für `degradation.png`. */
async function einstellen(cdp: Cdp, weg: Weg): Promise<void> {
  await cdp.evaluate(`
    const p = ${P};
    Object.assign(p.settings, { outputMode: "besideNote", filenameTemplate: "{title}", customFolder: "", openAfter: false, printProfile: "mono", theme: "", baseSizePt: null, customCss: "" });
    await p.saveSettings();
    ${weg === 'plain' ? 'p.desktopPrint = null;' : 'if (!p.desktopPrint) throw new Error("der Desktop-Druck ist abgeschaltet, Obsidian neu starten");'}
    return true;
  `);
}

async function notizOeffnen(cdp: Cdp): Promise<boolean> {
  if (!(await openExisting(cdp, NOTIZ, 'preview'))) return false;
  await closeExtraLeaves(cdp);
  return true;
}

async function exportieren(cdp: Cdp, weg: Weg): Promise<void> {
  await einstellen(cdp, weg);
  await pdfWeg(cdp);
  if (!(await notizOeffnen(cdp))) throw new Error(`${NOTIZ} ließ sich nicht öffnen`);
  await cdp.evaluate(`app.commands.executeCommandById(${JSON.stringify(BEFEHL)}); return true;`);
  const fertig = await pollUntil<boolean>(cdp, `return Boolean(app.vault.getAbstractFileByPath(${JSON.stringify(PDF)}));`, 30_000, 250);
  if (!fertig) throw new Error(`kein ${PDF} nach dem Export`);
  await sleep(800);
  pdfPruefen(weg);
}

/**
 * Seitenseitig: das erste Textstück der PDF-Zeile, in der `anker` steht. Obsidians Viewer (1.15.1) zerlegt die Textebene in Stücke von ein paar Zeichen
 * (`.textLayerNode`), ein Wort steht also in keinem einzelnen Element. Eine Zeile sind aufeinanderfolgende Stücke mit gleicher Oberkante.
 */
const ZEILE_JS = `const zeileMit = (wurzel, anker) => {
  const zeilen = [];
  for (const s of wurzel?.querySelectorAll(".textLayer .textLayerNode") ?? []) {
    const r = s.getBoundingClientRect();
    if (!(r.height > 1)) continue;
    const z = zeilen.at(-1);
    if (z && z.ebene === s.closest(".textLayer") && Math.abs(z.oben - r.top) < r.height / 2) { z.text += s.textContent; z.stuecke.push(s); }
    else zeilen.push({ ebene: s.closest(".textLayer"), oben: r.top, text: s.textContent, stuecke: [s] });
  }
  const z = zeilen.find((x) => x.text.includes(anker));
  if (!z) return null;
  let bis = 0;
  return z.stuecke.find((s) => (bis += s.textContent.length) > z.text.indexOf(anker));
};`;

/**
 * Wartet auf die gezeichnete, weiße Seite und markiert den Beispielsatz in der Textebene. Deren Zeilenhöhe ist die Schriftgröße auf dem Schirm;
 * sie steht danach als `font-size` an der (durchsichtigen) Markierung, damit die gemeinsame Messung genau sie liest.
 */
async function seiteBereit(cdp: Cdp): Promise<number> {
  const px = await pollUntil<number>(cdp, `
    const wurzel = app.workspace.getMostRecentLeaf(app.workspace.rootSplit)?.view?.containerEl;
    const flaeche = [...(wurzel?.querySelectorAll("canvas") ?? [])].find((c) => c.width > 50 && c.getBoundingClientRect().width > 50);
    ${ZEILE_JS}
    const span = wurzel?.querySelector("[data-listing-satz]") ?? zeileMit(wurzel, ${JSON.stringify(SATZ.split(' ')[0])});
    if (!flaeche || !span) return null;
    const ecke = flaeche.getContext("2d")?.getImageData(4, 4, 1, 1).data;
    if (!ecke || ecke[3] === 0 || ecke[0] < 240 || ecke[1] < 240 || ecke[2] < 240) return null;
    // Erst die Größe des Viewers zurückgeben, dann messen: nach „Zoom in“ lebt dasselbe Stück weiter und ist höher.
    if (span.dataset.listingVorher !== undefined) span.style.fontSize = span.dataset.listingVorher;
    const hoehe = span.getBoundingClientRect().height;
    if (!(hoehe > 1)) return null;
    span.dataset.listingVorher = span.style.fontSize;
    span.setAttribute("data-listing-satz", "");
    span.style.fontSize = hoehe + "px";
    return hoehe;
  `, 20_000, 400);
  if (!px) throw new Error('keine gezeichnete weiße PDF-Seite mit dem Beispielsatz');
  return px;
}

async function pdfOeffnen(cdp: Cdp): Promise<number> {
  const offen = await cdp.evaluate<boolean>(`
    const file = app.vault.getAbstractFileByPath(${JSON.stringify(PDF)});
    if (!file) return false;
    const leaf = app.workspace.getMostRecentLeaf(app.workspace.rootSplit);
    await leaf.openFile(file);
    app.workspace.setActiveLeaf(leaf, { focus: true });
    return true;
  `);
  if (!offen) throw new Error(`${PDF} fehlt`);
  return seiteBereit(cdp);
}

/** Die Zeile `anker` der PDF-Seite an den oberen Rand holen und nachsehen, dass sie dort sichtbar ist. */
async function zeigeZeile(cdp: Cdp, anker: string): Promise<void> {
  const sichtbar = await cdp.evaluate<boolean>(`
    const view = app.workspace.getMostRecentLeaf(app.workspace.rootSplit).view;
    ${ZEILE_JS}
    const finde = () => zeileMit(view.containerEl, ${JSON.stringify(anker)});
    const span = finde();
    if (!span) return false;
    let e = span.parentElement;
    while (e && !(e.scrollHeight > e.clientHeight && /auto|scroll/.test(getComputedStyle(e).overflowY))) e = e.parentElement;
    if (e) e.scrollTop += span.getBoundingClientRect().top - e.getBoundingClientRect().top - 24;
    await new Promise((r) => setTimeout(r, 700));
    const r = finde().getBoundingClientRect(), v = view.contentEl.getBoundingClientRect();
    return r.top >= v.top && r.bottom <= v.bottom;
  `);
  if (!sichtbar) throw new Error(`Zeile "${anker}" der PDF-Seite ist nicht sichtbar`);
  await sleep(400);
}

/* --------------------------------------------------------------- Standbilder */

async function notizSchreiben(cdp: Cdp, text: string): Promise<void> {
  await cdp.evaluate(`await app.vault.modify(app.vault.getAbstractFileByPath(${JSON.stringify(NOTIZ)}), ${JSON.stringify(text)}); await new Promise((r) => setTimeout(r, 800)); return true;`);
}

/**
 * Beide Knoten müssen in eine Kachel passen (clipwerk, `diagramm`): Von Oberkante zu Oberkante der Beschriftungen höchstens 160 Bildpixel. Erwartet sind
 * rund 138; mit Mermaids Standardabstand wären es rund 184, dann wirkt die Vorgabe im Block nicht.
 */
async function knotenEng(cdp: Cdp): Promise<void> {
  const abstand = await cdp.evaluate<number | null>(`
    const view = app.workspace.getMostRecentLeaf(app.workspace.rootSplit).view;
    ${ZEILE_JS}
    const a = zeileMit(view.containerEl, "Start"), b = zeileMit(view.containerEl, "Hut");
    return a && b ? (b.getBoundingClientRect().top - a.getBoundingClientRect().top) * ${2 * ZOOM} : null;
  `);
  if (abstand === null || !(abstand > 0 && abstand <= 160)) throw new Error(`Diagramm passt nicht in die Kachel: Abstand der Knoten ${abstand === null ? 'nicht messbar' : `${Math.round(abstand)} Bildpixel`}, höchstens 160`);
}

async function paletteZu(cdp: Cdp): Promise<void> {
  const k = { key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 };
  if (!(await cdp.evaluate<boolean>('return !!document.querySelector(".prompt");'))) return;
  await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...k });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...k });
  await sleep(500);
}

/** Befehlspalette über der Notiz; `erwartet` Einträge von Paperize, sonst rot. */
async function palette(cdp: Cdp, erwartet: number): Promise<void> {
  if (!(await notizOeffnen(cdp))) throw new Error(`${NOTIZ} ließ sich nicht öffnen`);
  await cdp.evaluate('app.commands.executeCommandById("command-palette:open"); await new Promise((r) => setTimeout(r, 500)); return true;');
  await cdp.send('Input.insertText', { text: 'Export active note' });
  await sleep(600);
  const zeilen = await cdp.evaluate<string[]>('return [...document.querySelectorAll(".prompt .suggestion-item")].map((e) => e.textContent.trim());');
  const eigene = zeilen.filter((z) => z.includes('Export active note as PDF'));
  if (eigene.length !== erwartet || zeilen.length !== erwartet) throw new Error(`Befehlspalette zeigt ${JSON.stringify(zeilen)}, erwartet ${erwartet} Befehle von Paperize`);
}

interface Vorlage { name: string; mobil: boolean; hauptstelle: string; blatt?: readonly [number, number]; fenster?: boolean; stelle(cdp: Cdp): Promise<void> }

const notiz = async (cdp: Cdp): Promise<void> => { if (!(await notizOeffnen(cdp))) throw new Error(`${NOTIZ} ließ sich nicht öffnen`); };
const seite = async (cdp: Cdp): Promise<void> => { await notiz(cdp); await pdfOeffnen(cdp); };
const zeile = (anker: string) => async (cdp: Cdp): Promise<void> => { await seite(cdp); await zeigeZeile(cdp, anker); };

const VORLAGEN: Vorlage[] = [
  { name: 'ergebnis', mobil: false, hauptstelle: HAUPTSTELLE_PDF, stelle: seite },
  { name: 'vorher', mobil: false, hauptstelle: '.markdown-reading-view p', stelle: notiz },
  { name: 'nachher', mobil: false, hauptstelle: HAUPTSTELLE_PDF, stelle: seite },
  { name: 'callout', mobil: false, hauptstelle: HAUPTSTELLE_PDF, stelle: zeile('Bring') },
  { name: 'tabelle', mobil: false, hauptstelle: HAUPTSTELLE_PDF, stelle: zeile('Walk') },
  { name: 'formel', mobil: false, hauptstelle: HAUPTSTELLE_PDF, stelle: zeile('Distance') },
  { name: 'diagramm', mobil: false, hauptstelle: HAUPTSTELLE_PDF, stelle: async (cdp) => { await zeile('Way')(cdp); await knotenEng(cdp); } },
  { name: 'palette', mobil: false, hauptstelle: '.prompt .suggestion-item', blatt: BLATT_PALETTE, fenster: true, stelle: (cdp) => palette(cdp, 1 + NUR_DESKTOP.length) },
  { name: 'ergebnis-mobil', mobil: true, hauptstelle: HAUPTSTELLE_PDF, stelle: seite },
  { name: 'vorher-mobil', mobil: true, hauptstelle: '.markdown-reading-view p', stelle: notiz },
  { name: 'callout-mobil', mobil: true, hauptstelle: HAUPTSTELLE_PDF, stelle: zeile('Bring') },
  { name: 'tabelle-mobil', mobil: true, hauptstelle: HAUPTSTELLE_PDF, stelle: zeile('Walk') },
  { name: 'aufgaben-mobil', mobil: true, hauptstelle: HAUPTSTELLE_PDF, stelle: zeile('[x]') },
  { name: 'palette-mobil', mobil: true, hauptstelle: '.prompt .suggestion-item', stelle: (cdp) => palette(cdp, 1) },
];

const motiv = (v: Vorlage): Motiv<Cdp> => ({
  name: v.name, mobil: v.mobil, hauptstelle: v.hauptstelle,
  async run(cdp) {
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1, buttons: 0 });
    const blatt = v.mobil ? null : await bereichSetzen(cdp, ...(v.blatt ?? BLATT));
    await v.stelle(cdp);
    await sleep(500);
    if (!blatt) return TELEFON;
    if (!v.fenster) return blatt;
    return cdp.evaluate<Rect>('const r = document.querySelector(".app-container").getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height };');
  },
});

/* ------------------------------------------------------------------- Sequenz */

const FENSTER_INHALT = '.horizontal-main-container';

/** Ribbon, Datei-Explorer und Blatt auf `breite` × `hoehe`; das Maß zieht `bereichSetzen` am Blatt. */
async function clipFenster(cdp: Cdp, breite: number, hoehe: number): Promise<Rect> {
  const messen = `
    const g = document.querySelector(${JSON.stringify(FENSTER_INHALT)}).getBoundingClientRect();
    const b = app.workspace.getMostRecentLeaf(app.workspace.rootSplit).view.contentEl.getBoundingClientRect();
    return { x: g.x, y: g.y, width: g.width, height: g.height, dx: g.width - b.width, dy: g.height - b.height };
  `;
  await cdp.evaluate(`
    app.workspace.leftSplit.expand();
    const explorer = app.workspace.getLeavesOfType("file-explorer")[0];
    if (explorer) app.workspace.revealLeaf(explorer);
    app.workspace.leftSplit.setSize(${EXPLORER});
    await new Promise((r) => setTimeout(r, 600));
    return true;
  `);
  const vorher = await cdp.evaluate<{ dx: number; dy: number }>(messen);
  await bereichSetzen(cdp, breite - vorher.dx, hoehe - vorher.dy);
  const m = await cdp.evaluate<Rect>(messen);
  if (Math.abs(m.width - breite) > 3 || Math.abs(m.height - hoehe) > 3) throw new Error(`Fenster misst ${Math.round(m.width)} × ${Math.round(m.height)} statt ${breite} × ${hoehe}`);
  return { x: m.x, y: m.y, width: m.width, height: m.height };
}

const zoomKnopf = `[...document.querySelectorAll('.pdf-toolbar [aria-label="Zoom in"]')].find((e) => e.getBoundingClientRect().width > 1)`;

/** Erste Stufe, in der die PDF-Schrift im Clip reicht. Probiert wird mit echtem Export; reicht keine, ist der Lauf rot. */
async function stufeWaehlen(cdp: Cdp): Promise<{ stufe: Stufe; px: number }> {
  await exportieren(cdp, 'theme');
  const gemessen: string[] = [];
  for (const stufe of STUFEN) {
    await notiz(cdp);
    await clipFenster(cdp, stufe.breite, stufe.hoehe);
    let schrift = await pdfOeffnen(cdp);
    if (stufe.zoomIn) {
      if (!(await cdp.evaluate<boolean>(`const k = ${zoomKnopf}; if (!k) return false; k.click(); await new Promise((r) => setTimeout(r, 900)); return true;`))) throw new Error('Knopf „Zoom in“ im PDF-Viewer fehlt');
      schrift = await seiteBereit(cdp);
    }
    const px = clipPx(schrift, stufe.breite, stufe.hoehe);
    gemessen.push(`${stufe.breite}×${stufe.hoehe}${stufe.zoomIn ? ' Zoom' : ''}: ${px.toFixed(1)} px`);
    console.log(`      · ${gemessen.at(-1)}`);
    if (px >= CLIP_MINDEST_PX) return { stufe, px };
  }
  throw new Error(`PDF-Schrift im Clip unter ${CLIP_MINDEST_PX} px: ${gemessen.join(', ')}`);
}

async function sequenz(cdp: Cdp, herkunft: Herkunft): Promise<string> {
  await cdp.evaluate('window.require("electron").webFrame.setZoomFactor(1); await new Promise((r) => setTimeout(r, 500)); return true;');
  const { stufe, px } = await stufeWaehlen(cdp);
  await einstellen(cdp, 'theme');
  await pdfWeg(cdp);
  await notiz(cdp);
  const box = await clipFenster(cdp, stufe.breite, stufe.hoehe);
  // Die Hinweise sind hier Teil der Aussage (Wartezeit, „PDF saved“), in den Standbildern bleiben sie aus.
  await cdp.evaluate(`
    document.getElementById("listing-ohne-rand").textContent = ".status-bar, .tooltip { display: none !important }";
    for (const n of document.querySelectorAll(".notice")) n.remove();
    return true;
  `);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1, buttons: 0 });
  await sleep(600);

  const klicks: { key: string; x: number; y: number }[] = [];
  /** Rechtecke der angeklickten Stellen in Bildpixeln, für `schritte[].stelle` in clipwerk. */
  const stellen: Record<string, number[]> = {};
  const herk: Record<string, unknown> = {
    ...herkunft, license: 'AGPL-3.0-or-later', theme: 'Standard dunkel (Obsidian)', inhalt: `Fixture ${NOTIZ}`, klicks, stellen,
    pdf_schrift_im_clip_px: Number(px.toFixed(1)), zoom_in: stufe.zoomIn,
  };
  const klick = async (key: string, finde: string): Promise<void> => {
    const r = await cdp.evaluate<{ x: number; y: number; width: number; height: number } | null>(`const e = ${finde}; if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height };`);
    if (!r) throw new Error(`${key}: Klickziel fehlt`);
    const p = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    klicks.push({ key, x: Number(((p.x - box.x) / box.width).toFixed(4)), y: Number(((p.y - box.y) / box.height).toFixed(4)) });
    stellen[key] = [r.x - box.x, r.y - box.y, r.width, r.height].map((n) => Math.round(n * 2));
    const m = { x: p.x, y: p.y, button: 'left', clickCount: 1 };
    await cdp.send('Input.dispatchMouseEvent', { ...m, type: 'mouseMoved', button: 'none' });
    await cdp.send('Input.dispatchMouseEvent', { ...m, type: 'mousePressed' });
    await cdp.send('Input.dispatchMouseEvent', { ...m, type: 'mouseReleased' });
  };
  const warte = async (was: string, bedingung: string, frist = 30_000): Promise<void> => {
    if (!(await pollUntil<boolean>(cdp, `return Boolean(${bedingung});`, frist, 50))) throw new Error(`${was} kam nicht`);
  };
  const hinweis = (muster: string): string => `[...document.querySelectorAll(".notice")].some((n) => ${muster}.test(n.textContent))`;
  let geklickt = 0;

  const schritte: Schritt[] = [
    { key: 'Export', kind: 'key', target: 'ribbon', halt: 0.1, aktion: async () => {
      geklickt = Date.now();
      await klick('Export', `[...document.querySelectorAll(".side-dock-ribbon-action")].find((e) => e.getAttribute("aria-label") === "Export active note as PDF")`);
      await warte('ein Hinweis nach dem Klick', 'document.querySelector(".notice")');
      herk.hinweis_beim_klick = await cdp.evaluate<string>('return [...document.querySelectorAll(".notice")].map((n) => n.textContent.trim()).join(" | ");');
    } },
    { key: 'Saved', kind: 'key', target: 'explorer', halt: 0.8, aktion: async () => {
      await warte('„PDF saved“', `${hinweis('/PDF saved/')} && document.querySelector('.nav-file-title[data-path="${PDF}"]')`);
      herk.wartezeit_ms = Date.now() - geklickt;
      await sleep(700); // der Hinweis fährt noch ein; das Bild zeigt ihn ganz
    } },
    { key: 'Open', kind: 'key', target: 'explorer', halt: 0.8, aktion: async () => {
      await warte('das Ende der Hinweise', '!document.querySelector(".notice")', 20_000);
      await klick('Open', `document.querySelector('.nav-file-title[data-path="${PDF}"]')`);
      await seiteBereit(cdp);
      await sleep(400);
    } },
  ];
  if (stufe.zoomIn) {
    schritte.push({ key: 'Zoom', kind: 'key', target: 'pdf', halt: 0.8, aktion: async () => {
      await klick('Zoom', zoomKnopf);
      await sleep(900);
      await seiteBereit(cdp);
    } });
  }

  const dpr = await cdp.evaluate<number>('return window.devicePixelRatio;');
  const ergebnis = await aufnehmen(cdp, SEQUENZ, schritte, { outDir: join(OUT_DIR, SEQUENZ), modus: 'schritt', clip: box, scale: 2 / dpr, anschlag: 0.1, vorhalt: 0.8, herkunft: herk });
  pdfPruefen('theme');
  await seiteBereit(cdp);
  const schrift = await sequenzSchrift(cdp, HAUPTSTELLE_PDF, ergebnis.pixel_je_css);
  const imClip = clipPx(schrift.schrift_px, stufe.breite, stufe.hoehe);
  if (imClip < CLIP_MINDEST_PX) throw new Error(`PDF-Schrift der Sequenz steht im Clip bei ${imClip.toFixed(1)} px, nichts geschrieben`);
  return ergebnisSchreiben(join(OUT_DIR, SEQUENZ), { ...ergebnis, ...schrift });
}

/* ---------------------------------------------------------------------- Lauf */

async function main(): Promise<void> {
  const namen = [...VORLAGEN.filter((v) => !v.mobil).map((v) => v.name), SEQUENZ, ...VORLAGEN.filter((v) => v.mobil).map((v) => v.name)];
  if (argv.includes('--list')) { console.log(namen.join('\n')); return; }
  const port = Number(flag('--port'));
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('--port <1024-65535> ist Pflicht (Port der eigenen Zweitinstanz), es gibt keinen Standardport.');
  const nur = flag('--only')?.split(',');
  const unbekannt = (nur ?? []).filter((n) => !namen.includes(n));
  if (unbekannt.length > 0) throw new Error(`Unbekanntes Motiv ${unbekannt.join(', ')}; bekannt: ${namen.join(', ')}`);
  const dran = namen.filter((n) => !nur || nur.includes(n));
  for (const werkzeug of ['pdftotext', 'pdffonts']) execFileSync(werkzeug, ['-v'], { stdio: 'ignore' });
  // Was dieser Lauf neu aufnimmt, ist vorher weg: ein rotes Motiv hinterlässt kein Bild eines früheren Laufs.
  for (const name of dran) for (const rest of [name, `${name}.png`, `${name}.json`]) rmSync(join(OUT_DIR, rest), { recursive: true, force: true });

  const haenge = async (): Promise<Cdp> => {
    const c = await attachTo('workspace', port, REPO_NAME);
    if (!c) throw new Error(`Kein Obsidian-Fenster mit dem Vault "${REPO_NAME}" auf Port ${port}.`);
    await requireVisible(c);
    console.log(`Instanz: ${(await bereiteInstanzVor(c, { pluginIds: [PLUGIN_ID], nurVault: REPO_NAME, sprache: 'en' })).hinweis}`);
    return c;
  };
  let cdp = await haenge();
  const sprache = await cdp.evaluate<string>('return document.documentElement.lang;');
  if (sprache !== 'en') throw new Error(`Die Oberfläche steht auf "${sprache}", die Bilder müssen englisch sein.`);
  const lage = await cdp.evaluate<{ pfad: string; konfig: string }>('return { pfad: app.vault.adapter.basePath, konfig: app.vault.configDir };');
  vaultDir = stagingVaultDir(REPO_NAME);
  if (realpathSync(lage.pfad) !== realpathSync(vaultDir)) throw new Error(`Die Instanz zeigt ${lage.pfad}, erwartet ${vaultDir}; nichts angefasst.`);
  requireEigenerBuild(join(vaultDir, lage.konfig, 'plugins', PLUGIN_ID, 'main.js'), join(cwd(), 'main.js'));

  const herkunft = await herkunftAus(cdp, cwd(), PLUGIN_ID);
  const vorher = await cdp.evaluate<Record<string, unknown>>(`return JSON.parse(JSON.stringify(${P}.settings));`);
  const zurueck = await vaultRichten(cdp);
  let fehler = 0;
  let mobil = false;
  let pdf: Weg | null = null;
  try {
    const bereit = async (zoom: number): Promise<void> => {
      await cdp.evaluate('for (const [k, v] of [["showRibbon", true], ["readableLineLength", false], ["showInlineTitle", false]]) app.vault.setConfig(k, v); return true;');
      await closeExtraLeaves(cdp).catch(() => undefined);
      await dunkelBereit(cdp, { zoom });
    };
    if (dran.some((n) => !n.endsWith('-mobil'))) await bereit(ZOOM);
    for (const name of dran) {
      try {
        await paletteZu(cdp);
        if (name === SEQUENZ) {
          pdf = null;
          try { console.log(`  ✓ ${await sequenz(cdp, herkunft)}`); } finally { await bereit(ZOOM); }
          continue;
        }
        const v = VORLAGEN.find((x) => x.name === name) as Vorlage;
        if (v.mobil && !mobil) {
          await cdp.evaluate('window.require("electron").webFrame.setZoomFactor(1); return true;');
          mobil = true;
          pdf = null;
          cdp = await mobilEin(cdp, haenge, { dichte: 4, breite: TELEFON.width, hoehe: TELEFON.height });
          await bereit(1);
          // Die Emulation bleibt eine Desktop-App: Druckweg und die zwei Desktop-Befehle stehen dort noch, am iPhone nicht.
          await cdp.evaluate(`for (const id of ${JSON.stringify(NUR_DESKTOP)}) app.commands.removeCommand(id); return true;`);
        }
        const weg: Weg = v.mobil ? 'plain' : 'theme';
        const aufnehmenUndMelden = async (): Promise<void> => {
          console.log(`  ✓ ${await nimmMotiv(cdp, motiv(v), { outDir: OUT_DIR, dichte: v.mobil ? 4 : 2, herkunft })}`);
        };
        if (name === 'diagramm') {
          // Eigene Fassung der Notiz nur für dieses Motiv; danach steht die Beispielnotiz wieder, und das nächste Motiv exportiert neu.
          const original = readFileSync(join(cwd(), DATEN, NOTIZ), 'utf-8');
          pdf = null;
          await notizSchreiben(cdp, kompaktesDiagramm(original));
          try {
            await exportieren(cdp, weg);
            await aufnehmenUndMelden();
          } finally {
            await notizSchreiben(cdp, original);
          }
          continue;
        }
        if (pdf !== weg) { await exportieren(cdp, weg); pdf = weg; }
        await aufnehmenUndMelden();
      } catch (e) {
        fehler++;
        console.log(`  ✗ ${name}: ${(e as Error).message}`);
      }
    }
  } finally {
    await paletteZu(cdp).catch(() => undefined);
    await pdfWeg(cdp).catch(() => undefined);
    await cdp.evaluate(`const p = ${P}; Object.assign(p.settings, ${JSON.stringify(vorher)}); await p.saveSettings(); return true;`)
      .catch((e: Error) => { fehler++; console.log(`  ✗ Einstellungen stehen nicht wieder: ${e.message}`); });
    await zurueck().catch((e: Error) => { fehler++; console.log(`  ✗ Vault steht nicht wieder: ${e.message}`); });
    if (mobil) await mobilAus(cdp);
    cdp.close();
  }
  if (fehler > 0) throw new Error(`${fehler} Motiv(e) offen`);
  console.log('\nJetzt die Bilder ANSEHEN.');
}

main().then(() => exit(0), (e: Error) => { console.error(e.message); exit(1); });
