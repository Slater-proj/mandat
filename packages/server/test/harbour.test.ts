import {
  BASIN,
  BUILDINGS,
  berth,
  cx,
  cy,
  DRAUGHT,
  harbourAt,
  idx,
  MAP,
  offQuay,
  pointAt,
  type Side,
  vehicleAt,
  WATER,
} from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { apply } from '../src/sim/commands.ts';
import { outskirts } from '../src/sim/governor.ts';
import { quaySide, seaway } from '../src/sim/seaways.ts';
import { refreshLines } from '../src/sim/transport.ts';
import type { World } from '../src/sim/world.ts';
import { withPlayer } from './helpers.ts';

const n = BUILDINGS.port.size;
/** Clears the whole region: a plain two steps above a sea that starts at this column, with a street along the shore. */
function coast(shore: number, height = WATER + 2) {
  const { w, c, p } = withPlayer();
  for (const b of [...w.buildings.values()]) if (b.type !== 'hall') w.removeBuilding(b);
  for (let i = 0; i < w.height.length; i++) {
    if (w.at[i]) continue;
    if (w.road[i]) w.setRoad(i, 0);
    w.height[i] = cx(i) >= shore ? WATER - 1 : height;
    w.wall[i] = w.zone[i] = w.rail[i] = 0;
    w.owner[i] = c.id + 1;
  }
  w.landVersion++;
  c.money = 1e6;
  c.crafts.trade = 99999;
  return { w, c, p };
}
const street = (w: World, x: number, y0: number, y1: number) => {
  for (let y = y0; y <= y1; y++) w.setRoad(idx(x, y), 1);
};
/** Opens every port at once, and has their lines drawn. */
const open = (w: World) => {
  for (const b of w.buildings.values()) {
    b.ready = 0;
    b.on = true;
  }
  refreshLines(w);
  return w.lines.filter((l) => l.k === 'ferry' || l.k === 'cargo');
};

describe('ports', () => {
  it('le quai se bâtit au ras de l’eau, sur un rivage arrangé pour lui', () => {
    const { w, c } = coast(80);
    street(w, 72, 40, 60);
    // Seven cells of land, one won over the sea.
    const r = apply(w, c, { k: 'build', type: 'port', x: 73, y: 45 });
    expect(r.ok, r.msg).toBe(true);
    const b = w.of(c.id, 'port')[0],
      side = quaySide(b) as Side;
    expect(side).toBe(1);
    for (const i of w.footprint(b.x, b.y, n)) expect(w.height[i]).toBe(WATER);
    for (let far = 0; far < BASIN; far++)
      for (let k = 0; k < n; k++) expect(w.height[offQuay(b, side, k, far)]).toBeLessThanOrEqual(WATER - DRAUGHT);
    // The street still runs past its gate.
    expect(b.road).toBeGreaterThan(0);
  });
  it('une plage un peu large est creusée, une prairie loin de l’eau ne l’est pas', () => {
    const { w, c } = coast(80);
    street(w, 60, 30, 60);
    street(w, 70, 30, 60);
    expect(apply(w, c, { k: 'build', type: 'port', x: 61, y: 40 }).msg).toContain('longer l’eau');
    const beach = apply(w, c, { k: 'build', type: 'port', x: 71, y: 40 });
    expect(beach.ok, beach.msg).toBe(true);
    // The first row off the quay was sand.
    expect(w.height[idx(79, 44)]).toBe(WATER - DRAUGHT);
  });
  it('ni au sommet d’une falaise, ni au milieu de la mer', () => {
    const high = coast(80, WATER + 9);
    street(high.w, 72, 40, 60);
    expect(apply(high.w, high.c, { k: 'build', type: 'port', x: 73, y: 45 }).msg).toContain('trop haut');
    const { w } = coast(80),
      free = () => true;
    expect(harbourAt(w.height, w.road, free, 100, 45, n).side).toBe(-1);
    expect(harbourAt(w.height, w.road, free, 73, 45, n).side).toBe(1);
  });
  it('les navires partent de leur poste à quai et ne touchent jamais terre', () => {
    const { w, c } = coast(80);
    street(w, 72, 20, 110);
    // A headland between both ports: ships go round it, well off its rocks.
    for (let y = 58; y < 66; y++) for (let x = 80; x < 100; x++) w.height[idx(x, y)] = WATER + 3;
    w.landVersion++;
    for (const y of [40, 80]) {
      const r = apply(w, c, { k: 'build', type: 'port', x: 73, y });
      expect(r.ok, r.msg).toBe(true);
    }
    const lines = open(w),
      [a, b] = w.of(c.id, 'port');
    expect(lines.map((l) => l.k).sort()).toEqual(['cargo', 'cargo', 'ferry']);
    for (const l of lines) {
      const ferry = l.k === 'ferry',
        from = l.id.startsWith(`${l.k}${a.id}`) ? a : b;
      expect(l.p[0]).toBe(offQuay(from, 1, berth(n, ferry)));
      for (let d = 0; d <= l.len; d += 0.5) {
        const q = pointAt(l.p, d);
        expect(w.isWater(idx(Math.round(q.x), Math.round(q.y)))).toBe(true);
      }
    }
    // Two cells of water at least between the hull and the headland.
    for (const i of seaway(w, a, b, true)) expect(cx(i) >= 102 || cy(i) < 57 || cy(i) > 67).toBe(true);
  });
  it('deux navires ne sont jamais au même poste', () => {
    const { w, c } = coast(80);
    street(w, 72, 10, 150);
    for (const y of [20, 60, 100]) expect(apply(w, c, { k: 'build', type: 'port', x: 73, y }).ok).toBe(true);
    const lines = open(w).filter((l) => l.on);
    // Three ramps are home to two ferries, and leave room for them to call.
    expect(lines.length).toBeGreaterThanOrEqual(5);
    let docked = 0;
    for (let t = 0; t < lines[0].per! * 2; t++) {
      const at = lines.flatMap((l) => {
        const v = vehicleAt(l, 0, t);
        if (v.gone) return [];
        if (!v.moving) docked++;
        return [pointAt(l.p, v.d)];
      });
      for (let i = 0; i < at.length; i++)
        for (let j = 0; j < i; j++)
          // Further out they may pass each other, each on its own side.
          if (at[i].x < 85 && at[j].x < 85)
            expect(Math.hypot(at[i].x - at[j].x, at[i].y - at[j].y), `heure ${t}`).toBeGreaterThan(3);
    }
    expect(docked).toBeGreaterThan(100);
  });
  it('un maire PNJ trouve le rivage et y mène sa rue', () => {
    const { w, c } = withPlayer(7);
    c.money = 4e5;
    c.crafts.trade = 99999;
    // A sea ten cells from the last house.
    const far = Math.max(...[...w.buildings.values()].filter((b) => b.city === c.id).map((b) => b.x + b.n)) + 10;
    for (let i = 0; i < w.height.length; i++)
      if (cx(i) >= far && Math.abs(cy(i) - c.y) < 40 && !w.at[i] && !w.road[i]) w.height[i] = WATER - 1;
    w.landVersion++;
    if (far < MAP - 20) {
      expect(outskirts(w, c, 'port', { reserve: 0 })).toBe(true);
      expect(quaySide(w.of(c.id, 'port')[0])).toBeGreaterThanOrEqual(0);
    }
  });
});
