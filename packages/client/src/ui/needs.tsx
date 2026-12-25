/** What each social class expects from the town, whether it has it, and the one thing worth doing next. */
import {
  type BType,
  BUILDINGS,
  type BuildingInfoDTO,
  type CityDTO,
  CRAFTS,
  craftLevel,
  cx,
  cy,
  ENOUGH,
  NEED_IDS,
  NEEDS,
  NEEDS_OF_LIFE,
  type NeedId,
  nextStep,
  OPENS,
  RUNGS,
  upcoming,
} from '@mandat/shared';
import * as I from 'lucide-preact';
import { useState } from 'preact/hooks';
import { isGod, myCity, S, setLayer, setPanel, setTool } from '../state.ts';
import type { View } from '../view/view.ts';
import { nf, Sec, Sheet } from './bits.tsx';
import { BICO } from './icons.ts';

export const NEED_ICON: Record<NeedId, typeof I.X> = {
  light: I.PlugZap,
  food: I.Wheat,
  care: I.HeartPulse,
  school: I.School,
  goods: I.ShoppingBag,
  green: I.Trees,
  safe: I.Shield,
  menu: I.Salad,
  fun: I.Volleyball,
  air: I.Wind,
  move: I.Bus,
  culture: I.Drama,
  univ: I.GraduationCap,
  address: I.Castle,
  luxe: I.Gem,
};
const tone = (v: number) => (v >= ENOUGH ? 'ok' : v >= 40 ? 'mid' : 'low');
/** Takes the tool that answers a need; what is not known yet leads to the craft that opens it. */
function answer(t: BType) {
  const n = NEEDS[t],
    c = myCity();
  if (!isGod() && n && c && S.options.progress && craftLevel(c.crafts[n[0]].xp) < n[1]) {
    S.craft = n[0];
    setPanel('crafts');
  } else setTool({ k: 'build', type: t });
}
const show = (k: NeedId) => {
  const l = NEEDS_OF_LIFE[k].layer;
  if (S.layerId !== l) setLayer(l);
};
const have = (c: CityDTO, t: BType) =>
  [...S.buildings.values()].some((b) => b.type === t && b.city === c.id && b.st !== 2);
