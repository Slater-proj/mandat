/** The living world in figures: wild species and their evolution, ages and movements of the inhabitants. */
import {
  ANIMALS,
  type Animal,
  type CityDTO,
  DEATH_KEYS,
  DEATHS,
  type Death,
  GENES,
  MOVE_KEYS,
  MOVES,
  type MoveReason,
  type SpeciesDTO,
  TICKS_PER_DAY,
} from '@mandat/shared';
import { LocateFixed } from 'lucide-preact';
import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { S, send, setPanel } from '../state.ts';
import type { View } from '../view/view.ts';
import { Chart, nf, plural, Sec, Sheet, since } from './bits.tsx';
import { Outdoor } from './nature.tsx';
import { Environment } from './sky.tsx';

/** Two faces of the same panel. */
const Tabs = ({ l, at, set }: { l: string[]; at: number; set: (n: number) => void }) => (
  <div class="chips tabs" role="tablist">
    {l.map((t, i) => (
      <button
        key={t}
        type="button"
        role="tab"
        aria-selected={i === at}
        class={i === at ? 'on' : ''}
        onClick={() => set(i)}
      >
        {t}
      </button>
    ))}
  </div>
);
const close = () => setPanel(S.panel);
const sum = (o: Partial<Record<string, number>>) => Object.values(o).reduce<number>((n, v) => n + (v ?? 0), 0);
/** Causes and their share, most frequent first. */
function Causes<K extends string>({
  o,
  names,
  keys,
}: {
  o: Partial<Record<K, number>>;
  names: Record<K, string>;
  keys: K[];
}) {
  const all = sum(o),
    l = keys.filter((k) => o[k]).sort((a, b) => o[b]! - o[a]!);
  return (
    <ul class="causes">
      {l.map((k) => (
        <li key={k}>
          <span>{names[k]}</span>
          <i>
            <b style={{ width: `${(100 * o[k]!) / all}%` }} />
          </i>
          <em>{nf(o[k]!)}</em>
        </li>
      ))}
    </ul>
  );
}

// --- Nature -------------------------------------------------------------------------------------
export function Nature({ c, view }: { c: CityDTO; view: View }) {
  const [tab, setTab] = useState(0),
    tabs = <Tabs l={['Ciel, air et eau', 'Vie sauvage', 'Forêts, jardins, chasse']} at={tab} set={setTab} />;
  useEffect(() => send({ t: 'eco' }), []);
  if (tab === 2) return <Outdoor c={c} tabs={tabs} />;
  return tab ? <Wildlife tabs={tabs} view={view} /> : <Environment c={c} tabs={tabs} />;
}
const HABITS: Record<Animal, string> = {
  rabbit: 'Se cache dans les prés. Tout le monde le mange.',
  deer: 'Monte l’été, redescend l’hiver. Trop nombreux, ils broutent les jeunes arbres.',
  boar: 'Fouille la forêt, et vos poubelles si elles débordent.',
  fox: 'Chasse le lapin, s’habitue vite à la ville.',
  wolf: 'Chasse en meute et tient les hardes en bonne santé.',
  bear: 'Dort tout l’hiver, pêche le saumon en automne.',
  goose: 'Arrive du nord en automne, repart au printemps.',
  stork: 'Revient du sud au printemps, niche près de l’eau.',
  horse: 'Vit en harde dans les plaines. Un étalon veille, personne ne le chasse.',
  chamois: 'Tient sur les falaises, se bat pour les femelles en automne.',
  lynx: 'Chasse seul, la nuit. On voit ses traces bien plus souvent que lui.',
  duck: 'Reste toute l’année au bord de l’eau. Les canetons suivent en file.',
  squirrel: 'Cache des glands, en oublie la moitié : la forêt lui doit des chênes.',
  salmon: 'Vit en mer, remonte la rivière en automne pour frayer. Un barrage fermé l’arrête.',
};
const status = (q: SpeciesDTO) =>
  q.sick
    ? 'épidémie en cours'
    : !q.n && q.away
      ? `${nf(q.away)} ${ANIMALS[q.k].home === 'river' ? 'en mer' : 'en voyage'}`
      : !q.n
        ? 'disparu de la région'
        : q.asleep
          ? 'en hibernation'
          : q.rare
            ? ANIMALS[q.k].prey.length
              ? 'rare'
              : 'rare, chasse suspendue'
            : q.n > q.room * 1.15
              ? 'trop nombreux'
              : 'population stable';
