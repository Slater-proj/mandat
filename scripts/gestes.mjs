/** Real gestures: drag with the mouse, place with a finger, inspect with a click. Usage: npm run build, then npm run gestes. Starts its own server, unless URL points to a fresh one. */
import { execSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';

const req = createRequire(import.meta.url);
let pw;
try {
  pw = req('playwright');
} catch {
  pw = req(path.join(execSync('npm root -g', { encoding: 'utf8' }).trim(), 'playwright'));
}
/** Private server on a new world, removed at the end. */
const own = !process.env.URL,
  port = 19080 + Math.floor(Math.random() * 900),
  data = own ? fs.mkdtempSync(path.join(os.tmpdir(), 'mandat-')) : '';
if (own) {
  const srv = spawn('node', ['packages/server/dist/index.js'], {
    env: { ...process.env, PORT: String(port), DATA_DIR: data, SEED: '42' },
    stdio: 'ignore',
  });
  process.on('exit', () => {
    srv.kill('SIGKILL');
    fs.rmSync(data, { recursive: true, force: true });
  });
  for (let i = 0; i < 100; i++) {
    if (
      await fetch(`http://localhost:${port}/healthz`).then(
        (r) => r.ok,
        () => false,
      )
    )
      break;
    await new Promise((r) => setTimeout(r, 200));
  }
}
const b = await pw.chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  }),
  url = process.env.URL ?? `http://localhost:${port}`,
  name = `T${Date.now() % 1e8}`;
const ok = (c, m) => {
  console.log(c ? '  ok' : '  ÉCHEC', m);
  if (!c) process.exitCode = 1;
};
const open = async (o) => {
  const c = await b.newContext(o);
  await c.addInitScript(() => localStorage.setItem('mandat.opts', '{"shadows":false,"dayNight":false,"fine":false}'));
  const p = await c.newPage();
  await p.goto(url);
  await p.fill('input[autocomplete=username]', name);
  await p.fill('input[type=password]', 'secret');
  // Free play: the story would open its first scene over the map.
  await p.click('.game button:has-text("Partie libre")');
  await p.click('form .btn');
  await p.waitForSelector('.top');
  await p.waitForTimeout(1500);
  return p;
};
/** Screen position of a cell centre. */
const at = (p, dx, dy) =>
  p.evaluate(
    ([dx, dy]) => {
      const { S, view: v } = window.mandat,
        c = S.cities[S.me.city],
        q = v.target
          .clone()
          .set(c.x + dx + 0.5, v.yAt(c.x + dx + 0.5, c.y + dy + 0.5), c.y + dy + 0.5)
          .project(v.cam);
      return { x: ((q.x + 1) / 2) * innerWidth, y: ((1 - q.y) / 2) * innerHeight };
    },
    [dx, dy],
  );
const cell = (p, l, dx, dy) =>
  p.evaluate(
    ([l, dx, dy]) => {
      const { S } = window.mandat,
        c = S.cities[S.me.city];
      return S[l][(c.y + dy) * 160 + c.x + dx];
    },
    [l, dx, dy],
  );
