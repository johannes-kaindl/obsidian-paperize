/**
 * Aufnahme-Treiber für die README-Bilder — fährt den Vertrag aus `docs/images/README.md`
 * gegen ein **laufendes** Obsidian, statt die Bilder von Hand zu klicken.
 *
 * Warum getrackt: ein Werkzeug, das nur einmal im Scratchpad existiert, ist keine Praxis.
 * Dieselbe Begründung wie bei `scripts/gui-smoke.ts`, mit dem sich dieser Treiber die
 * CDP-Brücke teilt (zentral im Dach, `tools/obsidian-cdp/`).
 *
 * ## Die Besonderheit dieses Plugins: das Ergebnis ist eine Datei, kein DOM
 *
 * Paperize' Produkt ist ein PDF. Ein Bild von der Oberfläche zeigt davon nichts — deshalb
 * öffnet dieser Treiber das erzeugte PDF in **Obsidians eigenem PDF-Viewer** und nimmt
 * Notiz und Dokument nebeneinander auf. Das ist der einzige Weg, im Bild zu zeigen, was
 * die README behauptet: derselbe Inhalt, einmal als Notiz, einmal als Dokument.
 *
 * ## Ablauf
 *
 * ⚠️ **Vor dem Quit koordinieren — Obsidian ist geteilte Infrastruktur.** Dieses Rezept
 * braucht den frischen Start (jeder Lauf hinterlässt Zustand). Läuft schon eine Instanz,
 * hängt jemand dran — dann ist die **Zweitinstanz** mit eigenem Profil der Ausweg, nicht
 * der Quit:
 *
 * ```bash
 * lsof -nP -iTCP:9391 -sTCP:LISTEN >/dev/null && echo "belegt — anderen Port nehmen"
 * UD=/tmp/obs-test-obsidian-paperize; mkdir -p "$UD"
 * /Applications/Obsidian.app/Contents/MacOS/Obsidian --user-data-dir="$UD" --remote-debugging-port=9391 &
 * npm run shots -- --port 9391        # --port ist Pflicht, einen Standardport gibt es nicht
 * ```
 *
 * ⚠️ **Ein frisches Profil startet mit der GEBÜNDELTEN Obsidian-Version**, die unter dem Floor 1.15.1 liegen kann; dann lädt das
 * Plugin nicht. Die `.asar` der regulären Instanz ins Profil kopieren (`tools/obsidian-cdp/messlauf.sh` tut das).
 *
 * ⚠️ **Und die Oberfläche muss auf Englisch stehen** — `README.md` ist die kanonische
 * Fassung, und `README.de.md` bettet dieselben Bilder ein. Die Sprache ist app-weit:
 * `localStorage["language"] = "en"` **und** `"language": "en"` in der `obsidian.json` des
 * Profils, dann neu starten. Der Treiber bricht sonst mit Klartext ab.
 *
 * ```bash
 * npm run build && npm run shots -- --setup    # Vault aus docs/images/fixture/
 * # Obsidian starten, Vault öffnen, Vertrauen bestätigen
 * npm run deploy                               # der Treiber nimmt auf, was IM VAULT liegt
 * npm run shots -- --only hero.png             # ein Bild pro Start
 * npm run shots -- --list
 * ```
 *
 * ⚠️ **Der Aufnahme-Vault ist derselbe wie der des GUI-Smoke** (`stagingVaultDir` gibt je
 * Repo genau einen). Beide Treiber bauen ihn aus ihrem eigenen Fixture — wer nach den
 * Bildern einen Smoke fährt, führt vorher dessen `--setup` aus, sonst sucht der Smoke
 * seine Marker-Notizen in den Schau-Notizen und wird rot.
 *
 * ## Fallstricke, die hier Zeit gekostet haben
 *
 * 1. **Der Trust-Dialog: die Zustimmung trägt keine Klasse.** `mod-cancel` ist die
 *    **Ablehnung**; wer auf „erster Button" zurückfällt, lehnt ab und misst danach eine
 *    Oberfläche ohne Plugin. Über den Text wählen.
 * 2. **Obsidians Dropdown ist ein natives `<select>`.** Seine geöffnete Liste ist ein
 *    OS-Menü und erscheint in keinem Screenshot — ein Bild „alle vier Ausgabeziele" ist
 *    mit CDP nicht aufnehmbar. Der Vertrag sagt das jetzt, statt es zu versprechen.
 * 3. **`data.json` überlebt den Neustart.** Ohne Zurücksetzen zeigt ein Settings-Bild den
 *    Wert, den ein anderes Motiv zwei Läufe vorher gesetzt hat.
 * 4. **Die Notice verschwindet nach wenigen Sekunden.** Bilder, die sie zeigen sollen,
 *    stellen erst die ganze Szene her und lösen den Export **zuletzt** aus.
 * 5. **Der PDF-Viewer braucht länger als das DOM.** Gewartet wird auf eine gezeichnete
 *    Seite, nicht auf das Blatt.
 */

