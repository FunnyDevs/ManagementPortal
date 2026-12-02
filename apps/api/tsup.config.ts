import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/server.ts', 'src/db/migrate.ts'],
  format: ['esm'],
  target: 'node20',
  platform: 'node',
  outDir: 'dist',
  clean: true,
  sourcemap: true,
  // Il pacchetto shared è sorgente TypeScript: va incluso nel bundle.
  noExternal: ['@sater/shared'],
});