function Wildlife({ tabs, view }: { tabs: ComponentChildren; view: View }) {
  const e = S.eco,
    [k, setK] = useState<Animal>('deer'),
    q = e?.list.find((s) => s.k === k);
  return (
    <Sheet title="Vie sauvage" sub="Toute la région" onClose={close}>
      {tabs}
      {!e || !q ? (
        <p class="muted">Les naturalistes comptent…</p>
      ) : (
        <>
          <ul class="species">
            {e.list.map((s) => (
              <li key={s.k}>
                <button type="button" class={s.k === k ? 'on' : ''} aria-pressed={s.k === k} onClick={() => setK(s.k)}>
                  <b>{nf(s.n || s.away)}</b>
                  <span>{ANIMALS[s.k].name}</span>
                  <small class={s.sick || (!s.n && !s.away) || (s.rare && s.n) ? 'bad' : ''}>{status(s)}</small>
                </button>
              </li>
            ))}
          </ul>
          <Species q={q} days={e.days} full={e.full} view={view} />
        </>
      )}
    </Sheet>
  );
}
function Species({ q, days, full, view }: { q: SpeciesDTO; days: number[]; full: boolean; view: View }) {
  const d = ANIMALS[q.k],
    today = Math.floor(S.tick / TICKS_PER_DAY),
    // Small drifts are only chance.
    drift = GENES.map((g, i) => ({ g, v: q.genes[i] }))
      .filter((o) => Math.abs(o.v) >= 0.06 && q.n + q.away >= 8)
      .sort((a, b) => Math.abs(b.v) - Math.abs(a.v)),
    herd = S.wild.herds.filter((h) => h.k === q.k).sort((a, b) => b.n - a.n)[0],
    dead = sum(q.dead);
  return (
    <>
      <Sec
        t={d.name}
        right={
          herd && (
            <button type="button" class="link" onClick={() => view.look(herd.x, herd.y, 12)}>
              <LocateFixed size={15} /> Aller voir
            </button>
          )
        }
      >
        <p class="muted">{HABITS[q.k]}</p>
        <Chart
          xs={days}
          ys={q.curve}
          fmt={(n) => `${nf(n)} dans la région`}
          label={(x) => (x === days.at(-1) ? 'maintenant' : `il y a ${since(today - x)}`)}
        />
        <p class="muted">
          {d.moves && d.moves !== 'slopes' ? '' : `Le territoire peut en nourrir ${nf(q.room)}. `}
          {plural(q.young, 'jeune')}. Vie moyenne : {plural(d.life, 'an')}
          {q.away ? `. ${nf(q.away)} vivent au loin` : ''}.
        </p>
      </Sec>
      <Sec t={full ? 'L’an dernier' : 'Depuis le début'}>
        <div class="kpis two">
          <div>
            <b>{nf(q.born)}</b>
            <span>naissances{q.came ? `, ${nf(q.came)} arrivées` : ''}</span>
          </div>
          <div>
            <b>{nf(dead)}</b>
            <span>morts{q.left ? `, ${nf(q.left)} départs` : ''}</span>
          </div>
        </div>
        <Causes<Death> o={q.dead} names={DEATHS} keys={DEATH_KEYS} />
      </Sec>
      <Sec t="Évolution depuis le début">
        {drift.length ? (
          <ul class="drift">
            {drift.slice(0, 4).map(({ g, v }) => (
              <li key={g.key}>
                <b>{g.name}</b>
                <span>Ils {v > 0 ? g.more : g.less}.</span>
              </li>
            ))}
          </ul>
        ) : (
          <p class="muted">
            Pas de changement net pour l’instant. Chaque petit hérite de ses deux parents ; ceux qui survivent
            transmettent leur caractère.
          </p>
        )}
      </Sec>
    </>
  );
}

