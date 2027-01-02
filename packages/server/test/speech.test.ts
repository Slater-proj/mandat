import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';

/** The launcher is plain JavaScript: it runs before anything is built. */
const file = '../../../scripts/speech.mjs',
  { speech, pick } = (await import(file)) as {
    pick(l: { name: string; size?: number }[]): string;
    speech(o: {
      env: Record<string, string | undefined>;
      want: boolean;
      t: (fr: string, en: string) => string;
      say: (s: string) => void;
      write: (s: string) => void;
    }): Promise<string>;
  };
let server: http.Server | undefined;
afterEach(() => server?.close());
/** An Ollama that holds these models, and downloads what it is asked for. */
async function ollama(models: { name: string; size: number }[]) {
  const pulled: string[] = [];
  server = http.createServer((q, r) => {
    if (q.url === '/api/tags') return void r.end(JSON.stringify({ models }));
    let body = '';
    q.on('data', (d) => {
      body += d;
    });
    q.on('end', () => {
      pulled.push(JSON.parse(body).model);
      r.write('{"status":"pulling","total":200,"completed":50}\n{"status":"pul');
      setTimeout(() => r.end('ling","total":200,"completed":200}\n{"status":"success"}\n'), 20);
    });
  });
  await new Promise<void>((ok) => server!.listen(0, '127.0.0.1', ok));
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, pulled };
}
const start = async (env: Record<string, string | undefined>, want = false) => {
  const told: string[] = [],
    shown: string[] = [],
    model = await speech({ env, want, t: (fr) => fr, say: (s) => told.push(s), write: (s) => shown.push(s) });
  return { model, env, told: told.join('\n'), shown: shown.join('') };
};

describe('le modèle local', () => {
  it('se branche seul quand Ollama est déjà là', async () => {
    const { url, pulled } = await ollama([
        { name: 'nomic-embed-text:latest', size: 3e8 },
        { name: 'qwen2.5:3b', size: 2e9 },
      ]),
      q = await start({ OLLAMA_URL: url });
    expect(q.env).toMatchObject({ LLM_URL: url, LLM_MODEL: 'qwen2.5:3b' });
    expect(pulled).toEqual([]);
  });
  it('ne télécharge rien sans qu’on le demande', async () => {
    const { url, pulled } = await ollama([]),
      q = await start({ OLLAMA_URL: url });
    expect(q.env.LLM_URL).toBeUndefined();
    expect(pulled).toEqual([]);
  });
  it('télécharge un petit modèle à la demande, ou celui qu’on nomme', async () => {
    const { url, pulled } = await ollama([{ name: 'phi:9b', size: 9e9 }]);
    expect((await start({ OLLAMA_URL: url }, true)).shown).toContain('100 %');
    expect((await start({ OLLAMA_URL: url, LLM_MODEL: 'gemma3:4b' }, true)).model).toBe('gemma3:4b');
    expect(pulled).toEqual(['qwen2.5:1.5b', 'gemma3:4b']);
  });
  it('explique quoi installer quand il manque, et laisse le jeu démarrer', async () => {
    const q = await start({ OLLAMA_URL: 'http://127.0.0.1:9' }, true);
    expect(q.model).toBe('');
    expect(q.told).toContain('ollama.com/download');
    expect((await start({ OLLAMA_URL: 'http://127.0.0.1:9' })).told).toBe('');
  });
  it('ne prend ni un modèle qui ne parle pas, ni un modèle trop lourd', () => {
    expect(pick([{ name: 'bge-m3', size: 1e9 }])).toBe('');
    expect(pick([{ name: 'llama3.3:70b', size: 4e10 }])).toBe('');
  });
  it('laisse le dernier mot à celui qui a tout réglé', async () => {
    expect((await start({ LLM_URL: 'http://ailleurs', LLM_MODEL: 'x' })).model).toBe('x');
  });
});
