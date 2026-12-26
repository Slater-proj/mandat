/** The player's own life: a job, a rank, money, and a home to furnish. The room is a small isometric drawing in SVG. */
import {
  comfortOf,
  FURNITURE,
  type FurnitureKey,
  fits,
  HOMES,
  MODES_OF_PLAY,
  type PlacedItem,
  type PlayMode,
  RANK_XP,
  RANKS,
  ROLES,
  roomSize,
} from '@mandat/shared';
import { RotateCw } from 'lucide-preact';
import { useState } from 'preact/hooks';
import { cmd, house, notify, S, send, setPanel } from '../state.ts';
import { Bar, days, eur, plural, Sec, Sheet } from './bits.tsx';
import { Modes } from './lobby.tsx';

const close = () => {
  S.placing = null;
  setPanel(S.panel);
};
/** Height, main colour and accent of each piece of furniture. */
const SHAPE: Record<FurnitureKey, [number, string, string]> = {
  bed: [0.4, '#7fa6d6', '#f7f4ec'],
  bigbed: [0.45, '#a3506a', '#f7f4ec'],
  table: [0.6, '#b98550', '#d1a06b'],
  chair: [0.5, '#a87443', '#c98f5a'],
  sofa: [0.55, '#3f7f86', '#5a9ca2'],
  kitchen: [0.85, '#e9e5da', '#8fa3ad'],
  stove: [0.75, '#59636a', '#d8433b'],
  shelf: [1.6, '#8a5f3c', '#d9a53a'],
  desk: [0.65, '#9b6b42', '#26323d'],
  tv: [0.9, '#2c3138', '#69b7e6'],
  plant: [1.2, '#4f8f45', '#b5653b'],
  rug: [0.03, '#c9574a', '#e8c07a'],
  lamp: [1.5, '#d9b45a', '#fff0b8'],
  bath: [0.55, '#f3f6f7', '#7cc7e0'],
  fireplace: [1.35, '#a39d90', '#ff8a2a'],
  piano: [0.95, '#23262b', '#f7f4ec'],
  billiard: [0.7, '#7a4a2c', '#3f8a55'],
  statue: [1.6, '#e4e0d5', '#cfcabd'],
  aquarium: [1.0, '#3d5166', '#5cc3e0'],
  ac: [1.7, '#eef1f2', '#9fb4bd'],
};
const TW = 20,
  TH = 10,
  UP = 17;
const tint = (hex: string, f: number) => {
  const n = Number.parseInt(hex.slice(1), 16),
    q = (s: number) => Math.min(255, Math.round(((n >> s) & 255) * f));
  return `rgb(${q(16)} ${q(8)} ${q(0)})`;
};
/** Isometric projection of a tile corner. */
const at = (x: number, y: number, z = 0): [number, number] => [(x - y) * TW, (x + y) * TH - z * UP];
const poly = (...p: [number, number][]) => p.map((q) => q.map((v) => v.toFixed(1)).join(',')).join(' ');

