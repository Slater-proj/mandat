/**
 * Starts MANDAT without Docker, on Windows, macOS or Linux: installs, builds when the code changed, opens the browser.
 * Usage: node scripts/start.mjs [--no-browser] [--ia] [--sans-ia] [--check]
 *   --ia: downloads a small language model if there is none (needs Ollama); --sans-ia: built-in answers only
 *   --check: start, verify, save and leave; used by the CI
 */
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { speech } from './speech.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  has = (f) => fs.existsSync(path.join(root, f)),
  // The portable folder holds the built game only; the repository holds its sources.
  portable = !has('packages'),
  entry = path.join(root, portable ? 'server/index.js' : 'packages/server/dist/index.js'),
  port = Number(process.env.PORT || 8080),
  url = `http://localhost:${port}`,
  check = process.argv.includes('--check'),
  browser = !check && !process.argv.includes('--no-browser'),
  french = /^fr/i.test(
    process.env.MANDAT_LANG || process.env.LC_ALL || process.env.LANG || Intl.DateTimeFormat().resolvedOptions().locale,
  ),
  /** What the window says, in the language of the computer. */
  t = (fr, en) => (french ? fr : en);

/** Does it answer? With `ready`, has it also lived through the time it spent stopped? */
const alive = (ready = false) =>
  fetch(`${url}/healthz`, { signal: AbortSignal.timeout(1500) })
    .then((r) => r.json())
    .then((j) => j.ok === true && (!ready || j.ready !== false))
    .catch(() => false);
const npm = (...args) =>
  execFileSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', args, {
    cwd: root,
    stdio: 'inherit',
    // npm is a batch file on Windows: only a shell can run it.
    shell: process.platform === 'win32',
  });
/** Runs a step only if the files it depends on have changed since last time. */
function step(name, files, done, work) {
  const h = createHash('sha256');
  for (const f of files) h.update(f).update(fs.readFileSync(path.join(root, f)));
  const mark = path.join(root, 'node_modules', `.mandat-${name}`),
    sum = h.digest('hex');
  if (done() && fs.existsSync(mark) && fs.readFileSync(mark, 'utf8') === sum) return;
  work();
  fs.writeFileSync(mark, sum);
}
const under = (dir) =>
  fs
    .readdirSync(path.join(root, dir), { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => path.relative(root, path.join(e.parentPath, e.name)))
    .sort();
function open(where) {
  const [cmd, ...args] =
    process.platform === 'win32'
      ? ['cmd', '/c', 'start', '', where]
      : [process.platform === 'darwin' ? 'open' : 'xdg-open', where];
  spawn(cmd, args, { stdio: 'ignore', detached: true })
    .on('error', () => {})
    .unref();
}

if (Number(process.versions.node.split('.')[0]) < 22) {
  console.error(
    t(
      `MANDAT demande Node.js 22 ou plus récent. Version présente : ${process.version}`,
      `MANDAT needs Node.js 22 or newer. Installed version: ${process.version}`,
    ),
  );
  process.exit(1);
}
if (await alive()) {
  console.log(t(`MANDAT tourne déjà sur ${url}`, `MANDAT is already running on ${url}`));
  if (browser) open(url);
  process.exit(check ? 1 : 0);
}
if (!portable) {
  step(
    'install',
    ['package-lock.json'],
    () => has('node_modules/ws'),
    () => {
      console.log(
        t('Installation, une minute environ la première fois...', 'Installing, about a minute the first time...'),
      );
      npm('ci', '--no-audit', '--no-fund');
    },
  );
  step(
    'build',
    [
      'package-lock.json',
      'packages/client/index.html',
      ...['client', 'server', 'shared'].flatMap((p) => under(`packages/${p}/src`)),
    ],
    () => has('packages/server/dist/index.js') && has('packages/client/dist/index.html'),
    () => {
      console.log(t('Construction du jeu...', 'Building the game...'));
      npm('run', 'build');
    },
  );
}
process.env.DATA_DIR ||= path.join(root, 'data');
if (portable) process.env.WEB_DIR ||= path.join(root, 'web');
const said = (...l) => l.some((a) => process.argv.includes(a));
if (!check && !said('--sans-ia', '--no-ai')) await speech({ env: process.env, want: said('--ia', '--ai'), t });
// The server lives in this very process: Ctrl+C or closing the window reaches it directly, and it saves.
await import(pathToFileURL(entry).href);
for (let i = 0; i < 100 && !(await alive(true)); i++) await new Promise((r) => setTimeout(r, 200));

const near = Object.values(os.networkInterfaces())
  .flat()
  .filter((a) => a && a.family === 'IPv4' && !a.internal)
  .map((a) => `http://${a.address}:${port}`);
console.log(t(`\n  Sur cet ordinateur : ${url}`, `\n  On this computer: ${url}`));
if (near.length)
  console.log(
    t(
      `  Téléphone ou autre joueur du même réseau : ${near.join('  ou  ')}`,
      `  Phone or another player on the same network: ${near.join('  or  ')}`,
    ),
  );
console.log(t(`  Monde sauvegardé dans : ${process.env.DATA_DIR}`, `  World saved in: ${process.env.DATA_DIR}`));
console.log(
  t(
    '  Tapez « help » pour les commandes. Pour arrêter : « stop », ou fermez la fenêtre.\n',
    '  Type “help” for the commands. To stop: “stop”, or close the window.\n',
  ),
);
if (browser) open(url);
if (check) {
  const page = await fetch(url).then((r) => r.text());
  if (!page.includes('<script')) throw new Error('La page du jeu ne répond pas');
  const cli = path.join(path.dirname(entry), 'cli.js');
  const say = (...a) =>
    new Promise((ok, ko) => {
      let out = '';
      const p = spawn(process.execPath, [cli, ...a], { stdio: ['ignore', 'pipe', 'inherit'] });
      p.stdout.on('data', (d) => {
        out += d;
      });
      p.on('close', (c) => (c === 0 ? ok(out) : ko(new Error(`Console muette (${c}) : ${out}`))));
    });
  console.log(await say('status'));
  await say('stop');
}
