/** Translates the internal world into what the client sees. Never expose another city's secrets here. */
import {
  type AgentDTO,
  BUILDINGS,
  type BuildingDTO,
  type BuildingInfoDTO,
  type CityDTO,
  COM_NAMES,
  IND_NAMES,
  type MeDTO,
  type PersonLine,
  RES_NAMES,
  UNITS,
  type UnitKind,
  type WarDTO,
} from '@mandat/shared';
import { BRAIN_ACTS } from './sim/brain.ts';
import { crisisDTO } from './sim/crises.ts';
import { thought } from './sim/thoughts.ts';
import { might, slots, unitsOf } from './sim/war.ts';
import type { Agent, Building, City, Player, World } from './sim/world.ts';

const r = Math.round;
export const buildingDTO = (b: Building): BuildingDTO => ({
  id: b.id,
  type: b.type,
  x: b.x,
  y: b.y,
  lv: b.lv,
  v: b.v,
  city: b.city,
  on: b.on ? 1 : 0,
  fire: b.fire ? 1 : 0,
  g: b.g,
  s: b.s,
  e: b.e,
  f: b.f,
  hp: r(b.hp),
});
export const warsDTO = (w: World): WarDTO[] =>
  w.wars.map((k) => ({
    id: k.id,
    a: k.a,
    b: k.b,
    goal: k.goal,
    start: k.start,
    fatigue: [r(k.fatigue[0]), r(k.fatigue[1])],
    land: k.land,
    dead: k.dead,
    losses: k.losses,
  }));
