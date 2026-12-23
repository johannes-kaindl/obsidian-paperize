import { describe, expect, it } from 'vitest';
import { clipPx, kompaktesDiagramm, leseSchriften, pdfBefunde, STUFEN } from './listing-pruefung';

const KOPF = 'name type encoding emb sub uni object ID\n---- ---- -------- --- --- --- ---------\n';
const DRUCK = `${KOPF}AAAAAA+.SFNS-Regular  CID TrueType  Identity-H  yes yes yes  7  0\n`;
const VEKTOR = `${KOPF}Helvetica  Type 1  WinAnsi  no  no  no  5  0\n`;
const TEXT_DRUCK = 'Trail Notes\nThree   short walks.\nStart Hut Lake';
const TEXT_VEKTOR = 'Trail Notes\nThree short walks.\n[Formula: d = v \\cdot t]\nflowchart TD';

describe('PDF-Prüfung der Store-Aufnahmen', () => {
  it('liest die Spalte emb von rechts, auch bei Typen mit Leerzeichen', () => {
    expect(leseSchriften(DRUCK)).toEqual([{ name: 'AAAAAA+.SFNS-Regular', eingebettet: true }]);
    expect(leseSchriften(VEKTOR)).toEqual([{ name: 'Helvetica', eingebettet: false }]);
  });

  it('nimmt jeden Weg nur mit seinem PDF an', () => {
    expect(pdfBefunde('theme', TEXT_DRUCK, leseSchriften(DRUCK))).toEqual([]);
    expect(pdfBefunde('plain', TEXT_VEKTOR, leseSchriften(VEKTOR))).toEqual([]);
    expect(pdfBefunde('theme', TEXT_VEKTOR, leseSchriften(VEKTOR)).length).toBeGreaterThan(0);
    expect(pdfBefunde('plain', TEXT_DRUCK, leseSchriften(DRUCK)).length).toBeGreaterThan(0);
  });

  it('erlaubt der Vektor-Engine ihre Standardschriften, auch Courier für Code', () => {
    const mitCode = `${VEKTOR}Courier-Bold  Type 1  WinAnsi  no  no  no  6  0\n`;
    expect(pdfBefunde('plain', TEXT_VEKTOR, leseSchriften(mitCode))).toEqual([]);
  });

  it('meldet fehlenden Titel, Satz und fehlende Schrift', () => {
    expect(pdfBefunde('plain', '', [])).toEqual(['Text ohne "Trail Notes"', 'Text ohne "Three short walks."', 'pdffonts nennt keine Schrift']);
  });
});

describe('Schrift im Clip', () => {
  it('rechnet mit der engeren Seite des Clip-Fensters', () => {
    expect(clipPx(10, 864, 200)).toBeCloseTo(20);
    expect(clipPx(10, 400, 344)).toBeCloseTo(20);
  });

  it('zoomt erst, wenn kein Fenster ohne Zoom reicht', () => {
    const ersterZoom = STUFEN.findIndex((s) => s.zoomIn);
    expect(STUFEN.slice(0, ersterZoom).map((s) => s.breite)).toEqual([1000, 880, 760]);
    expect(STUFEN.slice(ersterZoom).every((s) => s.zoomIn)).toBe(true);
  });
});

describe('Diagramm für die Kachel', () => {
  it('ersetzt nur den Mermaid-Block durch zwei Knoten mit engem Abstand', () => {
    const notiz = 'Davor\n\n```mermaid\nflowchart TD\n  Start --> Hut --> Lake\n```\n\nDanach\n';
    expect(kompaktesDiagramm(notiz)).toBe('Davor\n\n```mermaid\n%%{init: {"flowchart": {"rankSpacing": 25}}}%%\nflowchart TD\n  Start --> Hut\n```\n\nDanach\n');
  });

  it('wirft, wenn die Notiz keinen Mermaid-Block hat', () => {
    expect(() => kompaktesDiagramm('ohne')).toThrow('Mermaid');
  });
});
