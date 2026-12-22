/** Panels for planning, research, defence and war, chronicles, life as a former mayor, and conversation. */

import {
  ACTS,
  type AgentDTO,
  ANCHOR_PETITION,
  ANCHOR_RUN,
  type BType,
  BUILDINGS,
  type CityDTO,
  calendar,
  GOALS,
  type Goal,
  GREENS,
  HEIGHTS,
  STANCES,
  STYLES,
  type Stance,
  TECHS,
  TICKS_PER_DAY,
  UNITS,
  type UnitKind,
} from '@mandat/shared';
import { FastForward, Send } from 'lucide-preact';
import { useState } from 'preact/hooks';
import { cmd, notify, S, seenCity, send, setPanel, setTool, talk } from '../state.ts';
import { LOOK } from '../view/build.ts';
import type { View } from '../view/view.ts';
import { Bar, Chart, eur, nf, plural, Sec, Sheet } from './bits.tsx';

const today = () => Math.floor(S.tick / TICKS_PER_DAY),
  close = () => setPanel(S.panel),
  year = () => calendar(S.tick).year;

export function Urbanisme({ c }: { c: CityDTO }) {
  const own = !!c.mine,
    p = c.plu,
    set = (o: Partial<typeof p>) => cmd({ k: 'plu', style: p.style, height: p.height, green: p.green, ...o });
  return (
    <>
      <p class="muted">
        Chaque bâtiment est dessiné une seule fois, à partir de ces règles, de son époque et de ses voisins. Changer le
        règlement transforme la ville au fil des chantiers, pas d’un coup.
      </p>
      <Sec t="Style des façades">
        <div class="cards">
          {STYLES.map((s, i) => {
            const no = !!s.tech && !c.tech.done.includes(s.tech);
            return (
              <button
                type="button"
                key={s.name}
                disabled={!own || no}
                class={`card ${p.style === i ? 'on' : ''}`}
                aria-pressed={p.style === i}
                onClick={() => set({ style: i })}
              >
                <span class="swatch">
                  {[LOOK[i].wall[0], LOOK[i].wall[1], LOOK[i].roof[0], LOOK[i].trim[0]].map((x, k) => (
                    <i key={k} style={{ background: x }} />
                  ))}
                </span>
                <b>{s.name}</b>
                <small>{no ? `Recherche : ${TECHS[s.tech!].name}` : s.desc}</small>
              </button>
            );
          })}
        </div>
      </Sec>
      <Sec t="Hauteur autorisée">
        <div class="chips">
          {([1, 2, 3] as const).map((h) => (
            <button
              type="button"
              key={h}
              disabled={!own}
              class={p.height === h ? 'on' : ''}
              aria-pressed={p.height === h}
              onClick={() => set({ height: h })}
            >
              {HEIGHTS[h]}
            </button>
          ))}
        </div>
        <p class="muted">Plus bas : quartiers plus chers et plus calmes. Plus haut : plus d’habitants par parcelle.</p>
      </Sec>
      <Sec t="Place du végétal">
        <div class="chips">
          {([0, 1, 2] as const).map((g) => (
            <button
              type="button"
              key={g}
              disabled={!own}
              class={p.green === g ? 'on' : ''}
              aria-pressed={p.green === g}
              onClick={() => set({ green: g })}
            >
              {GREENS[g]}
            </button>
          ))}
        </div>
        <p class="muted">Une cité-jardin garde des squares et plante les toits, au prix de terrains bâtis en moins.</p>
      </Sec>
    </>
  );
}
export function Recherche({ c }: { c: CityDTO }) {
  const own = !!c.mine,
    t = c.tech,
    y = year(),
    cost = (k: string) => Math.round(TECHS[k].cost * (y >= TECHS[k].year ? 0.5 : 1));
  return (
    <>
      <p class="muted">
        {t.rate
          ? `Vos universités produisent ${t.rate.toLocaleString('fr-FR')} points par jour.`
          : 'Aucune université au travail : la recherche est à l’arrêt.'}{' '}
        Un savoir devient public après son année et coûte alors moitié moins.
      </p>
      {t.cur && (
        <Bar
          label={`En cours : ${TECHS[t.cur].name}`}
          v={t.pts}
          max={cost(t.cur)}
          note={`${nf(t.pts)} / ${nf(cost(t.cur))}`}
        />
      )}
      <div class="cards">
        {Object.entries(TECHS).map(([k, d]) => {
          const ok = t.done.includes(k);
          return (
            <button
              type="button"
              key={k}
              disabled={!own || ok}
              class={`card ${ok || t.cur === k ? 'on' : ''}`}
              aria-pressed={t.cur === k}
              onClick={() => cmd({ k: 'tech', id: k })}
            >
              <b>{d.name}</b>
              <small>{d.desc}</small>
              <small>{ok ? 'Acquis' : `${nf(cost(k))} points${y >= d.year ? '' : `, public en ${d.year}`}`}</small>
            </button>
          );
        })}
      </div>
    </>
  );
}
const ORDER = Object.keys(UNITS) as UnitKind[];
export function Defense({ c, view }: { c: CityDTO; view: View }) {
  const m = c.mine,
    w = S.wars.find((k) => k.a === c.id || k.b === c.id),
    [goal, setGoal] = useState<Goal>('land'),
    [sure, setSure] = useState(-1),
    s = w ? (w.a === c.id ? 0 : 1) : 0,
    foe = w && S.cities[s ? w.a : w.b];
  return (
    <Sheet title="Défense" sub={foe ? `En guerre contre ${foe.name}` : 'En paix'} onClose={close}>
      {w && foe && (
        <Sec t="Le conflit">
          <p>
            {GOALS[w.goal][0]}, depuis {plural(Math.max(1, today() - w.start), 'jour')}.
          </p>
          <Bar label="Lassitude ici" v={w.fatigue[s]} bad />
          <Bar label={`Lassitude à ${foe.name}`} v={w.fatigue[1 - s]} bad />
          <table>
            <thead>
              <tr>
                <th />
                <th>{c.name}</th>
                <th>{foe.name}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Unités perdues</td>
                <td>{w.losses[s]}</td>
                <td>{w.losses[1 - s]}</td>
              </tr>
              <tr>
                <td>Habitants tués</td>
                <td>{w.dead[s]}</td>
                <td>{w.dead[1 - s]}</td>
              </tr>
              <tr>
                <td>Terres prises</td>
                <td>{w.land[s]}</td>
                <td>{w.land[1 - s]}</td>
              </tr>
            </tbody>
          </table>
          <p class="muted">Tenir la mairie ennemie quatre jours l’emporte.</p>
          <div class="row">
            <button type="button" class="btn ghost" onClick={() => view.look(foe.x + 2, foe.y + 2, 28)}>
              Voir l’ennemi
            </button>
            {m && (
              <button type="button" class="btn" onClick={() => cmd({ k: 'peace', city: foe.id })}>
                Proposer la paix
              </button>
            )}
          </div>
        </Sec>
      )}
      {m && (
        <Sec t="Ordres">
          <div class="cards one">
            {(Object.entries(STANCES) as [Stance, string][]).map(([k, l]) => (
              <button
                type="button"
                key={k}
                class={`card ${m.stance === k ? 'on' : ''}`}
                aria-pressed={m.stance === k}
                onClick={() => (k === 'rally' && !m.rally ? setTool({ k: 'rally' }) : cmd({ k: 'stance', v: k }))}
              >
                <b>{l}</b>
              </button>
            ))}
          </div>
          <div class="row">
            <button type="button" class="btn ghost" onClick={() => setTool({ k: 'rally' })}>
              Placer le ralliement
            </button>
            {w && (
              <button type="button" class="btn ghost" onClick={() => setTool({ k: 'strike' })}>
                Désigner une frappe
              </button>
            )}
          </div>
        </Sec>
      )}
      <Sec t="Forces">
        <div class="kpis">
          <div>
            <b>{nf(c.might)}</b>
            <span>puissance</span>
          </div>
          <div>
            <b class={c.shelter < 30 ? 'bad' : ''}>{c.shelter} %</b>
            <span>à l’abri</span>
          </div>
          <div>
            <b>{ORDER.reduce((a, k) => a + c.army[k], 0)}</b>
            <span>unités</span>
          </div>
          <div>
            <b>{m?.mines.length ?? '?'}</b>
            <span>mines</span>
          </div>
        </div>
        {m && (
          <ul class="army">
            {ORDER.map((k) => {
              const u = UNITS[k],
                [n, max] = m.slots[u.base] ?? [0, 0];
              return (
                <li key={k}>
                  <div>
                    <b>{u.name}</b>
                    <small>{u.desc}</small>
                    <small>
                      {max
                        ? `${eur(u.cost)}, ${u.upkeep} € par jour. ${BUILDINGS[u.base as BType].name} : ${n} sur ${max}`
                        : `Il faut : ${BUILDINGS[u.base as BType].name.toLowerCase()}`}
                    </small>
                  </div>
                  <span class="step">
                    <button
                      type="button"
                      aria-label={`Démobiliser : ${u.name}`}
                      disabled={!c.army[k]}
                      onClick={() => cmd({ k: 'disband', unit: k })}
                    >
                      −
                    </button>
                    <b>{c.army[k]}</b>
                    <button
                      type="button"
                      aria-label={`Recruter : ${u.name}`}
                      disabled={n >= max || c.money < u.cost}
                      onClick={() => cmd({ k: 'recruit', unit: k })}
                    >
                      +
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Sec>
      {m && (
        <Sec t="Voisins">
          <p class="muted">
            Déclarer la guerre coûte de la confiance et de la réputation, et la rancune dure des décennies.
          </p>
          {!w && (
            <label class="field">
              But de guerre
              <select value={goal} onChange={(e) => setGoal(e.currentTarget.value as Goal)}>
                {(Object.keys(GOALS) as Goal[]).map((g) => (
                  <option key={g} value={g}>
                    {GOALS[g][0]}
                  </option>
                ))}
              </select>
              <small>{GOALS[goal][1]}</small>
            </label>
          )}
          {S.cities
            .filter((o) => o.founded && o.id !== c.id)
            .map((o) => {
              const ally = c.allies.includes(o.id);
              return (
                <div class="city" key={o.id}>
                  <dl>
                    <div>
                      <dt>{o.name}</dt>
                      <dd>{ally ? 'Alliée' : `Relation ${c.relations[o.id]} %`}</dd>
                    </div>
                    <div>
                      <dt>Puissance</dt>
                      <dd>{nf(o.might)}</dd>
                    </div>
                  </dl>
                  <div class="row">
                    <button type="button" class="btn ghost" onClick={() => cmd({ k: 'pact', city: o.id, on: !ally })}>
                      {ally ? 'Rompre' : 'Proposer une alliance'}
                    </button>
                    {!w && !ally && (
                      <button
                        type="button"
                        class={`btn ${sure === o.id ? 'danger' : 'ghost'}`}
                        onClick={() => {
                          if (sure === o.id) {
                            cmd({ k: 'war', city: o.id, goal });
                            setSure(-1);
                          } else setSure(o.id);
                        }}
                      >
                        {sure === o.id ? 'Confirmer la guerre' : 'Déclarer la guerre'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
        </Sec>
      )}
    </Sheet>
  );
}
export function Chroniques({ c }: { c: CityDTO }) {
  const a = c.annals ?? [],
    L = Object.entries(c.culture.lessons)
      .filter(([, v]) => Math.abs(v - 1) > 0.02)
      .sort((x, y) => y[1] - x[1]);
  return (
    <>
      <Sec t="Population, année après année">
        <Chart xs={a.map((q) => q.y)} ys={a.map((q) => q.pop)} fmt={nf} label={String} />
      </Sec>
      <Sec t="Annales">
        {!a.length && <p class="muted">La première année n’est pas encore écrite.</p>}
        <ol class="annals">
          {[...a].reverse().map((q) => (
            <li key={q.y}>
              <b>{q.y}</b>
              <div>
                <small>
                  {q.mayor}, {plural(q.pop, 'habitant')}, humeur {q.mood} %
                </small>
                {q.note && <p>{q.note}</p>}
              </div>
            </li>
          ))}
        </ol>
      </Sec>
      <Sec t="Ce que la ville a appris">
        <p>
          Les habitants de {c.name} ont tiré {nf(c.culture.steps)} leçons de leur quotidien. Leur réseau de neurones se
          trompe en moyenne de {(c.culture.error * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} points de
          bien-être sur 100.
        </p>
        {!!L.length && (
          <>
            <p class="muted">Équipements dont la mairie a mesuré l’effet :</p>
            <ul class="rank">
              {L.slice(0, 8).map(([k, v]) => (
                <li key={k}>
                  {BUILDINGS[k as BType]?.name ?? k}
                  <b class={v < 1 ? 'bad' : 'good'}>
                    {v > 1 ? 'a plu' : 'a déçu'} ({v > 1 ? '+' : ''}
                    {Math.round((v - 1) * 100)} %)
                  </b>
                </li>
              ))}
            </ul>
          </>
        )}
      </Sec>
    </>
  );
}
/** Life out of office: only visible when the player is no longer mayor. */
export function Exil({ c }: { c: CityDTO }) {
  const me = S.me!,
    here = me.home === c.id,
    cd = me.cooldowns,
    a = me.anchor[c.id] ?? 0,
    wait = (k: string, t: string) => (cd[k] ? `De nouveau possible dans ${plural(cd[k], 'jour')}` : t),
    left = Math.max(0, c.election.day - today()),
    sig = (id: 'settle' | 'oped' | 'probe' | 'canvass') => cmd({ k: 'exile', id, city: c.id });
  return (
    <>
      <Sec t="Votre traversée du désert">
        <p>
          {here ? `Vous vivez à ${c.name}` : `Vous vivez à ${S.cities[me.home]?.name ?? 'l’extérieur'}`}.{' '}
          {me.ban
            ? `Inéligible encore ${plural(me.ban, 'jour')} après votre destitution.`
            : 'Vous pouvez vous présenter là où l’on vous connaît.'}
        </p>
        <Bar label={`Implantation à ${c.name}`} v={a} note={`${Math.floor(a)} sur 100`} />
        <p class="muted">
          {ANCHOR_RUN} pour être candidat·e, {ANCHOR_PETITION} pour lancer une pétition. Elle monte en vivant sur place
          et s’efface dans les villes que vous quittez.
        </p>
        {me.canLapse && !c.election.campaign && !S.lapse && (
          <button
            type="button"
            class="btn"
            onClick={() => {
              send({ t: 'lapse', on: true, city: c.id });
              setPanel('');
            }}
          >
            <FastForward size={17} /> Avancer jusqu’à la campagne ({plural(Math.max(1, left - 10), 'jour')})
          </button>
        )}
        {me.canTake && (
          <div class="row">
            <button
              type="button"
              class="btn ghost"
              disabled={!!cd.takeover || c.mayorPlayer}
              onClick={() => cmd({ k: 'exile', id: 'takeover', city: c.id })}
            >
              {cd.takeover
                ? `Reprise possible dans ${plural(cd.takeover, 'jour')}`
                : 'Reprendre la mairie sans élection'}
            </button>
          </div>
        )}
        {!me.canLapse && <p class="muted">Un maire est connecté : le temps ne peut pas être accéléré.</p>}
      </Sec>
      {here ? (
        <>
          <Sec t="Activité">
            <p>
              Votre métier fait votre réputation, et votre salaire.{' '}
              <button type="button" class="link" onClick={() => setPanel('me')}>
                Ma vie et mon métier
              </button>
            </p>
          </Sec>
          <Sec t="Se faire entendre">
            <div class="cards">
              <button type="button" class="card" disabled={!!cd.canvass} onClick={() => sig('canvass')}>
                <b>Porte-à-porte</b>
                <small>{wait('canvass', 'Lent, honnête, efficace')}</small>
              </button>
              <button type="button" class="card" disabled={!!cd.oped} onClick={() => sig('oped')}>
                <b>Publier une tribune</b>
                <small>{wait('oped', `Rallie les mécontents de ${c.mayor}`)}</small>
              </button>
              <button type="button" class="card" disabled={!!cd.probe} onClick={() => sig('probe')}>
                <b>Enquêter sur la mairie</b>
                <small>{wait('probe', 'Un scandale, ou un procès en acharnement')}</small>
              </button>
            </div>
            <p class="muted">Fonds de campagne : {eur(me.fund)}. Parler aux habitants aide aussi.</p>
          </Sec>
        </>
      ) : (
        <button type="button" class="btn ghost" disabled={!!cd.settle} onClick={() => sig('settle')}>
          {cd.settle ? `Déménagement possible dans ${plural(cd.settle, 'jour')}` : `Emménager à ${c.name}`}
        </button>
      )}
    </>
  );
}
export function LapseBar() {
  if (!S.lapse) return null;
  const c = seenCity(),
    k = calendar(S.tick);
  return (
    <div class="lapse" role="status">
      <b>
        {k.monthName} {k.year}
      </b>
      <span>{c ? `${c.name} : ${nf(c.pop)} habitants, confiance ${c.trust} %` : ''}</span>
      <button
        type="button"
        class="btn"
        onClick={() => {
          send({ t: 'lapse', on: false, city: S.viewCity });
          notify();
        }}
      >
        Reprendre le cours normal
      </button>
    </div>
  );
}
export function Talk({ a }: { a: AgentDTO }) {
  const [t, setT] = useState(''),
    l = S.chat.id === a.id ? S.chat.l : [],
    wait = S.chat.id === a.id && S.chat.wait,
    go = (q: string) => {
      if (q.trim() && !wait) {
        talk(a.id, q.trim().slice(0, 240));
        setT('');
      }
    };
  return (
    <Sec t={`Parler à ${a.name.split(' ')[0]}`}>
      {!!l.length && (
        <ul class="chat" aria-live="polite">
          {l.map((m, i) => (
            <li key={i} class={m.me ? 'me' : ''}>
              {m.text}
            </li>
          ))}
          {wait && <li class="wait">réfléchit…</li>}
        </ul>
      )}
      <form
        class="row say"
        onSubmit={(e) => {
          e.preventDefault();
          go(t);
        }}
      >
        <input
          aria-label="Votre message"
          maxLength={240}
          placeholder="Votre question"
          value={t}
          onInput={(e) => setT(e.currentTarget.value)}
        />
        <button type="submit" class="btn" aria-label="Envoyer" disabled={!t.trim() || wait}>
          <Send size={17} />
        </button>
      </form>
      {!l.length && (
        <div class="chips">
          {['Que pensez-vous du maire ?', 'De quoi avez-vous besoin ?', 'Votre meilleur souvenir ?'].map((q) => (
            <button type="button" key={q} onClick={() => go(q)}>
              {q}
            </button>
          ))}
        </div>
      )}
    </Sec>
  );
}
export const Habits = ({ a }: { a: AgentDTO }) =>
  !a.habits.length ? null : (
    <Sec t="Ce que la vie lui a appris">
      <ul class="rank">
        {a.habits.map(([k, v]) => (
          <li key={k}>
            {ACTS[k] ?? k}
            <b class={v < 0 ? 'bad' : 'good'}>
              {v > 4 ? 'lui réussit beaucoup' : v > 0 ? 'lui réussit' : v < -4 ? 'à éviter' : 'lui réussit peu'}
            </b>
          </li>
        ))}
      </ul>
      <p class="muted">
        Ses habitudes personnelles, en plus de la culture de sa ville. Ses enfants en hériteront une partie.
      </p>
    </Sec>
  );
