/** The long story: age of the city, era of the region, cities that are no more, the race to orbit and the bomb. */
import {
  AGE_KEEP,
  AGES,
  ATOM,
  type CityDTO,
  craftLevel,
  ERAS,
  exposed,
  FALLS,
  flightCode,
  launchOdds,
  MISSION_IDS,
  MISSIONS,
  type MissionId,
  ROCKET_NAMES,
  SHARE_SPACE,
} from '@mandat/shared';
import * as I from 'lucide-preact';
import { useState } from 'preact/hooks';
import { closeInfo, cmd, fire, notify, S, setPanel, setTool } from '../state.ts';
import type { View } from '../view/view.ts';
import { Bar, dateOf, dayNow, days, eur, nf, plural, Sec, Switch, since } from './bits.tsx';

export const ERA_ICON = {
  dawn: I.Sunrise,
  rise: I.TrendingUp,
  golden: I.Sun,
  rivalry: I.Flame,
  war: I.Swords,
  cold: I.Snowflake,
  ashes: I.CloudFog,
  rebirth: I.Sprout,
  stars: I.Rocket,
} as const;
export function Ages({ c }: { c: CityDTO }) {
  const next = AGES[c.age + 1];
  return (
    <Sec t="L’âge de la ville">
      <ol class="ages">
        {AGES.map((a, i) => (
          <li
            key={a.name}
            class={i === c.age ? 'on' : i < c.age ? 'past' : ''}
            aria-current={i === c.age ? 'step' : undefined}
          >
            <i style={{ height: `${10 + i * 7}px` }} />
            <b>{a.name}</b>
          </li>
        ))}
      </ol>
      <p>{AGES[c.age].desc}</p>
      {next ? (
        <>
          <Bar
            label={`Habitants pour devenir ${next.name.toLowerCase()}`}
            v={c.pop}
            max={next.pop}
            note={`${nf(c.pop)} sur ${nf(next.pop)}`}
          />
          <Bar label="Niveaux de savoir-faire" v={c.lore} max={next.know || 1} note={`${c.lore} sur ${next.know}`} />
        </>
      ) : (
        <p class="muted">Il n’y a plus rien au-dessus. Il reste à la tenir debout.</p>
      )}
      {c.age > 0 && (
        <p class="muted">
          Sous {nf(Math.ceil(AGES[c.age].pop * AGE_KEEP))} habitants, {c.name} perdrait son rang.
        </p>
      )}
    </Sec>
  );
}
export function Era({ c }: { c?: CityDTO }) {
  const g = S.saga,
    Ic = ERA_ICON[g.era],
    l = [...g.log, [g.era, g.since] as [typeof g.era, number]].slice(-12);
  return (
    <>
      <Sec t="L’époque">
        <div class="era">
          <Ic size={30} aria-hidden="true" />
          <div>
            <b>{ERAS[g.era].name}</b>
            <small>Depuis {since(Math.max(1, dayNow() - g.since))}</small>
          </div>
        </div>
        <p>{ERAS[g.era].desc}</p>
        {g.dim > 0 && <Bar label="Poussière dans le ciel : récoltes et soleil en baisse" v={g.dim} bad />}
        {c && (
          <>
            <Bar label={`Adultes de ${c.name} qui ont connu la guerre`} v={c.witness} note={`${c.witness} %`} />
            <p class="muted">
              Tant qu’ils sont là, ils retiennent les maires. Quand le dernier s’en va, la guerre redevient pensable.
            </p>
          </>
        )}
        {l.length > 1 && (
          <ol class="annals">
            {[...l].reverse().map(([k, d]) => (
              <li key={`${k}${d}`}>
                <b>{dateOf(d).split(' ').at(-1)}</b>
                <div>{ERAS[k].name}</div>
              </li>
            ))}
          </ol>
        )}
      </Sec>
      {!!g.lost.length && (
        <Sec t="Les villes disparues">
          <ul class="list">
            {[...g.lost].reverse().map((q) => (
              <li key={`${q.name}${q.to}`}>
                <b>{q.name}</b>
                <small>
                  {nf(q.peak)} habitants à son sommet, {FALLS[q.why]}
                  {q.by ? ` (${q.by})` : ''}, {dateOf(q.to)}
                </small>
              </li>
            ))}
          </ul>
        </Sec>
      )}
    </>
  );
}
type Step = { name: string; cost: number; days: number; mind: number; after?: MissionId };
/** The last flight, seen again: nothing happens in the town. */
function replay(c: CityDTO, pad: { x: number; y: number; n: number }, view: View) {
  const last = c.orbit.done.at(-1);
  if (!last) return;
  view.look(pad.x + pad.n / 2, pad.y + pad.n / 2, 24);
  fire('fx', [{ k: 'launch', x: pad.x + pad.n / 2, y: pad.y + pad.n / 2, r: flightCode(MISSIONS[last].rocket, 1) }]);
}
/** On the sheet of the space centre: where the programme is, and the button that starts what comes next. */
export function Launchpad({ id, view }: { id: number; view: View }) {
  const b = S.buildings.get(id),
    c = b?.type === 'spaceport' ? S.cities[b.city] : undefined;
  if (!b || !c) return null;
  const o = c.orbit,
    mind = craftLevel(c.crafts.mind.xp),
    next = MISSION_IDS.find((k) => {
      const d: Step = MISSIONS[k];
      return !o.done.includes(k) && (!d.after || o.done.includes(d.after));
    }),
    d: Step | null = next ? MISSIONS[next] : null,
    able = !!d && (mind >= d.mind || !S.options.progress);
  // The rocket of the day, or the next one: who lives under it.
  const rocket = MISSIONS[o.cur || next || 'moon'].rocket,
    near = exposed(b, S.buildings.values(), rocket);
  return (
    <Sec t="Programme spatial">
      {o.cur ? (
        <Bar
          label={`${MISSIONS[o.cur].name} : décollage dans ${days(o.left)}`}
          v={MISSIONS[o.cur].days - o.left}
          max={MISSIONS[o.cur].days}
          note={`${o.left} j`}
        />
      ) : next && d ? (
        <p>
          Prochaine étape : <b>{d.name}</b>. {ROCKET_NAMES[MISSIONS[next].rocket]}, {eur(d.cost)}, {d.days} jours.
        </p>
      ) : (
        <p>Le programme est allé au bout : tout ce qui pouvait voler a volé.</p>
      )}
      {o.aloft > 0 && <p>Le vaisseau est en orbite : il revient dans {days(o.aloft)}.</p>}
      {o.probe > 0 && <p class="bad">Enquête après l’accident : aucun tir avant {days(o.probe)}.</p>}
      <ul class="exposure">
        <li>
          <I.Volume2 size={15} /> {plural(near.roar, 'logement')} à portée du grondement
        </li>
        {near.glass > 0 && (
          <li class="bad">
            <I.TriangleAlert size={15} /> {plural(near.glass, 'logement')} assez près pour perdre ses vitres
          </li>
        )}
        {near.fire > 0 && (
          <li class="bad">
            <I.Flame size={15} /> {plural(near.fire, 'logement')} sous les débris en cas d’explosion
          </li>
        )}
      </ul>
      <div class="row">
        {next && d && c.mine && !o.cur && (
          <button
            type="button"
            class="btn"
            disabled={!able || c.money < d.cost || o.probe > 0}
            onClick={() => cmd({ k: 'orbit', id: next, pal: -1 })}
          >
            <I.Rocket size={17} />{' '}
            {!able
              ? `Savoir, niveau ${d.mind}`
              : o.probe > 0
                ? 'Enquête en cours'
                : c.money < d.cost
                  ? 'Pas assez d’argent'
                  : 'Lancer les recherches'}
          </button>
        )}
        {o.done.length > 0 && (
          <button type="button" class="btn ghost" onClick={() => replay(c, b, view)}>
            <I.Eye size={17} /> Revoir le vol
          </button>
        )}
        {c.mine && (
          <button
            type="button"
            class="btn ghost"
            onClick={() => {
              S.shelf = 3;
              closeInfo();
              setPanel('crafts');
              notify();
            }}
          >
            Voir toutes les étapes
          </button>
        )}
      </div>
    </Sec>
  );
}
export function Space({ c, view }: { c: CityDTO; view: View }) {
  const o = c.orbit,
    pad = [...S.buildings.values()].find((b) => b.city === c.id && b.type === 'spaceport'),
    site = !!pad,
    mind = craftLevel(c.crafts.mind.xp),
    [pal, setPal] = useState(-1),
    pals = S.cities.filter(
      (q) =>
        q.founded &&
        q.id !== c.id &&
        !q.mayorPlayer &&
        (c.allies.includes(q.id) ||
          S.treaties.some(
            (t) => t.kind === 'science' && t.wait < 0 && [t.a, t.b].includes(c.id) && [t.a, t.b].includes(q.id),
          )),
    ),
    odds = Math.round(launchOdds(mind, o.flights, o.fails) * 100);
  return (
    <Sec t="La course aux étoiles">
      {!site && <p>Il faut un centre spatial : Savoir au niveau 3, puis un grand terrain plat.</p>}
      {o.cur && (
        <Bar
          label={`${MISSIONS[o.cur].name} : décollage dans ${days(o.left)}`}
          v={MISSIONS[o.cur].days - o.left}
          max={MISSIONS[o.cur].days}
          note={`${o.left} j`}
        />
      )}
      {pad && (
        <div class="row">
          <button type="button" class="btn ghost" onClick={() => view.look(pad.x + pad.n / 2, pad.y + pad.n / 2, 24)}>
            <I.Eye size={17} /> Voir le pas de tir
          </button>
          {o.done.length > 0 && (
            <button type="button" class="btn ghost" onClick={() => replay(c, pad, view)}>
              <I.Rocket size={17} /> Revoir le vol
            </button>
          )}
        </div>
      )}
      {o.aloft > 0 && <p>Le vaisseau est en orbite : il revient dans {days(o.aloft)}.</p>}
      {site && c.mine && !o.cur && (
        <>
          <p>
            Chances de réussite : <b>{odds} %</b>. Chaque vol et chaque échec apprennent le métier aux ingénieurs.
          </p>
          {!!pals.length && (
            <label class="field">
              Partager la facture
              <select value={pal} onChange={(e) => setPal(+e.currentTarget.value)}>
                <option value={-1}>Seul</option>
                {pals.map((q) => (
                  <option key={q.id} value={q.id}>
                    Avec {q.name}, qui paie {Math.round(SHARE_SPACE * 100)} %
                  </option>
                ))}
              </select>
            </label>
          )}
        </>
      )}
      <ol class="missions">
        {MISSION_IDS.map((k: MissionId) => {
          const d: { name: string; desc: string; cost: number; days: number; mind: number; after?: string } =
              MISSIONS[k],
            done = o.done.includes(k),
            ready = !d.after || o.done.includes(d.after as MissionId),
            able = mind >= d.mind || !S.options.progress,
            first = S.saga.firsts[k],
            cost = Math.round(d.cost * (pal >= 0 ? 1 - SHARE_SPACE : 1));
          return (
            <li key={k} class={done ? 'done' : ready && able ? 'open' : ''}>
              <span class="dot">{done ? <I.Check size={15} /> : <I.Rocket size={15} />}</span>
              <div>
                <b>{d.name}</b>
                <p>{d.desc}</p>
                <small>
                  {ROCKET_NAMES[MISSIONS[k].rocket]}.{' '}
                  {done
                    ? k === 'bench'
                      ? 'Réussis'
                      : 'Accomplie'
                    : !ready
                      ? `Après : ${MISSIONS[d.after as MissionId].name}`
                      : !able
                        ? `Savoir, niveau ${d.mind}`
                        : `${eur(cost)}, ${d.days} jours`}
                  {first && `. ${first} l’a fait en premier`}
                </small>
                {c.mine && site && !done && ready && able && !o.cur && (
                  <button
                    type="button"
                    class="btn"
                    disabled={c.money < cost}
                    onClick={() => cmd({ k: 'orbit', id: k, pal })}
                  >
                    {c.money < cost ? 'Pas assez d’argent' : 'Lancer le programme'}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </Sec>
  );
}
export function Atom({ c }: { c: CityDTO }) {
  const m = c.mine,
    [sure, setSure] = useState(false),
    war = S.wars.some((w) => w.a === c.id || w.b === c.id),
    silo = [...S.buildings.values()].some((b) => b.city === c.id && b.type === 'silo');
  if (!m || !S.options.atom) return null;
  const others = S.cities.filter((o) => o.founded && o.id !== c.id && o.heads);
  if (!silo && !others.length && !c.heads) return null;
  return (
    <Sec t="L’arme atomique">
      {others.map((o) => (
        <p key={o.id}>
          <b>{o.name}</b> possède {plural(o.heads, 'ogive')}.
        </p>
      ))}
      <Bar label="Chances d’intercepter un missile" v={m.shield} note={`${m.shield} %`} />
      {silo && (
        <>
          <p>
            {c.heads ? `${plural(c.heads, 'ogive')} en silo.` : 'Aucune ogive.'}
            {m.forge ? ` La prochaine sera prête dans ${days(m.forge)}.` : ''}
          </p>
          <Switch
            label="Riposte automatique"
            desc="Si un missile part vers la ville, le vôtre décolle avant l’impact. C’est ce qui retient l’adversaire."
            on={m.answer}
            set={(v) => cmd({ k: 'atom', do: 'answer', on: v })}
          />
          <div class="row">
            <button
              type="button"
              class="btn ghost"
              disabled={!!m.forge}
              onClick={() => cmd({ k: 'atom', do: 'forge' })}
            >
              Fabriquer une ogive ({eur(ATOM.cost)}, {ATOM.uranium} unités d’uranium)
            </button>
            {c.heads > 0 && (
              <button type="button" class="btn ghost" onClick={() => cmd({ k: 'atom', do: 'disarm' })}>
                Démanteler l’arsenal
              </button>
            )}
          </div>
          {war && c.heads > 0 && (
            <button
              type="button"
              class="btn danger wide"
              onClick={() => {
                if (!sure) return setSure(true);
                setSure(false);
                setTool({ k: 'nuke' });
              }}
            >
              <I.Radiation size={18} /> {sure ? 'Choisir la cible sur la carte' : 'Préparer un tir'}
            </button>
          )}
          <p class="muted">
            Un tir vide une ville, empoisonne la terre pendant des années, assombrit le ciel de tous et vous met au ban
            de la région {ATOM.shame} jours.
          </p>
        </>
      )}
      {c.pariah > 0 && <p class="bad">Au ban de la région encore {days(c.pariah)} : personne ne signe d’accord.</p>}
    </Sec>
  );
}
