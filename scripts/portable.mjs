/** Builds a folder that runs without installing anything: Node, the server and the page. Usage: npm run build && node scripts/portable.mjs [folder] */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  out = path.resolve(process.argv[2] ?? path.join(root, 'dist', 'mandat')),
  from = (f) => path.join(root, f),
  to = (f) => path.join(out, f);
if (fs.existsSync(out)) {
  console.error(`${out} existe déjà : choisissez un autre dossier, celui-ci peut contenir un monde.`);
  process.exit(1);
}
fs.mkdirSync(to('scripts'), { recursive: true });
fs.cpSync(from('packages/server/dist'), to('server'), { recursive: true });
fs.cpSync(from('packages/client/dist'), to('web'), { recursive: true });
for (const f of ['scripts/start.mjs', 'scripts/speech.mjs']) fs.copyFileSync(from(f), to(f));
fs.copyFileSync(process.execPath, to(path.basename(process.execPath)));
fs.writeFileSync(to('package.json'), '{ "type": "module" }\n');
if (process.platform === 'win32') {
  fs.copyFileSync(from('mandat.bat'), to('mandat.bat'));
  fs.writeFileSync(
    to('LISEZMOI.txt'),
    'Double-cliquez sur mandat.bat, puis jouez dans le navigateur.\r\nLe monde est dans le dossier « data » : gardez-le en changeant de version.\r\n',
  );
}
console.log(`Dossier prêt : ${out}`);
