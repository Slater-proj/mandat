/**
 * School for generals: npm run manoeuvres [-- --rounds 2 --matches 4000 --jobs 3]
 * Marks only, against fixed doctrines: npm run manoeuvres -- --exam [--from 200000]
 *
 * Two armies drawn at random meet on a real map, with the battlefield of the game itself. Each general
 * follows a posture, drawn at random at first, and writes down every two days what it sees and what it is doing. Once the war is over, the network
 * learns to foretell the outcome of each choice from those notes (gradient descent on every note, both sides). The next
 * round is fought by generals who mostly follow it. No library, no GPU: a few minutes on a laptop, and the result is
 * two hundred numbers.
 */
import { fork } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { type BType, POSTURE_KEYS, TICKS_PER_DAY, UNITS, type UnitKind } from '@mandat/shared';
import { createWorld, step } from '../sim/engine.ts';
import { Rng } from '../sim/rng.ts';
import { drift, judge, survey, T_HID, T_IN, T_OUT, T_SIZE } from '../sim/tactics.ts';
import { DRILLED } from '../sim/tactics-weights.ts';
import { atWar, declareWar, edge, enlist, round } from '../sim/war.ts';
import { type City, deserialize, serialize, type World } from '../sim/world.ts';

const arg = (n: string, d: number) => {
  const i = process.argv.indexOf(`--${n}`);
  return i < 0 ? d : Number(process.argv[i + 1]);
};
const SEEDS = [11, 29],
  DAYS = 26;
/** Two towns old enough to have streets and buildings, saved once and loaded for each match. */
const arenas = new Map<number, string>();
function arena(seed: number): World {
  let s = arenas.get(seed);
  if (!s) {
    const w = createWorld(seed);
    for (let i = 0; i < 80 * TICKS_PER_DAY; i++) step(w, { present: () => false });
    s = serialize(w);
    arenas.set(seed, s);
  }
  return deserialize(s);
}
/** Puts a building down wherever it fits near the town, without asking anybody. */
function plant(w: World, c: City, t: BType, r: Rng): void {
  for (let k = 0; k < 400; k++) {
    const x = c.x + r.int(-13, 13),
      y = c.y + r.int(-13, 13),
      f = w.footprint(x, y, 1);
    if (f.some((i) => w.owner[i] !== c.id + 1 || w.at[i] || w.road[i] || w.isWater(i))) continue;
    const b = w.addBuilding(c.id, t, x, y, 1);
    b.ready = 0;
    b.on = true;
    return;
  }
}
/** One line of a general's notebook: what it saw, the posture taken, and how the war ended for it. */
type Note = [seen: number[], posture: number, outcome: number];
/** Ticks between two notes, and the odds of changing one's mind there while exploring. */
const PHASE = 2 * TICKS_PER_DAY,
  SWITCH = 0.12;
const MIX: UnitKind[] = ['inf', 'inf', 'rocket', 'tank', 'tank', 'art', 'aa', 'heli', 'heavy', 'eng'];
/**
 * One war. Returns the result for the first general, -1 to 1. With `notes`, both sides explore: a share `wild` of their
 * postures is drawn at random, and everything they saw is written down.
 */
