/**
 * What a town builds with today (see matter.ts of the shared package): what it knows, held back by what it can get.
 * War, ruins and closed roads send it back to stone, then to boards; without a school left standing, what was found is
 * forgotten, one discovery after another. Peace and work bring everything back.
 */
import {
  CONCRETE,
  levelUnder,
  matterKnown,
  matterOf,
  SALVAGE,
  STEEL,
  STONE,
  TECHS,
  techOf,
  ZONES,
} from '@mandat/shared';
import { cutOff } from './economy.ts';
import { atWar } from './war.ts';
import type { Building, City, World } from './world.ts';

/** Share of its buildings in ruins from which nobody lends nor delivers any more. */
const SHATTERED = 0.3;
/** Days of hardship before the builders give up on a material: a road under repair changes nothing. */
const STUBBORN = 4;
/** People one workshop supplies when nothing comes in. */
const SUPPLY = 260;
/** Days without a school before a discovery is lost. */
const MEMORY = 5;
/** What nobody unlearns. */
const INDELIBLE = ['atom'];

/** How badly a town is hurt: share of its buildings that are ruins, 0 to 1. */
const ruin = (w: World): Map<number, number> => {
  const all = new Map<number, [number, number]>();
  for (const b of w.buildings.values()) {
    const l = all.get(b.city) ?? [0, 0];
    l[0]++;
    if (b.dead) l[1]++;
    all.set(b.city, l);
  }
  return new Map([...all].map(([k, [n, d]]) => [k, n > 7 ? d / n : 0]));
};
/** Best material the town can lay its hands on, whatever it knows. */
function within(w: World, c: City, ruins: number): number {
  const alone = cutOff(w, c) || !!atWar(w, c.id);
  if (!alone && ruins < SHATTERED) return Infinity;
  const shops = w.of(c.id, 'ind').filter((b) => b.on && !b.dead).length;
  if (!shops) return ruins > 0.05 ? SALVAGE : STONE;
  return shops * SUPPLY < c.pop ? CONCRETE : Infinity;
}
const LEARNING = ['school', 'univ', 'library', 'culture'] as const;
export function matterDaily(w: World) {
  const hurt = ruin(w);
  for (const c of w.cities) {
    if (!c.founded || !c.pop) continue;
    const ruins = hurt.get(c.id) ?? 0;
    fade(w, c, ruins);
    const to = Math.min(matterKnown(c.tech.done), within(w, c, ruins));
    if (to >= c.matter) c.pinch = 0;
    else if (++c.pinch < STUBBORN) continue;
    if (to === c.matter) continue;
    const down = to < c.matter,
      { name } = matterOf(to);
    c.matter = to;
    c.pinch = 0;
    w.say(
      c.id,
      down ? 'city' : 'science',
      down
        ? `${c.name} n’a plus de quoi bâtir comme avant : on répare comme on peut. Matériau du moment : ${name}`
        : `${c.name} bâtit avec un nouveau matériau : ${name}`,
      { big: true },
    );
  }
}
/** Books burnt and teachers gone: the last things found are the first ones lost. */
function fade(w: World, c: City, ruins: number) {
  const t = c.tech;
  if ((ruins < SHATTERED && !atWar(w, c.id)) || LEARNING.some((k) => w.of(c.id, k).some((b) => !b.dead))) {
    t.fade = 0;
    return;
  }
  if (++t.fade < MEMORY) return;
  t.fade = 0;
  const at = t.done.findLastIndex((k) => !INDELIBLE.includes(k));
  if (at < 0) return;
  const [k] = t.done.splice(at, 1),
    d = techOf(k)!;
  // A few notebooks are left: whoever starts again does not start from nothing.
  t.pts += (TECHS[k]?.cost ?? 0) * 0.3;
  w.say(c.id, 'science', `Plus une école debout : ${c.name} oublie « ${d.name} »`, { big: true });
}
/** Nobody studies among the ruins, see `fade`. */
export const illiterate = (c: City) => c.tech.fade > 0;

/** How a building stands up to shells, fire and years, 1 for an ordinary one. */
export const solidity = (b: Building) => matterOf(b.mat).tough * (b.rag ? 0.85 : 1);
/** Highest level that can be built in the material of the day. */
export const levelIn = (c: City, zone: number) => levelUnder(ZONES[zone] || 'res', matterOf(c.matter).floors);
/** Walls made whole again, with what there is: a clean repair, or sheet metal over the holes. `deep`: a wall was open. */
export function patch(w: World, b: Building, deep: boolean) {
  const c = w.cities[b.city];
  if (!c) return;
  const good = c.matter >= Math.min(b.mat, STEEL);
  if (good) b.rag = false;
  else if (deep) b.rag = true;
}