import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { argv, cwd, env, exit } from 'node:process';

import {
  Cdp,
  attachTo,
  bereiteInstanzVor,
  clearNotices,
  closeExtraLeaves,
  oeffneBereich,
  oeffnePluginEinstellungen,
  openExisting,
  pollUntil,
  schliesseEinstellungen,
  zurUebersicht,
  setAppConfig,
  setPluginSetting,
} from '../../../tools/obsidian-cdp/cdp.js';
import { boxOf, capture, setWindowSize, writeShot, type Rect } from '../../../tools/obsidian-cdp/shot.js';
import { buildVault, stagingVaultDir } from '../../../tools/obsidian-cdp/vault.js';

const PLUGIN_ID = 'paperize';
const REPO_NAME = 'obsidian-paperize';
/** Vault-Name = Repo-Name, `SHOTS_VAULT` überschreibt ihn (parallele Läufe, eigener Ordner). */
const VAULT_NAME = env.SHOTS_VAULT || REPO_NAME;
const OUT_DIR = 'docs/images';
const CAPTURE_WIDTH = 1200;
const THUMB_WIDTH = 380;
const PADDING = 10;
const FENSTER_BREITE = 1440;
const FENSTER_HOEHE = 900;

const NOTIZ = 'Quarterly Field Report.md';
const NOTIZ_DEGRADATION = 'Release Notes.md';
const PDF = 'Quarterly Field Report.pdf';
const PDF_V1 = 'Quarterly Field Report v1.pdf';
const PDF_V2 = 'Quarterly Field Report v2.pdf';
const PDF_DEGRADATION = 'Release Notes.pdf';

/* ------------------------------------------------------------------ Helfer */

/** Die Plugin-Einstellungen auf den Auslieferungszustand — vor JEDEM Motiv, nicht danach.
 *  Ein Aufnahme-Lauf ist eine Kette von Zuständen, und jedes Glied erbt den Rest des
 *  vorigen; wer nur aufräumt, hängt davon ab, dass das vorige Motiv sauber endete. */
async function grundzustand(cdp: Cdp): Promise<void> {
  await cdp.evaluate(`
    const p = app.plugins.plugins[${JSON.stringify(PLUGIN_ID)}];
    if (p.__druckOrig) { p.desktopPrint = p.__druckOrig; delete p.__druckOrig; }
    Object.assign(p.settings, { outputMode: "nextToNote", filenameTemplate: "{title}", customFolder: "" });
    await p.saveSettings();
    for (const f of app.vault.getFiles()) {
      if (f.extension === "pdf") await app.fileManager.trashFile(f);
    }
    await new Promise((r) => setTimeout(r, 300));
    return true;
  `);
  await setAppConfig(cdp, 'livePreview', true);
}

