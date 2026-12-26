/**
 * The drafting table, beside the map while a road, a track or the ground is being shaped: every setting of the tool in
 * hand, and what the works will cost, cross and climb, before the first shovel.
 */
import {
  aboveSea,
  BRUSH_KEYS,
  BRUSHES,
  type Brush,
  CELL_M,
  HIGHWAY,
  MAX_BRUSH,
  MAX_H,
  PASSES,
  type Pass,
  SHAPE_KEYS,
  SHAPES,
  WATER,
  WEAVE_KEYS,
  WEAVES,
} from '@mandat/shared';
import * as I from 'lucide-preact';
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { fire, isGod, myCity, notify, S, setTool, type Tool } from '../state.ts';
import type { View } from '../view/view.ts';
import { eur, nf, plural } from './bits.tsx';
import './workshop.css';
import { CrossCut, type Cut, Profile } from './profile.tsx';

/** A row of choices of which one is taken. */
export function Pick<K extends string | number>({
  label,
  of,
  on,
  set,
}: {
  label: string;
  of: readonly (readonly [K, string, string?])[];
  on: K;
  set: (k: K) => void;
}) {
  return (
    <fieldset class="seg" aria-label={label}>
      {of.map(([k, name, title]) => (
        <button
          type="button"
          key={k}
          class={on === k ? 'on' : ''}
          aria-pressed={on === k}
          title={title}
          onClick={() => {
            set(k);
            fire('tool');
            notify();
          }}
        >
          {name}
        </button>
      ))}
    </fieldset>
  );
}
const Row = ({ t, children }: { t: string; children: ComponentChildren }) => (
  <div class="dial">
    <span>{t}</span>
    {children}
  </div>
);
function Slide({
  t,
  v,
  min,
  max,
  say,
  set,
}: {
  t: string;
  v: number;
  min: number;
  max: number;
  say: string;
  set: (v: number) => void;
}) {
  return (
    <label class="dial">
      <span>{t}</span>
      <input
        type="range"
        min={min}
        max={max}
        value={v}
        aria-valuetext={say}
        onInput={(e) => {
          set(+e.currentTarget.value);
          fire('tool');
          notify();
        }}
      />
      <b>{say}</b>
    </label>
  );
}
/** What there is to know, two by two. */
const Facts = ({ l }: { l: ([string, string, boolean?] | false | 0 | '')[] }) => (
  <dl class="sums">
    {l.map(
      (f) =>
        f && (
          <div key={f[0]} class={f[2] ? 'bad' : ''}>
            <dt>{f[0]}</dt>
            <dd>{f[1]}</dd>
          </div>
        ),
    )}
  </dl>
);

