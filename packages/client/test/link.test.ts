import type { MeDTO } from '@mandat/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** The link with the server, with a fake socket and a fake clock. */
class Socket {
  static all: Socket[] = [];
  readyState = 0;
  sent: { t: string }[] = [];
  onopen = () => {};
  onmessage = (_e: { data: string }) => {};
  onclose = (_e: { code: number; reason: string }) => {};
  constructor() {
    Socket.all.push(this);
  }
  send(s: string) {
    this.sent.push(JSON.parse(s));
  }
  close() {
    this.drop(1000);
  }
  drop(code = 1006, reason = '') {
    if (this.readyState === 3) return;
    this.readyState = 3;
    this.onclose({ code, reason });
  }
  up() {
    this.readyState = 1;
    this.onopen();
  }
}
const kept: Record<string, string> = {},
  reload = vi.fn();
let m: typeof import('../src/state.ts');
beforeEach(async () => {
  vi.useFakeTimers();
  vi.resetModules();
  Socket.all = [];
  reload.mockClear();
  for (const k of Object.keys(kept)) delete kept[k];
  const store = {
    getItem: (k: string) => kept[k] ?? null,
    setItem: (k: string, v: string) => {
      kept[k] = v;
    },
    removeItem: (k: string) => delete kept[k],
  };
  vi.stubGlobal('localStorage', store);
  vi.stubGlobal('sessionStorage', store);
  vi.stubGlobal('location', { protocol: 'http:', host: 'x', reload });
  vi.stubGlobal('requestAnimationFrame', () => 0);
  vi.stubGlobal('WebSocket', Socket);
  m = await import('../src/state.ts');
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
const last = () => Socket.all[Socket.all.length - 1];
/** Someone who plays: signed in, and welcomed. */
const playing = () => {
  m.S.me = { id: 1, city: 0 } as MeDTO;
  m.S.status = 'live';
};

describe('lien avec le serveur', () => {
  it('attend le retour du serveur aussi longtemps qu’il le faut', () => {
    m.login('Alix', 'motdepasse');
    last().up();
    playing();
    last().drop();
    for (let i = 0; i < 12; i++) {
      vi.advanceTimersByTime(9000);
      last().drop();
    }
    vi.advanceTimersByTime(9000);
    last().up();
    expect(last().sent[0]).toMatchObject({ t: 'hello', name: 'Alix' });
    expect(m.S.me).not.toBeNull();
  });
  it('n’insiste pas quand le serveur n’a jamais répondu', () => {
    m.login('Alix', 'motdepasse');
    for (let i = 0; i < 6; i++) {
      last().drop();
      vi.advanceTimersByTime(9000);
    }
    expect(m.S.error).toBe('Serveur injoignable');
    expect(Socket.all.length).toBeLessThan(6);
  });
  it('un joueur exclu revient à l’accueil et lit pourquoi', () => {
    m.login('Alix', 'motdepasse');
    last().up();
    playing();
    last().drop(4000, 'Déconnecté par l’administrateur');
    expect(m.S.me).toBeNull();
    expect(m.S.error).toBe('Déconnecté par l’administrateur');
  });
  it('entré avec un laissez-passer, il doit redonner son mot de passe', () => {
    kept['mandat.pass'] = 'abc';
    m.comeBack();
    last().up();
    expect(last().sent[0]).toEqual({ t: 'resume', pass: 'abc' });
    playing();
    last().drop();
    expect(m.S.me).toBeNull();
    expect(m.S.error).toContain('mot de passe');
  });
  it('ce qui attendait une réponse ne l’attend plus', () => {
    m.login('Alix', 'motdepasse');
    last().up();
    playing();
    m.foresee('taxes', { k: 'undo' } as never);
    m.talk(5, 'Bonjour');
    const heard = vi.fn();
    m.ask({ k: 'undo' }, heard);
    last().drop();
    expect(m.S.twin).toBeNull();
    expect(m.S.chat.wait).toBe(false);
    expect(heard).toHaveBeenCalledWith(false);
  });
});
