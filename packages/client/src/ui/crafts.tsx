/** Progression: the tree of what the inhabitants know, the masters who carry it, and the talents of the mayor. */

import {
  AGES,
  ageGift,
  BUILDINGS,
  CRAFT_IDS,
  CRAFT_RANKS,
  CRAFT_XP,
  CRAFTS,
  type CraftId,
  craftLevel,
  fameFor,
  mayorLevel,
  opensAt,
  PATHS,
  type PathId,
  pathOf,
  perksAt,
  TALENT_IDS,
  TALENTS,
  type TalentId,
  talentIssue,
  titleOf,
  UNITS,
} from '@mandat/shared';
import * as I from 'lucide-preact';
import { useEffect, useState } from 'preact/hooks';
import { cmd, myCity, notify, openAgent, S, setPanel } from '../state.ts';
import type { View } from '../view/view.ts';
import { Bar, eur, nf, plural, Sec, Sheet } from './bits.tsx';
import { Face } from './face.tsx';
import { Ages, Era, Space } from './saga.tsx';

export const CRAFT_ICON: Record<CraftId, typeof I.X> = {
  build: I.Hammer,
  energy: I.Zap,
  care: I.HeartPulse,
  mind: I.GraduationCap,
  trade: I.Handshake,
  order: I.Scale,
  earth: I.Wheat,
  arms: I.Shield,
};
const PATH_ICON: Record<PathId, typeof I.X> = {
  builder: I.Hammer,
  tribune: I.Megaphone,
  strategist: I.Swords,
  steward: I.Coins,
};
const MAX = CRAFT_XP.length,
  R0 = 40,
  STEP = 21;
