import {
  BUILDINGS,
  CELLS,
  cx,
  cy,
  groundIssue,
  IN_BED,
  idx,
  MAP,
  type PlaceDTO,
  riverbed,
  riverRun,
  WATER,
} from '@mandat/shared';
import { expect, it } from 'vitest';
import { siteIssue } from '../src/sim/commands.ts';
import { createWorld } from '../src/sim/engine.ts';
import { govern } from '../src/sim/governor.ts';
import { steep } from '../src/sim/lots.ts';
import { becalmed, powerOf } from '../src/sim/plants.ts';

const height = new Uint8Array(CELLS).fill(8),
  river = { k: 'river', name: 'La Test', x: 30, y: 20, line: [30, 20, 30, 30, 30, 40, 30, 50] } as unknown as PlaceDTO,
  dark = { places: [river], height, home: () => false };

it('une centrale au fil de l’eau longe une rivière, pas la mer ni un étang', () => {
  expect(groundIssue(dark, 'hydro', 31, 30, 3)).toBe('');
  expect(groundIssue(dark, 'hydro', 50, 30, 3)).toMatch(/rivière/);
  const pond = height.slice();
  for (let y = 30; y < 36; y++) for (let x = 60; x < 66; x++) pond[idx(x, y)] = WATER - 2;
  expect(groundIssue({ ...dark, height: pond }, 'hydro', 57, 31, 3)).toMatch(/rivière/);
  // Beside it, never on it: the water would go round.
  expect(groundIssue(dark, 'hydro', 29, 30, 3)).toMatch(/rivière/);
  // Two of them cannot use the same fall.
  expect(groundIssue(dark, 'hydro', 31, 36, 3, [{ x: 31, y: 30 }])).toMatch(/tronçon/);
  // Every brook that joins the river adds to it.
  const brook = { ...river, k: 'brook', line: [20, 24, 30, 25] } as unknown as PlaceDTO;
  expect(riverRun([river, brook], height, 31, 30, 3)!.kw).toBeGreaterThan(riverRun([river], height, 31, 30, 3)!.kw);
});
it('personne ne bâtit dans le lit d’une rivière, et elle ne quitte donc plus sa centrale', () => {
  const w = createWorld(7, 160, 'massif'),
    c = w.cities[0],
    bed = [...riverbed(w.places, w.height)].filter((i) => cx(i) < MAP - 3 && cy(i) < MAP - 3);
  expect(bed.length).toBeGreaterThan(40);
  for (const i of bed.slice(0, 20)) {
    expect(siteIssue(w, c, 'school', cx(i), cy(i))).toBe(IN_BED);
    expect(steep(w, cx(i), cy(i), 1)).toBe(true);
  }
});
it('un phare veut la mer, une ferme la plaine, un observatoire la nuit', () => {
  const sea = height.slice();
  for (let i = 0; i < CELLS; i++) if (i % MAP < 20) sea[i] = WATER - 2;
  expect(groundIssue({ ...dark, height: sea }, 'lighthouse', 20, 40, 1)).toBe('');
  expect(groundIssue(dark, 'lighthouse', 20, 40, 1)).toMatch(/mer/);
  expect(groundIssue(dark, 'farm', 40, 40, 6)).toBe('');
  expect(groundIssue({ ...dark, height: new Uint8Array(CELLS).fill(17) }, 'farm', 40, 40, 6)).toMatch(/haut/);
  expect(groundIssue(dark, 'observatory', 40, 40, 1)).toBe('');
  expect(groundIssue({ ...dark, home: () => true }, 'observatory', 40, 40, 1)).toMatch(/lumières/);
});
it('dans une vraie région, toute rivière a de la place pour une centrale, et elle y donne plus qu’au bord d’un étang', () => {
  const w = createWorld(7, 160, 'massif'),
    c = w.cities[0],
    n = BUILDINGS.hydro.size,
    good = [...Array(CELLS).keys()].filter(
      (i) => cx(i) < MAP - n && cy(i) < MAP - n && riverRun(w.places, w.height, cx(i), cy(i), n),
    );
  expect(good.length).toBeGreaterThan(20);
  const at = good[good.length >> 1];
  expect(siteIssue(w, c, 'hydro', cx(at), cy(at))).toBe('');
  const b = w.addBuilding(c.id, 'hydro', cx(at), cy(at));
  Object.assign(b, { on: true, ready: 0 });
  const river = powerOf(w, b);
  w.places = [];
  w.placesVersion++;
  expect(powerOf(w, b)).toBeLessThan(river * 0.6);
});
it('une vieille centrale sans rivière est démontée, mais seulement quand la ville peut s’en passer', () => {
  const w = createWorld(7, 160, 'massif'),
    c = w.cities[1],
    at = [...Array(CELLS).keys()].find(
      (i) =>
        w.owner[i] === 0 &&
        cx(i) < MAP - 4 &&
        cy(i) < MAP - 4 &&
        w.footprint(cx(i), cy(i), 3).every((j) => w.height[j] >= WATER && !w.at[j] && !w.road[j]) &&
        !riverRun(w.places, w.height, cx(i), cy(i), 3),
    )!;
  for (const i of w.footprint(cx(at), cy(at), 3)) w.owner[i] = c.id + 1;
  const b = w.addBuilding(c.id, 'hydro', cx(at), cy(at));
  Object.assign(b, { on: true, ready: 0 });
  expect(becalmed(w, b)).toBe(true);
  c.linked = true;
  c.money = 5000;
  const rule = (has: number, used: number) => {
    for (let i = 0; i < 12; i++) {
      c.power = [has, used];
      govern(w, c, { persona: c.persona, reserve: 1e9 } as Parameters<typeof govern>[2]);
    }
    return w.buildings.has(b.id);
  };
  expect(rule(100, 100)).toBe(true);
  expect(rule(2000, 100)).toBe(false);
});
