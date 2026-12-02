// Paperize — Einstieg. Das Plugin trägt nur Manifest, diese Verdrahtung und `styles.css`; alles andere ist die App `paperize` im obsidian-kit (`src/apps/paperize`), hier vendort nach `src/vendor/kit-app/paperize/`.
import { Plugin } from 'obsidian';
import { mountPaperize } from '../vendor/kit-app/paperize';

export default class PaperizePlugin extends Plugin {
  async onload(): Promise<void> {
    await mountPaperize(this);
  }
}