/** Export auslösen und auf die Datei im Vault warten. */
async function exportieren(cdp: Cdp, erwartet: string): Promise<boolean> {
  await cdp.evaluate(`
    app.commands.executeCommandById(${JSON.stringify(`${PLUGIN_ID}:export-pdf`)});
    return true;
  `);
  const da = await pollUntil<boolean>(
    cdp,
    `return Boolean(app.vault.getAbstractFileByPath(${JSON.stringify(erwartet)}));`,
    15_000,
    250,
  );
  if (!da) {
    const lage = await cdp.evaluate<string>(`
      return JSON.stringify({
        vault: app.vault.getName(),
        aktiv: app.workspace.getActiveFile()?.path ?? null,
        pdfs: app.vault.getFiles().filter((f) => f.extension === "pdf").map((f) => f.path),
        notice: [...document.querySelectorAll(".notice")].map((n) => n.textContent.trim()).join(" | "),
        pluginAn: !!app.plugins.plugins[${JSON.stringify(PLUGIN_ID)}],
      });
    `);
    console.log(`      · kein PDF "${erwartet}" — ${lage}`);
  }
  return Boolean(da);
}

/** Leere Blätter schließen — die, die gar keine Datei tragen.
 *
 *  Abgrenzung zu `closeExtraLeaves`: das lässt genau **ein** Blatt stehen und ist damit für
 *  jedes Bild falsch, das absichtlich zwei nebeneinander zeigt. Übrig bleibt trotzdem gern
 *  ein „New tab" aus dem Vault-Start, weil `openExisting` bei abgetrenntem Blatt ein neues
 *  aufmacht statt das leere zu benutzen. Im Bild sieht das nach Unordnung aus und nach
 *  nichts sonst — gemessen an der ersten Fassung von `filename-versions.png`. */
async function schliesseLeereBlaetter(cdp: Cdp): Promise<number> {
  return Number(await cdp.evaluate<number>(`
    let n = 0;
    for (const leaf of app.workspace.getLeavesOfType("empty")) { leaf.detach(); n++; }
    await new Promise((r) => setTimeout(r, 250));
    return n;
  `));
}

/** Notiz links, erzeugtes PDF rechts. Das Kernbild dieses Plugins.
 *
 *  Gewartet wird auf eine **gezeichnete PDF-Seite**, nicht auf das geöffnete Blatt:
 *  Obsidians Viewer legt sein DOM sofort an und rendert die Seite Frames später — wer auf
 *  das Blatt wartet, fotografiert eine weiße Fläche und sieht das erst im Bild. */
async function splitNotizUndPdf(cdp: Cdp, notiz: string, pdf: string): Promise<boolean> {
  await closeExtraLeaves(cdp);
  if (!(await openExisting(cdp, notiz, 'preview'))) {
    console.log(`      · ${notiz} ließ sich nicht öffnen`);
    return false;
  }
  const geoeffnet = await cdp.evaluate<boolean>(`
    const file = app.vault.getAbstractFileByPath(${JSON.stringify(pdf)});
    if (!file) return false;
    const leaf = app.workspace.getLeaf("split", "vertical");
    await leaf.openFile(file);
    await new Promise((r) => setTimeout(r, 600));
    return true;
  `);
  if (!geoeffnet) {
    console.log(`      · ${pdf} nicht im Vault`);
    return false;
  }
  const gezeichnet = await pollUntil<boolean>(cdp, `
    const seiten = [...document.querySelectorAll("canvas")]
      .filter((c) => c.width > 50 && c.getBoundingClientRect().width > 50);
    return seiten.length > 0;
  `, 20_000, 400);
  await schliesseLeereBlaetter(cdp);
  if (!gezeichnet) {
    const lage = await cdp.evaluate<string>(`
      return JSON.stringify({
        blaetter: app.workspace.getLeavesOfType("pdf").length,
        canvas: document.querySelectorAll("canvas").length,
        embedFehler: (document.querySelector(".file-embed-message")?.textContent ?? "").trim(),
      });
    `);
    console.log(`      · PDF-Viewer hat nichts gezeichnet — ${lage}`);
  }
  return Boolean(gezeichnet);
}

/** `boxOf` mit Luft, aber nie über den Fensterrand: `capture` nimmt mit `captureBeyondViewport` auf, und was jenseits des Fensters
 *  liegt, ist unter Obsidian 1.15.1 ein schwarzer Streifen unten und rechts (Welle 40: drei Motive). */
