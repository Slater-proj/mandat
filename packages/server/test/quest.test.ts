import {
  BUILDINGS,
  CHAPTERS,
  ENDINGS,
  FEAT_KEYS,
  FEATS,
  featOf,
  GIFTS,
  linesFor,
  type Mark,
  SCENARIO_KEYS,
  SCENARIOS,
  tell,
} from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { apply } from '../src/sim/commands.ts';
import { family } from '../src/sim/engine.ts';
import { met, questAct, questDTO, questsDaily } from '../src/sim/quest.ts';
import { deserialize, type Player, serialize, staked, type World } from '../src/sim/world.ts';
import { run, same, withPlayer } from './helpers.ts';

const always = () => true;
/** Lets a day of objectives pass without simulating the city. */
const day = (w: World, online: (p: Player) => boolean = always) => {
  w.tick += 144;
  questsDaily(w, online);
};
/** A grown city where every aim of the story can be declared reached. */
function grown(seed = 42) {
  const x = withPlayer(seed);
  run(x.w, 40);
  return x;
}
function satisfy({ w, c }: ReturnType<typeof withPlayer>) {
  Object.assign(c, { pop: 999, trust: 90, mood: 90, crime: 2, money: 90000, homeless: 0, river: 95 });
  Object.assign(c, { employed: c.adults, power: [500, 100] });
  c.cover.health = 100;
  for (const t of ['clinic', 'school', 'fire', 'police', 'courthouse'] as const)
    if (!w.of(c.id, t).length) {
      const b = w.of(c.id, 'res').at(-1)!;
      b.type = t;
      b.lv = 1;
      w.bVersion++;
    }
  for (const b of w.buildings.values()) b.ready = 0;
}
/** Plays the whole campaign with the same choice every time, or a list of them. */
function play(x: ReturnType<typeof withPlayer>, pick: (step: number) => number) {
  questAct(x.w, x.p, { k: 'quest', id: 'story' });
  satisfy(x);
  for (let i = 0; i < 80 && x.p.quest && !x.p.quest.ending; i++) {
    if (x.p.quest.scene) expect(questAct(x.w, x.p, { k: 'scene', choice: pick(x.p.quest.step) }).ok).toBe(true);
    satisfy(x);
    day(x.w);
  }
  return x.p.quest!;
}

describe('contenu des objectifs', () => {
  it('chaque texte se lit en entier, quels que soient les choix', () => {
    const marks = CHAPTERS.flatMap((s) => s.choices.map((q) => q.mark)),
      q = {
        city: 'Belle-Rive',
        cast: { press: { id: 1, name: 'Ana', sex: 1, age: 30 }, old: { id: 2, name: 'Paul', sex: 0, age: 80 } },
      };
    expect(new Set(marks).size).toBe(21);
    for (const set of [[], marks] as Mark[][])
      for (const s of [...CHAPTERS, ...Object.values(ENDINGS)]) {
        const l = linesFor(s.lines, set).map((t) => tell(t, q));
        expect(l.length).toBeGreaterThan(1);
        for (const t of l) expect(t).not.toMatch(/[$[\]|]|undefined/);
      }
    expect(tell('$press est ressorti[press:|e], $old est ressorti[old:|e]', q)).toBe(
      'Ana est ressortie, Paul est ressorti',
    );
  });
  it('chaque monument se mérite, et chaque ambition a un but', () => {
    // A prototype is no reward: a town draws as many as it finds materials.
    const wonders = Object.entries(BUILDINGS).filter(([k, d]) => d.cat === 'wonder' && k !== 'proto');
    expect(wonders.length).toBe(Object.keys(GIFTS).length);
    for (const k of FEAT_KEYS) expect(featOf(k).aims.length > 0 || k === 'truth').toBe(true);
    for (const k of SCENARIO_KEYS) {
      const d = SCENARIOS[k].days;
      if (d) expect(d[0] < d[1] && d[1] < d[2]).toBe(true);
    }
  });
});

