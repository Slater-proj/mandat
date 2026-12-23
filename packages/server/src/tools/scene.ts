/**
 * Prepares a lively world for browser tests: a mayor in office, a council, a campaign under way and a rumour in town.
 * Usage: tsx packages/server/src/tools/scene.ts <data folder> [save to start from]
 */
import { scryptSync } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { CAMPAIGN_DAYS, TICKS_PER_DAY } from '@mandat/shared';
import { step } from '../sim/engine.ts';
import { whisper } from '../sim/rumours.ts';
import { deserialize, type Player, playerV2, playerV3, serialize } from '../sim/world.ts';

const [out, from = new URL('../../test/fixtures/world-v5.json.gz', import.meta.url)] = process.argv.slice(2);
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
c.money = Math.max(c.money, 20000);
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'world.json.gz'), gzipSync(serialize(w)));
console.log(
  `${c.name} : ${c.pop} habitants, ${c.council.length} sièges, ${c.candidates.length} candidats, ${w.rumours.length} rumeur(s)`,
);
