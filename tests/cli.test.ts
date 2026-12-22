// Verdrahtung am Obsidian-CLI: das Plugin meldet seine Befehle ohne Mangel an, und Status wie Probelauf antworten im Vertrag, ohne zu schreiben. Das Verhalten der Aktion prüft das Kit (`tests/apps/paperize/cli.test.ts`);
// den Beweis am echten CLI fährt das Werkzeug aus obsidian-shell.
import { describe, expect, it, vi } from 'vitest';

vi.mock('obsidian', () => import('./vendor/kit/obsidian-mock'));

import { Plugin, TFile } from 'obsidian';
import PaperizePlugin from '../src/obsidian/main';
import { validateCliEnvelope, validateCliStatus } from '../src/vendor/kit/cli-contract';
import { makeFakeApp, runCli } from './vendor/kit/obsidian-mock';

async function load() {
  const app = makeFakeApp();
  const note = new (TFile as unknown as new (path: string) => TFile)('Loose.md');
  app.vault.getAbstractFileByPath = (p: string) => (p === note.path ? note : null);
  app.vault.read = async () => '# Loose\n\nText.\n';
  app.vault.adapter.exists = vi.fn(async () => false);
  const plugin = new (PaperizePlugin as unknown as new (app: unknown, manifest: unknown) => Plugin & { onload(): Promise<void> })(app, { id: 'paperize', name: 'Paperize', version: '0.0.0-test' });
  await plugin.onload();
  const cli = plugin as unknown as { cliHandlers: Record<string, unknown> };
  const run = async (command: string, params: Record<string, string> = {}) => {
    const env = JSON.parse(await runCli(plugin, command, { format: 'json', ...params }));
    expect(validateCliEnvelope(env)).toEqual([]);
    return env;
  };
  return { app, cli, run };
}

describe('Obsidian CLI', () => {
  it('meldet Status und Export an', async () => {
    const t = await load();
    expect(Object.keys(t.cli.cliHandlers)).toEqual(['paperize:status', 'paperize:export', 'paperize:check']);
    const status = await t.run('paperize:status');
    expect(validateCliStatus(status)).toEqual([]);
    expect(status.data.state.output_destination).toBe('beside-note');
  });

  it('der Probelauf nennt das Ziel und schreibt nicht', async () => {
    const t = await load();
    expect(await t.run('paperize:export', { path: 'Loose.md', 'dry-run': 'true' })).toMatchObject({ ok: true, effect: 'none', planned: { effect: 'created', paths: ['Loose.pdf'] } });
    expect(t.app.vault.adapter.writeBinary).not.toHaveBeenCalled();
  });

  it('lehnt einen unbekannten Parameter ab', async () => {
    const t = await load();
    expect(await t.run('paperize:export', { path: 'Loose.md', overwrite: 'true', yes: 'true' })).toMatchObject({ ok: false, error: { code: 'usage' } });
  });
});
