/** Command-line client: node dist/cli.js status */
import http from 'node:http';
import { adminPath } from './config.ts';

const req = http.request({ socketPath: adminPath(), method: 'POST', path: '/' }, (r) => {
  r.pipe(process.stdout);
  r.on('end', () => {
    process.exitCode = r.statusCode === 200 ? 0 : 1;
  });
});
req.on('error', (e) => {
  console.error(`Serveur injoignable (${e.message}). Est-il démarré ?`);
  process.exitCode = 1;
});
req.end(process.argv.slice(2).join(' ') || 'help');
