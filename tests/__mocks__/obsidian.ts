// Minimal stub so Vite/Vitest can resolve the 'obsidian' specifier at test
// runtime (the real 'obsidian' npm package ships only type declarations —
// its package.json has "main": "" — so plain node resolution fails).
// Individual test files still override behavior with vi.mock('obsidian', ...)
// where they need specific class shapes; this file is the resolution target
// for that alias and a safe fallback otherwise.
export class App {}
export class Plugin {}
export class PluginSettingTab {
  app: App;
  containerEl: any;
  constructor(app: App, _plugin: unknown) {
    this.app = app;
  }
  display(): void {}
  hide(): void {}
}
export class Setting {
  constructor(_containerEl: any) {}
}
export const Platform = { isDesktopApp: true };

// Namen, die die vendorte App beim Import verlangt (der Verdrahtungstest lädt sie, ruft aber nichts davon).
export class Modal {}
export class Notice {}
export class Component {}
export class AbstractInputSuggest {}
export const MarkdownRenderer = {};
export const setIcon = (): void => {};
export const requestUrl = (): void => {};
export const normalizePath = (p: string): string => p;
export const getLanguage = (): string => 'en';
