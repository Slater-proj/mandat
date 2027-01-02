/** The laboratory: the wall where every discovery hangs, what is being looked for, what comes next, and for how much. */
import {
  BRANCHES,
  BUILDINGS,
  branchOf,
  type CityDTO,
  calendar,
  coatOf,
  eraHue,
  eraName,
  FIELD_KEYS,
  FIELDS,
  type Field,
  farOf,
  genOf,
  horizon,
  LAB_FUNDS,
  labCost,
  MATTERS,
  matterKnown,
  matterOf,
  needsOf,
  openTech,
  PLACES,
  routeTo,
  STYLES,
  TECHS,
  techOf,
  techPrice,
  UNITS,
} from '@mandat/shared';
import * as I from 'lucide-preact';
import { useState } from 'preact/hooks';
import { cmd, S, setPanel } from '../state.ts';
import { days, eur, nf } from './bits.tsx';
import './lab.css';

const ICON: Record<string, typeof I.X> = {
  solarRoofs: I.Sun,
  sentinel: I.Trees,
  autonomous: I.CarFront,
  grid: I.Zap,
  mobility: I.BatteryCharging,
  drones: I.Drone,
  shield: I.ShieldCheck,
  atom: I.Radiation,
  fusion: I.Atom,
  sorting: I.Recycle,
  materials: I.Layers,
  robotics: I.Bot,
  assistant: I.BrainCircuit,
  vertical: I.Sprout,
  medicine: I.HeartPulse,
  insulation: I.House,
  eschool: I.GraduationCap,
  prefab: I.Blocks,
  signals: I.TrafficCone,
  pipes: I.Droplets,
  soil: I.Wheat,
  forensics: I.Fingerprint,
  asphalt: I.Route,
  telehealth: I.Stethoscope,
  filters: I.Factory,
  armour: I.Shield,
  storage: I.BatteryFull,
  longevity: I.Dna,
};
const FAR: Record<Field, typeof I.X> = {
  energy: I.Zap,
  build: I.Building2,
  move: I.TrainFront,
  life: I.HeartPulse,
  work: I.Factory,
};
const iconOf = (id: string) => ICON[id] ?? FAR[id.split(':')[1] as Field] ?? I.FlaskConical;
/** What a discovery allows to build, to recruit or to choose. */
const opens = (id: string): string[] => [
  ...Object.values(BUILDINGS)
    .filter((b) => b.tech === id)
    .map((b) => b.name),
  ...Object.values(UNITS)
    .filter((u) => u.tech === id)
    .map((u) => u.name),
  ...STYLES.filter((s) => s.tech === id).map((s) => `Style ${s.name}`),
];
/** Size of a card and of the space between two, in pixels: the threads between cards need them. */
const W = 200,
  H = 102,
  GX = 30,
  GY = 14,
  /** Room for the name of a branch above its rows. */
  TOP = 34;
/** Preact leaves a bare number as it is, and the browser then ignores it. */
const px = (n: number) => `${n}px`;
const COLS = 1 + Math.max(...Object.values(PLACES).map((p) => p[0])),
  ROWS = 1 + Math.max(...Object.values(PLACES).map((p) => p[1]));
const at = (id: string) => ({ x: PLACES[id][0] * (W + GX), y: PLACES[id][1] * (H + GY) + (branchOf(id) + 1) * TOP });

