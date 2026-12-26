import {
  BUILDINGS,
  Command,
  HouseCmd,
  POLICIES,
  POWERS,
  type Power,
  PROMISES,
  ROLES,
  SCHOOLS,
  TECHS,
} from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { apply, runCandidate } from '../src/sim/commands.ts';
import { step } from '../src/sim/engine.ts';
import { exile } from '../src/sim/exile.ts';
import { godApply, miracle } from '../src/sim/god.ts';
import { houseCmd, newHouse } from '../src/sim/house.ts';
import { questAct } from '../src/sim/quest.ts';
import { Rng } from '../src/sim/rng.ts';
import { roleAct } from '../src/sim/roles.ts';
import { type City, deserialize, serialize, type World } from '../src/sim/world.ts';
import { same, withPlayer } from './helpers.ts';

/** Plausible names for the free-text fields: pure noise would only ever test the refusals. */
const WORDS: Record<string, string[]> = {
  type: Object.keys(BUILDINGS),
  promises: Object.keys(PROMISES),
  id: [...Object.keys(POLICIES), ...Object.keys(TECHS), ...Object.keys(SCHOOLS), ...Object.keys(ROLES)],
  job: Object.keys(ROLES),
  text: ['Je construirai des écoles', 'Mon adversaire ment', '…', 'zzz'],
};
type Def = { type: string; [k: string]: unknown };
type Any = z.ZodType & { _zod: { def: Def } };
/** Draws a valid value from a schema. */
function draw(s: Any, r: Rng, w: World, c: City, key = ''): unknown {
  const d = s._zod.def,
    sub = (q: unknown, k = key) => draw(q as Any, r, w, c, k);
  switch (d.type) {
    case 'object':
      return Object.fromEntries(
        Object.entries(d.shape as Record<string, unknown>)
          .map(([k, v]) => [k, sub(v, k)])
          .filter((e) => e[1] !== undefined),
      );
    case 'union':
      return sub(r.pick(d.options as unknown[]));
    case 'literal':
      return (d.values as unknown[])[0];
    case 'enum':
      return r.pick(Object.values(d.entries as object));
    case 'optional':
      return r.chance(0.4) ? sub(d.innerType) : undefined;
    case 'nullable':
      return r.chance(0.7) ? sub(d.innerType) : null;
    case 'boolean':
      return r.chance(0.5);
    case 'array':
      return Array.from({ length: key === 'stops' ? r.int(2, 5) : r.int(0, 4) }, () => sub(d.element));
    case 'tuple':
      return (d.items as unknown[]).map((q) => sub(q));
    case 'string':
      return r.pick(WORDS[key] ?? ['']);
    case 'number': {
      // Stops are drawn on real streets, most of the time.
      if (key === 'stops' && r.chance(0.9)) {
        const l: number[] = [];
        w.road.forEach((v, i) => {
          if (v && w.owner[i] === c.id + 1) l.push(i);
        });
        if (l.length) return r.pick(l);
      }
      const { minValue, maxValue } = s as unknown as { minValue: number; maxValue: number };
      // Near home most of the time: the middle of nowhere is refused anyway.
      if (/^[xy][01]?$/.test(key) && maxValue > 100) {
        const o = key[0] === 'x' ? c.x : c.y;
        return Math.max(0, Math.min(maxValue, o + r.int(-14, 14)));
      }
      if (key === 'id' || key === 'seat') {
        const l = [
          ...c.files,
          ...c.crises,
          ...c.council,
          ...c.projects,
          ...w.rumours,
          ...w.contracts,
          ...w.treaties,
          ...c.loans,
          ...c.quarters,
          ...w.routes,
        ].map((q) => q.id);
        return r.chance(0.5) && l.length
          ? r.pick(l)
          : r.pick([...w.of(c.id, 'hall'), ...w.of(c.id, 'park'), ...w.of(c.id, 'clinic')]).id;
      }
      return key === 'city' ? r.int(0, 4) : r.int(Math.max(minValue, 0), Math.min(maxValue, 1e5));
    }
  }
  throw new Error(`Type inconnu ${d.type}`);
}
/** What must hold whatever people do. */
function check(w: World, after: string) {
  const bad = (m: string) => expect.fail(`${m}, après ${after}`);
  for (const c of w.cities)
    for (const k of ['money', 'secret', 'dirt', 'boost', 'trust', 'mood', 'crime'] as const)
      if (!Number.isFinite(c[k])) bad(`${c.name}.${k} = ${c[k]}`);
  for (const a of w.agents.values()) {
    if (!Number.isFinite(a.money + a.trust + a.need.energy + a.need.fun)) bad(`habitant ${a.id} : nombre invalide`);
    if (a.home && !w.buildings.get(a.home)?.res.includes(a.id)) bad(`habitant ${a.id} : logement asymétrique`);
    if (a.job && !w.buildings.get(a.job)?.work.includes(a.id)) bad(`habitant ${a.id} : emploi asymétrique`);
  }
  for (const c of w.cities)
    for (const l of c.loans) if (!(l.left > 0 && Number.isFinite(l.daily))) bad(`${c.name} : emprunt impossible`);
  for (const l of w.routes)
    if (l.riders.length !== l.stops.length || l.now.length !== l.stops.length) bad(`${l.name} : arrêts perdus`);
  for (const b of w.buildings.values()) {
    for (const i of w.footprint(b.x, b.y, b.n)) {
      if (w.at[i] !== b.id) bad(`${b.type} ${b.id} : case perdue`);
      if (w.road[i]) bad(`${b.type} ${b.id} : route dessous`);
    }
    for (const id of [...b.res, ...b.work]) if (!w.agents.has(id)) bad(`${b.type} ${b.id} : fantôme ${id}`);
  }
  for (const p of w.players) if (p.city >= 0 && w.cities[p.city].player !== p.id) bad(`${p.name} : mandat asymétrique`);
}

