/** The long story: age of the city, era of the region, cities that are no more, the race to orbit and the bomb. */
import {
  AGE_KEEP,
  AGES,
  ATOM,
  type CityDTO,
  craftLevel,
  ERAS,
  FALLS,
  launchOdds,
  MISSION_IDS,
  MISSIONS,
  type MissionId,
  SHARE_SPACE,
} from '@mandat/shared';
import * as I from 'lucide-preact';
import { useState } from 'preact/hooks';
import { cmd, fire, S, setTool } from '../state.ts';
import type { View } from '../view/view.ts';
import { Bar, dateOf, dayNow, eur, nf, plural, Sec, Switch } from './bits.tsx';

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
            <small>Depuis {plural(Math.max(1, dayNow() - g.since), 'jour')}</small>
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
          label={`${MISSIONS[o.cur].name} : décollage dans ${plural(o.left, 'jour')}`}
          v={MISSIONS[o.cur].days - o.left}
          max={MISSIONS[o.cur].days}
          note={`${o.left} j`}
        />
      )}
      {pad && (
        <div class="row">
          <button type="button" class="btn ghost" onClick={() => view.look(pad.x + 2, pad.y + 2, 11)}>
            <I.Eye size={17} /> Voir le pas de tir
          </button>
          {o.flights > 0 && (
            <button
              type="button"
              class="btn ghost"
              onClick={() => {
                view.look(pad.x + 1, pad.y + 1, 15);
                fire('fx', [{ k: 'launch', x: pad.x + pad.n / 2, y: pad.y + pad.n / 2, r: 1 }]);
              }}
            >
              <I.Rocket size={17} /> Revoir le vol
            </button>
          )}
        </div>
      )}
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
                  {done
                    ? 'En orbite'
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
            {m.forge ? ` La prochaine sera prête dans ${plural(m.forge, 'jour')}.` : ''}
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
      {c.pariah > 0 && (
        <p class="bad">Au ban de la région encore {plural(c.pariah, 'jour')} : personne ne signe d’accord.</p>
      )}
    </Sec>
  );
}