export function trend(c: City, tick = 0): string {
  if (!c.founded) return 'Site vierge';
  if (!c.linked) return 'Isolée du monde';
  if (tick < c.alert) return 'Sous les bombes';
  if (c.crises.length) return 'Sous tension';
  if (c.candidates.length) return 'En campagne';
  if (c.money < 0) return 'Endettée';
  if (c.crime > 30) return 'Dangereuse';
  if (c.mafia.power > 45) return 'Sous influence';
  if (c.trust < 35) return 'En colère';
  if (c.mood > 68) return 'Heureuse';
  if (c.demand[0] > 40) return 'En plein essor';
  return 'Stable';
}
export function cityDTO(w: World, c: City, p: Player | null, hist: boolean): CityDTO {
  const f = [0, 0, 0, 0],
    op = [0, 0, 0, 0, 0];
  let n = 0;
  for (const a of w.people(c.id)) {
    f[a.faith]++;
    for (let i = 0; i < 5; i++) op[i] += a.op[i];
    n++;
  }
  const o: CityDTO = {
    id: c.id,
    name: c.name,
    x: c.x,
    y: c.y,
    mayor: c.mayorName,
    mayorPlayer: c.player > 0,
    founded: c.founded,
    linked: c.linked,
    pop: c.pop,
    homeless: c.homeless,
    adults: c.adults,
    employed: c.employed,
    unemployment: c.adults ? r(100 * (1 - c.employed / Math.max(1, c.adults - c.seniors))) : 0,
    kids: c.kids,
    seniors: c.seniors,
    vacancy: Math.max(0, c.cap - c.pop),
    jobs: c.jobs,
    mood: r(c.mood),
    trust: r(c.trust),
    crime: r(c.crime),
    pollution: r(c.pollution),
    edu: r(c.edu),
    health: r(c.health),
    traffic: r(c.traffic),
    cars: c.cars,
    money: r(c.money),
    income: c.income,
    expense: c.expense,
    taxes: c.taxes,
    policies: c.policies,
    school: c.school,
    schooled: c.schooled,
    cover: c.cover,
    power: c.power,
    water: c.water,
    demand: c.demand.map(r) as [number, number, number],
    prison: [c.prisoners, c.prisonCap],
    mafia: { name: c.mafia.name, power: r(c.mafia.power) },
    gangs: c.gangs.map((g) => ({
      id: g.id,
      name: g.name,
      members: g.members.length,
      power: r(g.power),
      x: g.x,
      y: g.y,
    })),
    faiths: f,
    opinions: op.map((x) => r(x / Math.max(1, n))),
    election: {
      day: c.electionDay,
      campaign: c.candidates.length > 0,
      candidates: c.candidates.map((k) => ({
        id: k.id,
        name: k.name,
        promises: k.promises,
        poll: k.poll,
        player: k.player > 0,
        incumbent: k.player ? k.player === c.player : !c.player && k.id === c.mayorAgent,
        you: !!p && k.player === p.id,
      })),
    },
    promises: c.promises,
    mandate: c.mandate,
    land: c.land,
    relations: c.relations.map(r),
    trend: trend(c, w.tick),
    plu: c.plu,
    tech: { ...c.tech, pts: r(c.tech.pts) },
    army: Object.fromEntries((Object.keys(UNITS) as UnitKind[]).map((k) => [k, 0])) as Record<UnitKind, number>,
    might: r(might(w, c.id)),
    allies: c.allies,
    shelter: c.shelter,
    culture: { lessons: c.lessons, steps: c.brain.steps, error: r(c.brain.err * 1000) / 1000 },
  };
  // Other cities' submarines stay secret.
  for (const u of unitsOf(w, c.id)) if (u.k !== 'sub' || (p && c.player === p.id)) o.army[u.k]++;
  if (hist) {
    o.history = c.history;
    o.annals = c.annals;
  }
  if (p && c.player === p.id)
    o.mine = {
      stance: c.stance,
      rally: c.rally,
      mines: c.mines,
      slots: slots(w, c),
      secret: r(c.secret),
      dirt: r(c.dirt),
      pact: c.mafia.pact,
      crises: c.crises.map((k) => crisisDTO(c, k)),
      deputy: c.deputy,
      cooldowns: Object.fromEntries(
        Object.entries(c.cool)
          .filter(([k]) => k.startsWith(`${p.id}:`))
          .map(([k, v]) => [k.split(':')[1], Math.max(0, v - w.day)]),
      ),
    };
  return o;
}
export const meDTO = (w: World, p: Player, canLapse = false): MeDTO => ({
  id: p.id,
  name: p.name,
  city: p.city,
  reputation: r(p.reputation),
  terms: p.terms,
  candidate: w.cities.find((c) => c.candidates.some((k) => k.player === p.id))?.id ?? -1,
  anchor: w.cities.map((c) => r(p.anchor[c.id] ?? 0)),
  home: p.home,
  job: p.job,
  fund: r(p.fund),
  ban: Math.max(0, p.ban - w.day),
  cooldowns: Object.fromEntries(Object.entries(p.cool).map(([k, v]) => [k, Math.max(0, v - w.day)])),
  canLapse,
});
const line = (w: World, a: Agent): PersonLine => {
  const g = w.age(a),
    c = w.cities[a.city];
  return {
    id: a.id,
    name: w.name(a),
    age: g,
    job: a.title || (g < 18 ? 'élève' : g >= 64 ? 'à la retraite' : 'sans emploi'),
    mood: r(a.mood),
    tag:
      a.id === c.mayorAgent
        ? 'maire'
        : a.id === c.deputy.agent
          ? 'bras droit'
          : c.candidates.some((k) => k.id === a.id)
            ? 'candidat·e'
            : a.jail
              ? 'en prison'
              : a.gang
                ? 'gang'
                : a.home
                  ? ''
                  : 'sans-abri',
  };
};
export function agentDTO(w: World, a: Agent | undefined): AgentDTO | null {
  if (!a) return null;
  const nm = (id: number): [number, string] => {
      const q = w.agents.get(id);
      return q ? [id, w.name(q)] : [0, 'Disparu·e'];
    },
    b = w.buildings.get(a.at),
    l = line(w, a);
  return {
    id: a.id,
    name: w.name(a),
    sex: a.sex,
    age: w.age(a),
    city: a.city,
    job: l.job,
    wage: a.wage,
    work: a.job,
    home: a.home,
    edu: a.edu,
    money: r(a.money),
    car: a.car,
    faith: a.faith,
    devotion: a.devotion,
    hobby: a.hobby,
    act: a.act,
    place: b ? name(b) : 'Dehors',
    at: a.at,
    needs: Object.fromEntries(Object.entries(a.need).map(([k, v]) => [k, r(v)])),
    mood: r(a.mood),
    trust: r(a.trust),
    op: a.op.map(r),
    traits: Object.fromEntries(Object.entries(a.tr).map(([k, v]) => [k, r(v)])),
    why: a.why,
    thought: thought(w, a),
    mem: [...a.mem].reverse(),
    partner: a.partner ? nm(a.partner) : null,
    kids: a.kids.map(nm).filter((x) => x[0]),
    parents: a.parents.map(nm).filter((x) => x[0]),
    friends: a.friends.filter((f) => w.agents.has(f[0])).map((f) => [...nm(f[0]), r(f[1])] as [number, string, number]),
    habits: a.hab
      .map((v, i) => [BRAIN_ACTS[i] as string, v] as [string, number])
      .filter((x) => Math.abs(x[1]) > 0.8)
      .sort((x, y) => Math.abs(y[1]) - Math.abs(x[1]))
      .slice(0, 5),
    gang: w.cities[a.city].gangs.find((g) => g.id === a.gang)?.name ?? '',
    jail: a.jail > 0,
    record: a.record,
    alive: true,
    vote: w.cities[a.city].candidates.length ? a.vote : '',
  };
}
export const name = (b: Building) =>
  (b.type === 'res' ? RES_NAMES : b.type === 'com' ? COM_NAMES : b.type === 'ind' ? IND_NAMES : null)?.[b.lv - 1] ??
  BUILDINGS[b.type].name;
