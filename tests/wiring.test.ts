// Verdrahtungstest: Paperize ist ein Plugin ohne eigenen Code. main.ts ruft die vendorte App; styles.css ist die Kopie der Kit-Konstante.
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

const mount = vi.hoisted(() => vi.fn(async () => {}));
vi.mock('../src/vendor/kit-app/paperize', async (orig) => ({ ...(await orig<typeof import('../src/vendor/kit-app/paperize')>()), mountPaperize: mount }));

import PaperizePlugin from '../src/obsidian/main';
// Aus `css`, nicht aus dem App-Einstieg: der reicht die Konstante nicht weiter, sonst stünde das CSS zusätzlich in main.js.
import { PAPERIZE_CSS } from '../src/vendor/kit-app/paperize/css';

describe('main.ts', () => {
  it('ruft mountPaperize mit dem Plugin und sonst nichts', async () => {
    const p = new (PaperizePlugin as unknown as new () => { onload(): Promise<void> })();
    await p.onload();
    expect(mount).toHaveBeenCalledTimes(1);
    expect(mount).toHaveBeenCalledWith(p);
  });
});

describe('styles.css', () => {
  it('trägt PAPERIZE_CSS des Kits wortgleich (das Kit injiziert kein CSS)', () => {
    expect(readFileSync('styles.css', 'utf8')).toContain(PAPERIZE_CSS);
  });
  it('hat keinen Selektor „webview“ und keine Farb-Literale', () => {
    const css = readFileSync('styles.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(css).not.toMatch(/webview/);
    expect(css).not.toMatch(/#[0-9a-f]{3,6}\b/i);
  });
});
