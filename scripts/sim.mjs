// Runs the headless simulation compiled, as the server is: twice as fast as through a loader, and a tick costs what it
// really costs. Same arguments as the tool itself: see packages/server/src/tools/headless.ts.
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const dir = mkdtempSync(join(import.meta.dirname, '..', 'node_modules', '.sim-')),
  outfile = join(dir, 'sim.mjs');
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
await build({
  entryPoints: [join(import.meta.dirname, '..', 'packages/server/src/tools/headless.ts')],
  bundle: true,
  platform: 'node',
  format: 'esm',
  logLevel: 'warning',
  outfile,
});
await import(pathToFileURL(outfile).href);
