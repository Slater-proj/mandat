/**
 * Runs the tests. VSCode opens a folder as `d:\` where Node says `D:\`: Vitest would then be loaded twice, and no test
 * would run at all. Everything after the name goes to Vitest: `npm test -- war`.
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path
  .resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
  .replace(/^[a-z]:/, (d) => d.toUpperCase());
const r = spawnSync(
  process.execPath,
  [path.join(root, 'node_modules/vitest/vitest.mjs'), 'run', ...process.argv.slice(2)],
  {
    cwd: root,
    stdio: 'inherit',
  },
);
process.exitCode = r.status ?? 1;