describe('ce qui est payé une fois ne l’est pas deux', () => {
  it('abandonner la course à la métropole rend l’avance de la région', () => {
    const { w, p, c } = withPlayer();
    c.pop = 70;
    c.money = 30000;
    for (let i = 0; i < 4; i++) {
      questAct(w, p, { k: 'quest', id: 'rush' });
      day(w);
      questAct(w, p, { k: 'quest', id: '' });
    }
    expect(c.money).toBe(30000);
  });
  it('recommencer une campagne ne reverse ni prime, ni pot-de-vin, ni renommée', () => {
    const x = grown(),
      { w, p, c } = x;
    satisfy(x);
    c.pop = 999;
    let paid = false;
    const act = () => {
      questAct(w, p, { k: 'quest', id: 'empire' });
      questAct(w, p, { k: 'scene', choice: 0 });
      paid = questDTO(w, p)!.paid;
      for (let i = 0; i < 3; i++) day(w);
      const step = p.quest!.step;
      questAct(w, p, { k: 'quest', id: '' });
      return step;
    };
    expect(act()).toBe(1);
    const { money } = c,
      { fame } = p;
    expect(paid).toBe(false);
    expect(act()).toBe(1);
    // The screen no longer promises it either.
    expect(paid).toBe(true);
    expect(c.money).toBe(money);
    expect(p.fame).toBe(fame);
    // The first scene of the story is answered at once: it would be a mine of talents.
    for (let i = 0; i < 6; i++) {
      questAct(w, p, { k: 'quest', id: 'story' });
      questAct(w, p, { k: 'scene', choice: 0 });
      questAct(w, p, { k: 'quest', id: '' });
    }
    expect(p.fame).toBe(fame + 40);
  });
  it('une médaille déjà gagnée ne rapporte plus rien', () => {
    const { w, p, c } = withPlayer();
    const win = () => {
      questAct(w, p, { k: 'quest', id: 'debt' });
      c.pop = 70;
      day(w);
      c.trust = 80;
      c.money = 30000;
      for (let i = 0; i < 4; i++) day(w);
      expect(p.quest).toMatchObject({ ending: 'won', medal: 1 });
      questAct(w, p, { k: 'scene', choice: 0 });
    };
    win();
    const { fame, reputation } = p;
    win();
    expect(p.fame).toBe(fame);
    expect(p.reputation).toBe(reputation);
  });
  it('« La caisse est vide » n’efface pas une dette plus lourde', () => {
    const { w, p, c } = withPlayer();
    questAct(w, p, { k: 'quest', id: 'debt' });
    c.pop = 70;
    c.money = -40000;
    day(w);
    expect(c.money).toBe(-40000);
  });
  it('le quatrième chapitre s’ouvre même sans mairie debout', () => {
    const x = grown(),
      { w, p, c } = x;
    questAct(w, p, { k: 'quest', id: 'story' });
    satisfy(x);
    Object.assign(p.quest!, { step: 3, scene: false, since: 0 });
    w.removeBuilding(w.of(c.id, 'hall')[0]);
    expect(() => day(w)).not.toThrow();
    expect(p.quest!.step).toBe(4);
  });
});

describe('campagne', () => {
  it('avance avec la ville, engage de vrais habitants et attend une réponse', () => {
    const x = grown(),
      { w, p, c } = x;
    expect(questAct(w, p, { k: 'quest', id: 'story' }).ok).toBe(true);
    expect(questAct(w, p, { k: 'quest', id: 'debt' }).ok).toBe(false);
    satisfy(x);
    // Unanswered, the first scene waits for ever.
    for (let i = 0; i < 9; i++) day(w);
    expect(p.quest!.step).toBe(0);
    questAct(w, p, { k: 'scene', choice: 0 });
    for (let i = 0; i < 4; i++) {
      satisfy(x);
      day(w);
    }
    expect(p.quest).toMatchObject({ step: 1, scene: true, marks: ['kept'] });
    const a = w.agents.get(p.quest!.cast.press!)!;
    expect(a.city).toBe(c.id);
    expect(a.story.some(([, t]) => t.includes('Vauclair'))).toBe(true);
    expect(questDTO(w, p)!.cast.press!.name).toBe(w.name(a));
    // The part is taken over when the person disappears.
    a.city = 1;
    day(w);
    expect(p.quest!.cast.press).not.toBe(a.id);
  });
  it('mène à quatre fins différentes selon les choix', () => {
    const best = [0, 0, 2, 2, 0, 0, 0],
      soft = [0, 1, 0, 1, 1, 1, 1],
      worst = [2, 2, 1, 0, 2, 2, 1];
    const x = grown(),
      won = play(x, (s) => best[s]);
    expect(won.ending).toBe('justice');
    expect(x.p.feats).toContain('truth');
    expect(x.p.medals.story).toBe(1);
    expect(questAct(x.w, x.p, { k: 'scene', choice: 0 }).ok).toBe(true);
    expect(x.p.quest).toBeNull();
    expect(play(grown(), (s) => soft[s]).ending).toBe('doubt');
    const y = grown();
    expect(play(y, (s) => worst[s]).ending).toBe('ashes');
    expect(y.p.feats).not.toContain('truth');
    expect(play(grown(), (s) => (s === 6 ? 2 : best[s])).ending).toBe('silence');
  });
  it('un choix trop cher est refusé sans rien changer', () => {
    const { w, p, c } = grown();
    questAct(w, p, { k: 'quest', id: 'story' });
    Object.assign(p.quest!, { step: 2 });
    c.money = 100;
    expect(questAct(w, p, { k: 'scene', choice: 0 }).ok).toBe(false);
    expect(p.quest).toMatchObject({ scene: true, marks: [], proof: 0 });
    expect(c.money).toBe(100);
  });
  it('un secret reste un secret : le joueur ne voit jamais le poids de ses preuves', () => {
    const { w, p } = grown();
    questAct(w, p, { k: 'quest', id: 'story' });
    expect(questDTO(w, p)).not.toHaveProperty('proof');
  });
});

