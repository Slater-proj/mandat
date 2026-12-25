/** Forests, gardens and hunting: what the mayor decides about them, and what it gave this year. */
import {
  type CityDTO,
  FOREST_PLANS,
  type ForestPlan,
  GAME_SWITCH_KEYS,
  GAME_SWITCHES,
  GARDENS,
  type GreenLevel,
  NATURE_YEAR,
  type NatureYear,
  QUOTAS,
  REPLANT,
  type Replant,
  type Three,
  WARDENS,
} from '@mandat/shared';
import type { ComponentChildren } from 'preact';
import { cmd, setPanel, setTool } from '../state.ts';
import { Bar, nf, plural, Sec, Sheet, Switch } from './bits.tsx';

/** One choice among a few, and what the present one means. */
function Pick({
  l,
  at,
  set,
}: {
  l: readonly { name: string; desc: string; price?: number }[];
  at: number;
  set: (v: number) => void;
}) {
  return (
    <>
      <div class="chips">
        {l.map((o, v) => (
          <button
            type="button"
            key={o.name}
            class={at === v ? 'on' : ''}
            aria-pressed={at === v}
            onClick={() => set(v)}
          >
            {o.name}
          </button>
        ))}
      </div>
      <p class="muted">{l[at].desc}</p>
    </>
  );
}
const paint = (v: ForestPlan) => {
  setPanel('');
  setTool({ k: 'forest', v });
};
/** Bar shown while marking a forest on the map. */
export function ForestBar({ v }: { v: ForestPlan }) {
  return (
    <div class="drawing">
      <p>
        <b>{FOREST_PLANS[v].name}</b> {FOREST_PLANS[v].desc}
      </p>
      <fieldset class="chips" aria-label="Ce qu’on coupe ici">
        {FOREST_PLANS.map((p, k) => (
          <button
            type="button"
            key={p.name}
            class={k === v ? 'on' : ''}
            aria-pressed={k === v}
            onClick={() => setTool({ k: 'forest', v: k as ForestPlan })}
          >
            {p.name}
          </button>
        ))}
      </fieldset>
      <button type="button" class="btn" onClick={() => setTool(null)}>
        Terminé
      </button>
    </div>
  );
}
const tally = (y: NatureYear) =>
  (Object.keys(NATURE_YEAR) as (keyof NatureYear)[])
    .filter((k) => y[k] > 0)
    .map((k) => `${nf(y[k])} ${NATURE_YEAR[k]}`);

export function Outdoor({ c, tabs }: { c: CityDTO; tabs: ComponentChildren }) {
  const { woods: w, greens: g, game: h } = c,
    now = tally(c.nature.now),
    last = tally(c.nature.last);
  return (
    <Sheet title="Forêts, jardins et chasse" sub={c.name} onClose={() => setPanel('')}>
      {tabs}
      <Sec t="Forêts">
        <p>
          {plural(w.grown, 'bosquet adulte', 'bosquets adultes')}, {nf(w.kept)} sous protection
          {w.bare ? `, ${plural(w.bare, 'parcelle mise à nu', 'parcelles mises à nu')}` : ''}.
          {w.marked.length ? ` ${plural(w.marked.length, 'arbre marqué', 'arbres marqués')} pour aujourd’hui.` : ''}
        </p>

        <div class="chips">
          {([1, 2, 3] as ForestPlan[]).map((v) => (
            <button type="button" key={v} onClick={() => paint(v)}>
              {FOREST_PLANS[v].name} sur la carte
            </button>
          ))}
        </div>
        <h4>Après une coupe rase</h4>
        <Pick l={REPLANT} at={w.plant} set={(v) => cmd({ k: 'wild', plant: v as Replant })} />
      </Sec>
      <Sec t="Jardins publics">
        <Pick l={GARDENS} at={g.level} set={(v) => cmd({ k: 'wild', green: v as GreenLevel })} />
        <Bar label="Pelouses et haies" v={g.trim} />
        <Bar label="Arbres de rue élagués" v={g.pruned} />
        <Bar label="Herbes hautes" v={g.wild} bad />
        <p class="muted">
          {plural(g.lawns, 'pelouse', 'pelouses')}, {nf(g.cost)} € par jour.
        </p>
      </Sec>
      <Sec t="Chasse et gardes">
        <p>
          {!c.policies.includes('hunting')
            ? 'La chasse est interdite. Un vote du conseil peut l’ouvrir.'
            : h.open
              ? `Saison ouverte : encore ${plural(h.left, 'bête', 'bêtes')} avant le quota.`
              : 'Chasse autorisée, mais la saison n’ouvre qu’en automne et en hiver.'}
        </p>
        <Pick l={QUOTAS} at={h.quota} set={(v) => cmd({ k: 'wild', quota: v as Three })} />
        <Pick
          l={WARDENS.map((x) => (x.price ? { ...x, desc: `${x.desc} ${x.price} € par jour.` } : x))}
          at={h.wardens}
          set={(v) => cmd({ k: 'wild', wardens: v as Three })}
        />
        {GAME_SWITCH_KEYS.map((k) => (
          <Switch
            key={k}
            label={GAME_SWITCHES[k].name}
            desc={GAME_SWITCHES[k].desc}
            on={h[k]}
            set={(on) => cmd({ k: 'wild', sw: k, on })}
          />
        ))}
        {h.care && !h.clinic && (
          <p class="muted">Il manque encore une maison de la nature ou un parc animalier pour les accueillir.</p>
        )}
        {h.ward > 0 && <p>{plural(h.ward, 'animal en convalescence', 'animaux en convalescence')}.</p>}
      </Sec>
      <Sec t="Bilan">
        <p>Cette année : {now.length ? now.join(', ') : 'rien à signaler'}.</p>
        {last.length > 0 && <p class="muted">L’an dernier : {last.join(', ')}.</p>}
      </Sec>
    </Sheet>
  );
}
