/**
 * Die Prüfungen von `listing.ts`, ohne Obsidian: was das exportierte PDF tragen muss und wie groß seine Schrift im README-Clip steht.
 */

/** Titel (Dateiname der Notiz) und ein Satz aus `docs/images/fixture/listing/Trail Notes.md`. */
export const TITEL = 'Trail Notes';
export const SATZ = 'Three short walks.';

/** `theme`: Desktop-Druck (Chromium). `plain`: Vektor-Engine wie auf iPhone und iPad. */
export type Weg = 'theme' | 'plain';

export interface PdfSchrift { name: string; eingebettet: boolean }

/** Ausgabe von `pdffonts`: zwei Kopfzeilen, dann je Schrift `name typ kodierung emb sub uni objekt id`; der Typ kann Leerzeichen tragen, deshalb von rechts gelesen. */
export function leseSchriften(ausgabe: string): PdfSchrift[] {
  return ausgabe.split('\n').slice(2).map((z) => z.trim().split(/\s+/)).filter((t) => t.length >= 7)
    .map((t) => ({ name: t[0] ?? '', eingebettet: t[t.length - 5] === 'yes' }));
}

/** Befunde zu einem PDF, leer = in Ordnung. Die Schriften trennen die beiden Wege: Chromium bettet ein, die Vektor-Engine nennt nur Helvetica. */
export function pdfBefunde(weg: Weg, text: string, schriften: PdfSchrift[]): string[] {
  const flach = text.replace(/\s+/g, ' ');
  const befunde: string[] = [];
  for (const teil of [TITEL, SATZ]) if (!flach.includes(teil)) befunde.push(`Text ohne "${teil}"`);
  if (schriften.length === 0) befunde.push('pdffonts nennt keine Schrift');
  if (weg === 'theme') {
    for (const s of schriften) if (!s.eingebettet) befunde.push(`Schrift ${s.name} ist nicht eingebettet (nicht der Desktop-Druck)`);
    for (const teil of ['Start', 'Hut', 'Lake']) if (!flach.includes(teil)) befunde.push(`Diagramm ohne Beschriftung "${teil}"`);
    for (const teil of ['flowchart', '[Formula', '\\cdot']) if (flach.includes(teil)) befunde.push(`Quelltext "${teil}" steht im Desktop-PDF`);
  } else {
    for (const s of schriften) if (s.eingebettet || !s.name.startsWith('Helvetica')) befunde.push(`Schrift ${s.name} gehört nicht zur Vektor-Engine`);
  }
  return befunde;
}

/** Größtes Fenster des Clips auf der Leinwand und kleinste Schrift der Hauptstelle (clipwerk, `docs/reference/plugin-stuecke.md`). */
export const CLIP_FENSTER = { breite: 1728, hoehe: 688 } as const;
export const CLIP_MINDEST_PX = 26;

/** Schriftgröße im fertigen Clip: das Fenster der Aufnahme wird bei gleichem Seitenverhältnis in das Clip-Fenster eingepasst. */
export function clipPx(schriftCssPx: number, breiteCss: number, hoeheCss: number): number {
  return schriftCssPx * Math.min(CLIP_FENSTER.breite / breiteCss, CLIP_FENSTER.hoehe / hoeheCss);
}

export interface Stufe { breite: number; hoehe: number; eigenesCss: string; zoomIn: boolean }

/** Schrift im Export über die Einstellung „Custom CSS“; „Print size“ wirkt nur auf die Vektor-Engine. */
export const GROESSERE_SCHRIFT = '.markdown-preview-view { font-size: 19px !important; --font-text-size: 19px; }';

const FENSTER: readonly (readonly [number, number])[] = [[1000, 400], [880, 352], [760, 304]];

/** Reihenfolge der Versuche, bis die PDF-Schrift im Clip reicht: erst schmalere Fenster, dann größere Schrift im Export, zuletzt der sichtbare Schritt „Zoom in“. */
export const STUFEN: readonly Stufe[] = [
  ...FENSTER.map(([breite, hoehe]) => ({ breite, hoehe, eigenesCss: '', zoomIn: false })),
  ...FENSTER.map(([breite, hoehe]) => ({ breite, hoehe, eigenesCss: GROESSERE_SCHRIFT, zoomIn: false })),
  ...FENSTER.map(([breite, hoehe]) => ({ breite, hoehe, eigenesCss: '', zoomIn: true })),
];