describe('défis', () => {
  it('le chronomètre attend que la ville vive, puis que le joueur soit là', () => {
    const { w, p, c } = withPlayer();
    questAct(w, p, { k: 'quest', id: 'debt' });
    // The empty site received a first district.
    expect(w.of(c.id, 'wind').length).toBe(2);
    day(w);
    expect(p.quest!.start).toBe(-1);
    c.pop = 70;
    day(w);
    expect(c.money).toBeLessThan(-10000);
    const s = p.quest!.start;
    for (let i = 0; i < 5; i++) day(w, () => false);
    expect(w.day - p.quest!.start).toBe(w.day - s - 5);
  });
  it('se gagne quand tout tient ensemble, avec une médaille selon le temps', () => {
    const { w, p, c } = withPlayer();
    questAct(w, p, { k: 'quest', id: 'debt' });
    c.pop = 70;
    day(w);
    c.trust = 80;
    c.money = 30000;
    day(w);
    c.trust = 10;
    day(w);
    expect(p.quest!.held).toBe(0);
    c.trust = 80;
    for (let i = 0; i < 3; i++) day(w);
    expect(p.quest).toMatchObject({ ending: 'won', medal: 1 });
    expect(p.medals.debt).toBe(1);
    day(w);
    expect(p.feats).toContain('medal');
  });
  it('se perd à la fin du temps, ou avec la mairie', () => {
    const { w, p, c } = withPlayer();
    questAct(w, p, { k: 'quest', id: 'rush' });
    c.pop = 70;
    for (let i = 0; i < 103; i++) day(w);
    expect(p.quest!.ending).toBe('lost');
    questAct(w, p, { k: 'scene', choice: 0 });
    questAct(w, p, { k: 'quest', id: 'debt' });
    c.player = 0;
    p.city = -1;
    day(w);
    expect(p.quest!.ending).toBe('lost');
    expect(p.medals).toEqual({});
  });
  it('la reconquête se joue sans mairie, et finit dans un bureau', () => {
    const { w, p, c } = withPlayer();
    expect(questAct(w, p, { k: 'quest', id: 'comeback' }).ok).toBe(false);
    c.player = 0;
    p.city = -1;
    p.mode = 'citizen';
    expect(questAct(w, p, { k: 'quest', id: 'comeback' }).ok).toBe(true);
    day(w);
    expect(p.quest!.ending).toBe('');
    p.city = 0;
    c.player = p.id;
    day(w);
    expect(p.quest!.ending).toBe('won');
  });
  it('la ville du parrain et le poumon noir changent vraiment la ville', () => {
    const { w, p, c } = grown();
    while (c.pop < 60) family(w, c);
    questAct(w, p, { k: 'quest', id: 'godfather' });
    day(w);
    expect(c.mafia.power).toBeGreaterThan(50);
    expect(c.gangs.length).toBeGreaterThan(0);
    for (const g of c.gangs) for (const id of g.members) expect(w.agents.get(id)!.gang).toBe(g.id);
    questAct(w, p, { k: 'quest', id: '' });
    questAct(w, p, { k: 'quest', id: 'lungs' });
    day(w);
    expect(w.of(c.id, 'coal').length).toBeGreaterThan(0);
    expect(w.of(c.id, 'wind').length).toBe(0);
  });
});

describe('ambitions et monuments', () => {
  it('une ambition réalisée débloque son monument, un seul par ville', () => {
    const { w, p, c } = grown();
    c.money = 90000;
    // Land set aside for a project of the town is not free.
    const kept = staked(w, c);
    const free = () => {
      for (let r = 2; r < 24; r++)
        for (let y = c.y - r; y <= c.y + r; y++)
          for (let x = c.x - r; x <= c.x + r; x++) {
            const i = y * 160 + x;
            if (
              w.owner[i] === c.id + 1 &&
              !kept.has(i) &&
              !w.at[i] &&
              !w.road[i] &&
              !w.isWater(i) &&
              w.roadBeside(x, y, 1) >= 0
            )
              return { x, y };
          }
      throw new Error('Pas de place');
    };
    const build = () => apply(w, c, { k: 'build', type: 'fountain', ...free() }, p);
    p.feats = [];
    expect(build().msg).toContain(FEATS.village.name);
    c.pop = 61;
    expect(met(w, p, FEATS.village.aims[0])).toBe(true);
    day(w);
    expect(p.feats).toContain('village');
    expect(build().ok).toBe(true);
    expect(build().msg).toBe('Un seul par ville');
  });
  it('tout cela se sauvegarde', () => {
    const { w, p } = grown();
    questAct(w, p, { k: 'quest', id: 'story' });
    questAct(w, p, { k: 'scene', choice: 1 });
    run(w, 3);
    const s = serialize(w);
    same(serialize(deserialize(s)), s);
    expect(deserialize(s).players[0].quest).toEqual(p.quest);
  });
});