// --- Roads and tracks --------------------------------------------------------------------------------
const WAYS: [Tool, Cut, string][] = [
  [{ k: 'road', level: 1 }, 'street', 'Rue'],
  [{ k: 'road', level: 2 }, 'avenue', 'Avenue'],
  [{ k: 'road', level: 3 }, 'motorway', 'Autoroute'],
  [{ k: 'rail', two: false }, 'single', 'Voie simple'],
  [{ k: 'rail', two: true }, 'double', 'Voie double'],
];
/** Widest bend offered by the slider; the wheel goes further. */
const BEND = 16;
/** Steeper than this and lorries crawl, in per cent. */
const STEEP = 12;
function RoadDesk({ view, t }: { view: View; t: Extract<Tool, { k: 'road' | 'rail' }> }) {
  const e = S.edit,
    d = e.draft,
    s = view.study,
    road = t.k === 'road',
    level = road ? t.level : 0,
    swaps = road && level < HIGHWAY,
    square = d.on ? d.weave === 'square' : e.shape === 'corner',
    lack = isGod() ? 0 : e.quote - (myCity()?.money ?? 0),
    n = d.nodes.length;
  return (
    <>
      <div class="lanes">
        {WAYS.map(([w, cut, name]) => {
          const on =
            w.k === t.k && (w.k === 'road' ? w.level === level : t.k === 'rail' && w.k === 'rail' && w.two === t.two);
          return (
            <button type="button" key={name} class={on ? 'on' : ''} aria-pressed={on} onClick={() => setTool(w)}>
              <CrossCut k={cut} />
              {name}
            </button>
          );
        })}
      </div>
      {swaps && (
        <Row t="Travaux">
          <Pick
            label="Travaux"
            of={[
              [0, 'Tracer'],
              [1, 'Convertir', 'Élargit ou rétrécit les rues touchées, sans rien ajouter'],
            ]}
            on={e.swap ? 1 : 0}
            set={(v) => {
              e.swap = !!v;
            }}
          />
        </Row>
      )}
      <Row t="Méthode">
        <Pick
          label="Méthode"
          of={[
            [0, 'D’un trait', 'Glissez, ou cliquez le départ puis l’arrivée : le chantier démarre aussitôt'],
            [1, 'Par points', 'Préparez le tracé, déplacez ses points, puis lancez le chantier'],
          ]}
          on={d.on ? 1 : 0}
          set={(v) => {
            d.on = !!v;
            view.forget();
          }}
        />
      </Row>
      <Row t="Forme">
        {d.on ? (
          <Pick
            label="Forme"
            of={WEAVE_KEYS.map((k) => [k, WEAVES[k].name, WEAVES[k].desc] as const)}
            on={d.weave}
            set={(k) => {
              d.weave = k;
            }}
          />
        ) : (
          <Pick
            label="Forme"
            of={SHAPE_KEYS.map((k) => [k, SHAPES[k].name, SHAPES[k].desc] as const)}
            on={e.shape}
            set={(k) => {
              e.shape = k;
            }}
          />
        )}
      </Row>
      {square && (
        <Slide
          t="Virage"
          v={Math.min(BEND, e.bend)}
          min={0}
          max={BEND}
          say={e.bend ? `${e.bend * CELL_M} m` : 'angle droit'}
          set={(v) => {
            e.bend = v;
          }}
        />
      )}
      {road && (level === HIGHWAY || !e.swap) && (
        <Row t="Passage">
          <Pick
            label="Passage"
            of={(Object.keys(PASSES) as Pass[]).map((k) => [k, PASSES[k].name, PASSES[k].desc] as const)}
            on={e.pass}
            set={(k) => {
              e.pass = k;
            }}
          />
        </Row>
      )}
      {s ? (
        <>
          <Profile s={s} />
          <Facts
            l={[
              ['Longueur', s.length < 1000 ? `${s.length} m` : `${(s.length / 1000).toFixed(1).replace('.', ',')} km`],
              ['Pente la plus forte', `${s.slope} %`, s.slope > STEEP],
              s.bridge + s.water > 0 && ['Ponts', `${s.bridge + s.water} m`],
              s.tunnel > 0 && ['Tunnel', `${s.tunnel} m`],
              s.trees > 0 && ['Arbres abattus', nf(s.trees)],
              !isGod() && ['Prix', `≈ ${eur(e.quote)}`, lack > 0],
            ]}
          />
          {s.why ? (
            <p class="caution">{s.why}</p>
          ) : s.slope > STEEP ? (
            <p class="caution soft">
              Côte raide : essayez « Lacets », contournez le relief, ou aplanissez-le avec l’outil Rampe.
            </p>
          ) : null}
        </>
      ) : (
        <p class="muted">
          {d.on
            ? n
              ? 'Touchez la carte pour poser le point suivant.'
              : 'Touchez la carte pour poser le premier point. Une rue proche l’attire.'
            : 'Glissez sur la carte, ou cliquez le départ puis l’arrivée. Une rue proche attire le tracé.'}
        </p>
      )}
      {d.on && n > 0 && (
        <>
          <div class="doing">
            <button type="button" class="btn" disabled={n < 2 || !!s?.why || lack > 0} onClick={() => view.layDraft()}>
              <I.HardHat size={17} /> {lack > 0 ? `Il manque ${eur(lack)}` : 'Construire'}
            </button>
            <button type="button" class="btn ghost" onClick={() => view.dropNode()}>
              <I.Undo2 size={16} /> {d.sel >= 0 ? 'Retirer ce point' : 'Dernier point'}
            </button>
            <button
              type="button"
              class="btn ghost"
              aria-label="Effacer le plan"
              title="Effacer le plan"
              onClick={() => view.forget()}
            >
              <I.Trash2 size={16} />
            </button>
          </div>
          <p class="muted">{plural(n, 'point')}. Glissez un point pour le déplacer, ou le tracé pour en ajouter un.</p>
        </>
      )}
      <p class="hints">
        {d.on ? (
          <>
            <kbd>Entrée</kbd> construire <kbd>Suppr</kbd> retirer <kbd>Échap</kbd> effacer
          </>
        ) : (
          <>
            <kbd>Maj</kbd> <kbd>Molette</kbd> virage <kbd>F</kbd> autre côté
          </>
        )}
      </p>
    </>
  );
}

