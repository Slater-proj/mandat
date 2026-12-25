import {
  BRUSH_KEYS,
  BRUSHES,
  type Brush,
  type BType,
  BUILDINGS,
  type BuildingDTO,
  CELL_M,
  COST,
  CRAFTS,
  calendar,
  craftLevel,
  featOf,
  GIFTS,
  GRANTS,
  HIGHWAY,
  isMarvel,
  MAX_BRUSH,
  METRO_POP,
  NEEDS,
  NET_KEYS,
  NETS,
  type Net,
  NUISANCE,
  PASSES,
  type Pass,
  POWERS,
  type Power,
  RAZE,
  RAZE_KEYS,
  type Raze,
  ROUTES,
  type RouteKind,
  SHAPE_KEYS,
  SHAPES,
  SURVEY,
  TICKS_PER_DAY,
  WEATHERS,
} from '@mandat/shared';
import * as I from 'lucide-preact';
import { useEffect, useState } from 'preact/hooks';
import {
  cmd,
  fire,
  isGod,
  myCity,
  notify,
  openAgent,
  S,
  seenCity,
  send,
  setLayer,
  setPanel,
  setTool,
  sky as skyNow,
  startRoute,
  type Tool,
  toast,
  useS,
} from '../state.ts';
import type { View } from '../view/view.ts';
import { Sky, Ultimatum } from './alert.tsx';
import { BenchCard } from './bench.tsx';
import { dayNow, days, eur, nf, plural, SEASONS, short, since } from './bits.tsx';
import { Tribune } from './charter.tsx';
import { DebateStage } from './civic.tsx';
import { Command } from './command.tsx';
import { Glory } from './crafts.tsx';
import { LorrySheet } from './haulers.tsx';
import { BICO } from './icons.ts';
import { Login } from './lobby.tsx';
import { Arrival, MainMenu, setMenu } from './menu.tsx';
import { type Find, Finder, Nav } from './nav.tsx';
import { Info, LAYERS, Layers, NewsList, net, Panels } from './panels.tsx';
import { Climb, Controls, Gate } from './pilot.tsx';
import { Drawing } from './plan.tsx';
import { crated } from './plunder.tsx';
import { LapseBar } from './power.tsx';
import { SceneDialog, sceneOpen, Tracker } from './quest.tsx';
import { Pins } from './rescue.tsx';
import { SKY } from './sky.tsx';
import { StreetSheet } from './street.tsx';
import { March } from './unrest.tsx';

type Ico = typeof I.X;
const PICO: Record<Power, Ico> = {
  forest: I.Trees,
  herd: I.PawPrint,
  fire: I.Flame,
  quake: I.Activity,
  bolt: I.Zap,
  flood: I.Waves,
  legend: I.Ghost,
  calm: I.Heart,
  gold: I.Coins,
  joy: I.PartyPopper,
  sun: I.Sun,
  rain: I.CloudRain,
  snow: I.Snowflake,
  storm: I.CloudLightning,
};
interface Cat {
  id: string;
  name: string;
  icon: Ico;
  /** `kind`: bus or tram, for the tool that draws lines. */
  tools: { t: Tool; name: string; icon: Ico; cost: string; desc: string; kind?: RouteKind }[];
}
const NET_ICON: Record<Net, Ico> = { power: I.Zap, water: I.Droplets, gas: I.Flame },
  NET_DESC: Record<Net, string> = {
    power: 'Hors des rues, elle passe sur des pylônes, que les tempêtes peuvent coucher.',
    water: 'Une pompe isolée ou un quartier coupé se relient par ces tuyaux.',
    gas: 'Alimente le chauffage et les centrales à gaz.',
  },
  NET_TOOLS: Cat['tools'] = NET_KEYS.map((k) => ({
    t: { k: 'net', net: k },
    name: NETS[k].name,
    icon: NET_ICON[k],
    cost: `${NETS[k].cost} €`,
    desc: `Glissez pour tracer, avec ou sans route. ${NET_DESC[k]}`,
  })),
  RAZE_ICON: Record<Raze, Ico> = {
    all: I.Shovel,
    road: I.Route,
    rail: I.TrainTrack,
    net: I.Unplug,
    tree: I.TreePine,
    building: I.Building2,
  },
  BRUSH_ICON: Record<Brush, Ico> = {
    raise: I.ChevronsUp,
    lower: I.ChevronsDown,
    level: I.AlignVerticalJustifyCenter,
    smooth: I.Waves,
    hill: I.TrendingUp,
    mountain: I.MountainSnow,
    lake: I.Droplet,
  };
