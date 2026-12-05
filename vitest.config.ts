import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: { environment: 'node', include: ['tests/**/*.test.ts', 'scripts/**/*.test.ts'] },
  resolve: {
    alias: {
      // Das echte `obsidian`-Paket hat keinen JS-Einstieg; Tests lösen es auf den Mock des Kits auf (die vendorte App erbt von dessen Klassen).
      obsidian: path.resolve(__dirname, './tests/vendor/kit/obsidian-mock.ts'),
    },
  },
});
