// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { withTimeout } from '../../src/core/image-source';
import { imageSourceKind, imageMime } from '../../src/vendor/kit/image-source';

describe('imageSourceKind — Weiche fuer decodeImage', () => {
  it('erkennt entfernte Quellen (http/https, gross/klein)', () => {
    expect(imageSourceKind('https://example.com/a.png')).toBe('remote');
    expect(imageSourceKind('http://example.com/a.png')).toBe('remote');
    expect(imageSourceKind('HTTPS://example.com/a.png')).toBe('remote');
  });
  it('app:, data:, blob: bleiben lokal ladbar', () => {
    expect(imageSourceKind('app://abc/x.png')).toBe('direct');
    expect(imageSourceKind('data:image/png;base64,AAAA')).toBe('direct');
    expect(imageSourceKind('blob:app://x')).toBe('direct');
  });
  it('alles andere ist ein Vault-Pfad', () => {
    expect(imageSourceKind('assets/probe.png')).toBe('vault');
    expect(imageSourceKind('./probe.png')).toBe('vault');
    expect(imageSourceKind('Anh%C3%A4nge/x%20y.png')).toBe('vault');
  });
});

describe('imageMime (Kit) — Header, Bytes, Endung', () => {
  it('Header zuerst, Bytes danach, WebP und SVG inklusive', () => {
    expect(imageMime('image/svg+xml; charset=utf-8', new Uint8Array([0]), 'x')).toBe('image/svg+xml');
    expect(imageMime('', new Uint8Array([0x89, 0x50, 0x4e, 0x47]), 'x')).toBe('image/png');
    expect(imageMime('application/octet-stream', new Uint8Array([0xff, 0xd8, 0xff]), 'x')).toBe('image/jpeg');
    expect(imageMime('', new Uint8Array([0x47, 0x49, 0x46, 0x38]), 'x')).toBe('image/gif');
    expect(imageMime('', new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>'), 'x')).toBe('image/svg+xml');
  });
  it('ein Header ohne Bild (Fehlerseite) zaehlt nicht, die Endung kommt nach den Bytes', () => {
    expect(imageMime('text/html', new Uint8Array([0x89, 0x50, 0x4e, 0x47]), 'a.jpg')).toBe('image/png');
    expect(imageMime('', new Uint8Array([1, 2, 3]), 'a.png?x=1#y')).toBe('image/png');
    expect(imageMime('', new Uint8Array([1, 2, 3]), 'a')).toBe('application/octet-stream');
  });
});

describe('withTimeout', () => {
  it('liefert das Ergebnis, wenn es rechtzeitig kommt', async () => {
    expect(await withTimeout(Promise.resolve(7), 50)).toBe(7);
  });
  it('liefert null, wenn es haengt', async () => {
    expect(await withTimeout(new Promise<number>(() => {}), 20)).toBeNull();
  });
  it('reicht Fehler weiter', async () => {
    await expect(withTimeout(Promise.reject(new Error('x')), 50)).rejects.toThrow('x');
  });
});
