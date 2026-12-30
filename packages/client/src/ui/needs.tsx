/** What each social class expects from the town, whether it has it, and the one thing worth doing next. */
import {
  BLAST_AT,
  type BType,
  BUILDINGS,
  type BuildingInfoDTO,
  type CityDTO,
  CRAFTS,
  craftLevel,
  cx,
  cy,
  ENOUGH,
  HALO,
  NEED_IDS,
  NEEDS,
  NEEDS_OF_LIFE,
  type NeedId,
  nextStep,
  OPENS,
  RUNGS,
  SHABBY,
  TICKS_PER_DAY,
  upcoming,
} from '@mandat/shared';
import * as I from 'lucide-preact';
import { useState } from 'preact/hooks';
import { cmd, isGod, myCity, openBuilding, S, setLayer, setPanel, setTool } from '../state.ts';
import type { View } from '../view/view.ts';
import { Bar, dateOf, eur, nf, Sec, Sheet } from './bits.tsx';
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
            ? `${NEEDS_OF_LIFE[step.need].name} : il en manque à ${100 - (n.met[step.need] ?? 0)} %`
            : c.pop < 8
              ? 'Accueillez vos premiers habitants'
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
            {c.pop < 8
              ? 'Tracez une rue depuis la mairie, posez des logements au bord, puis de l’eau et du courant. Leurs besoins viendront un par un.'
              : step.grow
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
/** Listed buildings of a town, and those it lost. */
export function Heirlooms({ c, view }: { c: CityDTO; view: View }) {
  const own = myCity()?.id === c.id || isGod(),
    l = c.heirlooms.filter((h) => !h.lost),
    gone = c.heirlooms.filter((h) => h.lost),
    { room, seen, income, cost } = c.heritage;
  if (!room && !c.heirlooms.length) return null;
  return (
    <Sec t={`Bâtiments classés (${l.length} sur ${room})`}>
      {l.length > 0 && (
        <ul class="list heirlooms">
          {l.map((h) => {
            const b = S.buildings.get(h.id),
              Icon =
                BICO[h.t] ??
                (h.t === 'com' ? I.Store : h.t === 'off' ? I.Building : h.t === 'ind' ? I.Factory : I.House);
            return (
              <li key={h.id}>
                <button
                  type="button"
                  onClick={() => {
                    view.look(h.x, h.y, 9);
                    openBuilding(h.id);
                  }}
                >
                  <Icon size={18} />
                  <b>{h.name}</b>
                  <small>
                    {b?.st === 2 ? 'En ruine' : (WORN[b?.age ?? 0] ?? WORN[4])}, classé en {dateOf(h.day)}
                    {h.by === 'people' ? ' après une pétition' : ''}
                  </small>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {l.length > 0 && (
        <p>
          {nf(seen)} visiteurs par jour : {eur(income)} de recettes, {eur(cost)} d’entretien.
        </p>
      )}
      {gone.length > 0 && (
        <p class="muted">Disparus : {gone.map((h) => `${h.name} (${dateOf(h.lost)})`).join(', ')}.</p>
      )}
      <p class="muted">
        {own
          ? 'Touchez un bâtiment ancien, puis « Classer ». Il ne changera plus, attirera des visiteurs et embellira sa rue, mais il faudra l’entretenir.'
          : 'Rien ne peut agrandir ni remplacer ces bâtiments. Seuls le temps, le feu ou la guerre les menacent.'}
      </p>
    </Sec>
  );
}
const WORN = ['En bon état', 'Un peu usé', 'Usé', 'À restaurer', 'Tombe en morceaux'];
/** In the sheet of a building: list it, or take the plaque down. */
export function Listing({ b }: { b: BuildingInfoDTO }) {
  const [sure, setSure] = useState(false),
    q = b.listing,
    c = S.cities[b.city],
    own = myCity()?.id === b.city || isGod();
  if (!q || !c || (!q.since && (!own || !c.heritage.room))) return null;
  const go = (on: boolean) => {
    cmd({ k: 'list', id: b.id, on });
    setSure(false);
    openBuilding(b.id);
  };
  if (q.since)
    return (
      <Sec t="Bâtiment classé">
        <p class="plate">
          <I.Landmark size={20} />
          <span>
            <b>{q.name}</b> Classé en {dateOf(q.since)}. Intérêt : {q.merit} sur 100.
          </span>
        </p>
        <p class="muted">
          Ni agrandi, ni remplacé, ni démoli. À moins de {HALO} cases, rien ne monte plus haut que lui. Entretien :{' '}
          {eur(q.grant)} par jour.
        </p>
        {b.wear >= SHABBY && !b.ruined && <p class="warn">Il s’abîme : les visiteurs se détournent. Restaurez-le.</p>}
        {own && !b.ruined && b.works.repair > 0 && (
          <button
            type="button"
            class="btn"
            disabled={c.money < b.works.repair}
            onClick={() => {
              cmd({ k: 'improve', id: b.id, do: 'repair' });
              openBuilding(b.id);
            }}
          >
            Restaurer pour {eur(b.works.repair)}
          </button>
        )}
        {own && (
          <button
            type="button"
            class={`btn ${sure ? 'danger' : 'ghost'}`}
            onClick={() => (sure ? go(false) : setSure(true))}
          >
            {sure ? 'Confirmer : la ville vous en voudra' : 'Déclasser'}
          </button>
        )}
      </Sec>
    );
  return (
    <Sec t="Patrimoine">
      <Bar label="Intérêt historique" v={q.merit} note={`${q.merit} sur 100`} />
      <button type="button" class="btn ghost" disabled={!!q.issue || c.money < q.cost} onClick={() => go(true)}>
        <I.Landmark size={16} /> Classer pour {eur(q.cost)}
      </button>
      <p class="muted">
        {q.issue
          ? `${q.issue}.`.replace('..', '.')
          : `Il ne changera plus jamais, et rien ne montera plus haut à moins de ${HALO} cases. ${eur(q.grant)} d’entretien par jour, des visiteurs et une rue plus belle en échange.`}
      </p>
    </Sec>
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
/** Demolition with charges: tomorrow at ten, the street closed and half the town behind the barriers. */
export function Charges({ b }: { b: BuildingInfoDTO }) {
  const [sure, setSure] = useState(false),
    q = b.blast,
    c = S.cities[b.city];
  if (!q || !c || (myCity()?.id !== b.city && !isGod()) || (q.why && !q.at)) return null;
  const go = (on: boolean) => {
    cmd({ k: 'blast', id: b.id, on });
    setSure(false);
    openBuilding(b.id);
  };
  if (q.at)
    return (
      <Sec t="Tir de démolition">
        <p class="warn">
          {q.swept
            ? `Immeuble évacué, charges posées. Tir à ${BLAST_AT} heures.`
            : q.at - S.tick > TICKS_PER_DAY / 2
              ? `Prévu demain à ${BLAST_AT} heures. Les occupants seront relogés deux heures avant.`
              : `Prévu ce matin à ${BLAST_AT} heures. Les occupants seront relogés deux heures avant.`}
        </p>
        {!q.swept && (
          <button type="button" class="btn ghost" onClick={() => go(false)}>
            Annuler le tir
          </button>
        )}
      </Sec>
    );
  return (
    <Sec t="Démolition à l’explosif">
      <button
        type="button"
        class={`btn ${sure ? 'danger' : 'ghost'}`}
        disabled={c.money < q.cost}
        onClick={() => (sure ? go(true) : setSure(true))}
      >
        {sure ? `Confirmer pour ${eur(q.cost)}` : `Programmer pour ${eur(q.cost)}`}
      </button>
      <p class="muted">
        Le lendemain à {BLAST_AT} heures. Prévenus et relogés, les habitants vous en veulent moins que d’une démolition
        surprise. La poussière et le souffle touchent les voisins immédiats.
      </p>
    </Sec>
  );
}
