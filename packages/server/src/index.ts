import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { adminServer, run } from './admin.ts';
import { CONFIG } from './config.ts';
import { Game, log } from './game.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.resolve(CONFIG.web || path.join(here, '../../client/dist'));
const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
};
const game = new Game();

const server = http.createServer((req, res) => {
  const url = (req.url ?? '/').split('?')[0];
  if (url === '/healthz') {
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ ok: true, jour: game.world?.day ?? 0, citizens: game.world?.agents.size ?? 0 }));
    return;
  }
  let file: string;
  try {
    file = path.join(WEB, path.normalize(decodeURIComponent(url)));
  } catch {
    res.statusCode = 400;
    res.end();
    return;
  }
  if (file !== WEB && !file.startsWith(WEB + path.sep)) {
    res.statusCode = 403;
    res.end();
    return;
  }
  if (!path.extname(file)) file = path.join(WEB, 'index.html');
  fs.readFile(file, (e, d) => {
    if (e) {
      res.statusCode = 404;
      res.end('Introuvable. En développement, ouvrez http://localhost:5173');
      return;
    }
    res.setHeader('content-type', MIME[path.extname(file)] ?? 'application/octet-stream');
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('cache-control', url.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache');
    res.end(d);
  });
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
  game.connect(ws, req.socket.remoteAddress ?? '?');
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