async function imFenster(cdp: Cdp, selector: string): Promise<Rect | null> {
  const box = await boxOf(cdp, selector, PADDING);
  if (!box) return null;
  const fenster = await cdp.evaluate<{ b: number; h: number }>('return { b: window.innerWidth, h: window.innerHeight };');
  return { x: box.x, y: box.y, width: Math.min(box.width, fenster.b - box.x), height: Math.min(box.height, fenster.h - box.y) };
}

/** Ausschnitt über beide Blätter des Hauptbereichs — ohne Sidebars, mit etwas Luft. */
async function hauptbereich(cdp: Cdp): Promise<Rect | null> {
  return imFenster(cdp, '.workspace-split.mod-root');
}

/** Ausschnitt der offenen Einstellungsseite: von ihrem Titel bis zur letzten gezeichneten Zeile. Der Container reicht bis zum
 *  Fensterrand, ein Ausschnitt auf ihn wäre unten leer. `null`, wenn die Seite nicht ins Fenster passt (dann fehlte unten Inhalt). */
async function seitenAusschnitt(cdp: Cdp): Promise<Rect | null> {
  const mass = await cdp.evaluate<{ x: number; y: number; rechts: number; unten: number; b: number; h: number } | null>(`
    await new Promise((r) => setTimeout(r, 600));
    const wurzel = document.querySelector(".modal.mod-settings") ?? document.body;
    const sichtbar = (e) => e.getClientRects().length > 0;
    const seite = [...wurzel.querySelectorAll(".vertical-tab-content")].filter(sichtbar).pop();
    if (!seite) return null;
    const zeilen = [...seite.querySelectorAll(".setting-item")].filter(sichtbar).map((e) => e.getBoundingClientRect());
    if (!zeilen.length) return null;
    const rahmen = seite.getBoundingClientRect();
    const titel = [...wurzel.querySelectorAll(".setting-page-title")].filter(sichtbar).pop()?.getBoundingClientRect();
    const karten = [...seite.querySelectorAll(".setting-items, .setting-group")].filter(sichtbar).map((e) => e.getBoundingClientRect());
    return {
      x: rahmen.left, rechts: rahmen.right,
      y: Math.min(titel ? titel.top : rahmen.top, ...zeilen.map((r) => r.top)),
      unten: Math.max(...zeilen.map((r) => r.bottom), ...karten.map((r) => r.bottom)),
      b: window.innerWidth, h: window.innerHeight,
    };
  `);
  if (!mass) return null;
  if (mass.unten > mass.h) {
    console.log(`      · die Seite endet bei ${Math.round(mass.unten)} px, das Fenster bei ${mass.h} px — nicht ganz im Bild`);
    return null;
  }
  const y = Math.max(0, mass.y - 2 * PADDING);
  return { x: mass.x, y, width: Math.min(mass.rechts, mass.b) - mass.x, height: Math.min(mass.unten + 2 * PADDING, mass.h) - y };
}

/* ------------------------------------------------------------------ Rezept */

interface Shot {
  name: string;
  klasse: 'hero' | 'feature' | 'detail';
  /** Braucht das Motiv Obsidians Einstellungen-Fenster (ab 1.13 ein eigenes Dokument)? */
  imSettingsFenster?: boolean;
  /** Ausschnitt zum Aufnehmen — oder ein **fertiges** Bild, wenn das Motiv größer ist als
   *  jedes Fenster und aus mehreren Aufnahmen entsteht. */
  run(cdp: Cdp): Promise<Rect | { png: Buffer } | null>;
}

