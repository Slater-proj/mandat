/** node tools/rigs/build.mjs [machine...] : draws the machines in Blender and packs them for the game. */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { squeeze } from './squeeze.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)),
  out = path.join(here, '../../packages/client/public/real/machines'),
  blender =
    process.env.BLENDER ??
    ['C:/Program Files/Blender Foundation/Blender 5.2/blender.exe', '/usr/bin/blender'].find(existsSync) ??
    'blender',
  all = 'shovel dozer wheeler loader truck tractor roller grader crane paver marker poler'.split(' '),
  want = process.argv.slice(2).length ? process.argv.slice(2) : all,
  tmp = mkdtempSync(path.join(tmpdir(), 'rigs-')),
  specs = path.join(tmp, 'specs.json'),
  run = (cmd, args) =>
    new Promise((ok, no) => {
      const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
      let log = '';
      for (const s of [p.stdout, p.stderr]) s.on('data', (d) => (log += d));
      p.on('close', (code) => (code || /Traceback/.test(log) ? no(new Error(log)) : ok(log)));
    });
mkdirSync(out, { recursive: true });
try {
  await run(process.execPath, [path.join(here, 'specs.mjs'), specs]);
  // Six at a time: each one keeps a core busy, and the graphics card for a moment.
  const queue = [...want];
  await Promise.all(
    [0, 1, 2, 3, 4, 5].map(async () => {
      for (let m = queue.shift(); m; m = queue.shift()) {
        const log = await run(blender, [
          '-b',
          '--factory-startup',
          '-P',
          path.join(here, 'build.py'),
          '--',
          specs,
          tmp,
          m,
        ]);
        writeFileSync(path.join(out, `${m}.bin`), squeeze(readFileSync(path.join(tmp, `${m}.bin`))));
        console.log(
          log
            .split('\n')
            .filter((l) => /triangles|processor/.test(l))
            .join('\n'),
        );
      }
    }),
  );
} finally {
  rmSync(tmp, { recursive: true });
}