const MIRACLES: Cat = {
  id: 'powers',
  name: 'Pouvoirs',
  icon: I.Sparkles,
  tools: (Object.keys(POWERS) as Power[]).map((k) => ({
    t: { k: 'power', type: k },
    name: POWERS[k].name,
    icon: PICO[k],
    cost: 'sans limite',
    desc: `${POWERS[k].desc}. Touchez la carte pour agir.`,
  })),
};
const PROSPECT: Cat['tools'][number] = {
  t: { k: 'survey' },
  name: 'Prospecter',
  icon: I.Radar,
  cost: `${SURVEY.cost} €`,
  desc: `Des géologues cherchent charbon, métaux, pétrole et gaz dans un rayon de ${SURVEY.reach} cases, même hors de chez vous.`,
};
const CATS: Cat[] = [
  {
    id: 'routes',
    name: 'Voies',
    icon: I.Route,
    tools: [
      {
        t: { k: 'road', level: 1 },
        name: 'Rue',
        icon: I.Minus,
        cost: `${COST.street} €`,
        desc: 'Glissez pour tracer. Livrée avec le courant, l’eau et le gaz, que l’onglet Réseaux permet de modifier.',
      },
      {
        t: { k: 'road', level: 2 },
        name: 'Avenue',
        icon: I.Equal,
        cost: `${COST.avenue} €`,
        desc: 'Plus chère, encaisse deux fois plus de trafic. Traverse l’eau par un pont.',
      },
      {
        t: { k: 'road', level: 3 },
        name: 'Autoroute',
        icon: I.Milestone,
        cost: `${COST.highway * 2} €`,
        desc: 'Deux chaussées, deux cases de large. Elle enjambe seule les rues et les rails qu’elle croise. Commencez et finissez sur une rue, ajoutez des échangeurs en chemin.',
      },
      {
        t: { k: 'mend' },
        name: 'Réparer',
        icon: I.Construction,
        cost: 'selon l’usure',
        desc: 'Encadrez les rues à refaire. Une seule rue ? Touchez-la, sans outil : sa fiche s’ouvre.',
      },
      {
        t: { k: 'exit' },
        name: 'Échangeur',
        icon: I.Split,
        cost: 'selon le terrain',
        desc: 'Touchez une autoroute en ligne droite : un pont et deux bretelles s’y posent d’un coup. Reliez ensuite vos rues à chaque bout du pont.',
      },
      {
        t: { k: 'rail', two: false },
        name: 'Voie simple',
        icon: I.TrainFront,
        cost: `${Math.round(COST.rail * 0.65)} €`,
        desc: 'Un seul train à la fois. Reliez deux gares, ou refermez la voie sur elle-même : le train fera le tour du circuit.',
      },
      {
        t: { k: 'rail', two: true },
        name: 'Voie double',
        icon: I.TrainTrack,
        cost: `${COST.rail} €`,
        desc: 'Les trains s’y croisent. Tracée sur une voie simple, elle la double. Croise les rues par un passage à niveau.',
      },
      {
        t: { k: 'route' },
        kind: 'bus',
        name: 'Ligne de bus',
        icon: I.Bus,
        cost: `${ROUTES.bus.stop} € l’arrêt`,
        desc: 'Posez les arrêts un par un dans les rues. Il faut un dépôt de bus.',
      },
      {
        t: { k: 'route' },
        kind: 'tram',
        name: 'Tramway',
        icon: I.TramFront,
        cost: `${ROUTES.tram.cell} € la case`,
        desc: 'Trois fois plus de places qu’un bus, et ses propres rails dans la rue.',
      },
      {
        t: { k: 'route' },
        kind: 'metro',
        name: 'Métro',
        icon: I.TrainFrontTunnel,
        cost: `${ROUTES.metro.stop} € la station`,
        desc: `Pour les grandes villes, dès ${METRO_POP} habitants. Le tunnel passe sous les maisons et ignore les bouchons. Touchez une station pour la déplacer, le tracé pour en ajouter une.`,
      },
    ],
  },
  {
    id: 'zones',
    name: 'Zones',
    icon: I.LayoutGrid,
    tools: [
      {
        t: { k: 'zone', zone: 1 },
        name: 'Habitat',
        icon: I.House,
        cost: `${COST.zone} €`,
        desc: 'Des familles s’y installent si route, eau et courant arrivent.',
      },
      {
        t: { k: 'zone', zone: 2 },
        name: 'Commerce',
        icon: I.Store,
        cost: `${COST.zone} €`,
        desc: 'Boutiques tenues par vos habitants.',
      },
      {
        t: { k: 'zone', zone: 3 },
        name: 'Industrie',
        icon: I.Factory,
        cost: `${COST.zone} €`,
        desc: 'Beaucoup d’emplois, et de la pollution. À éloigner des maisons.',
      },
      {
        t: { k: 'zone', zone: 0 },
        name: 'Effacer',
        icon: I.Eraser,
        cost: 'gratuit',
        desc: 'Retire une zone non bâtie.',
      },
    ],
  },
  ...(
    [
      ['energy', 'Réseaux', I.Zap],
      ['services', 'Services', I.HeartPulse],
      ['order', 'Ordre', I.Shield],
      ['leisure', 'Loisirs', I.Trees],
      ['economy', 'Économie', I.Pickaxe],
      ['defense', 'Défense', I.Swords],
      ['wonder', 'Monuments', I.Landmark],
      ['marvel', 'Merveilles', I.Gem],
    ] as const
  ).map(([id, name, icon]) => ({
    id,
    name,
    icon,
    tools: (id === 'energy' ? NET_TOOLS : id === 'economy' ? [PROSPECT] : []).concat(
      (Object.keys(BUILDINGS) as BType[])
        .filter((b) => BUILDINGS[b].cat === id && b !== 'hall')
        .map((b) => ({
          t: { k: 'build', type: b } as Tool,
          name: BUILDINGS[b].name,
          icon: BICO[b],
          cost: short(BUILDINGS[b].cost),
          desc: `${BUILDINGS[b].desc} ${GRANTS[b] ? `La région paie ${Math.round(GRANTS[b]! * 100)} % du premier. ` : ''}Entretien : ${BUILDINGS[b].upkeep} € par jour.${NUISANCE[b] ? ` Gêne les logements à moins de ${NUISANCE[b]!.r} cases (${NUISANCE[b]!.how}).` : ''}${isMarvel(b) ? ' Une seule sur toute la carte.' : ''}`,
        }))
        .concat(
          id !== 'defense'
            ? []
            : [
                {
                  t: { k: 'wall' },
                  name: 'Rempart',
                  icon: I.BrickWall,
                  cost: `${COST.wall} €`,
                  desc: 'Glissez pour tracer. Arrête les troupes à pied ; vos routes y percent des portes.',
                },
                {
                  t: { k: 'minefield' },
                  name: 'Mines',
                  icon: I.Bomb,
                  cost: `${COST.minefield} €`,
                  desc: 'Invisibles pour l’ennemi. Vous seul les voyez.',
                },
                {
                  t: { k: 'rally' },
                  name: 'Ralliement',
                  icon: I.Flag,
                  cost: 'gratuit',
                  desc: 'Vos troupes s’y regroupent en temps de guerre.',
                },
                {
                  t: { k: 'strike' },
                  name: 'Frappe',
                  icon: I.Crosshair,
                  cost: 'gratuit',
                  desc: 'Désigne une cible en ville ennemie à vos escadrilles.',
                },
              ],
        ),
    ),
  })),
  {
    id: 'raze',
    name: 'Démolir',
    icon: I.Shovel,
    tools: RAZE_KEYS.map((k) => ({
      t: { k: 'bulldoze', only: k } as Tool,
      name: RAZE[k].name,
      icon: RAZE_ICON[k],
      cost: `${COST.bulldoze} €`,
      desc: RAZE[k].desc,
    })),
  },
  {
    id: 'terrain',
    name: 'Terrain',
    icon: I.Mountain,
    tools: [
      ...BRUSH_KEYS.map((k) => ({
        t: { k: 'brush', mode: k } as Tool,
        name: BRUSHES[k].name,
        icon: BRUSH_ICON[k],
        cost: `${COST.terra} € le cran`,
        desc: BRUSHES[k].desc,
      })),
      {
        t: { k: 'tree' },
        name: 'Planter',
        icon: I.TreePine,
        cost: `${COST.tree} €`,
        desc: 'Les arbres filtrent l’air.',
      },
      {
        t: { k: 'forest', v: 3 },
        name: 'Coupes et réserves',
        icon: I.Axe,
        cost: 'gratuit',
        desc: 'Encadrez une forêt et dites ce qu’on y coupe : un arbre par-ci par-là, tout, ou rien.',
      },
      {
        t: { k: 'annex' },
        name: 'Acheter',
        icon: I.Flag,
        cost: `${COST.annex} €`,
        desc: 'Agrandit votre territoire. Une ville amie ou ruinée peut vous vendre ses terres.',
      },
    ],
  },
];
const same = (a: Tool | null, b: Tool) => JSON.stringify(a) === JSON.stringify(b);