const pc = await open({ viewport: { width: 1000, height: 640 } });
await pc.click('.cats button:has-text("Voies")');
await pc.click('.tools button:has-text("Rue")');
const drag = async (a, z) => {
  const s = await at(pc, ...a),
    e = await at(pc, ...z);
  await pc.mouse.move(s.x, s.y);
  await pc.mouse.down();
  await pc.mouse.move((s.x + e.x) / 2, (s.y + e.y) / 2);
  await pc.mouse.move(e.x, e.y);
  await pc.mouse.up();
  await pc.waitForTimeout(900);
};
await drag([4, 3], [8, 3]);
ok(
  (await cell(pc, 'road', 6, 3)) === 1 && (await cell(pc, 'road', 8, 3)) === 1,
  'rue tracée à la souris, au bon endroit',
);
await pc.click('.cats button:has-text("Zones")');
await pc.click('.tools button:has-text("Habitat")');
await drag([5, 4], [7, 5]);
ok(
  (await cell(pc, 'zone', 5, 4)) === 1 && (await cell(pc, 'zone', 7, 5)) === 1 && (await cell(pc, 'zone', 8, 5)) === 0,
  'zone rectangulaire exacte',
);
// Utilities: remove the cable under a street, see the ground turn transparent, take it back with Ctrl+Z.
await pc.click('.cats button:has-text("Réseaux")');
await pc.click('.tools button:has-text("Ligne électrique")');
await pc.click('.tuning button:has-text("Retirer")');
ok((await pc.evaluate(() => window.mandat.S.layerId)) === 'underground', 'l’outil réseau ouvre la vue du sous-sol');
await drag([6, 3], [6, 3]);
ok((await cell(pc, 'net', 6, 3)) === 6 && (await cell(pc, 'road', 6, 3)) === 1, 'câble retiré, rue intacte');
await pc.keyboard.press('Control+z');
await pc.waitForTimeout(700);
ok((await cell(pc, 'net', 6, 3)) === 7, 'Ctrl+Z remet le câble');
// Earthworks: the ground rises for as long as the button is held, and one undo takes the whole stroke back.
await pc.click('.cats button:has-text("Terrain")');
await pc.click('.tools button:has-text("Élever")');
ok((await pc.evaluate(() => window.mandat.S.layerId)) === '', 'la vue normale revient ensuite');
{
  const was = await cell(pc, 'h', -4, 5),
    q = await at(pc, -4, 5);
  await pc.mouse.move(q.x, q.y);
  await pc.mouse.down();
  await pc.waitForTimeout(900);
  await pc.mouse.up();
  await pc.waitForTimeout(700);
  const up = await cell(pc, 'h', -4, 5);
  ok(up >= was + 2, `le sol monte tant que le bouton est tenu (${was} puis ${up})`);
  await pc.click('.tuning button[aria-label="Annuler"]');
  await pc.waitForTimeout(700);
  ok((await cell(pc, 'h', -4, 5)) === was, 'un seul Annuler reprend tout le trait');
}
await pc.keyboard.press('Escape');
ok(await pc.evaluate(() => !window.mandat.S.tool), 'Échap quitte l’outil');
// A district: named in the panel, painted on the map, then ruled.
await pc.click('.nav button:has-text("Lois")');
await pc.click('.tabs button:has-text("Quartiers")');
await pc.fill('[aria-label="Nom du nouveau quartier"]', 'Les Quais');
await pc.click('.sheet button:has-text("Créer")');
await pc.click('.quarter button:has-text("Dessiner")');
await drag([4, 2], [8, 5]);
ok(
  (await cell(pc, 'quarter', 4, 2)) > 0 &&
    (await cell(pc, 'quarter', 8, 5)) > 0 &&
    (await cell(pc, 'quarter', 9, 5)) === 0,
  'quartier peint sur la carte',
);
await pc.click('.drawing button:has-text("Retirer")');
await drag([4, 2], [4, 5]);
ok(
  (await cell(pc, 'quarter', 4, 2)) === 0 && (await cell(pc, 'quarter', 5, 2)) > 0,
  'la gomme retire des cases du quartier',
);
await pc.click('.drawing button:has-text("Terminé")');
// A bus line: a click on the street for each stop. A brand new town has no depot yet, and is told so.
await pc.click('.cats button:has-text("Voies")');
await pc.click('.tools button:has-text("Ligne de bus")');
// The street must not lie under the toolbar.
await pc.evaluate(() => {
  const { S, view } = window.mandat,
    c = S.cities[S.me.city];
  view.look(c.x + 9, c.y + 7);
});
await pc.waitForTimeout(1500);
for (const x of [4, 6, 8]) {
  const q = await at(pc, x, 3);
  await pc.mouse.click(q.x, q.y);
  await pc.waitForTimeout(400);
}
ok((await pc.evaluate(() => window.mandat.S.route.stops.length)) === 3, 'trois arrêts posés au clic');
ok((await pc.textContent('.drawing')).includes('dépôt de bus'), 'le dépôt manquant est signalé');
ok(await pc.isDisabled('.drawing .btn:has-text("Ouvrir la ligne")'), 'la ligne ne s’ouvre pas sans dépôt');
await pc.keyboard.press('Escape');
const h = await at(pc, 1.5, 1.5);
await pc.mouse.click(h.x, h.y - 12);
await pc.waitForSelector('.sheet h2');
ok((await pc.textContent('.sheet h2')) === 'Mairie', 'clic sur un bâtiment');
await pc.click('.sheet .x');
const t0 = await pc.evaluate(() => window.mandat.view.target.x);
await pc.mouse.move(500, 300);
await pc.mouse.down();
await pc.mouse.move(420, 260, { steps: 3 });
await pc.mouse.up();
ok(await pc.evaluate((t) => window.mandat.view.target.x !== t, t0), 'glisser déplace la vue');
await pc.context().close();
const ph = await open({ ...pw.devices['Pixel 7'], deviceScaleFactor: 1 });
await ph.tap('.cats button:has-text("Loisirs")');
await ph.tap('.tools button:has-text("Parc")');
const q = await at(ph, 5, 2);
await ph.touchscreen.tap(q.x, q.y);
await ph.waitForTimeout(1200);
ok((await cell(ph, 'at', 5, 2)) > 0, 'parc posé au doigt');
await b.close();
// The private server is a child process: leaving stops it.
process.exit(process.exitCode ?? 0);
