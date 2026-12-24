import { CELLS, cx, cy, idx, isTrack, LOTS } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { apply } from '../src/sim/commands.ts';
import { openTrack, plotAt, plotsFor, stranded, vacant, way } from '../src/sim/lots.ts';
import type { City, World } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

/** A bare, flat field of the city with one street along its north side. Returns its corner. */
function field(w: World, c: City, side = 12): [number, number] {
  for (let y = 4; y < 140; y++)
    for (let x = 4; x < 140; x++) {
      const l: number[] = [];
      for (let b = 0; b < side; b++) for (let a = 0; a < side; a++) l.push(idx(x + a, y + b));
      if (l.some((i) => w.isWater(i) || w.at[i] || w.road[i] || w.rail[i] || w.span[i] || w.wall[i])) continue;
      for (const i of l) {
        w.owner[i] = c.id + 1;
        w.height[i] = 8;
        w.zone[i] = w.tree[i] = w.rubble[i] = 0;
      }
      for (let a = 0; a < side; a++) w.setRoad(idx(x + a, y), 1);
      return [x, y];
    }
  throw new Error('no field');
}
const none = () => false;

describe('parcelles', () => {
  it('le cœur d’une grande zone s’ouvre par des chemins de terre, sans enclaver personne', () => {
    const { w, c } = withPlayer(),
      [x, y] = field(w, c);
    for (let b = 1; b < 8; b++) for (let a = 1; a < 11; a++) w.zone[idx(x + a, y + b)] = 1;
    const heart = idx(x + 5, y + 5);
    expect(w.roadBeside(cx(heart), cy(heart), 1)).toBe(-1);
    expect(way(w, c, heart)).not.toBeNull();
    let n = 0;
    while (openTrack(w, c, 0, none)) expect(++n).toBeLessThan(40);
    expect(n).toBeGreaterThan(0);
    for (let i = 0; i < CELLS; i++)
      if (w.zone[i] === 1 && cx(i) > x && cx(i) < x + 11 && cy(i) > y && cy(i) < y + 8 && vacant(w, c, i))
        expect(w.roadBeside(cx(i), cy(i), 1), `${cx(i)},${cy(i)}`).toBeGreaterThanOrEqual(0);
  });
  it('un grand terrain tient dans la zone, touche une rue et ne coupe pas ses voisins', () => {
    const { w, c } = withPlayer(),
      [x, y] = field(w, c);
    for (let b = 1; b < 5; b++) for (let a = 1; a < 5; a++) w.zone[idx(x + a, y + b)] = 2;
    const at = plotAt(w, c, idx(x + 2, y + 1), 4, none);
    expect(at).toBe(idx(x + 1, y + 1));
    expect(plotAt(w, c, idx(x + 2, y + 1), 5, none)).toBe(-1);
    // One cell wide passage: a plot across it would shut the land behind.
    for (let b = 5; b < 7; b++) w.zone[idx(x + 2, y + b)] = 2;
    expect(plotAt(w, c, idx(x + 2, y + 1), 4, none)).toBe(-1);
  });
  it('une maison coupée de tout reçoit un chemin, ou se vide au bout de quelques jours', () => {
    const { w, c } = withPlayer(),
      [x, y] = field(w, c),
      b = w.addBuilding(c.id, 'res', x + 5, y + 4, 1);
    b.ready = 0;
    b.road = w.access(b);
    expect(b.road).toBe(-1);
    stranded(w, c);
    expect(b.road).toBeGreaterThanOrEqual(0);
    expect(isTrack(w.surf[b.road])).toBe(true);
    // An island: nothing can be laid around it.
    for (let i = 0; i < CELLS; i++)
      if (isTrack(w.surf[i]) && Math.abs(cx(i) - x - 5) < 7 && Math.abs(cy(i) - y - 4) < 7) w.setRoad(i, 0);
    for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) if (k || j) w.wall[idx(x + 5 + k, y + 4 + j)] = 1;
    b.road = w.access(b);
    for (let d = 0; d < 6; d++) {
      expect(b.dead).toBeFalsy();
      stranded(w, c);
    }
    expect(b.dead).toBeTruthy();
  });
  it('le plan d’urbanisme borne la taille, et chaque maire choisit la sienne', () => {
    const { w, c } = withPlayer();
    expect(apply(w, c, { k: 'plu', style: 0, height: 2, green: 1, lots: 8 }).ok).toBe(true);
    expect(c.plu.lots).toBe(8);
    c.pop = 2000;
    expect(LOTS).toContain(plotsFor(c));
    c.persona.tradition = 80;
    const old = plotsFor(c);
    c.persona.tradition = 10;
    expect(plotsFor(c)).toBeGreaterThan(old);
  });
  it('les villes bâtissent en grand quand elles grandissent, et tout reste accessible', () => {
    const { w } = withPlayer(7);
    run(w, 72);
    const zoned = [...w.buildings.values()].filter((b) => !b.dead && ['res', 'com', 'ind'].includes(b.type));
    expect(zoned.some((b) => b.n > 1)).toBe(true);
    for (const b of zoned) {
      expect(b.n).toBeLessThanOrEqual(8);
      for (const i of w.footprint(b.x, b.y, b.n)) expect(w.at[i]).toBe(b.id);
      if (!b.cut) expect(b.road, `${b.type} ${b.x},${b.y}`).toBeGreaterThanOrEqual(0);
    }
  }, 60000);
});