// --- Ground ------------------------------------------------------------------------------------------
const BRUSH_ICON: Record<Brush, typeof I.X> = {
  raise: I.ChevronsUp,
  lower: I.ChevronsDown,
  level: I.AlignVerticalJustifyCenter,
  smooth: I.Waves,
  ramp: I.TrendingUp,
  pad: I.Square,
  hill: I.Tent,
  mountain: I.MountainSnow,
  lake: I.Droplet,
};
const metres = (h: number) => {
  const m = aboveSea(h);
  return h < WATER ? 'sous l’eau' : `${m} m`;
};
function EarthDesk({ view, mode }: { view: View; mode: Brush }) {
  const e = S.edit,
    here = view.footing,
    q = view.digs,
    flat = mode === 'level' || mode === 'pad',
    own = e.to >= 0,
    B = BRUSHES[mode];
  return (
    <>
      <div class="brushes">
        {BRUSH_KEYS.map((k) => {
          const Ic = BRUSH_ICON[k];
          return (
            <button
              type="button"
              key={k}
              class={k === mode ? 'on' : ''}
              aria-pressed={k === mode}
              title={BRUSHES[k].desc}
              onClick={() => setTool({ k: 'brush', mode: k })}
            >
              <Ic size={20} />
              {BRUSHES[k].name}
            </button>
          );
        })}
      </div>
      <p class="muted">{B.desc}</p>
      {mode !== 'pad' && (
        <Slide
          t={mode === 'ramp' ? 'Largeur' : 'Taille'}
          v={e.size}
          min={1}
          max={MAX_BRUSH}
          say={`${(e.size * 2 - 1) * CELL_M} m`}
          set={(v) => {
            e.size = v;
          }}
        />
      )}
      <Row t={B.line ? 'Talus' : 'Force'}>
        <Pick
          label={B.line ? 'Talus' : 'Force'}
          of={[
            [1, 'Doux'],
            [2, 'Moyen'],
            [3, B.line ? 'Raide' : 'Fort'],
          ]}
          on={e.force}
          set={(v) => {
            e.force = v;
          }}
        />
      </Row>
      {flat && (
        <>
          <Row t="Altitude">
            <Pick
              label="Altitude"
              of={[
                [0, 'Du départ', 'Celle du sol où commence le geste'],
                [1, 'Choisie', 'Toujours la même, d’un geste à l’autre'],
              ]}
              on={own ? 1 : 0}
              set={(v) => {
                e.to = v ? Math.max(WATER, here < 0 ? WATER + 1 : here) : -1;
              }}
            />
          </Row>
          {own && (
            <div class="doing">
              <Slide
                t=""
                v={e.to}
                min={0}
                max={MAX_H}
                say={metres(e.to)}
                set={(v) => {
                  e.to = v;
                }}
              />
              <button
                type="button"
                class={`btn ghost${e.probe ? ' on' : ''}`}
                aria-pressed={e.probe}
                title="Touchez la carte pour reprendre la hauteur d’un endroit"
                onClick={() => {
                  e.probe = !e.probe;
                  notify();
                }}
              >
                <I.Pipette size={16} /> Relever
              </button>
            </div>
          )}
        </>
      )}
      <Facts
        l={[
          here >= 0 && ['Sous le curseur', metres(here)],
          !!q && ['Terre à creuser', `${nf(q.dig)} m³`],
          !!q && ['Terre à apporter', `${nf(q.fill)} m³`],
          !!q && !isGod() && ['Prix', `≈ ${eur(e.quote)}`, e.quote > (myCity()?.money ?? 0)],
        ]}
      />
      <p class="hints">
        <kbd>Maj</kbd> <kbd>Molette</kbd> taille <kbd>Ctrl</kbd> <kbd>Z</kbd> annuler
      </p>
    </>
  );
}

export function Workshop({ view }: { view: View }) {
  const t = S.tool,
    [folded, fold] = useState(false);
  if ((!myCity() && !isGod()) || S.command) return null;
  if (t?.k !== 'road' && t?.k !== 'rail' && t?.k !== 'brush') return null;
  const earth = t.k === 'brush';
  return (
    <aside class={`drafting${folded ? ' folded' : ''}`} aria-label={earth ? 'Atelier du terrain' : 'Atelier des voies'}>
      <header>
        <h2>{earth ? 'Atelier du terrain' : 'Atelier des voies'}</h2>
        <button
          type="button"
          class="x"
          aria-label={folded ? 'Déplier' : 'Replier'}
          aria-expanded={!folded}
          onClick={() => fold(!folded)}
        >
          {folded ? <I.ChevronUp size={19} /> : <I.ChevronDown size={19} />}
        </button>
        <button type="button" class="x" aria-label="Ranger l’outil" onClick={() => setTool(null)}>
          <I.X size={19} />
        </button>
      </header>
      {!folded && (
        <div class="drafting-b">{earth ? <EarthDesk view={view} mode={t.mode} /> : <RoadDesk view={view} t={t} />}</div>
      )}
    </aside>
  );
}