export function match(
  first: number[],
  second: number[],
  seed: number,
  notes?: Note[],
  wild = 0,
  staff = false,
): number {
  // Two seeds in a row are the same battle with the generals swapped: luck of the draw cancels out.
  const deal = seed >> 1,
    r = new Rng(deal * 7919 + 1),
    w = arena(SEEDS[deal % SEEDS.length]),
    [i, j] = r.pick([
      [1, 2],
      [2, 3],
      [3, 1],
    ]),
    // The same general attacks in one match and defends in the next.
    a = w.cities[i],
    b = w.cities[j],
    own = seed % 2 ? a : b;
  w.units.clear();
  w.wars = [];
  for (const c of [a, b]) {
    c.general.w = c === own ? first : second;
    // Only the first general may use the map table, and only when asked to.
    c.general.blind = !(staff && c === own);
    c.crises = [];
    c.money = 20000;
    let left = r.range(16000, 34000) * (c === a ? 1.25 : 1);
    plant(w, c, 'barracks', r);
    const home = w.of(c.id, 'barracks')[0] ?? w.of(c.id, 'hall')[0];
    for (let n = 0; left > 900 && n < 30; n++) {
      const k = r.pick(MIX);
      if (UNITS[k].cost > left) continue;
      left -= UNITS[k].cost;
      enlist(w, c, k, home);
    }
    for (let n = r.int(0, c === b ? 6 : 2); n > 0; n--) plant(w, c, r.pick(['nest', 'turret', 'turret', 'sam']), r);
  }
  declareWar(w, a, b, 'tribute');
  const k = w.wars[0];
  for (const c of [a, b]) c.general.seed = 0;
  let last = 0;
  const s = own === a ? 1 : -1,
    book: { c: City; f: number[]; p: number }[] = [];
  for (let t = 0; t < DAYS * TICKS_PER_DAY && w.wars.length; t++) {
    w.tick++;
    w.fx = [];
    if (notes && t % PHASE === 0)
      for (const c of [a, b]) {
        const f = survey(w, k, c),
          v = judge(c === own ? first : second, f),
          // One idea is followed through: what a posture is worth only shows after many days.
          keep = book.findLast((n) => n.c === c)?.p,
          p =
            keep !== undefined && !r.chance(SWITCH)
              ? keep
              : r.chance(wild)
                ? r.int(0, T_OUT - 1)
                : v.indexOf(Math.max(...v));
        c.general.w = stubborn(p);
        book.push({ c, f, p });
      }
    last = edge(w, k, a.id);
    round(w);
  }
  let v = 0;
  if (atWar(w, a.id)) v = Math.max(-0.5, Math.min(0.5, (last * s) / 60));
  else {
    const news = w.news.filter((n) => n.kind === 'war').at(-1)?.text ?? '';
    if (news.includes(`${own.name} l’emporte`)) v = 1;
    else if (news.includes('l’emporte')) v = -1;
  }
  for (const n of book) notes!.push([n.f, n.p, n.c === own ? v : -v]);
  return v;
}
/** A general who only knows one trick. */
export const stubborn = (p: number) => {
  const w = new Array(T_SIZE).fill(0);
  w[T_IN * T_HID + T_HID + T_HID * T_OUT + p] = 5;
  return w;
};

/**
 * Teaches the network to foretell the outcome of the posture taken, note after note (Adam, small batches). Only the
 * output of that posture is corrected: nobody knows what the others would have given.
 */
export function learn(from: number[], notes: Note[], passes: number, r: Rng): number[] {
  const w = [...from],
    m = new Float64Array(T_SIZE),
    q = new Float64Array(T_SIZE),
    g = new Float64Array(T_SIZE),
    B = T_IN * T_HID,
    O = B + T_HID,
    C = O + T_HID * T_OUT,
    BATCH = 128,
    h = new Float64Array(T_HID),
    slope = new Float64Array(T_HID);
  let step = 0;
  const total = Math.ceil((passes * notes.length) / BATCH);
  for (; step < total; ) {
    g.fill(0);
    for (let n = 0; n < BATCH; n++) {
      const [f, p, y] = notes[r.int(0, notes.length - 1)];
      let out = w[C + p];
      for (let j = 0; j < T_HID; j++) {
        let s = w[B + j];
        for (let i = 0; i < T_IN; i++) s += w[j * T_IN + i] * f[i];
        const a = 1 + Math.abs(s);
        h[j] = s / a;
        slope[j] = 1 / (a * a);
        out += w[O + p * T_HID + j] * h[j];
      }
      const e = (out - y) / BATCH;
      g[C + p] += e;
      for (let j = 0; j < T_HID; j++) {
        const back = e * w[O + p * T_HID + j] * slope[j];
        g[O + p * T_HID + j] += e * h[j];
        g[B + j] += back;
        for (let i = 0; i < T_IN; i++) g[j * T_IN + i] += back * f[i];
      }
    }
    step++;
    const rate = 0.004 * (1 - step / (total + 1));
    for (let i = 0; i < T_SIZE; i++) {
      m[i] = m[i] * 0.9 + g[i] * 0.1;
      q[i] = q[i] * 0.999 + g[i] * g[i] * 0.001;
      w[i] -= (rate * (m[i] / (1 - 0.9 ** step))) / (Math.sqrt(q[i] / (1 - 0.999 ** step)) + 1e-8);
    }
  }
  return w;
}

