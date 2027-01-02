import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { adminServer, run } from './admin.ts';
import { CONFIG } from './config.ts';
import { Game, log } from './game.ts';
import { LIMITS } from './sim/city.ts';
import * as store from './store.ts';
import { visitor, webServer } from './web.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.resolve(CONFIG.web || path.join(here, '../../client/dist'));
LIMITS.maxAgents = CONFIG.maxAgents;
const game = new Game();
/** Settled once the time spent stopped has been lived: only then do players come in. */
let ready = false,
  open: () => void = () => {};
const opened = new Promise<void>((r) => {
  open = r;
});

const server = webServer({
  web: WEB,
  tickets: game.tickets,
  health: () => ({
    ok: true,
    ready,
    done: game.done,
    jour: game.world?.day ?? 0,
    citizens: game.world?.agents.size ?? 0,
  }),
  // The page is built for the size of the map: it waits for the world rather than guess.
  card: async () => {
    if (!game.world) await opened;
    return { side: game.world.side, name: game.world.title, year: game.world.cal.year, pop: game.world.agents.size };
  },
  world: () => store.pack(game.world),
  replace: (b) => game.replace(b),
});
const wss = new WebSocketServer({
  server,
  path: '/ws',
  maxPayload: 16384,
  perMessageDeflate: { threshold: 1024, zlibDeflateOptions: { level: 3 } },
});
wss.on('connection', (ws, req) => {
  if (wss.clients.size > 200) {
    ws.close(1013);
    return;
  }
  const ip = visitor(req, CONFIG.proxies);
  if (ready) return game.connect(ws, ip);
  // The door is open while the town catches up: whoever knocks is heard as soon as it is done.
  ws.pause();
  opened.then(() => {
    game.connect(ws, ip);
    ws.resume();
  });
});

let stopping = false;
const stop = () => {
  if (stopping) return;
  stopping = true;
  log('Arrêt demandé');
  game
    .stop()
    .catch((e) => {
      log('ÉCHEC DE LA SAUVEGARDE FINALE', e);
      process.exitCode = 1;
    })
    .finally(() => setTimeout(() => process.exit(), 150));
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
// Window closed: Windows leaves about ten seconds, enough to save.
process.on('SIGHUP', stop);
server.on('error', (e: NodeJS.ErrnoException) => {
  log(e.code === 'EADDRINUSE' ? `Le port ${CONFIG.port} est déjà pris. Choisissez-en un autre avec PORT.` : e.message);
  process.exit(1);
});

game.fatal = (e) => {
  if (stopping) return;
  stopping = true;
  log('ARRÊT : la simulation ne se remet pas de cette erreur. La dernière bonne sauvegarde est intacte.', e);
  // Another start is worth trying: Docker does it alone, mandat.bat on this code.
  setTimeout(() => process.exit(75), 150);
};
await new Promise<void>((r) => server.listen(CONFIG.port, CONFIG.host, r));
adminServer(game, stop, opened);
await game.init();
ready = true;
open();
game.console = (line) => run(game, line, stop);
log(`MANDAT est ouvert sur http://localhost:${CONFIG.port}`);
if (process.stdin.isTTY)
  readline
    .createInterface({ input: process.stdin })
    .on('line', (l) => run(game, l, stop).then(console.log, (e) => console.log((e as Error).message)));
