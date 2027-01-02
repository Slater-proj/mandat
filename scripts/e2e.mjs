/** Full journey in a real browser. Usage: npm run build, then npm run e2e -- [bureau|mobile|dieu|civique|histoire|economie|mains|solide] [--beau] (--beau: shadows on, slower, for screenshots). */
import { execFileSync, execSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { steady } from './steady.mjs';

/** Opens a screen the way a player does: its section, then its tab. */
const HOME = {
  Mairie: ['Bureau', 'Objectifs', 'Savoirs'],
  Ville: ['Ville', 'Habitants', 'Nature', 'Transports'],
  Pouvoir: ['Politique', 'Lois', 'Ombre'],
  Économie: ['Économie', 'Budget'],
  Région: ['Région', 'Défense', 'Monde'],
  'Ma vie': ['Ma vie', 'Journal', 'Réglages'],
};
async function screen(page, name, act = 'click') {
  const home = Object.keys(HOME).find((k) => HOME[k].includes(name)),
    door = page.locator(`.nav button:has-text("${home}")`),
    tab = page.locator(`.siblings button:has-text("${name}")`);
  if ((await door.getAttribute('aria-pressed')) !== 'true') await door[act]();
  await tab[act]();
}

const req = createRequire(import.meta.url);
let pw;
try {
  pw = req('playwright');
} catch {
  try {
    pw = req(path.join(execSync('npm root -g', { encoding: 'utf8' }).trim(), 'playwright'));
  } catch {
    console.error('Playwright manque : npm i -D playwright && npx playwright install chromium');
    process.exit(1);
  }
}
const { chromium, devices } = pw;

const what =
  ['bureau', 'mobile', 'dieu', 'civique', 'histoire', 'economie', 'mains', 'solide'].find((x) =>
    process.argv.includes(x),
  ) ?? 'tout';
const port = 18080 + Math.floor(Math.random() * 900),
  data = fs.mkdtempSync(path.join(os.tmpdir(), 'mandat-')),
  out = 'screenshots';
fs.mkdirSync(out, { recursive: true });
const env = {
  ...process.env,
  PORT: String(port),
  DATA_DIR: data,
  SEED: '42',
  // The debate must fit in the last days of a campaign, even where every click takes seconds.
  FIXED_DAY: what === 'civique' ? '600' : '60',
  FIXED_IDLE_DAY: '7200',
};
// Public life needs a grown city in the middle of a campaign: it is prepared beforehand.
if (['civique', 'histoire', 'economie', 'mains', 'solide'].includes(what))
  console.log(
    execFileSync(
      process.execPath,
      [
        '--import',
        'tsx',
        'packages/server/src/tools/scene.ts',
        data,
        ...(what === 'economie' ? ['--sky'] : what === 'histoire' ? ['--calm'] : []),
      ],
      {
        encoding: 'utf8',
        timeout: 90000,
      },
    ).trim(),
  );
const srv = spawn('node', ['packages/server/dist/index.js'], { env, stdio: ['ignore', 'pipe', 'inherit'] });
let logs = '';
srv.stdout.on('data', (d) => {
  logs += d;
});
const cli = (...a) =>
  execFileSync('node', ['packages/server/dist/cli.js', ...a], { env, encoding: 'utf8', timeout: 90000 });
/**
 * One patience for every wait, in milliseconds. Drawing without a graphics card is several times slower on a shared machine:
 * these limits only stop a hang, they do not measure speed.
 */
const PATIENCE = 120000;
const until = async (f, what, ms = PATIENCE) => {
  const t = Date.now();
  for (;;) {
    const v = await f();
    if (v) return v;
    if (Date.now() - t > ms) throw new Error(`Délai dépassé : ${what}\n${logs}`);
    await new Promise((r) => setTimeout(r, 100));
  }
};
const ok = (c, m) => {
  if (!c) throw new Error(`Échec : ${m}`);
  console.log('  ok', m);
};
let browser;
try {
  await until(() => logs.includes('ouvert'), 'démarrage');
  browser = await chromium.launch({
    // CHANNEL=chrome drives the browser already installed instead of the one Playwright downloads.
    channel: process.env.CHANNEL || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  /** An error with the places it went through: a message alone says nothing of a bundle. */
  const whence = (e) =>
    [
      e.message,
      ...(e.stack ?? '')
        .split('\n')
        .slice(1, 6)
        .map((l) => l.trim()),
    ].join(' ');
  const errors = [],
    // Without a graphics card, a busy machine may need a long while for the next frame.
    shot = (p, n) => p.screenshot({ path: `${out}/${n}.png`, timeout: PATIENCE });
  /**
   * How long a picture takes, by the clock and once the graphics have really finished. When it is slow, what each part of
   * the scenery costs: the only way to know on a machine one cannot sit at.
   */
  const pace = (p) =>
    p.evaluate(async () => {
      const { view, S } = window.mandat,
        { r, scene } = view,
        gl = r.getContext(),
        px = new Uint8Array(4),
        time = () => {
          const t = performance.now();
          r.render(scene, view.lens);
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
          return Math.round(performance.now() - t);
        };
      time();
      const whole = time(),
        out = [
          `${whole} ms`,
          `${(r.info.render.triangles / 1e6).toFixed(1)} M triangles`,
          `${r.info.render.calls} appels`,
          `${r.domElement.width}x${r.domElement.height}`,
          `${Math.floor(S.sky?.[0] ?? 0)} h`,
        ];
      if (whole > 1500) {
        const without = (name, l) => {
          const was = l.map((o) => o.visible);
          for (const o of l) o.visible = false;
          out.push(`sans ${name} ${time()}`);
          l.forEach((o, i) => {
            o.visible = was[i];
          });
        };
        without('arbres', view.trees);
        without('herbes', view.herbs);
        without('sol', view.tiles ?? []);
        without(
          'batiments',
          [...(view.groups?.values() ?? [])].map((g) => g.mesh),
        );
        const lights = [];
        scene.traverse((o) => o.isLight && !o.isAmbientLight && !o.isDirectionalLight && lights.push(o));
        without(`${lights.length} lampes`, lights);
        view.sun.castShadow = false;
        out.push(`sans ombres ${time()}`);
        view.sun.castShadow = true;
      }
      return out.join(', ');
    });
  /**
   * Software rendering is slow: half resolution is enough to check a journey. The game sets its own resolution from the
   * density of the screen, again and again: that is what has to be halved.
   */
  const half = () => Object.defineProperty(window, 'devicePixelRatio', { get: () => 0.5 });
  const visit = async (o) => {
    const c = await browser.newContext({ locale: 'fr-FR', ...o });
    c.setDefaultTimeout(PATIENCE);
    if (!process.argv.includes('--beau')) {
      await c.addInitScript(() => localStorage.setItem('mandat.opts', '{"shadows":false,"look":0}'));
      await c.addInitScript(half);
    }
    const p = await c.newPage();
    p.on('pageerror', (e) => errors.push(whence(e)));
    p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    // A municipal decision can pop up at any time: postpone it, as a busy player would.
    const later = p.locator('.modal footer .link', { hasText: 'Plus tard' });
    await p.addLocatorHandler(later, () => postpone(p), { noWaitAfter: true });
    await p.goto(`http://localhost:${port}`);
    // The map size is asked before the game itself is loaded (see boot.ts).
    await p.waitForFunction(() => window.mandat);
    await p.evaluate(steady);
    return p;
  };
  /**
   * Clicks "later" at once. Playwright's own click waits for a still element: when another decision takes its place
   * meanwhile, it would call this very handler again and wait for itself forever.
   */
  const postpone = (p) =>
    p.evaluate(() => {
      const l = [...document.querySelectorAll('.modal footer .link')];
      l.find((b) => b.textContent.includes('Plus tard'))?.click();
    });
  const enter = async (p, name = 'Camille', role = 'Maire') => {
    await p.fill('input[autocomplete=username]', name);
    await p.fill('input[type=password]', 'secret');
    if (await p.locator('.modes').count()) await p.click(`.modes button:has-text("${role}")`);
    if (await p.locator('input[placeholder]').count()) await p.fill('input[placeholder]', 'Belle-Rive');
    await p.click('form .btn');
    await p.waitForSelector('.top');
  };
  const runs = (k) => what === 'tout' || what === k;
  if (runs('bureau')) {
    const pc = await visit({ viewport: { width: 1180, height: 700 } });
    await pc.waitForTimeout(500);
    await shot(pc, '01-accueil');
    // The game speaks the language of the browser, from its very first screen.
    const en = await visit({ viewport: { width: 900, height: 700 }, locale: 'en-GB' });
    ok(
      await en.locator('.modes button:has-text("Mayor")').count(),
      'un navigateur anglais trouve un accueil en anglais',
    );
    await en.context().close();
    await enter(pc);
    ok(await pc.locator('.steps').count(), 'les premiers pas sont affichés');
    await pc.waitForTimeout(1500);
    await shot(pc, '02-fondation');
    // Found a city like a player: everything goes through network commands validated by the server.
    await pc.evaluate(() => {
      const { S, cmd } = window.mandat,
        c = S.cities[S.me.city],
        x = c.x,
        y = c.y,
        left = Math.min(x, 159 - x) === x ? 0 : 159;
      cmd({ k: 'road', level: 2, x0: x, y0: y, x1: left, y1: y });
      for (const d of [6, 9]) cmd({ k: 'road', level: 1, x0: x - 8, y0: y + d, x1: x + 9, y1: y + d });
      for (const a of [-8, 0, 9]) cmd({ k: 'road', level: 1, x0: x + a, y0: y, x1: x + a, y1: y + 9 });
      cmd({ k: 'road', level: 1, x0: x - 8, y0: y, x1: x + 9, y1: y });
      cmd({ k: 'build', type: 'wind', x: x + 10, y: y + 1 });
      cmd({ k: 'build', type: 'wind', x: x + 10, y: y + 3 });
      cmd({ k: 'build', type: 'water', x: x + 10, y: y + 5 });
      cmd({ k: 'zone', zone: 1, x0: x - 7, y0: y + 7, x1: x + 8, y1: y + 8 });
      cmd({ k: 'zone', zone: 2, x0: x + 4, y0: y + 1, x1: x + 8, y1: y + 1 });
      cmd({ k: 'zone', zone: 3, x0: x - 7, y0: y + 1, x1: x - 3, y1: y + 1 });
    });
    await until(
      () =>
        pc.evaluate(
          () =>
            window.mandat.S.buildings.size &&
            [...window.mandat.S.buildings.values()].filter((b) => b.city === window.mandat.S.me.city).length >= 4,
        ),
      'bâtiments posés',
    );
    ok(true, 'routes, énergie et eau construites');
    cli('skip', '6');
    await until(
      () =>
        pc.evaluate(() => {
          const { S } = window.mandat;
          return S.cities[S.me.city].pop > 5;
        }),
      'premiers habitants',
    );
    ok(true, 'des familles s’installent');
    await pc.evaluate(() => (window.mandat.view.zoom = 20));
    await pc.waitForTimeout(2500);
    await shot(pc, '03-premiers-habitants');
    await screen(pc, 'Habitants');
    await pc.waitForSelector('.people button');
    await pc.click('.people button >> nth=0');
    await pc.waitForSelector('blockquote');
    await pc.waitForTimeout(500);
    await shot(pc, '04-habitant');
    ok(true, 'fiche d’un habitant');
    await pc.click('.sheet .x');
    await pc.click('.cats button:has-text("Services")');
    await pc.waitForTimeout(400);
    await shot(pc, '05-construire');
    await pc.context().close();
    await until(() => logs.includes('prend le relais'), 'passation');
    ok(true, 'le bras droit prend le relais');
    console.log(cli('skip', '70').trim());
    // Two elections went by, and how they ended depends on chance: the rest of this visit needs the town hall.
    console.log(cli('nommer', '0', 'Camille').trim());
    console.log(cli('status').trim());
    const back = await visit({ viewport: { width: 1180, height: 700 } });
    await enter(back);
    await back.waitForSelector('.modal.wide');
    await back.waitForTimeout(1500);
    await shot(back, '06-absence');
    ok(true, 'le bilan d’absence s’affiche');
    await back.click('.modal footer .btn:last-child');
    await back.waitForTimeout(500);
    await back.evaluate(() => {
      const { S, view } = window.mandat,
        c = [...S.cities].sort((a, b) => b.pop - a.pop)[0];
      view.look(c.x + 2, c.y + 2, 24);
      S.opts.dayNight = false;
    });
    await back.waitForTimeout(3000);
    await shot(back, '07-grande-ville');
    await back.evaluate(() => {
      window.mandat.view.zoom = 9;
    });
    await back.waitForTimeout(1500);
    await shot(back, '08-rue');
    await back.evaluate(() => {
      window.mandat.view.zoom = 120;
    });
    await back.waitForTimeout(1500);
    await shot(back, '09-region');
    // Everything from here on happens in the panels. Without a graphics card, drawing a large town behind them again and
    // again made this journey last from eight to twenty minutes: the last picture of the map stays there.
    await back.evaluate(() => {
      window.mandat.view.r.render = () => {};
    });
    for (const [n, f] of [
      ['Politique', '10-politique'],
      ['Région', '11-region'],
      ['Ville', '12-ville'],
      ['Ombre', '13-ombre'],
      ['Lois', '14-lois'],
      ['Défense', '15-defense'],
      ['Journal', '16-journal'],
      ['Bureau', '25-bureau'],
      ['Économie', '26-economie'],
      ['Monde', '27-monde'],
      ['Nature', '30-environnement'],
      ['Transports', '31-transports'],
    ]) {
      // Panels are what this part checks. A machine without a graphics card needs minutes to draw a big town behind them.
      await back.evaluate(() => window.mandat.view.look(6, 6, 8));
      await screen(back, n);
      await back.waitForTimeout(500);
      await shot(back, f);
    }
    await back.click('.sheet .x');
    await screen(back, 'Lois');
    await back.click('.tabs button:has-text("Urbanisme")');
    await back.waitForTimeout(300);
    await shot(back, '17-urbanisme');
    await back.click('.sheet .card:has-text("Bois")');
    await until(
      () =>
        back.evaluate(() => {
          const { S } = window.mandat;
          return S.cities[S.me.city].plu.style === 3;
        }),
      'règlement',
    );
    ok(true, 'le règlement d’urbanisme s’applique');
    await screen(back, 'Habitants');
    await back.click('.people button >> nth=0');
    await back.click('.sheet .chips button:has-text("maire")');
    await back.waitForSelector('.chat li:not(.me):not(.wait)');
    await back.waitForTimeout(400);
    await shot(back, '18-conversation');
    ok(true, 'un habitant répond');
    // Impeached: life as a former mayor, then fast-forward to the campaign.
    cli('destituer', '0');
    await back.click('.sheet .x');
    await back.waitForSelector('.ousted');
    await back.click('.ousted .link');
    await back.waitForTimeout(400);
    await shot(back, '19-ancien-maire');
    await screen(back, 'Ma vie');
    await back.click('.sheet .card:has-text("Journaliste")');
    await back.waitForTimeout(900);
    await shot(back, '28-ma-vie');
    ok(await back.locator('.sheet h3:has-text("Journaliste")').count(), 'une nouvelle vie commence : journaliste');
    // Furnish the home: buy a chair, put it on a free tile.
    await back.click('.sheet button:has-text("Meubler")');
    const items = () => back.evaluate(() => window.mandat.S.me.house.items.length),
      before = await items();
    await back.click('.sheet .chips button:has-text("Manger")');
    await back.click('.sheet .shop button:has-text("Chaise")');
    // No forced click: a tile the player cannot reach must fail here.
    await back.locator('.room.placing polygon[aria-label="Case 1, 4"]').click();
    await until(async () => (await items()) > before, 'meuble livré');
    ok(true, 'la maison se meuble');
    await screen(back, 'Politique');
    // How many days have gone by depends on the machine: every neighbour may be voting at once. A day later, one has voted.
    const calm = () =>
      back.evaluate(() => {
        const { S, view } = window.mandat;
        // A campaign opens ten days before the vote: two days of margin, or it opens under the click on a slow machine.
        const c = S.cities
          .filter((q) => q.id && q.founded && !q.election.campaign && q.election.day * 144 - S.tick > 12 * 144)
          .sort((a, b) => a.election.day - b.election.day)[0];
        if (!c) return '';
        S.viewCity = c.id;
        view.look(c.x, c.y, 30);
        return c.name;
      });
    let town = await calm();
    for (let i = 0; !town && i < 15; i++) {
      const t = await back.evaluate(() => window.mandat.S.tick);
      cli('skip', '1');
      // The whole map is sent again, and goes back to the player's own town: choose only once it is there.
      await back.waitForFunction((t) => window.mandat.S.tick > t + 100, t);
      town = await calm();
    }
    ok(town, 'une ville voisine n’est pas en campagne');
    // The sheet still shows the town seen before until it is drawn again: its button would send time to the wrong place.
    await back.waitForFunction((n) => document.querySelector('.top')?.textContent.includes(n), town);
    const d0 = await back.evaluate(() => window.mandat.S.tick);
    // Clicked at once: the sheet is drawn again too often for a slow machine to see the button stand still.
    await until(
      () =>
        back.evaluate(() => {
          const b = [...document.querySelectorAll('.sheet button')].find((q) =>
            q.textContent.includes('Avancer jusqu’à la campagne'),
          );
          b?.click();
          return !!b;
        }),
      'bouton pour avancer',
    );
    // A campaign about to open leaves no time to see the clock run: its result is then on the screen at once.
    await back.waitForSelector('.lapse, .modal.wide');
    await back.waitForTimeout(2500);
    await shot(back, '23-accelere');
    await back.waitForSelector('.modal.wide');
    await shot(back, '24-campagne');
    // Any other news of those days opens the same kind of window: what counts is the campaign itself, once time has run.
    await until(
      () =>
        back.evaluate(
          ([n, t]) => {
            const { S } = window.mandat;
            return S.tick > t && S.cities.find((c) => c.name === n).election.campaign;
          },
          [town, d0],
        ),
      `campagne de ${town}`,
    );
    ok(true, `accéléré jusqu’à la campagne de ${town}`);
    await back.context().close();
  }
  if (what === 'civique') {
    const p = await visit({ viewport: { width: 1180, height: 700 } });
    await p.fill('input[autocomplete=username]', 'Camille');
    await p.fill('input[type=password]', 'secret');
    await p.click('form .btn');
    await p.waitForSelector('.top');
    await p.evaluate(() => {
      window.mandat.S.report = null;
    });
    await screen(p, 'Lois');
    await p.click('.tabs button:has-text("Conseil")');
    await p.waitForTimeout(300);
    await shot(p, '32-conseil');
    ok(await p.locator('.sheet svg circle').count(), 'le conseil municipal siège');
    await screen(p, 'Politique');
    await p.waitForSelector('.rumour');
    await shot(p, '33-rumeurs');
    ok(true, 'les rumeurs arrivent à la mairie');
    await p.click('.sheet button:has-text("Débat")');
    for (const [i, said] of [
      'Je construirai un hôpital et je recruterai des médecins',
      'Nous ouvrirons des écoles et des crèches',
      'Je vous ai compris',
    ].entries()) {
      await p.fill('.debate textarea', said);
      await p.waitForFunction(() => !!window.mandat.S.grasp.text);
      await p.click('.debate button[type=submit]');
      await p.waitForSelector('.debate .you');
      if (!i) await shot(p, '34-debat');
      await p.locator('.debate .btn').last().click();
    }
    await p.waitForSelector('.debate', { state: 'detached' });
    ok(true, 'le débat se joue en trois réponses libres');
    await screen(p, 'Journal');
    await p.waitForSelector('.paper');
    await p.waitForTimeout(300);
    await shot(p, '35-gazette');
    ok(true, 'la gazette est imprimée');
    await p.context().close();
  }
  if (what === 'economie') {
    const p = await visit({ viewport: { width: 1180, height: 700 } });
    await p.fill('input[autocomplete=username]', 'Camille');
    await p.fill('input[type=password]', 'secret');
    await p.click('form .btn');
    await p.waitForSelector('.top');
    const mine = (f) => p.evaluate(`(${f})(window.mandat.S.cities[window.mandat.S.me.city])`);
    // The report, a scene or a crisis may be open: the alert comes back once they are read.
    await p.evaluate(() => {
      window.mandat.S.report = null;
    });
    await p.click('.alarm button:has-text("€")');
    await until(() => mine((c) => c.measures.length > 0), 'mesure ordonnée');
    await shot(p, '42-ouragan');
    ok(true, 'le maire prépare la ville à l’ouragan');
    await screen(p, 'Économie');
    await p.click('.tabs button:has-text("Marché")');
    const gold = await mine((c) => c.stock.gold);
    await p.click('.wares .link:text-is("Or")');
    await p.click('.ware button:has-text("Acheter")');
    await until(async () => (await mine((c) => c.stock.gold)) > gold, 'or acheté');
    await shot(p, '43-marche');
    ok(true, 'l’or acheté sur le marché arrive en réserve');
    await p.click('.tabs button:has-text("Gisements")');
    await until(async () => (await p.locator('.veins li').count()) > 5, 'gisements listés');
    ok(true, 'les gisements connus sont listés');
    await p.click('.sheet button:has-text("Voir sur la carte")');
    await p.waitForTimeout(400);
    await shot(p, '44-gisements');
    await p.click('.tabs button:has-text("Contrats")');
    await p.waitForTimeout(300);
    await shot(p, '45-contrats');
    ok(await p.locator('.contract').count(), 'les puissances étrangères ont leur page');
    await p.context().close();
  }
  if (what === 'mains') {
    // Realistic scenery on a processor alone: a small picture, and patience for the captures.
    const p = await visit({ viewport: { width: 720, height: 440 } });
    await p.fill('input[autocomplete=username]', 'Camille');
    await p.fill('input[type=password]', 'secret');
    await p.click('form .btn');
    await p.waitForSelector('.top');
    // No graphics card here: the lightest scenery, chosen in advance, avoids the warning.
    await p.evaluate(() => {
      const { S, view } = window.mandat;
      S.report = null;
      S.opts.deep = 1;
      view.relieve = () => {};
    });
    const pilot = (f) => p.evaluate(`(${f})(window.mandat.view.pilot, window.mandat)`),
      plain = await p.evaluate(() => window.mandat.view.r.toneMapping);
    // Some live too far from any street to take their car: the next one will do.
    await until(
      () =>
        p.evaluate(() => {
          const { S, view } = window.mandat;
          for (let i = 0; i < S.crowd.length; i += 3)
            if (
              S.crowd[i + 2] < 32 &&
              S.buildings.get(S.crowd[i + 1])?.city === S.me.city &&
              !view.pilot.embody({ id: S.crowd[i], name: 'Habitant', age: 30, sex: 1, at: S.crowd[i + 1] })
            )
              return true;
          return false;
        }),
      'le maire prend la main sur un habitant',
    );
    await until(() => pilot('(q) => q.bodies'), 'corps et mouvements chargés');
    await until(() => pilot("(q) => q.eye === 'seat' && q.dressed"), 'le joueur a un corps, vu de l’intérieur');
    console.log('  allure, au volant :', await pace(p));
    await shot(p, '46-au-volant');
    const from = await pilot('(q) => [q.car.x, q.car.z]');
    await p.keyboard.down('w');
    await until(
      () => pilot(`(q) => Math.hypot(q.car.x - ${from[0]}, q.car.z - ${from[1]}) > 0.05`),
      'la voiture avance',
    );
    await p.keyboard.up('w');
    ok(true, 'il conduit, mains sur le volant');
    await p.keyboard.down('Space');
    await until(() => pilot('(q) => Math.abs(q.car.v) < 0.05'), 'la voiture s’arrête');
    await p.keyboard.up('Space');
    await p.keyboard.press('f');
    await until(() => pilot('(q) => q.strolls && q.dressed'), 'il marche, vu par ses propres yeux');
    const face = await pilot('(q) => q.walker.a');
    await p.mouse.move(430, 220);
    await p.mouse.down();
    await p.mouse.up();
    await until(() => p.evaluate(() => !!document.pointerLockElement), 'le jeu prend la souris');
    // Without a screen, a locked mouse reports positions instead of movements: the hand is played here.
    await p.evaluate(() => {
      for (let i = 0; i < 6; i++) dispatchEvent(new MouseEvent('mousemove', { movementX: 40, movementY: 4 }));
    });
    // A click with the mouse already taken must not raise an error either.
    await p.mouse.down();
    await p.mouse.up();
    await until(
      () => pilot(`(q) => Math.abs(q.walker.a - ${face}) > 0.05`),
      'la souris tourne la tête et le corps suit',
    );
    console.log('  allure, à pied :', await pace(p));
    await shot(p, '47-a-pied');
    ok(true, 'à pied, le regard suit la souris');
    await p.evaluate(() => document.exitPointerLock());
    await p.click('button:has-text("Rendre la main")');
    await until(() => pilot('(q) => !q.on'), 'retour à la carte');
    ok(
      await p.evaluate((was) => {
        const { view } = window.mandat;
        let left = 0;
        view.scene.traverse((o) => {
          if (o.material?.userData?.flat) left++;
        });
        return !left && view.r.toneMapping === was;
      }, plain),
      'la carte retrouve ses matières et sa lumière',
    );
    // The building site: the arm digs, the earth is in the bucket, then on the ground again.
    const why = await p.evaluate(() => {
      const { S, view } = window.mandat;
      let best = [0, 0, -1];
      for (let y = 8; y < 150; y += 2)
        for (let x = 8; x < 150; x += 2) {
          let n = 0;
          for (let b = -5; b < 5; b++)
            for (let a = -5; a < 5; a++) {
              const i = (y + b) * 160 + x + a;
              if (S.owner[i] === S.me.city + 1 && !S.at[i] && !S.road[i] && !S.rail[i] && !S.wall[i] && S.h[i] > 3) n++;
            }
          if (n > best[2]) best = [x, y, n];
        }
      view.look(best[0], best[1], 14);
      return view.pilot.dig('shovel');
    });
    ok(!why, `le chantier ouvre ${why}`);
    // Levers are held until something is true, whatever the pace of the picture. The seat is the real one: same keys as a player.
    const work = (keys, most, until = 'false') =>
      p.evaluate(
        ([keys, most, until]) => {
          const q = window.mandat.view.pilot,
            y = q.yard,
            done = new Function('a', `return ${until}`);
          for (const k of keys) y.codes.add(k);
          for (let i = 0; i < most && !done(y.me.d.arm); i++) q.update(1 / 60, performance.now() / 1000 + i / 60);
          for (const k of keys) y.codes.delete(k);
        },
        [keys, most, until],
      );
    const mass = () =>
        pilot(
          '(q) => q.soil.mass() + q.yard.fleet.reduce((s, f) => s + ((f.d.arm?.load ?? 0) + (f.d.front?.load ?? 0)) / 1000, 0)',
        ),
      load = () => pilot('(q) => q.yard.me.d.arm.load'),
      before = await mass();
    await work([], 60);
    await work(['ArrowUp'], 400, 'a.under > 0.25');
    await work(['KeyS', 'ArrowLeft'], 300, 'a.load > a.cap * 0.3');
    ok((await load()) > 0.05, 'la pelleteuse remplit son godet');
    await shot(p, '48-pelleteuse');
    await work(['ArrowDown', 'ArrowLeft'], 200, 'a.under < -1');
    // Arm out and bucket open: a little clay may stick to the teeth, as it does.
    const full = await load();
    await work(['ArrowRight', 'KeyW'], 600, 'a.load < 0.005');
    const stuck = await load();
    ok(stuck < full * 0.15, `puis elle le vide (${full.toFixed(3)} puis ${stuck.toFixed(3)} m³)`);
    const lost = Math.abs((await mass()) - before);
    ok(lost < 2e-3, `sans perdre de terre (${lost.toFixed(5)})`);
    await p.click('button:has-text("Tout abandonner")');
    await until(() => pilot('(q) => !q.on'), 'le chantier ferme');
    await p.context().close();
  }
  if (what === 'histoire') {
    const p = await browser.newPage({ locale: 'fr-FR', viewport: { width: 1180, height: 700 } });
    p.on('pageerror', (e) => errors.push(whence(e)));
    p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    if (!process.argv.includes('--beau')) await p.addInitScript(half);
    await p.addInitScript(
      (o) => localStorage.setItem('mandat.opts', o),
      process.argv.includes('--beau') ? '{"dayNight":false}' : '{"shadows":false,"look":0,"dayNight":false}',
    );
    await p.goto(`http://localhost:${port}`);
    // The map size is asked before the game itself is loaded (see boot.ts).
    await p.waitForFunction(() => window.mandat);
    ok(await p.locator('.game .on:has-text("Campagne")').count(), 'l’accueil propose la campagne');
    await p.click('.game button:has-text("Défi")');
    await shot(p, '36-choix-partie');
    await p.fill('input[autocomplete=username]', 'Camille');
    await p.fill('input[type=password]', 'secret');
    await p.click('form .btn');
    await p.waitForSelector('.top');
    await p.evaluate(() => {
      window.mandat.S.report = null;
    });
    const later = p.locator('.modal:not(.scene) footer .link', { hasText: 'Plus tard' });
    await p.addLocatorHandler(later, () => postpone(p), { noWaitAfter: true });
    const quest = () => p.evaluate(() => window.mandat.S.me.quest),
      // Without a graphics card, drawing a large town behind a panel leaves no time for the panel itself.
      draw = (on) =>
        p.evaluate((on) => {
          const r = window.mandat.view.r;
          r.real ??= r.render;
          r.render = on ? r.real : () => {};
        }, on || process.argv.includes('--beau'));
    await draw(false);
    await screen(p, 'Objectifs');
    await p.waitForSelector('.feats .done');
    await shot(p, '37-objectifs');
    await p.click('.quests li:has-text("cendres") .btn');
    await p.waitForSelector('.scene .choices button');
    ok(true, 'la campagne s’ouvre sur une scène');
    await p.click('.sheet .x', { force: true }).catch(() => {});
    await p.click('.scene .link');
    await p.waitForSelector('.crisis-pill.story');
    ok(true, 'une scène peut attendre');
    await p.click('.crisis-pill.story');
    await p.click('.scene .choices button >> nth=0');
    await until(async () => (await quest()).marks.length === 1, 'réponse enregistrée');
    cli('skip', '4');
    await until(async () => (await quest()).step === 1, 'chapitre suivant');
    await draw(true);
    await p.evaluate(() => {
      window.mandat.S.report = null;
      window.mandat.view.look(136, 110, 13);
    });
    await p.waitForSelector('.scene .face');
    await p.waitForTimeout(1800);
    await shot(p, '38-histoire');
    ok(true, 'le deuxième chapitre met en scène un vrai habitant');
    await p.click('.scene .choices button >> nth=1');
    if (await p.locator('.sheet .x').count()) await p.click('.sheet .x');
    await p.waitForSelector('.quest .aims li');
    await p.waitForTimeout(900);
    await shot(p, '39-suivi');
    await p.click('.cats button:has-text("Monuments")');
    await p.waitForTimeout(400);
    await shot(p, '40-monuments');
    ok((await p.locator('.shelf button').count()) >= 8, 'huit monuments à bâtir');
    await p.click('.cats button:has-text("Merveilles")');
    await p.waitForTimeout(400);
    ok((await p.locator('.shelf button').count()) >= 30, 'plus de trente merveilles à bâtir');
    const there = () =>
      p.evaluate(() => {
        const { S, view } = window.mandat,
          b = [...S.buildings.values()].find((q) => q.type === 'flatiron');
        return !!b && Math.hypot(view.target.x - b.x - b.n / 2, view.target.z - b.y - b.n / 2) < 3;
      });
    ok(!(await there()), 'la merveille du voisin est loin');
    await p.click('.shelf button:has-text("Flatiron")');
    await until(there, 'un clic emmène voir celle d’un voisin');
    await p.waitForTimeout(1500);
    await shot(p, '40-merveille');
    await p.setViewportSize({ width: 390, height: 780 });
    await screen(p, 'Objectifs').catch(() => {});
    await p.waitForTimeout(700);
    await shot(p, '41-objectifs-telephone');
    await p.close();
  }
  if (runs('dieu')) {
    // Another player, another life: the god mode builds without money and calls the rain.
    cli('option', 'god', '2');
    const god = await visit({ viewport: { width: 1180, height: 700 } });
    await enter(god, 'Olympe', 'Mode dieu');
    await god.waitForSelector('.cats button:has-text("Pouvoirs")');
    await god.click('.cats button:has-text("Pouvoirs")');
    await god.click('.tools button:has-text("Orage")');
    await god.waitForTimeout(300);
    await shot(god, '29-mode-dieu');
    await god.mouse.click(590, 330);
    await until(() => god.evaluate(() => window.mandat.S.weather.kind === 'storm'), 'orage');
    ok(true, 'le mode dieu commande au ciel');
    // Lay a stretch of railway with the mouse, the way a player does.
    const rails = () => god.evaluate(() => window.mandat.S.rail.reduce((n, v) => n + (v ? 1 : 0), 0)),
      laid = await rails();
    await god.click('.cats button:has-text("Voies")');
    await god.click('.tools button:has-text("Voie double")');
    await god.mouse.move(780, 330);
    await god.mouse.down();
    await god.mouse.move(900, 390, { steps: 8 });
    await god.mouse.up();
    await until(async () => (await rails()) > laid, 'rails posés');
    ok(true, 'la voie ferrée se pose à la souris');
    // A fire set in a dry wood grows on its own.
    cli('weather', 'heatwave', '200');
    cli('event', '1', 'foret');
    await until(() => god.evaluate(() => window.mandat.S.wild.heat.length > 0), 'feu de forêt');
    ok(true, 'le feu prend et la météo change sur commande');
    await god.context().close();
  }
  if (what === 'solide') {
    // The laws of physics: over the busiest places of a grown town, nobody stands in a wall, a car or a bicycle.
    const p = await visit({ viewport: { width: 960, height: 600 } });
    await enter(p);
    await postpone(p);
    const places = await p.evaluate(() => {
      const { S } = window.mandat,
        full = new Map(),
        add = (id) => {
          const b = S.buildings.get(id);
          if (!b) return;
          const k = `${b.x >> 3},${b.y >> 3}`;
          full.set(k, (full.get(k) ?? 0) + 1);
        };
      for (const [, at] of S.rest) add(at);
      for (let i = 0; i < S.crowd.length; i += 3) add(S.crowd[i + 1]);
      return [...full]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([k]) => k.split(',').map((v) => v * 8 + 4));
    });
    ok(places.length > 2, `${places.length} endroits animés à contrôler`);
    let bodies = 0,
      hulls = 0;
    const lasting = [],
      drills = new Set();
    for (const [i, at] of places.entries()) {
      await p.evaluate(([x, z]) => window.mandat.view.look(x, z, 7), at);
      await p.waitForTimeout(5000);
      // Every way in and out of every parking place, tried on paper: a living town only shows a few of them.
      for (const c of await p.evaluate(() => window.mandat.view.drill(10))) drills.add(`${c.a} : ${c.b}`);
      const seen = new Map();
      for (let n = 0; n < 5; n++) {
        const q = await p.evaluate(() => {
          const { view, S } = window.mandat,
            // Where a trip starts and ends, and the building there: a wrong way out is told by its yard.
            whither = (k) => {
              const j = k[0] === 't' && S.trips.get(+k.slice(1)),
                at = (id) => {
                  const b = S.buildings.get(id);
                  return b ? `${b.type}${b.id} n${b.n} st${b.st ?? 0}${b.site ? ' site' : ''} ${b.x},${b.y}` : '-';
                };
              return j ? `m${j.m} ${at(j.f)} > ${at(j.t)} L${(j.L ?? 0).toFixed(1)}` : '';
            };
          return {
            clashes: view.audit(9).map((c) => {
              const id = +(c.a.match(/^person (-?\d+)$/)?.[1] ?? NaN),
                j = S.trips.get(id),
                n = S.crowd.findIndex((v, i) => i % 3 === 0 && v === id),
                b = n < 0 ? null : S.buildings.get(S.crowd[n + 1]);
              // What somebody was doing there tells which rule put them in the way.
              return {
                ...c,
                doing: j
                  ? `trip m${j.m} e${j.e?.toFixed?.(2)} age${j.age?.toFixed?.(1)} rest${j.rest}`
                  : b
                    ? `crowd ${b.type}${b.id} n${b.n} at ${b.x},${b.y} act ${S.crowd[n + 2]}`
                    : '-',
              };
            }),
            bodies: [...view.contact.here()].length,
            hulls: view.hard.reduce((s, m) => s + m.count, 0),
            // Who drives there, and what they wait for.
            cars: [...view.traffic.drives].flatMap(([k, s]) =>
              s.hull
                ? [
                    [
                      k,
                      ...[s.hull.x, s.hull.z, s.hull.a, s.e, s.v, s.wait, s.kerb, s.pull, s.over].map(
                        (v) => +v.toFixed(2),
                      ),
                      whither(k),
                      // Whom it squeezes past, whom it waits for, and whether it has the turn.
                      `${s.thru ? 'thru ' : ''}past ${[...(s.past ?? [])]} by ${s.by.map((o) => o.key)}`,
                    ],
                  ]
                : [],
            ),
          };
        });
        bodies += q.bodies;
        hulls += q.hulls;
        for (const c of q.clashes) {
          // Getting off one's own motorbike, or on it, one stands against it for a moment.
          const who = c.a.match(/^person (\d+)$/)?.[1];
          if (who && q.cars.some((o) => o[0] === `t${who}` && Math.hypot(o[1] - c.x, o[2] - c.z) < 0.12)) continue;
          const k = `${c.a.replace(/ \d+$/, '')} dans ${c.b} vers ${c.x.toFixed(1)},${c.z.toFixed(1)}`;
          seen.set(k, (seen.get(k) ?? 0) + 1);
          if (seen.get(k) === 2)
            console.log(
              `     ${JSON.stringify(c)}`,
              JSON.stringify(q.cars.filter((o) => Math.hypot(o[1] - c.x, o[2] - c.z) < 0.6)),
            );
        }
        await p.waitForTimeout(900);
      }
      // One picture is somebody stepping aside for a car that parks; two in the same spot is a body in the wrong place.
      for (const [k, n] of seen) if (n > 1) lasting.push(k);
      if (i < 2) await shot(p, `40-solide-${i + 1}`);
    }
    ok(!drills.size, `chaque place de stationnement s’atteint sans mur ${[...drills].slice(0, 5).join(' | ')}`);
    ok(bodies > 100 && hulls > 200, `${bodies} corps et ${hulls} obstacles observés`);
    // Two vehicles in traffic, motorbikes included, may brush for a moment when one of them gets out of a knot, on a
    // machine that draws two pictures a second: once at most in the whole town. Nothing
    // else may: neither somebody on foot, nor a wall, nor whatever is parked.
    const moving = (k) => /^(car|town|two):\S+ dans (car|town|two):/.test(k),
      rest = lasting.filter((k) => !moving(k)),
      // The same two, a hand's breadth further on, are still the same two.
      cars = [...new Set(lasting.filter(moving).map((k) => k.replace(/(\d+)\.\d/g, '$1')))];
    ok(!rest.length, `personne ne traverse ni mur, ni véhicule, ni objet ${rest.slice(0, 6).join(' | ')}`);
    ok(cars.length < 2, `${cars.length} voiture(s) qui se frôlent ${cars.join(' | ')}`);
    await p.context().close();
  }
  if (runs('mobile')) {
    const ph = await visit({ ...devices['iPhone 14'] });
    await enter(ph);
    await ph.waitForTimeout(1500);
    // A scene, and the report of a day that passed since the last visit: one hides the other.
    for (let k = 0; k < 4 && (await ph.locator('.modal').count()); k++) {
      await ph.evaluate(() => {
        const last = [...document.querySelectorAll('.modal footer :is(.link, .btn)')].pop();
        last?.click();
      });
      await ph.waitForTimeout(500);
    }
    await shot(ph, '20-mobile');
    await screen(ph, 'Ville', 'tap');
    await ph.waitForTimeout(500);
    await shot(ph, '21-mobile-panneau');
    ok(
      await ph.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'aucun débordement horizontal sur mobile',
    );
    await ph.tap('.sheet .x');
    // The layers are one tap away, and stay on once their panel is closed.
    await ph.tap('.nav button:has-text("Calques")');
    await ph.tap('.pop .chips button:has-text("Police")');
    await ph.tap('.pop .x');
    ok((await ph.locator('.lit').textContent()).includes('Police'), 'le calque reste allumé, panneau fermé');
    await shot(ph, '21-mobile-calque');
    await ph.tap('.lit .x');
    ok(
      await ph.evaluate(() =>
        [...document.querySelectorAll('.nav > button, .top button')].every((b) => {
          const r = b.getBoundingClientRect();
          return !r.width || (r.left >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5);
        }),
      ),
      'aucun bouton hors de l’écran du téléphone',
    );
    if (await ph.locator('.cats').count()) {
      await ph.tap('.hammer');
      await ph.tap('.cats button:has-text("Voies")');
      await ph.waitForTimeout(400);
    }
    await shot(ph, '22-mobile-outil');
    await ph.context().close();
  }
  ok(!errors.length, `aucune erreur dans la console ${errors.slice(0, 3).join(' | ')}`);
  const day = cli('status').match(/jour (\d+)/)[1];
  srv.kill('SIGTERM');
  await until(() => srv.exitCode !== null || srv.signalCode !== null, 'arrêt');
  // Windows has no polite signal: the process is simply gone, and nothing can be said of the save.
  ok(
    process.platform === 'win32' ||
      (fs.existsSync(path.join(data, 'world.json.gz')) && logs.includes('Monde sauvegardé')),
    `arrêt propre et sauvegarde (jour ${day})`,
  );
  console.log('Parcours complet réussi.');
} catch (e) {
  console.error(e);
  // Shown on the page of the run itself: reading the whole log asks for an account with rights on the repository.
  if (process.env.GITHUB_ACTIONS)
    console.log(
      `::error title=${what}::${`${e.message}`.slice(0, 1500).replace(/%/g, '%25').replace(/\r?\n/g, '%0A')}`,
    );
  // What the player was looking at: the log alone must be enough to understand a failure in CI.
  for (const c of browser?.contexts() ?? [])
    for (const p of c.pages()) {
      await p.screenshot({ path: `${out}/99-echec.png` }).catch(() => {});
      const seen = await p
        .evaluate(() => {
          const { me, tick } = window.mandat.S,
            text = (q) =>
              [...document.querySelectorAll(q)].map((n) => n.textContent.replace(/\s+/g, ' ').slice(0, 300));
          return { tick, me, modals: text('.modal'), sheet: text('.sheet'), toasts: text('.toast, .toasts') };
        })
        .catch((x) => x.message);
      console.error('Écran au moment de l’échec :', JSON.stringify(seen).slice(0, 4000));
    }
  process.exitCode = 1;
} finally {
  await browser?.close();
  if (srv.exitCode === null) srv.kill('SIGKILL');
  fs.rmSync(data, { recursive: true, force: true });
}