/** Every material a town can build with, from boards to those it has just invented; the one of the day stands out. */
function Walls({ c, done }: { c: CityDTO; done: string[] }) {
  const best = matterKnown(done),
    // The far ones: what is known, and the next one to come.
    far = best < MATTERS.length - 1 ? [] : [best, best + 1].filter((n) => n >= MATTERS.length),
    l = [...MATTERS.keys(), ...far];
  return (
    <>
      {c.matter < best && (
        <p class="short">
          La ville sait faire mieux, mais n’a plus de quoi : il lui faut des ateliers au travail et une route ouverte.
        </p>
      )}
      <ul class="walls">
        {l.map((n) => {
          const m = matterOf(n),
            { coat, hue } = coatOf(n);
          return (
            <li key={n} class={n === c.matter ? 'on' : n > best ? 'far' : ''} title={m.note}>
              <i class={`w-${coat ?? n}`} style={hue ? { filter: `hue-rotate(${Math.round(hue * 360)}deg)` } : {}} />
              <span>
                <b>{m.name}</b>
                <small>
                  {n > best
                    ? m.by
                      ? `Avec « ${techOf(m.by)!.name} »`
                      : 'Avec une découverte en architecture'
                    : m.note}
                </small>
              </span>
            </li>
          );
        })}
      </ul>
    </>
  );
}
export function Lab({ c }: { c: CityDTO }) {
  const [sel, setSel] = useState(''),
    [tips, setTips] = useState(false);
  const t = c.tech,
    own = !!c.mine,
    y = calendar(S.tick).year,
    known = (k: string) => t.done.includes(k),
    line = [t.cur, ...t.queue].filter((k) => k && techOf(k)),
    pick = sel && techOf(sel) ? sel : line[0] || 'grid',
    d = techOf(pick)!,
    route = routeTo(pick, t.done),
    doors = horizon(t.done),
    gen = genOf(t.done),
    { base } = t,
    // How long until each thing asked for is found, one after the other.
    eta: number[] = [];
  let sum = -t.pts;
  for (const k of line) {
    sum += techPrice(k, y);
    eta.push(t.rate > 0 ? Math.max(1, Math.ceil(sum / t.rate)) : 0);
  }
  const wait = route.reduce((s, k) => s + techPrice(k, y), -t.pts) / (t.rate || 1),
    lit = new Set(route),
    unlocks = opens(pick),
    Big = iconOf(pick),
    state = (k: string) =>
      known(k) ? 'done' : k === t.cur ? 'cur' : t.queue.includes(k) ? 'next' : openTech(k, t.done) ? 'open' : 'far';
  // A plain function: a component born again at every message would lose the click under way.
  const card = (k: string) => {
    const Ic = iconOf(k),
      s = state(k),
      n = line.indexOf(k),
      price = techPrice(k, y);
    return (
      <button
        type="button"
        key={k}
        class={`find is-${s}${pick === k ? ' on' : ''}${lit.has(k) && pick !== k ? ' lit' : ''}`}
        aria-pressed={pick === k}
        title={techOf(k)!.desc}
        onClick={() => setSel(k)}
        onDblClick={() => own && !known(k) && cmd({ k: 'tech', id: k })}
      >
        <Ic size={22} aria-hidden="true" />
        <span>
          <b>{techOf(k)!.name}</b>
          <small>
            {s === 'done'
              ? 'Acquis'
              : s === 'cur'
                ? `${Math.min(99, Math.floor((t.pts / price) * 100))} %, encore ${days(eta[0] || 1)}`
                : `${nf(price)} points`}
          </small>
          <small class="gives">{techOf(k)!.desc}</small>
        </span>
        {s === 'done' && <I.Check class="mark" size={15} aria-hidden="true" />}
        {n > 0 && <i class="mark">{n + 1}</i>}
        {s === 'cur' && <u style={{ width: `${Math.min(100, (t.pts / price) * 100)}%` }} />}
      </button>
    );
  };
  return (
    <section class="lab" aria-label="Laboratoire">
      <header>
        <I.FlaskConical size={22} aria-hidden="true" />
        <div>
          <h2>Laboratoire</h2>
          <p>
            <i class="hue" style={{ background: `hsl(${eraHue(gen) * 360} 62% 52%)` }} />
            {eraName(gen)}
          </p>
        </div>
        <dl>
          <div>
            <dt>Découvertes</dt>
            <dd>{nf(t.done.length)}</dd>
          </div>
          <div>
            <dt>Points par jour</dt>
            <dd>{t.rate.toLocaleString('fr-FR')}</dd>
          </div>
          <div>
            <dt>Chercheurs</dt>
            <dd>{nf(t.team)}</dd>
          </div>
        </dl>
        <button
          type="button"
          class="x"
          aria-label="À quoi sert le laboratoire ?"
          aria-pressed={tips}
          onClick={() => setTips(!tips)}
        >
          <I.CircleHelp size={20} />
        </button>
        <button type="button" class="x" aria-label="Fermer" onClick={() => setPanel('')}>
          <I.X size={20} />
        </button>
      </header>
      <div class="lab-b">
        <div class="wall">
          {(tips || !t.done.length) && (
            <div class="howto">
              <p>
                <b>À quoi ça sert ?</b> Chaque découverte rend la ville meilleure pour toujours, ou ouvre de nouveaux
                bâtiments, unités et styles.
              </p>
              <ol>
                <li>
                  Choisissez une carte blanche : elle est à votre portée. Les grises attendent celle qui les précède.
                </li>
                <li>
                  Les points viennent chaque jour des écoles, des universités et des habitants diplômés. Le budget les
                  multiplie.
                </li>
                <li>Quand la barre est pleine, l’effet s’applique tout seul et la recherche suivante commence.</li>
              </ol>
            </div>
          )}
          <div
            class="grid"
            style={{ width: px(COLS * (W + GX) - GX), height: px(ROWS * (H + GY) - GY + BRANCHES.length * TOP) }}
          >
            <svg width="100%" height="100%" aria-hidden="true">
              {Object.keys(PLACES).flatMap((k) =>
                needsOf(k).map((n) => {
                  const [a, b] = [at(n), at(k)],
                    x = a.x + W,
                    y0 = a.y + H / 2,
                    y1 = b.y + H / 2,
                    // The bend hugs the card it leads to: a long thread runs straight between two rows.
                    m = b.x - GX / 2;
                  return (
                    <path
                      key={n + k}
                      class={known(k) || known(n) ? 'got' : lit.has(k) ? 'lit' : ''}
                      d={
                        b.x - x > GX + 1
                          ? `M${x} ${y0}C${x + GX} ${y0} ${x} ${y1} ${x + GX} ${y1}H${b.x}`
                          : `M${x} ${y0}C${m} ${y0} ${m} ${y1} ${b.x} ${y1}`
                      }
                    />
                  );
                }),
              )}
            </svg>
            {BRANCHES.map((b, i) => {
              const l = Object.keys(PLACES).filter((k) => branchOf(k) === i);
              return (
                <h4 key={b.name} style={{ top: px(b.rows[0] * (H + GY) + i * TOP) }}>
                  {b.name}{' '}
                  <small>
                    {l.filter(known).length} / {l.length}
                  </small>
                </h4>
              );
            })}
            {Object.keys(PLACES).map((k) => (
              <div key={k} class="spot" style={{ left: px(at(k).x), top: px(at(k).y), width: px(W), height: px(H) }}>
                {card(k)}
              </div>
            ))}
          </div>
          <h3>Ce que la ville sait bâtir</h3>
          <Walls c={c} done={t.done} />
          <h3>Au-delà</h3>
          {doors.length ? (
            <>
              <p class="muted">Trois percées sont à portée. En choisir une en ouvre trois autres, sans fin.</p>
              <div class="doors">{doors.map(card)}</div>
            </>
          ) : (
            <p class="muted">
              Une fois ces {Object.keys(TECHS).length} découvertes faites, la recherche continue sans fin :{' '}
              {FIELD_KEYS.map((f) => FIELDS[f].name.toLowerCase()).join(', ')}.
            </p>
          )}
          {farOf(t.done) > 0 && (
            <p class="muted">
              Dernières percées :{' '}
              {t.done
                .filter((k) => k.startsWith('x:'))
                .slice(-5)
                .map((k) => techOf(k)!.name)
                .join(', ')}
              .
            </p>
          )}
        </div>
        <aside>
          <div class="sheetlet">
            <h3>
              <Big size={26} aria-hidden="true" /> {d.name}
            </h3>
            <p>{d.desc}</p>
            {!!unlocks.length && (
              <p class="unlocks">
                <I.LockOpen size={15} aria-hidden="true" /> {unlocks.join(', ')}
              </p>
            )}
            {known(pick) ? (
              <p class="muted">Découverte acquise.</p>
            ) : (
              <>
                {route.length > 1 && (
                  <p class="muted">
                    À trouver d’abord :{' '}
                    {route
                      .slice(0, -1)
                      .map((k) => techOf(k)!.name)
                      .join(', ')}
                    .
                  </p>
                )}
                <p class="muted">
                  {nf(route.reduce((s, k) => s + techPrice(k, y), 0))} points
                  {t.rate > 0 ? `, environ ${days(Math.max(1, Math.ceil(wait)))}` : ', mais personne ne cherche'}.{' '}
                  {y < d.year
                    ? `Savoir public en ${d.year} : il coûtera moitié moins.`
                    : 'Savoir public : moitié prix.'}
                </p>
                {own && (
                  <div class="row">
                    <button
                      type="button"
                      class="btn"
                      disabled={t.cur === pick}
                      onClick={() => cmd({ k: 'tech', id: pick })}
                    >
                      <I.Play size={16} /> {t.cur === pick ? 'En cours' : 'Rechercher'}
                    </button>
                    {!line.includes(pick) && (
                      <button type="button" class="btn ghost" onClick={() => cmd({ k: 'tech', id: pick, do: 'queue' })}>
                        <I.ListPlus size={16} /> À la suite
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
          <h3>Programme</h3>
          <ol class="program">
            {line.map((k, i) => {
              const Ic = iconOf(k);
              return (
                <li key={k} class={i ? '' : 'cur'}>
                  <button type="button" class="name" onClick={() => setSel(k)}>
                    <Ic size={17} aria-hidden="true" />
                    <span>
                      <b>{techOf(k)!.name}</b>
                      <small>{eta[i] ? `dans ${days(eta[i])}` : 'à l’arrêt'}</small>
                    </span>
                  </button>
                  {own && i > 0 && (
                    <>
                      <button
                        type="button"
                        class="x"
                        title="Passer en premier"
                        aria-label={`Passer ${techOf(k)!.name} en premier`}
                        onClick={() => cmd({ k: 'tech', id: k })}
                      >
                        <I.ArrowUpToLine size={16} />
                      </button>
                      <button
                        type="button"
                        class="x"
                        title="Retirer"
                        aria-label={`Retirer ${techOf(k)!.name}`}
                        onClick={() => cmd({ k: 'tech', id: k, do: 'drop' })}
                      >
                        <I.X size={16} />
                      </button>
                    </>
                  )}
                </li>
              );
            })}
          </ol>
          {line.length < 2 && <p class="muted">Sans programme, le laboratoire prend ce qu’il y a de moins cher.</p>}
          <h3>Budget</h3>
          <div class="chips">
            {LAB_FUNDS.map((f, i) => (
              <button
                type="button"
                key={f.name}
                disabled={!own}
                class={t.fund === i ? 'on' : ''}
                aria-pressed={t.fund === i}
                onClick={() => cmd({ k: 'lab', fund: i })}
              >
                {f.name}
              </button>
            ))}
          </div>
          <p class="muted">
            {t.fund
              ? `${eur(labCost(base, t.fund))} par jour pour chercher ${Math.round(LAB_FUNDS[t.fund].boost * 100)} % plus vite.`
              : 'La ville ne verse rien : seuls ses écoles, ses universités et ses habitants cherchent.'}
          </p>
          <p class="muted">Une université fournit bien plus de points qu’une école.</p>
        </aside>
      </div>
    </section>
  );
}