// --- Inhabitants ----------------------------------------------------------------------------------
export function Population({ c, list }: { c: CityDTO; list: (tabs: ComponentChildren) => ComponentChildren }) {
  const [tab, setTab] = useState(0),
    tabs = <Tabs l={['Annuaire', 'Démographie']} at={tab} set={setTab} />,
    d = S.demo?.city === c.id ? S.demo : null;
  useEffect(() => {
    if (!tab) return;
    const ask = () => send({ t: 'demo', city: c.id }),
      t = setInterval(ask, 4000);
    ask();
    return () => clearInterval(t);
  }, [tab, c.id]);
  if (!tab) return <>{list(tabs)}</>;
  const top = d ? Math.max(1, ...d.women, ...d.men) : 1,
    moves = d ? sum(d.in) - sum(d.out) : 0;
  return (
    <Sheet title="Démographie" sub={c.name} onClose={close}>
      {tabs}
      {!d ? (
        <p class="muted">Le recensement arrive…</p>
      ) : (
        <>
          {d.wave && <p class="warn">{d.wave} : davantage de familles cherchent un toit.</p>}
          <Sec t="Âges">
            <table class="pyramid">
              <thead>
                <tr>
                  <th scope="col">Femmes</th>
                  <th scope="col">Âge</th>
                  <th scope="col">Hommes</th>
                </tr>
              </thead>
              <tbody>
                {d.women.map((_, k) => {
                  const i = d.women.length - 1 - k,
                    age = i === d.women.length - 1 ? `${i * 10} et +` : `${i * 10}–${i * 10 + 9}`;
                  return (
                    <tr key={age} title={`${age} ans : ${nf(d.women[i])} femmes, ${nf(d.men[i])} hommes`}>
                      <td>
                        <em>{nf(d.women[i])}</em>
                        <i style={{ width: `${(78 * d.women[i]) / top}%` }} />
                      </td>
                      <th scope="row">{age}</th>
                      <td>
                        <i style={{ width: `${(78 * d.men[i]) / top}%` }} />
                        <em>{nf(d.men[i])}</em>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Sec>
          <Sec t={d.full ? 'L’an dernier' : 'Depuis le début'}>
            <div class="kpis">
              <div>
                <b>{nf(d.born)}</b>
                <span>naissances</span>
              </div>
              <div>
                <b>{nf(d.died)}</b>
                <span>décès</span>
              </div>
              <div>
                <b>
                  {moves > 0 ? '+' : ''}
                  {nf(moves)}
                </b>
                <span>solde des arrivées</span>
              </div>
              <div>
                <b>{d.span || '…'}</b>
                <span>âge moyen au décès</span>
              </div>
              <div>
                <b>{d.own} %</b>
                <span>propriétaires de leur logement</span>
              </div>
            </div>
            <p class="muted">
              {d.expecting
                ? `${plural(d.expecting, 'naissance attendue', 'naissances attendues')}.`
                : 'Aucune naissance attendue.'}
            </p>
          </Sec>
          <Sec t={`Arrivées : ${nf(sum(d.in))}`}>
            <Causes<MoveReason> o={d.in} names={MOVES} keys={MOVE_KEYS} />
          </Sec>
          <Sec t={`Départs : ${nf(sum(d.out))}`}>
            {sum(d.out) ? (
              <Causes<MoveReason> o={d.out} names={MOVES} keys={MOVE_KEYS} />
            ) : (
              <p class="muted">Personne n’a quitté la ville.</p>
            )}
          </Sec>
        </>
      )}
    </Sheet>
  );
}
