/**
 * Prepares a lively world for browser tests: a mayor in office, a council, a campaign under way and a rumour in town.
 * Usage: tsx packages/server/src/tools/scene.ts <data folder> [save to start from] [--war] [--sky]
 * With --sky, geologists have been everywhere, a contract waits to be signed and a hurricane is two days away.
 * With --calm, no vote is due for a year: the player keeps the seat however slow the machine.
 * With --war, a neighbour has crossed the border and both armies stand near the town hall.
 */
import { scryptSync } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import {
  type BType,
  BUILDINGS,
  CAMPAIGN_DAYS,
  CRAFT_IDS,
  FEAT_KEYS,
  GIFTS,
  idx,
  MAP,
  TICKS_PER_DAY,
  UNIT_KINDS,
  UNITS,
} from '@mandat/shared';
import { apply } from '../sim/commands.ts';
import { step } from '../sim/engine.ts';
import { whisper } from '../sim/rumours.ts';
import { declareWar, enlist } from '../sim/war.ts';
import { deserialize, type Player, playerV2, playerV3, serialize } from '../sim/world.ts';
import { brew } from '../sim/wrath.ts';

const [out, from = new URL('../../test/fixtures/world-v5.json.gz', import.meta.url)] = process.argv
    .slice(2)
    .filter((a) => !a.startsWith('--')),
  war = process.argv.includes('--war');
if (!out) throw new Error('Dossier manquant');
const w = deserialize(gunzipSync(fs.readFileSync(from)).toString()),
  c = [...w.cities].sort((a, b) => b.pop - a.pop)[0],
  p: Player = {
    id: w.id(),
    name: 'Camille',
    salt: 'sel',
    hash: scryptSync('secret', 'sel', 32).toString('hex'),
    city: c.id,
    reputation: 62,
    terms: 1,
    lastSeen: w.tick,
    lastReal: 0,
    snap: null,
    ...playerV2(w.cities.length),
    ...playerV3(),
    home: c.id,
    admin: true,
  };
for (const q of w.cities) if (q.player) q.player = 0;
w.players = [p];
p.anchor[c.id] = 100;
c.player = p.id;
c.mayorAgent = 0;
c.mayorName = p.name;
c.promises = ['healthcare', 'safety'];
c.electionDay = w.day + CAMPAIGN_DAYS + 5;
const l = [...w.people(c.id)].filter((a) => w.age(a) > 20).sort((a, b) => b.tr.soc - a.tr.soc);
whisper(w, c, 'water', l[0]);
for (let i = 0; i < 7 * TICKS_PER_DAY; i++) step(w, { present: () => true });
c.crises = [];
// One monument of each kind, as near to the centre as the rules allow.
p.feats = [...FEAT_KEYS];
c.money = 200000;
for (const type of Object.keys(GIFTS) as BType[]) {
  if (!near(30).some(([x, y]) => apply(w, c, { k: 'build', type, x, y }, p).ok))
    console.log(`${BUILDINGS[type].name} : pas de place`);
}
// A neighbour was first to raise one of the marvels: the menu must say so.
for (const o of w.cities.filter((o) => o.founded && o.id !== c.id)) {
  const [had, knew] = [o.money, o.crafts.build];
  o.money = 400000;
  o.crafts.build = 2300;
  const done = near(24, o).some(([x, y]) => apply(w, o, { k: 'build', type: 'flatiron', x, y }).ok);
  o.money = had;
  o.crafts.build = knew;
  if (done) break;
}
for (const b of w.buildings.values()) if (b.type in GIFTS || b.type === 'flatiron') b.ready = 0;
c.money = 30000;
c.money = Math.max(c.money, 20000);
if (war) battlefield();
if (process.argv.includes('--sky')) {
  c.money = 90000;
  for (const v of w.veins) v.known |= 1 << c.id;
  brew(w, 'hurricane', c, 2 * TICKS_PER_DAY);
}
if (process.argv.includes('--calm')) {
  c.candidates = [];
  c.electionDay = w.day + 40;
}
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'world.json.gz'), gzipSync(serialize(w)));
console.log(
  `${c.name} : ${c.pop} habitants, ${c.council.length} sièges, ${c.candidates.length} candidats, ${w.rumours.length} rumeur(s)`,
);

/** A war at the gates: defences, a garrison of every kind, and an enemy column a few streets away. */
function battlefield() {
  const foe = w.cities.filter((o) => o.founded && o.id !== c.id).sort((a, b) => dist(a) - dist(b))[0];
  c.money = 400000;
  // A city that already knows how to build all of it.
  for (const k of CRAFT_IDS) c.crafts[k] = 2300;
  for (const type of ['barracks', 'arms', 'airbase', 'radar', 'nest', 'turret', 'pulse', 'sam'] as BType[]) {
    if (type === 'pulse' && !c.tech.done.includes('fusion')) c.tech.done.push('fusion');
    const r = near(22).find(([x, y]) => apply(w, c, { k: 'build', type, x, y }, p).ok);
    if (!r) console.log(`${BUILDINGS[type].name} : pas de place`);
  }
  for (const b of w.buildings.values()) if (b.city === c.id) b.ready = 0;
  declareWar(w, foe, c, 'land');
  const base = w.of(c.id, 'barracks')[0] ?? w.of(c.id, 'hall')[0],
    camp = w.of(foe.id, 'barracks')[0] ?? w.of(foe.id, 'hall')[0],
    land = UNIT_KINDS.filter((k) => UNITS[k].skin !== 'sea'),
    open = near(9).filter(([x, y]) => !w.at[idx(x, y)] && !w.isWater(idx(x, y)));
  land.concat(land, land).forEach((k, n) => {
    for (const [o, b, at] of [
      [c, base, open[n * 2 + 6]],
      [foe, camp, open[open.length - 1 - n * 2]],
    ] as const) {
      const u = enlist(w, o, k, b);
      if (!u || !at) continue;
      u.x = at[0] + 0.5;
      u.y = at[1] + 0.5;
      u.mode = 'route';
      u.xp = (n * 47) % 300;
      u.hp *= 1 - (n % 4) * 0.2;
      if (o === c) u.ord = { k: 'hold', x: u.x, y: u.y, fx: u.x, fy: u.y, dx: u.x, dy: u.y, foe: 0, target: 0 };
    }
  });
  c.money = 60000;
}
function dist(o: { x: number; y: number }) {
  return Math.hypot(o.x - c.x, o.y - c.y);
}
/** Cells around the town hall of a city, ours by default, closest first. */
function near(R: number, o = c): [number, number][] {
  const l: [number, number][] = [];
  for (let y = Math.max(1, o.y - R); y < Math.min(MAP - 2, o.y + R); y++)
    for (let x = Math.max(1, o.x - R); x < Math.min(MAP - 2, o.x + R); x++) l.push([x, y]);
  return l.sort((a, b) => Math.hypot(a[0] - o.x, a[1] - o.y) - Math.hypot(b[0] - o.x, b[1] - o.y));
}