/** What to do about a need, with the tools at hand. */
function Answer({ c, k, view }: { c: CityDTO; k: NeedId; view: View }) {
  const d = NEEDS_OF_LIFE[k],
    own = myCity()?.id === c.id || isGod(),
    at = c.needs.at[k],
    // A second library adds nothing: what is not here yet comes first.
    fresh = d.build.filter((t) => !have(c, t)),
    tools = (fresh.length && k !== 'care' && k !== 'green' ? fresh : d.build).slice(0, 3),
    lock = (t: BType) => {
      const n = NEEDS[t];
      return !isGod() && n && S.options.progress && craftLevel(c.crafts[n[0]].xp) < n[1] ? CRAFTS[n[0]].name : '';
    };
  return (
    <div class="need-do">
      <p>{k === 'goods' ? shelves(c) : d.act}</p>
      <div class="chips">
        {own &&
          tools.map((t) => {
            const Icon = lock(t) ? I.Lock : (BICO[t] ?? I.Hammer);
            return (
              <button
                type="button"
                key={t}
                onClick={() => answer(t)}
                title={lock(t) && `Demande un savoir : ${lock(t)}`}
              >
                <Icon size={15} />
                {BUILDINGS[t].name}
              </button>
            );
          })}
        {own && k === 'goods' && (
          <>
            <button type="button" onClick={() => setTool({ k: 'zone', zone: 2 })}>
              <I.Store size={15} />
              Zone de commerce
            </button>
            <button type="button" onClick={() => setTool({ k: 'zone', zone: 3 })}>
              <I.Factory size={15} />
              Zone d’industrie
            </button>
          </>
        )}
        <button
          type="button"
          class={S.layerId === d.layer ? 'on' : ''}
          aria-pressed={S.layerId === d.layer}
          onClick={() => {
            if (S.layerId === d.layer) setLayer(d.layer);
            else {
              show(k);
              if (at !== undefined && at >= 0) view.look(cx(at), cy(at));
            }
          }}
        >
          <I.MapPin size={15} />
          {at !== undefined && at >= 0 ? 'Voir où il manque' : 'Voir sur la carte'}
        </button>
      </div>
    </div>
  );
}
/** Empty shelves have two causes: too few shops, or nothing made here to put in them. */
function shelves(c: CityDTO) {
  const s = c.needs.shop;
  if (s.room < s.want * 0.9)
    return `Il manque des commerces : ${nf(s.want)} marchandises voulues chaque jour, vos magasins n’en vendent que ${nf(s.room)}. Tracez une zone de commerce.`;
  if (s.local < s.want * 0.5)
    return 'Les rayons se remplissent surtout par camion, et c’est plus cher. Des ateliers en ville les garniraient mieux : tracez une zone d’industrie loin des logements.';
  return NEEDS_OF_LIFE.goods.act;
}
const NeedChip = ({ k, v, on, pick }: { k: NeedId; v: number; on: boolean; pick: () => void }) => {
  const Icon = NEED_ICON[k];
  return (
    <button type="button" class={`need ${tone(v)} ${on ? 'on' : ''}`} aria-expanded={on} onClick={pick}>
      <Icon size={17} />
      <span>{NEEDS_OF_LIFE[k].name}</span>
      <b>{v >= 97 ? <I.Check size={15} aria-label="comblé" /> : `${v} %`}</b>
    </button>
  );
};
export function Needs({ c, view }: { c: CityDTO; view: View }) {
  const n = c.needs,
    [on, setOn] = useState<NeedId | ''>(''),
    step = nextStep(n, c.pop),
    soon = upcoming(n),
    Next = step.need ? NEED_ICON[step.need] : I.Sprout,
    pick = (k: NeedId) => () => setOn(on === k ? '' : k),
    top = RUNGS.length - 1;
  return (
    <Sheet title="Besoins" sub={`Ce que chacun attend de ${c.name}`} onClose={() => setPanel('needs')}>
      <section class="need-next">
        <h3>
          <Next size={20} />
          {step.need
            ? `${NEEDS_OF_LIFE[step.need].name} : il en manque à ${100 - (n.met[step.need] ?? 0)} %`
            : step.grow
              ? `Encore ${nf(step.grow)} habitants`
              : step.rung > 0
                ? 'Tout va bien, laissez-les s’installer'
                : 'Personne ne manque de rien'}
        </h3>
        {step.need ? (
          <Answer c={c} k={step.need} view={view} />
        ) : (
          <p>
            {step.grow
              ? `À ${nf(RUNGS[step.rung].from)} habitants, les classes ${RUNGS[step.rung].name.toLowerCase()} regarderont votre ville. Agrandissez-la.`
              : step.rung > 0
                ? `Les classes ${RUNGS[step.rung].name.toLowerCase()} arrivent quand la satisfaction dépasse ${OPENS} %.`
                : 'Toutes les classes vivent ici. Gardez de l’avance quand la ville grandit.'}
          </p>
        )}
        {step.rung > 0 && step.need && (
          <p class="muted">
            Ensuite, les classes {RUNGS[step.rung].name.toLowerCase()} viendront. {RUNGS[step.rung].gain}
          </p>
        )}
      </section>
      <ol class="rungs">
        {[...RUNGS].reverse().map((r, i) => {
          const k = top - i,
            here = k <= n.open,
            l = NEED_IDS.filter((q) => NEEDS_OF_LIFE[q].rung === k),
            said = l.filter((q) => n.since[q] !== undefined),
            wait = l.length - said.length;
          // Far rungs keep their secrets: one thing at a time.
          if (k > n.open + 1 && !c.classes[k]) return null;
          return (
            <li key={r.name} class={here ? '' : 'shut'}>
              <header>
                <i class={`k${k}`} />
                <b>{r.name}</b>
                <span>{nf(c.classes[k])} adultes</span>
                {c.classes[k] > 0 && <em class={tone(n.ease[k])}>{n.ease[k]} % satisfaits</em>}
              </header>
              {!here && (
                <p>
                  <I.Lock size={14} />{' '}
                  {c.pop < r.from
                    ? `Ils viendront à partir de ${nf(r.from)} habitants.`
                    : `Ils attendent que les classes ${RUNGS[k - 1].name.toLowerCase()} soient satisfaites à ${OPENS} % (${n.ease[k - 1]} % aujourd’hui).`}{' '}
                  {r.gain}
                </p>
              )}
              {said.length > 0 && (
                <div class="need-l">
                  {said.map((q) => (
                    <NeedChip key={q} k={q} v={n.met[q] ?? 100} on={on === q} pick={pick(q)} />
                  ))}
                </div>
              )}
              {on && said.includes(on) && <Answer c={c} k={on} view={view} />}
              {here && wait > 0 && soon && l.includes(soon) && c.pop < NEEDS_OF_LIFE[soon].from && (
                <small>
                  Vers {nf(NEEDS_OF_LIFE[soon].from)} habitants, ils voudront {NEEDS_OF_LIFE[soon].ask}.
                </small>
              )}
            </li>
          );
        })}
      </ol>
      {n.shop.want > 0 && n.since.goods !== undefined && (
        <Sec t="Au magasin">
          <div class="kpis three">
            <div>
              <b>{nf(n.shop.want)}</b>
              <span>marchandises voulues par jour</span>
            </div>
            <div>
              <b>{nf(Math.min(n.shop.sold, n.shop.room))}</b>
              <span>vendues</span>
            </div>
            <div>
              <b>{n.shop.sold ? Math.round((100 * n.shop.local) / n.shop.sold) : 0} %</b>
              <span>fabriquées ici</span>
            </div>
          </div>
          <p class="muted">
            Plus les gens sont aisés, plus ils achètent. Ce que vos ateliers fabriquent se vend d’abord ici, et la ville
            touche 12 % du prix.
          </p>
        </Sec>
      )}
      <p class="muted">
        Chaque classe veut aussi ce que veulent celles du dessous. Un foyer comblé progresse, embellit son logement et
        paie plus d’impôts. Un foyer oublié dépense ailleurs, puis s’en va.
      </p>
    </Sheet>
  );
}
/** The same, seen from one home. */
export function HomeNeeds({ b }: { b: BuildingInfoDTO }) {
  const h = b.home;
  if (!h?.list.length) return null;
  const miss = h.list.filter((q) => q[1] < ENOUGH);
  return (
    <Sec t="Besoins du foyer" right={<em class={`ease ${tone(h.ease)}`}>{h.ease} % satisfaits</em>}>
      <p class="need-row">
        {h.list.map(([k, v]) => {
          const Icon = NEED_ICON[k];
          return (
            <span key={k} class={tone(v)} title={`${NEEDS_OF_LIFE[k].name} : ${v} %`}>
              <Icon size={17} aria-label={`${NEEDS_OF_LIFE[k].name} : ${v} %`} />
            </span>
          );
        })}
      </p>
      <p class="muted">
        Classe {h.klass.toLowerCase()}.{' '}
        {miss.length
          ? `Il manque ici : ${miss
              .slice(0, 4)
              .map((q) => NEEDS_OF_LIFE[q[0]].name.toLowerCase())
              .join(', ')}.`
          : 'Rien ne manque ici.'}
      </p>
    </Sec>
  );
}
