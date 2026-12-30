/** Everything served over HTTP: the client, a health check, and the world as a file for its administrators. */
import { randomBytes } from 'node:crypto';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';

const zip = promisify(gzip);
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
const TEXT = new Set(['.html', '.js', '.css', '.svg', '.json', '.webmanifest']);
/** Nothing comes from elsewhere, nothing may frame the game, nothing is sent out. */
const SAFE = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'x-frame-options': 'SAMEORIGIN',
  'content-security-policy':
    "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' ws: wss:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'",
};
/** Largest world accepted from an administrator, compressed. */
const MOST = 64e6;

/** Passes that open one download or one upload, for one minute: no password ever travels in an address. */
export class Tickets {
  private l = new Map<string, number>();
  give(now = Date.now()): string {
    for (const [k, t] of this.l) if (t < now) this.l.delete(k);
    const k = randomBytes(24).toString('hex');
    this.l.set(k, now + 60000);
    return k;
  }
  take(k: string, now = Date.now()): boolean {
    const t = this.l.get(k);
    this.l.delete(k);
    return !!t && t >= now;
  }
}
/**
 * Address of the visitor. Behind a reverse proxy everybody seems to come from the proxy; the last address it added is
 * the only one that cannot be made up. `hops`: how many proxies are ours, 0 to ignore the header.
 */
export function visitor(req: http.IncomingMessage, hops: number): string {
  const l = String(req.headers['x-forwarded-for'] ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return (hops > 0 && l[l.length - hops]) || (req.socket.remoteAddress ?? '?');
}
interface Backend {
  web: string;
  tickets: Tickets;
  health: () => object;
  /** Size and name of the game that runs: the page needs them before it draws anything. */
  card: () => object;
  /** The world, compressed; and its replacement by a file, which answers with a sentence. */
  world: () => Promise<Buffer>;
  replace: (b: Buffer) => Promise<string>;
}
export function webServer(o: Backend): http.Server {
  const kept = new Map<string, { t: number; raw: Buffer; gz: Buffer | null }>();
  /** Files are read and compressed once, until they change. */
  const file = async (f: string) => {
    const t = (await fs.stat(f)).mtimeMs,
      e = kept.get(f);
    if (e?.t === t) return e;
    const raw = await fs.readFile(f),
      n = { t, raw, gz: TEXT.has(path.extname(f)) && raw.length > 1024 ? await zip(raw, { level: 9 }) : null };
    kept.set(f, n);
    return n;
  };
  const handle = async (req: http.IncomingMessage, res: http.ServerResponse) => {
    const [raw, query = ''] = (req.url ?? '/').split('?'),
      end = (code: number, text = '', type = 'text/plain; charset=utf-8') => {
        res.statusCode = code;
        res.setHeader('content-type', type);
        res.end(text);
      };
    for (const [k, v] of Object.entries(SAFE)) res.setHeader(k, v);
    if (raw === '/healthz') return end(200, JSON.stringify(o.health()), 'application/json');
    if (raw === '/carte') {
      res.setHeader('cache-control', 'no-store');
      return end(200, JSON.stringify(await o.card()), 'application/json');
    }
    if (raw === '/monde') {
      res.setHeader('cache-control', 'no-store');
      if (!o.tickets.take(new URLSearchParams(query).get('ticket') ?? ''))
        return end(403, 'Lien expiré : demandez-en un nouveau dans le panneau Monde');
      if (req.method === 'GET') {
        const b = await o.world();
        res.setHeader('content-type', 'application/gzip');
        res.setHeader(
          'content-disposition',
          `attachment; filename="mandat-${new Date().toISOString().slice(0, 10)}.json.gz"`,
        );
        return void res.end(b);
      }
      if (req.method !== 'POST') return end(405);
      const parts: Buffer[] = [];
      let n = 0;
      for await (const p of req) {
        n += p.length;
        if (n > MOST) return end(413, 'Fichier trop lourd');
        parts.push(p);
      }
      try {
        return end(200, await o.replace(Buffer.concat(parts)));
      } catch (e) {
        return end(400, `Monde refusé : ${(e as Error).message}`);
      }
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return end(405);
    let f: string;
    try {
      f = path.join(o.web, path.normalize(decodeURIComponent(raw)));
    } catch {
      return end(400);
    }
    if (f !== o.web && !f.startsWith(o.web + path.sep)) return end(403);
    if (!path.extname(f)) f = path.join(o.web, 'index.html');
    let e: Awaited<ReturnType<typeof file>>;
    try {
      e = await file(f);
    } catch {
      return end(404, 'Introuvable. En développement, ouvrez http://localhost:5173');
    }
    res.setHeader('content-type', MIME[path.extname(f)] ?? 'application/octet-stream');
    // Photographs and people of the hands-on modes weigh megabytes: a browser asks for them once a month.
    res.setHeader(
      'cache-control',
      raw.startsWith('/assets/')
        ? 'public, max-age=31536000, immutable'
        : raw.startsWith('/real/')
          ? 'public, max-age=2592000'
          : 'no-cache',
    );
    res.setHeader('vary', 'accept-encoding');
    const small = e.gz && /\bgzip\b/.test(String(req.headers['accept-encoding'] ?? ''));
    if (small) res.setHeader('content-encoding', 'gzip');
    const body = small ? e.gz! : e.raw;
    res.setHeader('content-length', body.length);
    res.end(req.method === 'HEAD' ? undefined : body);
  };
  return http.createServer((req, res) => {
    handle(req, res).catch(() => {
      if (!res.headersSent) res.statusCode = 500;
      res.end();
    });
  });
}