/** The bar at the top takes one, two or three rows on a phone: what hangs below it must know where it ends. */
const barSize =
  typeof ResizeObserver === 'undefined'
    ? null
    : new ResizeObserver(([e]) => {
        const r = e.target.getBoundingClientRect();
        if (r.height) document.documentElement.style.setProperty('--bar', `${Math.round(r.bottom)}px`);
      });
const measure = (el: HTMLElement | null) => {
  barSize?.disconnect();
  if (el) barSize?.observe(el);
};
function Top({ view }: { view: View }) {
  const c = seenCity()!,
    cal = skyNow(),
    dark = cal.hour < 6 || cal.hour >= 21,
    // A clear night has a moon, not a sun.
    Sky = dark && S.weather.kind === 'clear' ? I.Moon : SKY[S.weather.kind],
    after = S.weather.next[0],
    sky = `${WEATHERS[S.weather.kind]}${after ? `, puis ${WEATHERS[after[0]].toLowerCase()}` : ''}`,
    n = net(c),
    mine = myCity(),
    clock = (h: number) =>
      `${String(Math.floor(h)).padStart(2, '0')} h ${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`,
    town = calendar(S.tick).hour,
    // Two clocks when the sky keeps real time: the one people live by, and the one of the sun.
    apart = Math.abs(((cal.hour - town + 36) % 24) - 12) > 1,
    sp = S.ms ? S.speed : 0;
  const speed = (v: number) => {
    S.speed = v;
    send({ t: 'speed', v });
  };
  return (
    <header class="top" ref={measure}>
      <button type="button" class="pill burger" aria-label="Menu principal" onClick={() => setMenu(true)}>
        <I.Menu size={18} />
      </button>
      <button
        type="button"
        class="plaque"
        onClick={() => {
          view.look(c.x + 2, c.y + 2);
          setPanel('city');
        }}
      >
        <span>{c.name}</span>
      </button>
      {mine && mine.id !== c.id && (
        <button
          type="button"
          class="pill back"
          onClick={() => {
            S.viewCity = mine.id;
            view.look(mine.x + 2, mine.y + 2, 18);
            notify();
          }}
        >
          <I.Undo2 size={16} />
          Ma ville
        </button>
      )}
      <div class="stats">
        <button type="button" onClick={() => setPanel('budget')} title="Budget">
          <I.Landmark size={17} />
          <b class={c.money < 0 ? 'bad' : ''}>{short(c.money)}</b>
          <small class={n < 0 ? 'bad' : 'good'}>
            {n >= 0 ? '+' : ''}
            {nf(n)}
          </small>
        </button>
        <button type="button" onClick={() => setPanel('citizens')} title="Habitants">
          <I.Users size={17} />
          <b>{nf(c.pop)}</b>
        </button>
        <button type="button" onClick={() => setPanel('politics')} title="Confiance des habitants">
          <I.Vote size={17} />
          <b class={c.trust < 40 ? 'bad' : ''}>{c.trust} %</b>
        </button>
        <button type="button" onClick={() => setPanel('city')} title="Humeur">
          <I.Smile size={17} />
          <b>{c.mood} %</b>
        </button>
      </div>
      <div class="time">
        <button type="button" class="sky" title={sky} aria-label={`Météo : ${sky}`} onClick={() => setPanel('nature')}>
          <Sky size={18} />
          {S.weather.temp}°{apart && <small class="sun">{clock(cal.hour)}</small>}
        </button>
        <span class="date" title={apart ? 'Heure de la ville. À gauche, celle du ciel, en temps réel.' : undefined}>
          {clock(town)}
          <small>
            {SEASONS[cal.season]} {calendar(S.tick).year}
          </small>
        </span>
        {
          <fieldset class="speed" aria-label="Vitesse">
            <button type="button" aria-label="Pause" class={!S.ms ? 'on' : ''} onClick={() => speed(0)}>
              <I.Pause size={15} />
            </button>
            {[1, 2, 4, 8].map((v) => (
              <button type="button" key={v} class={sp === v ? 'on' : ''} onClick={() => speed(v)}>
                ×{v}
              </button>
            ))}
          </fieldset>
        }
      </div>
    </header>
  );
}
function LayerButton() {
  const [o, setO] = useState(false);
  return (
    <>
      <button type="button" class={S.layerId ? 'on' : ''} aria-expanded={o} onClick={() => setO(!o)}>
        <I.Layers size={21} />
        <span>Calques</span>
      </button>
      {o && (
        <div class="pop">
          <header>
            <b>Calques</b>
            <button
              type="button"
              class="x"
              aria-label="Fermer"
              onClick={() => {
                setO(false);
                if (S.layerId) setLayer(S.layerId);
              }}
            >
              <I.X size={18} />
            </button>
          </header>
          <Layers />
        </div>
      )}
    </>
  );
}
/** The marvel that already stands, or is being built, somewhere on the map: there is one of each. */
const standing = (t: Tool): BuildingDTO | undefined =>
  t.k === 'build' && isMarvel(t.type) && !crated(t.type)
    ? [...S.buildings.values()].find((b) => b.type === t.type && b.st !== 2)
    : undefined;
