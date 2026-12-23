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

const server = webServer({
  web: WEB,
  tickets: game.tickets,
  health: () => ({ ok: true, jour: game.world?.day ?? 0, citizens: game.world?.agents.size ?? 0 }),
  card: () => ({
    side: game.world?.side ?? 160,
    name: game.world?.title ?? '',
    year: game.world?.cal.year ?? 0,
    pop: game.world?.agents.size ?? 0,
  }),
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
  game.connect(ws, visitor(req, CONFIG.proxies));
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

await game.init();
game.console = (line) => run(game, line, stop);
adminServer(game, stop);
server.listen(CONFIG.port, CONFIG.host, () => log(`MANDAT est ouvert sur http://localhost:${CONFIG.port}`));
if (process.stdin.isTTY)
  readline
    .createInterface({ input: process.stdin })
    .on('line', (l) => run(game, l, stop).then(console.log, (e) => console.log((e as Error).message)));