interface Order {
  id: number;
  a: number[];
  b: number[];
  seed: number;
  wild: number;
  staff: boolean;
}
interface Report {
  id: number;
  v: number;
  notes: Note[];
}
if (process.send) {
  process.on('message', (m: Order) => {
    const notes: Note[] = [],
      v = match(m.a, m.b, m.seed, m.wild ? notes : undefined, m.wild, m.staff);
    process.send!({ id: m.id, v, notes });
  });
} else if (process.argv[1] === fileURLToPath(import.meta.url)) await school();

async function school() {
  const jobs = arg('jobs', 3),
    kids = Array.from({ length: jobs }, () => fork(fileURLToPath(import.meta.url), { execArgv: process.execArgv })),
    wait = new Map<number, (r: Report) => void>();
  let next = 0;
  for (const k of kids)
    k.on('message', (m: Report) => {
      wait.get(m.id)?.(m);
      wait.delete(m.id);
    });
  const play = (a: number[], b: number[], seed: number, wild = 0, staff = false) =>
    new Promise<Report>((ok) => {
      const id = next++;
      wait.set(id, ok);
      kids[id % jobs].send({ id, a, b, seed, wild, staff } satisfies Order);
    });
  const exam = async (w: number[], from: number, n: number, staff = false) => {
    const out: Record<string, number> = {};
    let sum = 0;
    for (let p = 0; p < T_OUT; p++) {
      const l = await Promise.all(Array.from({ length: n }, (_, i) => play(w, stubborn(p), from + i, 0, staff))),
        v = l.reduce((x, y) => x + y.v, 0) / n;
      out[POSTURE_KEYS[p]] = Math.round(v * 100) / 100;
      sum += v / T_OUT;
    }
    return { ...out, moyenne: Math.round(sum * 1000) / 1000 };
  };
  if (process.argv.includes('--exam')) {
    // Battles used neither for training nor for tuning.
    const n = arg('matches', 60),
      from = arg('from', 200000);
    console.log('Intuition et imagination, contre chaque doctrine (-1 à 1) :', await exam(DRILLED, from, n, true));
    console.log('Intuition seule :', await exam(DRILLED, from, n));
    for (const p of [0, 1]) console.log(`Toujours « ${POSTURE_KEYS[p]} » :`, await exam(stubborn(p), from, n));
  } else {
    const rounds = arg('rounds', 2),
      each = arg('matches', 4000),
      r = new Rng(5),
      notes: Note[] = [];
    let w = drift(3).map((x) => x * 0.25),
      champion = w,
      top = -1;
    for (let g = 0; g < rounds; g++) {
      // Everything at random first, then mostly what was learnt, against others who learnt the same.
      const l = await Promise.all(Array.from({ length: each }, (_, i) => play(w, w, g * each + i, g ? 0.35 : 1)));
      for (const x of l) notes.push(...x.notes);
      w = learn(w, notes, 14, r);
      // Battles never seen in training decide which general is kept.
      const e = await exam(w, 50000, 40);
      console.log(`Tour ${g + 1} sur ${rounds}, ${notes.length} notes :`, e);
      if (e.moyenne > top) {
        top = e.moyenne;
        champion = w;
      }
    }
    w = champion.map((x) => Math.round(x * 1000) / 1000);
    fs.writeFileSync(
      new URL('../sim/tactics-weights.ts', import.meta.url),
      `// biome-ignore-all lint/suspicious/noApproximativeNumericConstant: numbers found by training\n/** Weights of a general fresh out of school. Written by \`npm run manoeuvres\`: do not edit by hand. */\nexport const DRILLED: number[] = [\n  ${w.join(', ')},\n];\n`,
    );
    console.log('Examen final :', await exam(w, 90000, 60));
    console.log('Assaut permanent, pour comparer :', await exam(stubborn(0), 90000, 60));
  }
  for (const k of kids) k.kill();
}
