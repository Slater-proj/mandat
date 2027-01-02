import { BUILDINGS, sight, VENUE_TYPES } from '@mandat/shared';
import { describe, expect, it, vi } from 'vitest';

vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {} }));
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
const { Access, depthOn, flight, GATES, stones } = await import('../src/view/access.ts');
const { model } = await import('../src/view/models.ts');
const { IN_LINE, Match, Play } = await import('../src/view/play.ts');
const { COURT, PITCH } = await import('../src/view/venues.ts');
const { berth, groundOf, stewards } = await import('../src/view/stadium.ts');
const { route, slice, within } = await import('../src/view/walls.ts');

const FIELDS = [
  [PITCH, 14, 2.4],
  [COURT, 8, 1.9],
  [groundOf(8).size.field, 22, groundOf(8).size.pace],
] as const;
describe('lieux de sortie', () => {
  it('tous ont une entrée à pied et un accès pour les voitures', () => {
    for (const t of VENUE_TYPES) {
      expect(GATES[t], t).toBeDefined();
      if (t !== 'pool') expect(model(t, 1, 0, BUILDINGS[t].size).userData.yard?.mouth, t).toBeTruthy();
    }
  });
  it('au ballon, chacun reste sur le terrain et personne ne se téléporte', () => {
    for (const [F, n, every] of FIELDS)
      for (let i = 0; i < n; i++) {
        let last = new Match(7, 0, n, F, every).player(i);
        for (let t = 0.05; t < 60; t += 0.05) {
          const p = new Match(7, t, n, F, every).player(i);
          expect(Math.abs(p.x - F.x)).toBeLessThan(F.w + 0.05);
          expect(Math.abs(p.z - F.z)).toBeLessThan(F.d + 0.05);
          // Nobody runs faster than a sprinter: 10 m/s in the time of the picture, twice as fast as the clock on the wall.
          expect(Math.hypot(p.x - last.x, p.z - last.z) / 0.05).toBeLessThan(1.6);
          last = p;
        }
      }
  });
  it('au stade, chaque spectateur a son siège, et l’équipe un chemin du portail à la pelouse', () => {
    for (const n of [4, BUILDINGS.stadium.size]) {
      const { field: FIELD, pace, team, curve, wall } = groundOf(n).size,
        seen = new Set<string>();
      let last = 0;
      for (let i = 0; ; i++) {
        const s = berth(n, i);
        if (!s) break;
        last = i;
        seen.add(`${s.x.toFixed(3)} ${s.z.toFixed(3)}`);
        // Around the grass, inside the plot, looking at the game.
        expect(Math.abs(s.x) > FIELD.w || Math.abs(s.z - FIELD.z) > FIELD.d).toBe(true);
        expect(Math.max(Math.abs(s.x), Math.abs(s.z))).toBeLessThan(n / 2 - 0.1);
        expect(Math.sin(s.a) * s.x + Math.cos(s.a) * (s.z - FIELD.z)).toBeLessThan(0);
      }
      expect(last).toBeGreaterThan(1200);
      expect(seen.size).toBe(last + 1);
      for (const v of [0, 1]) {
        const geo = model('stadium', 1, v, n),
          q = slice(
            { geo, from: 0, to: (geo.index ?? geo.getAttribute('position')).count / 3, at: null },
            [0.055, 0.1],
          )!,
          spots: [number, number][] = [
            [0, FIELD.z + curve[1] + wall - 0.25],
            ...stewards(n).map(([x, z]): [number, number] => [x, z]),
            ...Array.from({ length: team }, (_, i): [number, number] => {
              const p = new Match(7, 3, team, FIELD, pace).player(i);
              return [p.x, p.z];
            }),
          ];
        for (const [x, z] of spots) {
          expect(within(q, x, z), `${x} ${z}`).toBe(false);
          const way = [[0, n / 2 - 0.05] as [number, number], ...route(q, [0, n / 2 - 0.05], [x, z])];
          for (let k = 1; k < way.length; k++)
            for (let u = 0; u <= 40; u++) {
              const [X, Z] = [0, 1].map((e) => way[k - 1][e] + ((way[k][e] - way[k - 1][e]) * u) / 40);
              expect(within(q, X, Z), `${v} vers ${x} ${z} : ${X.toFixed(2)} ${Z.toFixed(2)}`).toBe(false);
            }
        }
      }
    }
  });
  it('la balle n’est jamais loin de quelqu’un quand on la tient', () => {
    for (const [F, n, every] of FIELDS)
      for (let t = 0; t < 80; t += 0.1) {
        const m = new Match(3, t, n, F, every);
        if (!m.ball.held || Math.abs(m.ball.x - F.x) > F.w * 0.9) continue;
        const d = Math.min(
          ...Array.from({ length: n }, (_, i) => Math.hypot(m.player(i).x - m.ball.x, m.player(i).z - m.ball.z)),
        );
        expect(d).toBeLessThan(0.14);
      }
  });
  it('on entre, on joue, on repart : chaque étape est à pied', () => {
    const corner: [number, number] = [0, 0.5],
      a = new Access(
        (_, from, to) => (from[0] === to[0] ? [to] : [corner, to]),
        () => true,
      );
    let at: [number, number] = [0, 1];
    const go = (p: [number, number] | null) => {
      if (!p) return;
      const d = Math.hypot(p[0] - at[0], p[1] - at[1]),
        u = Math.min(1, 0.02 / (d || 1));
      at = [at[0] + (p[0] - at[0]) * u, at[1] + (p[1] - at[1]) * u];
    };
    let n = 0;
    for (; n < 400; n++) {
      a.begin();
      const p = a.into(1, 9, [0.6, -0.4], at);
      if (!p) break;
      go(p);
    }
    expect(n).toBeGreaterThan(50);
    expect(n).toBeLessThan(120);
    // Once in the game, they follow it without looking for a way again.
    expect(a.into(1, 9, [0.2, 0.2], at)).toBeNull();
    a.begin();
    expect(a.out(1, 9, at, [0.1, 1])).toEqual(corner);
    // Whoever was there before anyone looked is simply there.
    expect(a.into(1, 10, [0.6, -0.4], null)).toBeNull();
  });
  it('les marches relient toujours le sol et la rue', () => {
    expect(flight('cinema', 2, () => 0.005)).toBeNull();
    for (const drop of [0.03, 0.06, 0.12, 0.25]) {
      const f = flight('gym', 2, () => drop)!;
      let n = 0;
      stones(f, () => n++);
      expect(n).toBeGreaterThan(0);
      expect(f.drop / f.n).toBeLessThan(0.0131);
      expect(depthOn(f, f.gate, f.edge - 0.01)).toBe(0);
      const foot = f.along
        ? depthOn(f, f.gate + 0.09 + f.n * 0.02 - 0.001, f.edge + 0.04)
        : depthOn(f, f.gate, f.edge + f.n * 0.02 - 0.001);
      expect(foot).toBeCloseTo(drop, 5);
    }
  });
  it('de la grille à chaque place, personne ne traverse un mur, un comptoir ni une vitre', () => {
    const wrong = new Set<string>();
    for (const t of VENUE_TYPES) {
      if (t === 'pool') continue;
      const n = BUILDINGS[t].size,
        geo = model(t, 1, 0, n),
        q = slice({ geo, from: 0, to: (geo.index ?? geo.getAttribute('position')).count / 3, at: null }, [0.055, 0.1])!;
      const all = 40;
      for (let i = 0; i < all; i++)
        for (const lived of [0, 3.3, 8.1, 21.7, 40]) {
          // The class without its drawings: only who stands where.
          const play = Object.assign(Object.create(Play.prototype), {
            seats: new Map([[1, { at: () => i }]]),
            count: new Map([[1, all]]),
            v: { lived },
            fallen: () => 5,
          });
          const s = play.spot({ id: 1, type: t, n }, 100 + i, t === 'cinema' ? IN_LINE : sight('leisure'));
          if (!s) continue;
          // Seats, belts and holds are part of the furniture: only those who stand or move need room.
          if (!['sit', 'run', 'climb'].includes(s.act ?? '') && within(q, s.x, s.z))
            wrong.add(`${t} debout dans un meuble ${s.x.toFixed(2)} ${s.z.toFixed(2)}`);
          const gate: [number, number] = [GATES[t]!.gate, n / 2 - 0.05],
            way = [gate, ...route(q, gate, [s.x, s.z])];
          for (let k = 1; k < way.length; k++) {
            const [[ax, az], [bx, bz]] = [way[k - 1], way[k]],
              m = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.01),
              // The place itself is a seat, a belt, a stand: the last step does not count.
              end = k === way.length - 1 ? m - 8 : m;
            for (let u = 0; u <= end; u++) {
              const [x, z] = [ax + ((bx - ax) * u) / m, az + ((bz - az) * u) / m];
              if (within(q, x, z)) wrong.add(`${t} ${x.toFixed(1)} ${z.toFixed(1)}`);
            }
          }
        }
    }
    expect([...wrong].sort()).toEqual([]);
  });
});