/** Talents the mayor may choose right now. */
export const points = () => (S.me && S.options.progress ? Math.max(0, mayorLevel(S.me.fame) - S.me.talents.length) : 0);
const names = (k: CraftId, l: number) => {
  const o = opensAt(k, l);
  return [...o.buildings.map((t) => BUILDINGS[t].name), ...o.units.map((u) => UNITS[u].name)];
};
/** Share of the way from one level to the next. */
const share = (xp: number) => {
  const l = craftLevel(xp),
    a = CRAFT_XP[l - 1] ?? 0;
  return l >= MAX ? 0 : (xp - a) / (CRAFT_XP[l] - a);
};
/** A point of a branch, `at` levels from the trunk. Branches bend as they grow. */
const point = (n: number, at: number): [number, number] => {
  const a = (n / CRAFT_IDS.length) * Math.PI * 2 - Math.PI / 2 + Math.sin(at * 0.9) * 0.09,
    r = R0 + at * STEP;
  return [180 + Math.cos(a) * r, 180 + Math.sin(a) * r];
};
const trace = (n: number, to: number) => {
  let d = '';
  for (let at = 0; at < to; at += 0.25) d += `${d ? 'L' : 'M'}${point(n, at).map((v) => v.toFixed(1))}`;
  return `${d}${d ? 'L' : 'M'}${point(n, to).map((v) => v.toFixed(1))}`;
};
/** The tree of knowledge, seen from above: eight branches, five knots each, leaves where people have learned. */
function Tree({ sel, pick }: { sel: CraftId; pick: (k: CraftId) => void }) {
  const c = myCity()!;
  return (
    <div class="tree">
      <svg viewBox="0 0 360 360" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((l) => (
          <circle key={l} class="ring" cx="180" cy="180" r={R0 + l * STEP} />
        ))}
        {CRAFT_IDS.map((k, n) => {
          const xp = c.crafts[k].xp,
            l = craftLevel(xp),
            grown = Math.min(MAX, l + share(xp));
          return (
            <g key={k} class={k === sel ? 'on' : ''}>
              <path class="twig" d={trace(n, MAX)} />
              <path class="sap" d={trace(n, Math.max(0.05, grown))} style={{ strokeWidth: 3 + l * 0.8 }} />
              {Array.from({ length: Math.floor(grown * 3) }, (_, i) => {
                const [x, y] = point(n, (i + 1) / 3),
                  a = (n / CRAFT_IDS.length) * 360 + (i % 2 ? 48 : -48);
                return (
                  <path
                    key={i}
                    class={`leaf l${(i + n) % 3}`}
                    d="M0 0C4 -4 4 -10 0 -14C-4 -10 -4 -4 0 0Z"
                    transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a}) scale(${0.75 + (i % 3) * 0.12})`}
                  />
                );
              })}
              {CRAFT_XP.map((v, i) => {
                const [x, y] = point(n, i + 1);
                return (
                  <circle key={v} class={i < l ? 'knot got' : i === l ? 'knot next' : 'knot'} cx={x} cy={y} r="5" />
                );
              })}
            </g>
          );
        })}
      </svg>
      <div class="trunk">
        <b>{nf(CRAFT_IDS.reduce((s, k) => s + craftLevel(c.crafts[k].xp), 0))}</b>
        <small>sur {CRAFT_IDS.length * MAX}</small>
      </div>
      {CRAFT_IDS.map((k, n) => {
        const a = (n / CRAFT_IDS.length) * Math.PI * 2 - Math.PI / 2,
          Ic = CRAFT_ICON[k],
          l = craftLevel(c.crafts[k].xp);
        return (
          <button
            type="button"
            key={k}
            class={k === sel ? 'on' : ''}
            aria-pressed={k === sel}
            aria-label={`${CRAFTS[k].name}, niveau ${l}`}
            title={CRAFTS[k].name}
            style={{ left: `${50 + Math.cos(a) * 45}%`, top: `${50 + Math.sin(a) * 45}%` }}
            onClick={() => pick(k)}
          >
            <Ic size={19} />
          </button>
        );
      })}
    </div>
  );
}
function Craft({ k }: { k: CraftId }) {
  const c = myCity()!,
    m = c.mine!,
    q = c.crafts[k],
    l = craftLevel(q.xp),
    left = l < MAX ? CRAFT_XP[l] - q.xp : 0,
    [price, friend] = m.plans[k],
    lures = m.lures.filter((x) => x.k === k);
  return (
    <Sec t={CRAFTS[k].name} right={<small>{CRAFT_RANKS[l]}</small>}>
      <p class="muted">{CRAFTS[k].desc}</p>
      {l < MAX ? (
        <Bar
          label={`Vers le niveau ${l + 1}`}
          v={share(q.xp) * 100}
          note={q.gain > 0 ? `environ ${plural(Math.ceil(left / q.gain), 'jour')}` : 'personne n’exerce'}
        />
      ) : (
        <p>Plus personne n’a rien à leur apprendre.</p>
      )}
      <ol class="levels">
        {CRAFT_XP.map((v, i) => {
          const o = names(k, i + 1);
          return (
            <li key={v} class={i < l ? 'got' : i === l ? 'next' : ''}>
              {i < l ? <I.CircleCheck size={17} aria-label="Acquis" /> : <I.Lock size={15} aria-label="À apprendre" />}
              <span>
                <b>{CRAFT_RANKS[i + 1]}</b>
                {!!o.length && <strong>{o.join(', ')}</strong>}
                <small>{perksAt(k, i + 1).join('. ')}</small>
              </span>
            </li>
          );
        })}
      </ol>
      {q.master ? (
        <button type="button" class="master" onClick={() => openAgent(q.master!.id)}>
          <Face id={q.master.id} sex={q.master.sex} age={q.master.age} size={58} />
          <span>
            <b>{q.master.name}</b>
            <small>
              Maître du métier, {q.master.age} ans. Transmet son savoir : tout s’apprend 30 % plus vite tant que cette
              personne reste ici.
            </small>
          </span>
        </button>
      ) : (
        <p class="muted">Au niveau 2, le meilleur de ce métier deviendra son maître et accélérera l’apprentissage.</p>
      )}
      <div class="row">
        <button
          type="button"
          class={`btn ${m.focus === k ? '' : 'ghost'}`}
          aria-pressed={m.focus === k}
          title="Deux fois plus vite pour ce métier, 15 % moins vite pour les autres"
          onClick={() => cmd({ k: 'craft', do: 'focus', id: k })}
        >
          <I.Star size={16} /> {m.focus === k ? 'Prioritaire' : 'Donner la priorité'}
        </button>
        {l < MAX && (
          <button
            type="button"
            class="btn"
            disabled={c.money < price}
            onClick={() => cmd({ k: 'craft', do: 'buy', id: k })}
          >
            <I.ScrollText size={16} /> Acheter les plans, {eur(price)}
          </button>
        )}
      </div>
      {l < MAX && (
        <p class="muted">
          {friend >= 0
            ? `${S.cities[friend].name}, ville amie, maîtrise mieux ce métier : ses plans coûtent 30 % de moins.`
            : 'Une ville amie plus avancée vendrait ses plans 30 % moins cher.'}
        </p>
      )}
      {lures.map((x) => {
        const o = S.cities[x.city],
          a = o.crafts[k].master;
        return a ? (
          <div class="master lure" key={x.city}>
            <Face id={a.id} sex={a.sex} age={a.age} size={46} />
            <span>
              <b>{a.name}</b>
              <small>Maître à {o.name}. Le débaucher fâchera la ville.</small>
            </span>
            <button
              type="button"
              class="btn ghost"
              disabled={c.money < x.price || m.lureDay > 0}
              title={m.lureDay ? `De nouveau possible dans ${plural(m.lureDay, 'jour')}` : ''}
              onClick={() => cmd({ k: 'craft', do: 'poach', id: k, city: x.city })}
            >
              {eur(x.price)}
            </button>
          </div>
        ) : null;
      })}
    </Sec>
  );
}
function Career() {
  const me = S.me!,
    l = mayorLevel(me.fame),
    free = points(),
    [sel, setSel] = useState<TalentId>(
      () => TALENT_IDS.find((t) => !talentIssue(t, Number.MAX_VALUE, me.talents)) ?? 'frugal',
    ),
    issue = talentIssue(sel, me.fame, me.talents);
  return (
    <Sec
      t={titleOf(me.fame)}
      right={<small>{free ? plural(free, 'talent à choisir', 'talents à choisir') : `niveau ${l}`}</small>}
    >
      <p class="muted">
        Votre renommée grandit avec la confiance des habitants, les savoir-faire acquis, les ambitions, les élections et
        les victoires.
      </p>
      {l < TALENT_IDS.length && (
        <Bar
          label="Prochain talent"
          v={me.fame - (l ? fameFor(l) : 0)}
          max={fameFor(l + 1) - (l ? fameFor(l) : 0)}
          note={`${nf(me.fame)} sur ${nf(fameFor(l + 1))}`}
        />
      )}
      <div class="talents">
        {(Object.keys(PATHS) as PathId[]).map((p) => {
          const Ic = PATH_ICON[p];
          return (
            <div key={p}>
              <h4>
                <Ic size={17} aria-hidden="true" />
                {PATHS[p]}
              </h4>
              {pathOf(p).map((t) => {
                const got = me.talents.includes(t),
                  can = !talentIssue(t, me.fame, me.talents);
                return (
                  <button
                    type="button"
                    key={t}
                    class={`${got ? 'got' : can ? 'can' : ''} ${sel === t ? 'on' : ''}`}
                    aria-pressed={sel === t}
                    onClick={() => setSel(t)}
                  >
                    {TALENTS[t].name}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
      <div class="talent">
        <p>
          <b>{TALENTS[sel].name}</b> {TALENTS[sel].desc}
        </p>
        <button type="button" class="btn" disabled={!!issue} onClick={() => cmd({ k: 'talent', id: sel })}>
          {issue || 'Choisir ce talent'}
        </button>
      </div>
    </Sec>
  );
}
export function Crafts({ view }: { view: View }) {
  const c = myCity(),
    [tab, setTab] = useState(0);
  if (!c?.mine) return null;
  const pick = (k: CraftId) => {
    S.craft = k;
    notify();
  };
  return (
    <Sheet title="Savoirs" sub={`Ce que ${c.name} sait faire`} onClose={() => setPanel('')}>
      <div class="chips tabs">
        {['Métiers', 'Votre carrière', 'Âges', 'Espace'].map((t, i) => (
          <button
            type="button"
            key={t}
            class={tab === i ? 'on' : ''}
            aria-pressed={tab === i}
            onClick={() => setTab(i)}
          >
            {t}
          </button>
        ))}
      </div>
      {!S.options.progress && <p class="muted">Dans ce monde, tout est ouvert dès le début.</p>}
      {tab === 1 ? (
        <Career />
      ) : tab === 2 ? (
        <>
          <Ages c={c} />
          <Era c={c} />
        </>
      ) : tab === 3 ? (
        <Space c={c} view={view} />
      ) : (
        <>
          <Tree sel={S.craft} pick={pick} />
          <Craft k={S.craft} key={S.craft} />
        </>
      )}
    </Sheet>
  );
}
/** A new level deserves a moment: what it opens, and who made it possible. */
export function Glory() {
  const g = S.glory;
  useEffect(() => {
    if (!g) return;
    const t = setTimeout(() => {
      S.glory = null;
      notify();
    }, 9000);
    return () => clearTimeout(t);
  }, [g]);
  const c = myCity();
  if (!g || !c || S.report || S.lapse || S.tool) return null;
  if (!g.k)
    return (
      <button
        type="button"
        class="glory"
        onClick={() => {
          S.glory = null;
          setPanel('crafts');
        }}
      >
        <span class="sunburst">
          <I.Landmark size={34} aria-hidden="true" />
        </span>
        <span>
          <small>{c.name} change d’âge</small>
          <b>{AGES[g.level].name}</b>
          <span>
            {AGES[g.level].desc} La région verse {eur(ageGift(g.level))}.
          </span>
        </span>
      </button>
    );
  const k = g.k,
    Ic = CRAFT_ICON[k],
    o = names(k, g.level),
    m = c.crafts[k].master;
  return (
    <button
      type="button"
      class="glory"
      onClick={() => {
        S.craft = k;
        S.glory = null;
        setPanel('crafts');
      }}
    >
      <span class="sunburst">
        {m ? <Face id={m.id} sex={m.sex} age={m.age} size={64} /> : <Ic size={34} aria-hidden="true" />}
      </span>
      <span>
        <small>{CRAFTS[k].name}</small>
        <b>{CRAFT_RANKS[g.level]}</b>
        <span>{o.length ? `Débloqué : ${o.join(', ')}` : perksAt(k, g.level).join('. ')}</span>
      </span>
    </button>
  );
}