function Piece({ i, ghost, on, pick }: { i: PlacedItem; ghost?: 'ok' | 'no'; on?: boolean; pick?: () => void }) {
  const f = FURNITURE[i.k],
    [h, c, c2] = SHAPE[i.k],
    w = i.r ? f.h : f.w,
    d = i.r ? f.w : f.h,
    m = i.k === 'rug' ? 0.02 : 0.08,
    x0 = i.x + m,
    y0 = i.y + m,
    x1 = i.x + w - m,
    y1 = i.y + d - m,
    main = ghost === 'no' ? '#d8433b' : c,
    base = i.k === 'ac' ? 1.35 : 0,
    // Pillows, screens and flames: a second, smaller block that tells what the object is.
    top = i.k === 'plant' || i.k === 'lamp' ? 0.4 : h,
    [cx, cy] = at((x0 + x1) / 2, (y0 + y1) / 2, h * 0.75);
  const tall = i.k === 'plant' || i.k === 'lamp';
  return (
    // biome-ignore lint/a11y/useSemanticElements: an SVG shape cannot be a button element
    <g
      role="button"
      tabIndex={pick ? 0 : -1}
      aria-label={f.name}
      class={`piece ${on ? 'on' : ''}`}
      opacity={ghost ? 0.72 : 1}
      onClick={
        pick &&
        ((e) => {
          e.stopPropagation();
          pick();
        })
      }
      onKeyDown={pick && ((e) => e.key === 'Enter' && pick())}
    >
      <polygon
        points={poly(at(x0, y1, base), at(x1, y1, base), at(x1, y1, top), at(x0, y1, top))}
        fill={tint(tall ? c2 : main, 0.82)}
      />
      <polygon
        points={poly(at(x1, y0, base), at(x1, y1, base), at(x1, y1, top), at(x1, y0, top))}
        fill={tint(tall ? c2 : main, 0.66)}
      />
      <polygon
        points={poly(at(x0, y0, top), at(x1, y0, top), at(x1, y1, top), at(x0, y1, top))}
        fill={tall ? c2 : main}
      />
      {tall ? (
        <>
          <line x1={cx} x2={cx} y1={cy + UP * 0.5} y2={cy} stroke={tint(c, 0.6)} stroke-width="1.5" />
          <ellipse
            cx={cx}
            cy={cy - 3}
            rx={i.k === 'plant' ? 10 : 7}
            ry={i.k === 'plant' ? 11 : 6}
            fill={ghost === 'no' ? '#d8433b' : i.k === 'lamp' ? c2 : c}
          />
          {i.k === 'plant' && <ellipse cx={cx - 3} cy={cy - 7} rx="5" ry="5" fill={tint(c, 1.25)} />}
        </>
      ) : (
        <polygon
          points={poly(
            at(x0 + 0.1, y0 + 0.1, top + 0.01),
            at(
              x1 - (i.k === 'bed' || i.k === 'bigbed' || i.k === 'sofa' ? 0.1 : (x1 - x0) * 0.35),
              y0 + 0.1,
              top + 0.01,
            ),
            at(
              x1 - (i.k === 'bed' || i.k === 'bigbed' || i.k === 'sofa' ? 0.1 : (x1 - x0) * 0.35),
              y0 + (y1 - y0) * 0.42,
              top + 0.01,
            ),
            at(x0 + 0.1, y0 + (y1 - y0) * 0.42, top + 0.01),
          )}
          fill={c2}
        />
      )}
      {i.k === 'fireplace' && (
        <polygon points={poly(at(x0 + 0.5, y1, 0.1), at(x1 - 0.5, y1, 0.1), at((x0 + x1) / 2, y1, 0.75))} fill={c2} />
      )}
      {i.k === 'tv' && (
        <polygon
          points={poly(at(x0 + 0.1, y1, 0.3), at(x1 - 0.1, y1, 0.3), at(x1 - 0.1, y1, 0.85), at(x0 + 0.1, y1, 0.85))}
          fill={c2}
        />
      )}
      {i.k === 'aquarium' && (
        <polygon
          points={poly(at(x0 + 0.1, y1, 0.4), at(x1 - 0.1, y1, 0.4), at(x1 - 0.1, y1, 0.9), at(x0 + 0.1, y1, 0.9))}
          fill={c2}
        />
      )}
      {i.k === 'shelf' &&
        [0.35, 0.8, 1.25].map((z, q) => (
          <polygon
            key={z}
            points={poly(
              at(x0 + 0.1, y1, z),
              at(x1 - 0.2, y1, z),
              at(x1 - 0.2, y1, z + 0.28),
              at(x0 + 0.1, y1, z + 0.28),
            )}
            fill={['#d9a53a', '#5d8a56', '#c8543f'][q]}
          />
        ))}
    </g>
  );
}
function Room() {
  const h = S.me!.house,
    room = roomSize(h),
    [sel, setSel] = useState(-1),
    [hover, setHover] = useState<[number, number] | null>(null),
    p = S.placing,
    ghost: PlacedItem | null = p && hover ? { k: p.k, r: p.r, x: hover[0], y: hover[1] } : null,
    good = !!ghost && fits(h, ghost, p!.n),
    minX = -room.h * TW - 6,
    W = (room.w + room.h) * TW + 12,
    H = (room.w + room.h) * TH + UP * 2.1 + 14,
    q = comfortOf(h.items),
    cur = h.items[sel];
  const put = (x: number, y: number) => {
    if (!p) {
      setSel(-1);
      return;
    }
    const item = { k: p.k, r: p.r, x, y };
    if (!fits(h, item, p.n)) return;
    house(p.n >= 0 ? { do: 'move', n: p.n, item } : { do: 'item', item });
    if (p.n >= 0) S.placing = null;
    setSel(-1);
    notify();
  };
  const order = h.items
    .map((i, n) => ({ i, n }))
    .filter((o) => o.n !== p?.n)
    .sort((a, b) => +(b.i.k === 'rug') - +(a.i.k === 'rug') || a.i.x + a.i.y - b.i.x - b.i.y);
  return (
    <>
      <svg class={`room ${p ? 'placing' : ''}`} viewBox={`${minX} ${-UP * 2 - 6} ${W} ${H}`}>
        <title>Votre intérieur</title>
        <polygon points={poly(at(0, 0), at(room.w, 0), at(room.w, 0, 2), at(0, 0, 2))} fill="#efe6d2" />
        <polygon points={poly(at(0, 0), at(0, room.h), at(0, room.h, 2), at(0, 0, 2))} fill="#dfd3ba" />
        {Array.from({ length: Math.floor(room.w / 3) }, (_, i) => (
          <polygon
            key={i}
            points={poly(
              at(i * 3 + 1, 0, 0.8),
              at(i * 3 + 2.2, 0, 0.8),
              at(i * 3 + 2.2, 0, 1.7),
              at(i * 3 + 1, 0, 1.7),
            )}
            fill="#a9d3ec"
            stroke="#fff"
            stroke-width="1.4"
          />
        ))}
        {Array.from({ length: room.w * room.h }, (_, i) => {
          const x = i % room.w,
            y = (i / room.w) | 0;
          return (
            // biome-ignore lint/a11y/useSemanticElements: an SVG shape cannot be a button element
            <polygon
              key={i}
              role="button"
              tabIndex={p ? 0 : -1}
              aria-label={`Case ${x + 1}, ${y + 1}`}
              points={poly(at(x, y), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1))}
              fill={(x + y) % 2 ? '#c99f6c' : '#d2aa78'}
              onPointerEnter={() => p && setHover([x, y])}
              onClick={() => put(x, y)}
              onKeyDown={(e) => e.key === 'Enter' && put(x, y)}
            />
          );
        })}
        {order.map(({ i, n }) => (
          <Piece key={n} i={i} on={sel === n} pick={p ? undefined : () => setSel(sel === n ? -1 : n)} />
        ))}
        {ghost && (
          <g style={{ pointerEvents: 'none' }}>
            <Piece i={ghost} ghost={good ? 'ok' : 'no'} />
          </g>
        )}
      </svg>
      {p && (
        <p class="row">
          <span class="grow">
            <b>{FURNITURE[p.k].name}</b> : touchez une case{FURNITURE[p.k].wall ? ' contre un mur du fond' : ''}.
          </span>
          <button
            type="button"
            class="btn ghost"
            aria-label="Tourner le meuble"
            onClick={() => {
              p.r = p.r ? 0 : 1;
              notify();
            }}
          >
            <RotateCw size={17} />
          </button>
          <button
            type="button"
            class="btn ghost"
            onClick={() => {
              S.placing = null;
              notify();
            }}
          >
            Terminer
          </button>
        </p>
      )}
      {cur && !p && (
        <p class="row">
          <span class="grow">
            <b>{FURNITURE[cur.k].name}</b>
          </span>
          <button
            type="button"
            class="btn ghost"
            onClick={() => {
              S.placing = { k: cur.k, r: cur.r, n: sel };
              notify();
            }}
          >
            Déplacer
          </button>
          <button
            type="button"
            class="btn ghost"
            onClick={() => {
              house({ do: 'sell', n: sel });
              setSel(-1);
            }}
          >
            Vendre {eur(FURNITURE[cur.k].price / 2)}
          </button>
        </p>
      )}
      <div class="kpis two">
        <div>
          <b>{q.comfort}</b>
          <span>confort</span>
        </div>
        <div>
          <b>{q.style}</b>
          <span>prestige</span>
        </div>
      </div>
    </>
  );
}
/** What a piece is for: the aisles of the shop. */
const AISLES: [string, FurnitureKey[]][] = [
  ['Dormir', ['bed', 'bigbed']],
  ['Manger', ['kitchen', 'stove', 'table', 'chair']],
  ['Vivre', ['sofa', 'tv', 'shelf', 'desk', 'bath', 'ac']],
  ['Décorer', ['rug', 'lamp', 'plant', 'aquarium', 'fireplace']],
  ['Impressionner', ['piano', 'billiard', 'statue']],
];
/** A piece alone, as it will stand in the room. */
function Sample({ k }: { k: FurnitureKey }) {
  const f = FURNITURE[k],
    h = SHAPE[k][0] + (k === 'ac' ? 0.1 : 0),
    W = (f.w + f.h) * TW + 8;
  return (
    <svg
      viewBox={`${-f.h * TW - 4} ${-h * UP - 14} ${W} ${(f.w + f.h) * TH + h * UP + 20}`}
      aria-hidden="true"
      style={{ pointerEvents: 'none' }}
    >
      <Piece i={{ k, x: 0, y: 0, r: 0 }} />
    </svg>
  );
}
function Shop() {
  const me = S.me!,
    [at, setAt] = useState(0),
    [n, cost] = me.prices.decor;
  return (
    <Sec t="Ajouter des meubles">
      <button type="button" class="btn" disabled={!n} onClick={() => house({ do: 'decorate' })}>
        {n ? `Laisser faire un décorateur : ${plural(n, 'meuble')}, ${eur(cost)}` : 'Le décorateur n’a rien à ajouter'}
      </button>
      <div class="chips tabs">
        {AISLES.map(([t], i) => (
          <button type="button" key={t} class={at === i ? 'on' : ''} aria-pressed={at === i} onClick={() => setAt(i)}>
            {t}
          </button>
        ))}
      </div>
      <div class="shop">
        {AISLES[at][1].map((k) => {
          const f = FURNITURE[k],
            lack = f.price - me.fund;
          return (
            <button
              type="button"
              key={k}
              class={S.placing?.k === k && S.placing.n < 0 ? 'on' : ''}
              disabled={lack > 0}
              title={f.wall ? 'Se pose contre un mur du fond' : undefined}
              onClick={() => {
                S.placing = { k, r: 0, n: -1 };
                document.querySelector('.room')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
                notify();
              }}
            >
              <Sample k={k} />
              <b>{f.name}</b>
              <small>{lack > 0 ? `Il manque ${eur(lack)}` : eur(f.price)}</small>
              <small>
                +{f.comfort} confort{f.style > 0 && `, +${f.style} prestige`}
              </small>
            </button>
          );
        })}
      </div>
      <p class="muted">Touchez un meuble déjà posé pour le déplacer ou le vendre.</p>
    </Sec>
  );
}
function Home() {
  const me = S.me!,
    h = me.house,
    t = HOMES[h.tier],
    [supper, fame] = me.prices.dinner,
    [tab, setTab] = useState<'shop' | 'move'>('shop');
  return (
    <>
      <Sec t={`${t.name} à ${S.cities[h.city]?.name ?? '…'}`}>
        <p class="muted">
          Un intérieur confortable répare votre réputation jour après jour. Le prestige compte quand vous recevez : un
          dîner réussi fait parler de vous dans toute la ville.
        </p>
        <Room />
        <div class="acts">
          <button type="button" class="btn ghost" aria-pressed={tab === 'shop'} onClick={() => setTab('shop')}>
            Meubler
          </button>
          <button type="button" class="btn ghost" aria-pressed={tab === 'move'} onClick={() => setTab('move')}>
            Déménager
          </button>
          <button
            type="button"
            class="btn ghost"
            disabled={!!me.cooldowns.dinner || h.tier < 1 || me.fund < supper}
            title={h.tier < 1 ? 'Personne ne tient dans cette chambre : il faut au moins un studio' : undefined}
            onClick={() => house({ do: 'dinner' })}
          >
            {me.cooldowns.dinner
              ? `Dîner dans ${days(me.cooldowns.dinner)}`
              : h.tier < 1
                ? 'Dîner : il faut un studio'
                : `Donner un dîner : ${eur(supper)}, +${fame} réputation`}
          </button>
        </div>
        {t.grow > h.ext && (
          <div class="row">
            <button
              type="button"
              class="btn ghost"
              disabled={me.fund < me.prices.extend}
              onClick={() => house({ do: 'extend' })}
            >
              Agrandir pour {eur(me.prices.extend)}
            </button>
          </div>
        )}
      </Sec>
      {tab === 'shop' && <Shop />}
      {tab === 'move' && (
        <Sec t="Changer de logement">
          <p class="muted">
            Votre logement actuel se revend {eur(me.prices.resale)}. Les prix suivent le marché de la ville.
          </p>
          <div class="cards one">
            {HOMES.map((o, i) => {
              const cost = me.prices.homes[i];
              return (
                <button
                  type="button"
                  key={o.name}
                  class={`card ${h.tier === i ? 'on' : ''}`}
                  disabled={h.tier === i || me.fund + me.prices.resale < cost}
                  onClick={() => house({ do: 'buy', tier: i })}
                >
                  <b>
                    {o.name}, {i ? eur(cost) : `${eur(o.rent)} par jour`}
                  </b>
                  <small>{o.desc}</small>
                </button>
              );
            })}
          </div>
        </Sec>
      )}
    </>
  );
}
function Work() {
  const me = S.me!,
    job = ROLES[me.job],
    city = me.home,
    next = RANK_XP[me.rank];
  return (
    <>
      {job && (
        <Sec t={`${job.name}, ${RANKS[me.rank - 1]?.toLowerCase() ?? ''}`}>
          <p>{job.desc}</p>
          {next !== undefined && (
            <Bar label="Avant le rang suivant" v={me.xp} max={next} note={`${me.xp} sur ${next}`} />
          )}
          <div class="cards">
            {Object.entries(job.acts).map(([id, a]) => {
              const cd = me.cooldowns[`r:${id}`],
                low = (a.rank ?? 1) > me.rank;
              return (
                <button
                  type="button"
                  key={id}
                  class="card"
                  disabled={!!cd || low}
                  onClick={() => cmd({ k: 'role', id })}
                >
                  <b>{a.name}</b>
                  <small>
                    {cd ? `Dans ${days(cd)}` : low ? `Il faut être ${RANKS[(a.rank ?? 1) - 1].toLowerCase()}` : a.desc}
                  </small>
                </button>
              );
            })}
          </div>
          {!!me.shops.length && <p class="muted">Vous possédez {plural(me.shops.length, 'commerce')}.</p>}
        </Sec>
      )}
      <Sec t="Changer de métier">
        <div class="cards">
          {Object.entries(ROLES).map(([k, j]) => (
            <button
              type="button"
              key={k}
              class={`card ${me.job === k ? 'on' : ''}`}
              aria-pressed={me.job === k}
              disabled={me.job === k || !!me.cooldowns.job}
              onClick={() => cmd({ k: 'exile', id: 'job', city, job: k })}
            >
              <b>{j.name}</b>
              <small>{j.desc}</small>
            </button>
          ))}
        </div>
        {!!me.cooldowns.job && <p class="muted">Prochain changement possible dans {days(me.cooldowns.job)}.</p>}
      </Sec>
    </>
  );
}
function Role() {
  const me = S.me!,
    [m, setM] = useState<PlayMode>(me.mode),
    [n, setN] = useState('');
  return (
    <Sec t="Votre rôle sur ce serveur">
      <span id="role" style={{ scrollMarginTop: '48px' }} />
      <Modes v={m} set={setM} />
      {m === 'mayor' && me.mode !== 'mayor' && me.seat < 0 && (
        <label class="field">
          <small>Nom de la ville à fonder</small>
          <input maxLength={24} placeholder="Nouvelle-Aube" value={n} onInput={(e) => setN(e.currentTarget.value)} />
        </label>
      )}
      {m !== me.mode && (me.city >= 0 || me.seat >= 0) && (
        <p class="muted">
          {m === 'watch'
            ? 'Vous gardez la mairie : votre bras droit gouverne pendant que vous regardez.'
            : m === 'mayor'
              ? `Vous retrouvez votre bureau à ${S.cities[me.seat]?.name}.`
              : 'Vous démissionnez : la ville continue sans vous, avec un nouveau maire.'}
        </p>
      )}
      {m !== me.mode && (
        <button type="button" class="btn" onClick={() => send({ t: 'mode', v: m, cityName: n.trim() || undefined })}>
          Devenir {MODES_OF_PLAY[m].name.toLowerCase()}
        </button>
      )}
      {me.city >= 0 && (
        <button type="button" class="btn ghost" onClick={() => cmd({ k: 'exile', id: 'resign', city: me.city })}>
          Démissionner de la mairie
        </button>
      )}
    </Sec>
  );
}
export function Me() {
  const me = S.me!,
    alive = me.mode === 'mayor' || me.mode === 'citizen';
  return (
    <Sheet
      title={me.name}
      sub={
        me.city >= 0
          ? `Maire de ${S.cities[me.city].name}`
          : alive
            ? (ROLES[me.job]?.name ?? 'Habitant')
            : MODES_OF_PLAY[me.mode].name
      }
      onClose={close}
    >
      {alive && (
        <>
          <div class="kpis two">
            <div>
              <b>{eur(me.fund)}</b>
              <span>sur votre compte</span>
            </div>
            <div>
              <b>{eur(me.prices.pay)}</b>
              <span>gagnés par jour</span>
            </div>
          </div>
          <Home />
          {me.city < 0 && <Work />}
        </>
      )}
      <Role />
    </Sheet>
  );
}