describe('robustesse', () => {
  const rounds = Number(process.env.FUZZ ?? 1500),
    seeds = (process.env.FUZZ_SEEDS ?? '1,2').split(',').map(Number);
  it.each(seeds)(
    'le monde reste cohérent quoi que fasse un joueur (graine %i)',
    (seed) => {
      const { w, c, p } = withPlayer(seed),
        r = new Rng(seed * 77);
      p.house = newHouse(0);
      const day = (n: number) => {
        for (let i = 0; i < n; i++) step(w, { present: () => true });
      };
      day(144 * 12);
      const cmds = (Command as unknown as Any)._zod.def.options as Any[],
        home = (HouseCmd as unknown as Any)._zod.def.options as Any[];
      for (let n = 0; n < rounds; n++) {
        if (r.chance(0.1)) c.money = 80000;
        const where = p.city >= 0 ? w.cities[p.city] : w.cities[p.home],
          cmd = draw(r.pick(cmds), r, w, where) as Command,
          god = r.chance(0.08);
        let did = JSON.stringify(cmd);
        if (r.chance(0.05)) {
          const h = draw(r.pick(home), r, w, where) as Parameters<typeof houseCmd>[2];
          did = JSON.stringify(h);
          houseCmd(w, p, h);
        } else if (god && r.chance(0.3)) {
          const k = r.pick(Object.keys(POWERS)) as Power;
          did = `pouvoir ${k}`;
          miracle(w, k, r.int(0, 159), r.int(0, 159));
        } else if (god) godApply(w, where, cmd, p);
        else if (cmd.k === 'candidate') runCandidate(w, p, cmd.city, cmd.promises);
        else if (cmd.k === 'exile') exile(w, p, cmd);
        else if (cmd.k === 'quest' || cmd.k === 'scene') questAct(w, p, cmd);
        else if (cmd.k === 'role') roleAct(w, p, cmd.id);
        else if (p.city >= 0) apply(w, where, cmd, p);
        day(r.int(0, 3));
        if (n % 10 === 0) check(w, did);
      }
      check(w, 'la fin');
      const s = serialize(w);
      same(serialize(deserialize(s)), s);
    },
    120000,
  );
});