const SHOTS: Shot[] = [
  {
    name: 'hero.png',
    klasse: 'hero',
    async run(cdp) {
      await grundzustand(cdp);
      if (!(await openExisting(cdp, NOTIZ, 'preview'))) return null;
      await closeExtraLeaves(cdp);
      if (!(await exportieren(cdp, PDF))) return null;
      if (!(await splitNotizUndPdf(cdp, NOTIZ, PDF))) return null;
      await clearNotices(cdp);
      return hauptbereich(cdp);
    },
  },
  {
    name: 'degradation.png',
    klasse: 'feature',
    async run(cdp) {
      await grundzustand(cdp);
      // Dieses Bild zeigt den Vektor-Weg (iPhone, iPad, Rückfall): nur dort stehen Platzhalter mit Zähler. Am Desktop druckt Chromium die
      // Formel und das Callout samt Rahmen, ohne Vereinfachung und ohne Notice. Die Druck-Naht abschalten, wie der GUI-Smoke es tut (Stand 0.6.1,
      // 2026-11-12: ohne diese Zeile zeigte die Aufnahme den Chromium-Weg, ohne Notice).
      await cdp.evaluate(`const p = app.plugins.plugins[${JSON.stringify(PLUGIN_ID)}]; p.__druckOrig = p.desktopPrint; p.desktopPrint = null; return true;`);
      if (!(await openExisting(cdp, NOTIZ_DEGRADATION, 'preview'))) return null;
      await closeExtraLeaves(cdp);
      if (!(await exportieren(cdp, PDF_DEGRADATION))) return null;
      if (!(await splitNotizUndPdf(cdp, NOTIZ_DEGRADATION, PDF_DEGRADATION))) return null;
      // Die Notice ZULETZT erzeugen: sie verschwindet nach wenigen Sekunden, und sie ist
      // hier die eigentliche Aussage — nicht dass vereinfacht wird, sondern dass es
      // gezählt wird. Der erneute Export überschreibt dasselbe PDF.
      await clearNotices(cdp);
      await cdp.evaluate(`
        const blatt = app.workspace.getLeavesOfType("markdown")[0];
        if (blatt) app.workspace.setActiveLeaf(blatt, { focus: true });
        await new Promise((r) => setTimeout(r, 200));
        app.commands.executeCommandById(${JSON.stringify(`${PLUGIN_ID}:export-pdf`)});
        return true;
      `);
      // Mit dem Schema {title} fragt das Plugin vor dem Ersetzen (seit Welle 22): wie ein Nutzer ersetzen, danach erscheint die Notice.
      // Die Rückfrage muss kommen: das erste Exportieren hat `PDF_DEGRADATION` angelegt. Bleibt sie aus, wurde nicht ersetzt und die Notice
      // unten gehört zu einem anderen Lauf; das Ergebnis des Wartens zählt deshalb, nicht nur der Klick.
      const ersetzt = await pollUntil<boolean>(
        cdp,
        `const k = [...document.querySelectorAll(".modal-container .modal-button-container button")]; if (!k.length) return null; k[k.length - 1].click(); return true;`,
        5_000,
        150,
      );
      if (!ersetzt) console.log('      · WARNUNG: keine Ersetzen-Rückfrage erschienen, die Notice gehört womöglich nicht zu diesem Export');
      const notice = await pollUntil<string>(
        cdp,
        'const t = [...document.querySelectorAll(".notice")].map((n) => n.textContent.trim()).filter((t) => /simplified|vereinfacht/i.test(t)).join(" | "); return t || null;',
        10_000,
        200,
      );
      if (!notice) console.log('      · keine Vereinfachungs-Notice erschienen');
      else console.log(`      · Notice: ${notice}`);
      // Das abbruchsichere Ersetzen (Kit `replaceFileSafely`) tauscht die Datei unter dem offenen PDF-Blatt aus; es steht danach ohne Datei da („No file“,
      // gesehen 2026-12-13). Also wieder öffnen und auf die gezeichnete Seite warten, solange die Notice noch steht.
      await cdp.evaluate(`
        const file = app.vault.getAbstractFileByPath(${JSON.stringify(PDF_DEGRADATION)});
        const leaf = app.workspace.getLeavesOfType("pdf")[0] ?? app.workspace.getLeavesOfType("empty")[0];
        if (file && leaf) await leaf.openFile(file);
        return Boolean(file && leaf);
      `);
      const wieder = await pollUntil<boolean>(cdp, `
        return [...document.querySelectorAll("canvas")].filter((c) => c.width > 50 && c.getBoundingClientRect().width > 50).length > 0;
      `, 10_000, 200);
      if (!wieder) { console.log('      · PDF nach dem Ersetzen nicht wieder gezeichnet'); return null; }
      await new Promise((r) => setTimeout(r, 400));
      // Unterhalb der Notiz bleibt sonst Weißraum (leere Lesefläche, leere PDF-Seite): nach dem letzten Notizinhalt abschneiden.
      const bereich = await hauptbereich(cdp);
      const unten = await cdp.evaluate<number>(`
        const s = [...document.querySelectorAll(".markdown-preview-sizer")].find((e) => e.getBoundingClientRect().width > 1);
        return Math.max(...[...s.children].filter((k) => k.textContent.trim()).map((k) => k.getBoundingClientRect().bottom));
      `);
      return bereich ? { ...bereich, height: Math.ceil(unten - bereich.y) + 32 } : null;
    },
  },
  {
    name: 'filename-versions.png',
    klasse: 'feature',
    async run(cdp) {
      await grundzustand(cdp);
      await setPluginSetting(cdp, PLUGIN_ID, 'filenameTemplate', '{title} v{version}');
      if (!(await openExisting(cdp, NOTIZ, 'preview'))) return null;
      await closeExtraLeaves(cdp);
      if (!(await exportieren(cdp, PDF_V1))) return null;
      if (!(await exportieren(cdp, PDF_V2))) return null;
      // Den Datei-Explorer zeigen: dort steht die Aussage — zweimal exportieren
      // überschreibt NICHT, es zählt hoch.
      await cdp.evaluate(`
        const blatt = app.workspace.getLeavesOfType("file-explorer")[0];
        if (blatt) app.workspace.revealLeaf(blatt);
        await new Promise((r) => setTimeout(r, 500));
        return true;
      `);
      if (!(await splitNotizUndPdf(cdp, NOTIZ, PDF_V2))) return null;
      await clearNotices(cdp);
      // Mit der linken Seitenleiste, sonst fehlt der Explorer im Bild.
      return imFenster(cdp, '.workspace');
    },
  },
  {
    name: 'settings-output.png',
    klasse: 'feature',
    imSettingsFenster: true,
    // Die Unterseite „Storage“: Ausgabeziel, „PDF öffnen“ und das Dateinamen-Schema mit Vorschau. Das Ausgabeziel gab es seit
    // 0.1.0 und war in einer flachen Liste unauffindbar — deshalb hat es ein eigenes Bild.
    async run(cdp) {
      await oeffneBereich(cdp, 'Storage');
      return seitenAusschnitt(cdp);
    },
  },
  {
    name: 'settings-all.png',
    klasse: 'feature',
    imSettingsFenster: true,
    // Die Übersicht: Hilfe-Zeile und die sechs Bereiche, jeder mit Kurzbeschreibung.
    async run(cdp) {
      await zurUebersicht(cdp);
      return seitenAusschnitt(cdp);
    },
  },
];