export function buildingInfo(w: World, b: Building | undefined): BuildingInfoDTO | null {
  if (!b) return null;
  const L = (ids: number[]) =>
      ids
        .map((i) => w.agents.get(i)!)
        .filter(Boolean)
        .map((a) => line(w, a)),
    o = w.agents.get(b.owner),
    i = w.cellOf(b);
  return {
    id: b.id,
    type: b.type,
    name: name(b),
    city: b.city,
    lv: b.lv,
    on: b.on,
    why: b.fire ? 'En feu !' : b.why,
    residents: L(b.res),
    workers: L(b.work),
    cap: w.cap(b),
    jobs: w.jobsOf(b),
    owner: o ? w.name(o) : '',
    cash: r(b.cash),
    value: r(w.value[i]),
    pollution: r(w.pollution[i]),
  };
}
export function people(w: World, city: number, q: string): { list: PersonLine[]; total: number } {
  const s = q.trim().toLowerCase(),
    l: PersonLine[] = [];
  for (const a of w.people(city)) {
    const x = line(w, a);
    if (!s || `${x.name} ${x.job} ${x.tag}`.toLowerCase().includes(s)) l.push(x);
  }
  l.sort((a, b) => (b.tag ? 1 : 0) - (a.tag ? 1 : 0) || a.name.localeCompare(b.name));
  return { list: l.slice(0, 80), total: l.length };
}
export function layer(w: World, id: string): Uint8Array | null {
  const src =
    id === 'pollution'
      ? w.pollution
      : id === 'value'
        ? w.value
        : id === 'danger'
          ? w.danger
          : id === 'traffic'
            ? w.traffic
            : (w.cover as Record<string, Uint8Array>)[id];
  return src ? Uint8Array.from(src, (v) => Math.min(255, id === 'traffic' ? v * 2.5 : Math.min(v * 1.6, 160))) : null;
}