/** The ambition still missing for a monument, or ''. */
function locked(t: Tool): string {
  if (t.k !== 'build' || isGod() || crated(t.type)) return '';
  const k = GIFTS[t.type as BType],
    n = NEEDS[t.type as BType],
    c = myCity();
  if (k && !S.me?.feats.includes(k)) return featOf(k).name;
  return n && c && S.options.progress && craftLevel(c.crafts[n[0]].xp) < n[1] ? `${CRAFTS[n[0]].name} ${n[1]}` : '';
}
/** Where the marvel already is, for its button. */
const whose = (t: Tool) => {
  const b = standing(t);
  if (t.k === 'build' && crated(t.type)) return 'En caisses : gratuit';
  const l = t.k === 'build' && S.plunder.loot.find((q) => q.t === t.type && !q.b);
  return b ? (S.cities[b.city]?.name ?? 'Déjà bâtie') : l ? (S.cities[l.to]?.name ?? '') : '';
};
/** Takes a tool, or puts it back. A locked building leads to the craft that opens it. */
function take(t: Cat['tools'][number], held = false, view?: View) {
  const there = standing(t.t);
  if (there && view) {
    // Nothing left to build: it is worth a visit.
    view.look(there.x + there.n / 2, there.y + there.n / 2, there.n * 2.4 + 3);
    toast(`${BUILDINGS[there.type].name} : une seule par carte, à ${S.cities[there.city]?.name ?? 'la campagne'}`);
    return;
  }
  const n = t.t.k === 'build' && locked(t.t) ? NEEDS[t.t.type as BType] : undefined;
  if (n) {
    S.craft = n[0];
    setPanel('crafts');
  } else if (t.kind && !held) startRoute(t.kind);
  else setTool(held ? null : t.t);
}
const shelves = () => (isGod() ? [MIRACLES, ...CATS] : CATS);
/** Tools and views of the map, for the search box. */
const shortcuts = (): Find[] => [
  ...(myCity() || isGod()
    ? shelves().flatMap((c) =>
        c.tools.map((t) => ({
          name: t.name,
          kind: `${c.name}, ${locked(t.t) || t.cost}`,
          icon: locked(t.t) ? I.Lock : t.icon,
          also: `${c.name} ${t.desc}`,
          go: () => take(t),
        })),
      )
    : []),
  ...LAYERS.map(([k, name]) => ({
    name,
    kind: 'Calque de la carte',
    icon: I.Layers,
    also: 'calque voir carte',
    go: () => S.layerId !== k && setLayer(k),
  })),
];
/** Settings of the tool in hand, estimated price, and the way back. */
function Tuning({ view }: { view: View }) {
  const t = S.tool,
    e = S.edit,
    swap = (k: 'remove' | 'swap', off: string, on: string) => (
      <fieldset class="chips" aria-label="Action">
        {[off, on].map((l, n) => (
          <button
            type="button"
            key={l}
            class={e[k] === !!n ? 'on' : ''}
            aria-pressed={e[k] === !!n}
            onClick={() => {
              e[k] = !!n;
              notify();
            }}
          >
            {l}
          </button>
        ))}
      </fieldset>
    );
  return (
    <div class="tuning">
      {t?.k === 'net' && swap('remove', 'Poser', 'Retirer')}
      {t?.k === 'road' && t.level < HIGHWAY && swap('swap', 'Tracer', 'Convertir l’existant')}
      {t?.k === 'road' && (t.level === HIGHWAY || !e.swap) && (
        <fieldset class="chips" aria-label="Passage">
          {(Object.keys(PASSES) as Pass[]).map((k) => (
            <button
              type="button"
              key={k}
              class={e.pass === k ? 'on' : ''}
              aria-pressed={e.pass === k}
              title={PASSES[k].desc}
              onClick={() => {
                e.pass = k;
                fire('tool');
                notify();
              }}
            >
              {PASSES[k].name}
            </button>
          ))}
        </fieldset>
      )}
      {(t?.k === 'road' || t?.k === 'rail') && (
        <fieldset class="chips" aria-label="Forme du tracé">
          {SHAPE_KEYS.map((k) => (
            <button
              type="button"
              key={k}
              class={e.shape === k ? 'on' : ''}
              aria-pressed={e.shape === k}
              title={SHAPES[k].desc}
              onClick={() => {
                e.shape = k;
                notify();
              }}
            >
              {SHAPES[k].name}
            </button>
          ))}
        </fieldset>
      )}
      {(t?.k === 'road' || t?.k === 'rail') && e.shape === 'corner' && (
        <label title="Pendant le tracé : molette ou + et -. Maj maintenue : angle droit. F : virage de l’autre côté.">
          Virage
          <input
            type="range"
            min={0}
            max={BEND_SLIDER}
            value={Math.min(BEND_SLIDER, e.bend)}
            aria-valuetext={e.bend ? `rayon de ${e.bend * CELL_M} mètres` : 'angle droit'}
            onInput={(v) => {
              e.bend = +v.currentTarget.value;
              fire('tool');
              notify();
            }}
          />
          <b>{e.bend ? `${e.bend * CELL_M} m` : 'net'}</b>
          <button type="button" aria-pressed={e.turn} title="Tourner de l’autre côté (F)" onClick={() => view.flip()}>
            <I.FlipHorizontal2 size={17} />
          </button>
        </label>
      )}
      {t?.k === 'brush' && (
        <>
          <label>
            Taille
            <input
              type="range"
              min={1}
              max={MAX_BRUSH}
              value={e.size}
              onInput={(v) => {
                e.size = +v.currentTarget.value;
                notify();
              }}
            />
            <b>{e.size}</b>
          </label>
          <fieldset class="chips" aria-label="Force">
            {['Doux', 'Moyen', 'Fort'].map((l, n) => (
              <button
                type="button"
                key={l}
                class={e.force === n + 1 ? 'on' : ''}
                aria-pressed={e.force === n + 1}
                onClick={() => {
                  e.force = n + 1;
                  notify();
                }}
              >
                {l}
              </button>
            ))}
          </fieldset>
        </>
      )}
      {e.quote > 0 && <output>≈ {eur(e.quote)}</output>}
      <span class="chips back">
        <button type="button" title="Annuler (Ctrl+Z)" aria-label="Annuler" onClick={() => cmd({ k: 'undo' })}>
          <I.Undo2 size={17} />
        </button>
        <button type="button" title="Rétablir (Ctrl+Y)" aria-label="Rétablir" onClick={() => cmd({ k: 'redo' })}>
          <I.Redo2 size={17} />
        </button>
      </span>
    </div>
  );
}
/** Widest bend offered by the slider; the wheel goes further. */
const BEND_SLIDER = 16;
const HOW = {
  '': 'Le chantier démarre tout de suite',
  plan: 'La ville épargne chaque jour et lance le chantier quand la somme est réunie.',
  rig: 'Le marché est payé trop cher : la différence finit dans votre caisse noire. Chaque facture est une preuve.',
};
function Build({ view }: { view: View }) {
  const [cat, setCat] = useState(''),
    god = isGod(),
    cats = shelves(),
    c = cats.find((x) => x.id === cat),
    mark = (t: Cat['tools'][number]) => same(S.tool, t.t) && (!t.kind || t.kind === S.route.k),
    cur = c?.tools.find(mark);
  // A tool taken from elsewhere opens its own shelf.
  useEffect(() => {
    const home = S.tool && !cur && cats.find((x) => x.tools.some(mark));
    if (home) setCat(home.id);
  }, [S.tool]);
  if ((!myCity() && !god) || S.command) return null;
  return (
    <div class="build">
      <Drawing />
      {c && (
        <div class="tools">
          <div class="head">
            <p title={cur?.desc}>
              {cur ? (
                <>
                  <b>{cur.name}</b> {cur.desc}
                </>
              ) : (
                'Choisissez un outil.'
              )}
            </p>
            {c.id !== 'powers' && <Tuning view={view} />}
          </div>
          {c.id === 'terrain' && <Climb view={view} />}
          {S.tool?.k === 'build' && !god && (
            <div class="how chips">
              {(
                [
                  ['', 'Payer comptant'],
                  ['plan', 'Projet'],
                  ['rig', 'Surfacturer'],
                ] as const
              ).map(([k, l]) => (
                <button
                  type="button"
                  key={k}
                  class={S.deal === k ? 'on' : ''}
                  aria-pressed={S.deal === k}
                  title={HOW[k]}
                  onClick={() => {
                    S.deal = k;
                    notify();
                  }}
                >
                  {l}
                </button>
              ))}
            </div>
          )}
          {S.tool?.k === 'build' && !god && S.deal && <p>{HOW[S.deal]}</p>}
          <div class="shelf">
            {c.tools.map((t) => (
              <button
                type="button"
                key={t.name}
                class={mark(t) ? 'on' : ''}
                aria-pressed={mark(t)}
                onClick={() => take(t, mark(t), view)}
              >
                {locked(t.t) && !standing(t.t) ? <I.Lock size={22} /> : <t.icon size={22} />}
                <b>{t.name}</b>
                <small>{whose(t.t) || locked(t.t) || t.cost}</small>
              </button>
            ))}
          </div>
        </div>
      )}
      <div class="cats">
        {cats.map((x) => (
          <button
            type="button"
            key={x.id}
            class={cat === x.id ? 'on' : ''}
            aria-pressed={cat === x.id}
            onClick={() => {
              setTool(null);
              setCat(cat === x.id ? '' : x.id);
            }}
          >
            <x.icon size={21} />
            <span>{x.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
/** First steps: the list disappears once the city runs on its own. */
function Steps() {
  const c = myCity();
  if (!c || c.pop > 60) return <Tracker />;
  if (S.panel || S.agent || S.building || S.street >= 0 || S.tool) return null;
  const z = [0, 0, 0, 0];
  for (let i = 0; i < S.zone.length; i++) if (S.zone[i] && S.owner[i] === c.id + 1) z[S.zone[i]]++;
  const l: [boolean, string][] = [
      [c.linked, 'Tracez une avenue de la mairie jusqu’au bord de la carte'],
      [c.power[0] > 0, 'Installez une éolienne le long d’une route'],
      [c.water[0] > 0, 'Ajoutez une station de pompage'],
      [z[1] > 5, 'Zonez de l’habitat au bord des rues'],
      [z[2] + z[3] > 3, 'Zonez commerces et ateliers pour l’emploi'],
      // A few hermits are there before the town: they are not newcomers.
      [c.pop >= 8, 'Accueillez vos premiers habitants'],
    ],
    k = l.findIndex((x) => !x[0]);
  // Once the town stands on its own feet, the reminder of the objectives takes this place.
  if (k < 0) return <Tracker />;
  return (
    <aside class="steps">
      <h2>Premiers pas</h2>
      <ol>
        {l.map(([d, t], i) => (
          <li key={t} class={d ? 'done' : i === k ? 'cur' : ''}>
            {d ? <I.Check size={16} /> : <I.Circle size={16} />}
            {t}
          </li>
        ))}
      </ol>
    </aside>
  );
}
function Crisis() {
  const c = myCity(),
    k = c?.mine?.crises[0],
    [hide, setHide] = useState(0);
  // One dialog at a time: the story speaks first.
  if (!k || S.report || sceneOpen()) return null;
  if (hide === k.id)
    return (
      <button type="button" class="crisis-pill" onClick={() => setHide(0)}>
        <I.TriangleAlert size={17} />
        {k.title}
      </button>
    );
  return (
    <div class="veil">
      <div class="modal" role="dialog" aria-label={k.title}>
        <h2>{k.title}</h2>
        <p>{k.text}</p>
        <div class="choices">
          {k.choices.map((q, i) => (
            <button type="button" key={i} onClick={() => cmd({ k: 'crisis', id: k.id, choice: i })}>
              <b>{q.label}</b>
              <small>{q.hint}</small>
            </button>
          ))}
        </div>
        <footer>
          <small>
            Sans réponse sous {days(Math.max(1, k.until - dayNow()))}, {c!.mine!.deputy.name} décidera.
          </small>
          <button type="button" class="link" onClick={() => setHide(k.id)}>
            Plus tard
          </button>
        </footer>
      </div>
    </div>
  );
}
function Report({ view }: { view: View }) {
  const r = S.report;
  if (!r) return null;
  const L: [string, string, (n: number) => string][] = [
      ['pop', 'Habitants', nf],
      ['money', 'Caisse', eur],
      ['trust', 'Confiance', (v) => `${v} %`],
      ['mood', 'Humeur', (v) => `${v} %`],
      ['crime', 'Criminalité', (v) => `${v} %`],
      ['land', 'Parcelles', nf],
    ],
    y = r.days / 24;
  return (
    <div class="veil">
      <div class="modal wide" role="dialog" aria-label={r.lapse ? 'Le temps a passé' : 'Pendant votre absence'}>
        <h2>{r.lapse ? `${r.lapse.city} : le temps a passé` : 'Pendant votre absence'}</h2>
        <p>
          {y >= 1
            ? `${plural(Math.round(y * 10) / 10, 'année')} ont passé en ville.`
            : r.days
              ? `${since(r.days)} ${r.days > 1 ? 'ont' : 'a'} passé en ville.`
              : 'Quelques heures ont suffi.'}{' '}
          {r.lapse
            ? `${r.mayor} tient la mairie. ${r.lapse.campaign.length ? `La campagne est ouverte : ${r.lapse.campaign.join(', ')}.` : ''}`
            : r.stillMayor
              ? 'Vous êtes toujours maire.'
              : `Vous n’êtes plus maire : ${r.mayor} occupe votre bureau.`}
        </p>
        <div class="delta">
          {L.map(([k, l, f]) => (
            <div key={k}>
              <span>{l}</span>
              <b>{f(r.after[k])}</b>
              <small>{f(r.before[k])} avant</small>
            </div>
          ))}
        </div>
        {!!r.news.length && (
          <div class="scroll">
            <NewsList items={r.news} view={view} />
          </div>
        )}
        <footer>
          {!r.stillMayor && (
            <button
              type="button"
              class="btn ghost"
              onClick={() => {
                S.report = null;
                setPanel('politics');
              }}
            >
              {r.lapse?.campaign.length ? 'Voir les candidatures' : 'Préparer ma reconquête'}
            </button>
          )}
          <button
            type="button"
            class="btn"
            onClick={() => {
              S.report = null;
              notify();
            }}
          >
            Reprendre
          </button>
        </footer>
      </div>
    </div>
  );
}
function Ticker({ view }: { view: View }) {
  const l = S.news
    .filter((n) => S.tick - n.tick < TICKS_PER_DAY * 1.2 && (n.big || n.city === S.viewCity))
    .filter((n, i, a) => a.findLastIndex((q) => q.text === n.text) === i)
    .slice(-3);
  if (S.panel || S.agent || S.building || S.street >= 0) return null;
  return (
    <ul class="ticker">
      {l.map((n) => (
        <li key={n.id} class={n.big ? 'big' : ''}>
          <button
            type="button"
            onClick={() => {
              if (n.x !== undefined) view.look(n.x, n.y!, 13);
              else if (n.who) openAgent(n.who);
              else setPanel('news');
            }}
          >
            {n.text}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** City name plates in the regional view; positioned every frame by the 3D view. */
function Labels({ view }: { view: View }) {
  return (
    <div class="labels">
      {S.places.map((p, i) => (
        <i
          key={p.name}
          class={`place ${p.k}`}
          ref={(e) => {
            view.names[i] = e;
          }}
        >
          {p.name}
        </i>
      ))}
      {S.cities
        .filter((c) => c.founded)
        .map((c) => (
          <button
            type="button"
            key={c.id}
            ref={(e) => {
              view.labels[c.id] = e;
            }}
            onClick={() => {
              S.viewCity = c.id;
              view.look(c.x + 2, c.y + 2, 26);
              notify();
            }}
          >
            {c.name}
            <small>{nf(c.pop)}</small>
          </button>
        ))}
    </div>
  );
}

const Toasts = () => (
  <div class="toasts" role="status">
    {S.toasts.map((t) => (
      <p key={t.id} class={t.bad ? 'bad' : ''}>
        {t.text}
      </p>
    ))}
  </div>
);
export function App({ view }: { view: View }) {
  useS();
  const [finding, setFinding] = useState(false);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const at = e.target as HTMLElement;
      if (/INPUT|TEXTAREA|SELECT/.test(at.tagName) || !S.me || view.pilot.on) return;
      if (e.key !== '/' && !(e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey))) return;
      e.preventDefault();
      setFinding(true);
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);
  if (S.status !== 'live' && !S.me) return <Login />;
  const c = myCity();
  if (view.pilot.on)
    return (
      <div class="hud">
        <Controls view={view} />
        <Toasts />
      </div>
    );
  if (S.bench && !S.bench.verdict)
    return (
      <div class="hud">
        <BenchCard view={view} />
      </div>
    );
  return (
    <div class={`hud ${S.panel || S.agent || S.building || S.street >= 0 ? 'has-sheet' : ''}`}>
      <Labels view={view} />
      <Pins view={view} />
      <Top view={view} />
      <Nav find={() => setFinding(true)}>
        <LayerButton />
      </Nav>
      <Steps />
      <Ticker view={view} />
      <Build view={view} />
      <Command view={view} />
      <Panels view={view} />
      <Info view={view} />
      <StreetSheet />
      <LorrySheet />
      <Sky />
      <March view={view} />
      <Ultimatum />
      <Crisis />
      <SceneDialog />
      <DebateStage />
      <Tribune view={view} />
      <LapseBar />
      <Gate view={view} />
      <Report view={view} />
      <Glory />
      <Arrival />
      <MainMenu />
      <BenchCard view={view} />
      {finding && <Finder more={shortcuts()} close={() => setFinding(false)} />}
      {S.tool && (
        <button type="button" class="cancel" onClick={() => setTool(null)}>
          <I.X size={18} />
          Quitter l’outil
        </button>
      )}
      {S.me!.seat >= 0 && !S.panel && !S.lapse && (
        <p class="ousted">
          Vous observez. {S.cities[S.me!.seat].name} vit sa vie, tenue par votre bras droit.{' '}
          <button type="button" class="link" onClick={() => send({ t: 'mode', v: 'mayor' })}>
            Reprendre la mairie
          </button>
        </p>
      )}
      {!c &&
        !!S.me?.terms &&
        (S.me.mode === 'mayor' || S.me.mode === 'citizen') &&
        !S.lapse &&
        !S.panel &&
        !S.agent &&
        !S.building && (
          <p class="ousted">
            Vous n’êtes plus aux affaires.{' '}
            <button type="button" class="link" onClick={() => setPanel('politics')}>
              Préparer mon retour
            </button>{' '}
            <button type="button" class="link" onClick={() => setPanel('me')}>
              Ma vie
            </button>
          </p>
        )}
      <button type="button" class="turn" aria-label="Tourner la vue" onClick={() => view.rotate(1)}>
        <I.RotateCw size={20} />
      </button>
      {S.status !== 'live' && (
        <p class="lost" role="status">
          Connexion perdue, nouvel essai…
        </p>
      )}
      <Toasts />
    </div>
  );
}