/* -------------------------------------------------------------------- Lauf */

function flag(name: string): string | undefined {
  const i = argv.indexOf(name);
  return i === -1 ? undefined : argv[i + 1];
}

async function main(): Promise<void> {
  const repoRoot = cwd();
  const outDir = join(repoRoot, OUT_DIR);

  if (argv.includes('--list')) {
    for (const s of SHOTS) {
      console.log(`  ${s.klasse.padEnd(8)} ${s.name}${s.imSettingsFenster ? '  (Einstellungen)' : ''}`);
    }
    return;
  }

  if (argv.includes('--setup')) {
    const vaultDir = stagingVaultDir(VAULT_NAME);
    console.log(`Aufnahme-Vault: ${vaultDir}`);
    for (const zeile of buildVault({
      repoRoot,
      vaultDir,
      fixtureDir: join(repoRoot, 'docs/images/fixture'),
      generator: 'make-assets.mjs',
      pluginId: PLUGIN_ID,
    })) {
      console.log(`  ${zeile}`);
    }
    console.log(
      '\n⚠️  Lief Obsidian während dieses Setups, muss es JETZT neu starten. --setup hat\n' +
      '   Notizen, Layout und Plugin-Einstellungen ersetzt; ein laufendes Obsidian hält den\n' +
      '   alten Stand im Speicher und schreibt ihn zurück.\n' +
      '\n⚠️  Dieser Vault ist derselbe, den scripts/gui-smoke.ts benutzt — er trägt jetzt die\n' +
      '   Schau-Notizen. Vor dem nächsten Smoke dessen eigenes --setup fahren.\n' +
      '\n⚠️  Erst prüfen, wer sonst an Obsidian hängt — ein Quit zerstört fremden Zustand,\n' +
      '   und der eigene Lauf ist danach trotzdem grün:\n' +
      '     lsof -nP -iTCP:<Port> -sTCP:LISTEN\n' +
      '   Hängt jemand dran: Zweitinstanz mit eigenem --user-data-dir starten (Kopf dieser\n' +
      '   Datei), nicht quitten.\n' +
      `\n   open "obsidian://open?path=${encodeURIComponent(join(vaultDir, NOTIZ))}"\n` +
      '\n   Danach `npm run deploy` — der Treiber nimmt auf, was im Vault liegt.',
    );
    return;
  }

  // Kein Standardport: 9222 gehört der regulären Instanz, an der andere Sessions hängen.
  const port = Number(flag('--port') ?? env.SHOTS_PORT);
  if (!Number.isInteger(port)) throw new Error('--port <Port> ist Pflicht (Zweitinstanz, z. B. --port 9391) — kein Standardport.');
  const nur = flag('--only');
  if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });

  const cdp = await attachTo('workspace', port, VAULT_NAME);
  if (!cdp) {
    throw new Error(
      `Kein Obsidian-Fenster mit dem Vault "${VAULT_NAME}" auf Port ${port}.\n` +
      `  open "obsidian://open?vault=${VAULT_NAME}"`,
    );
  }
  console.log(`Verbunden auf Port ${port}.\n`);
  await cdp.mitschnitt((zeile) => console.log(`      » ${zeile}`));

  // Frisches Profil: Vertrauensdialog bestätigen, Restricted Mode aufheben, Plugin laden, Aufnahmesprache setzen. Ohne den Aufruf zeigt jedes Bild
  // den Vertrauensdialog, und das Plugin fehlt im Renderer (Brücke README § Frisches Profil vorbereiten).
  const vor = await bereiteInstanzVor(cdp, { pluginIds: [PLUGIN_ID], nurVault: VAULT_NAME, sprache: 'en' });
  console.log(`Instanz: ${vor.hinweis}`);

  const lage = await cdp.evaluate<{ version: string; sprache: string; pluginAn: boolean }>(`
    let version = "?";
    try { version = require("electron").ipcRenderer.sendSync("version"); } catch (e) { /* egal */ }
    return {
      version,
      // NICHT localStorage: der Schluessel ist ungesetzt, solange niemand die Sprache
      // ausdruecklich gewaehlt hat — Obsidian folgt dann der SYSTEMsprache. Ein Guard, der
      // dieses null mit "en" auffuellt, ist gruen am Falschen: gemessen 2026-09-02 lief die
      // Aufnahme so unter deutscher Oberflaeche durch, und im Bild stand "von 1" statt
      // "of 1". documentElement.lang traegt die tatsaechlich gerenderte Sprache.
      // (Keine Backticks in diesem Kommentar — er steht in einem Template-Literal.)
      sprache: document.documentElement.lang || "?",
      pluginAn: !!app.plugins.plugins[${JSON.stringify(PLUGIN_ID)}],
    };
  `);
  console.log(`Obsidian ${lage.version} · Sprache ${lage.sprache} · Plugin ${lage.pluginAn ? 'aktiv' : 'NICHT aktiv'}`);

  if (!lage.pluginAn) {
    throw new Error(
      'Das Plugin ist im Aufnahme-Vault nicht aktiv. Beim ersten Öffnen fragt Obsidian, ob\n' +
      'es dem Vault-Autor vertraut — und die Zustimmung trägt KEINE Klasse, während\n' +
      '`mod-cancel` die Ablehnung ist. Im Zweifel von Hand bestätigen; ohne sie bleibt der\n' +
      'eingeschränkte Modus, und jedes Bild zeigte eine Oberfläche ohne Paperize.',
    );
  }
  if (lage.sprache !== 'en') {
    throw new Error(
      `Die Oberfläche steht auf "${lage.sprache}", die Bilder müssen englisch sein:\n` +
      '`README.md` ist die kanonische Fassung, und `README.de.md` bettet dieselben Bilder\n' +
      'ein. Sprache app-weit stellen (localStorage["language"] = "en" UND "language": "en"\n' +
      'in der obsidian.json des Profils), dann neu starten.',
    );
  }
  await setWindowSize(cdp, FENSTER_BREITE, FENSTER_HOEHE);

  let einstellungen: Awaited<ReturnType<typeof oeffnePluginEinstellungen>> | null = null;
  const geplant = SHOTS.filter((s) => !nur || s.name === nur || s.name === `${nur}.png`);
  if (!geplant.length) throw new Error(`Kein Motiv namens "${nur}". --list zeigt den Vertrag.`);

  const fehlend: string[] = [];
  try {
    for (const shot of geplant) {
      console.log(`  ${shot.name} …`);
      let ziel = cdp;
      if (shot.imSettingsFenster) {
        if (!einstellungen) {
          // Auslieferungszustand HERSTELLEN, bevor der Tab gezeichnet wird: ein Bild, das einen vom Treiber gesetzten
          // Wert zeigt, behauptet etwas Falsches über das Plugin.
          await grundzustand(cdp);
          einstellungen = await oeffnePluginEinstellungen(cdp, PLUGIN_ID);
          console.log(`      · Einstellungen ${einstellungen.eigenesFenster ? 'als eigenes Fenster' : 'als Modal im Hauptfenster'}`);
        }
        ziel = einstellungen.sicht;
      } else if (einstellungen) {
        // Zurück ins Hauptfenster, sonst misst der nächste Shot im falschen Dokument.
        await einstellungen.schliessen();
        einstellungen = null;
      }

      const box = await shot.run(ziel);
      if (!box) {
        console.log('      ✗ Zustand kam nicht zustande — kein Bild geschrieben');
        fehlend.push(shot.name);
        continue;
      }
      const png = 'png' in box ? box.png : await capture(ziel, box, 2);
      const hinweis = await writeShot(ziel, shot.name, png, {
        outDir,
        captureWidth: CAPTURE_WIDTH,
        thumbWidth: THUMB_WIDTH,
        thumb: shot.klasse === 'detail',
      });
      console.log(`      ✓ ${hinweis}`);
    }
  } finally {
    try { await einstellungen?.schliessen(); } catch { /* Fenster evtl. schon zu */ }
    try { await schliesseEinstellungen(cdp); } catch { /* Fenster evtl. schon zu */ }
    cdp.close();
  }

  if (fehlend.length) {
    console.log(
      `\n${fehlend.length} Motiv(e) ohne Bild: ${fehlend.join(', ')}\n` +
      'Fehlschlag ist kein Abbruch — aber ein fehlendes Bild gehört MIT BEGRÜNDUNG in\n' +
      'docs/images/README.md, nicht stillschweigend gestrichen. Und die erste Frage ist\n' +
      'nicht „welcher Ausschnitt stimmt nicht", sondern ob der Prüfling gerade antwortet.',
    );
    exit(1);
  }
  console.log('\nJedes Bild jetzt SELBST ansehen: Zuschnitt, Lesbarkeit, nichts Privates,');
  console.log('und ob es den Auslieferungszustand zeigt statt eines vom Treiber gesetzten Werts.');
}

main().catch((err: Error) => {
  console.error(`\nABBRUCH: ${err.message}`);
  exit(2);
});
