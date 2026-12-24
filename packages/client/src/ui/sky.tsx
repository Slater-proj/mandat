/** Weather, environment and transport: what the sky does, what the city breathes, and how people and goods travel. */

import {
  AIR_KEYS,
  AIR_NAMES,
  type CityDTO,
  LINE_KINDS,
  type LineDTO,
  type LineKind,
  POLICIES,
  pointAt,
  WEATHERS,
  type Weather,
} from '@mandat/shared';
import * as I from 'lucide-preact';
import type { ComponentChildren } from 'preact';
import { S, setLayer, setPanel } from '../state.ts';
import type { View } from '../view/view.ts';
import { Bar, eur, nf, plural, Sec, Sheet } from './bits.tsx';
import { Companies } from './haulers.tsx';
import { Lines } from './plan.tsx';

type Ico = typeof I.X;
export const SKY: Record<Weather, Ico> = {
  clear: I.Sun,
  cloudy: I.Cloud,
  drizzle: I.CloudDrizzle,
  rain: I.CloudRain,
  storm: I.CloudLightning,
  hail: I.CloudHail,
  wind: I.Wind,
  fog: I.CloudFog,
  snow: I.Snowflake,
  coldsnap: I.ThermometerSnowflake,
  heatwave: I.ThermometerSun,
};
const LINE_ICON: Record<LineKind, Ico> = {
  bus: I.Bus,
  tram: I.TramFront,
  metro: I.TrainFrontTunnel,
  train: I.TrainFront,
  freight: I.Container,
  ferry: I.Ship,
  cargo: I.Anchor,
  flight: I.Plane,
};
/** What citizens do about the weather, in one sentence. */
const HABITS: Record<Weather, string> = {
  clear: 'Les parcs se remplissent, on sort à vélo.',
  cloudy: 'Une journée ordinaire.',
  drizzle: 'Les parapluies sortent, les parcs se vident un peu.',
  rain: 'On prend le bus plutôt que le vélo. Les feux de forêt reculent.',
  storm: 'Tout le monde s’abrite. Bateaux et avions restent à quai.',
  hail: 'Chacun rentre chez soi. Les récoltes souffrent.',
  wind: 'Les éoliennes tournent à plein, la fumée se disperse, et les incendies courent.',
  fog: 'Les voitures roulent au pas, les avions ne décollent pas.',
  snow: 'Les enfants sont dehors, les voitures glissent, le chauffage tourne.',
  coldsnap: 'Tous les radiateurs tournent : surveillez le gaz et l’électricité.',
  heatwave: 'On cherche l’ombre et la baignade. La forêt sèche vite.',
};
const WIND = ['l’est', 'le sud-est', 'le sud', 'le sud-ouest', 'l’ouest', 'le nord-ouest', 'le nord', 'le nord-est'];

export function Environment({ c, tabs }: { c: CityDTO; tabs: ComponentChildren }) {
  const W = S.weather,
    Now = SKY[W.kind],
    when = (h: number) => {
      return h < 1 ? 'bientôt' : h < 24 ? `dans ${h} h` : `dans ${plural(Math.round(h / 24), 'jour')}`;
    },
    fires = S.wild.heat.length / 2,
    top = [...AIR_KEYS].sort((a, b) => c.air[b] - c.air[a]);
  return (
    <Sheet title="Environnement" sub={c.name} onClose={() => setPanel(S.panel)}>
      {tabs}
      {c.smog && (
        <p class="warn">
          <b>Pic de pollution.</b> L’air stagne au-dessus de la ville. La circulation alternée, le vent ou la pluie y
          mettront fin.
        </p>
      )}
      <Sec t="Météo">
        <div class="forecast">
          <div>
            <Now size={24} />
            <b>{WEATHERS[W.kind]}</b>
            <small>{W.temp}°, maintenant</small>
          </div>
          {W.next.slice(0, 3).map(([k, at]) => {
            const Ic = SKY[k];
            return (
              <div key={at}>
                <Ic size={24} />
                <b>{WEATHERS[k]}</b>
                <small>{when(at)}</small>
              </div>
            );
          })}
        </div>
        <p class="muted">
          {HABITS[W.kind]} Le vent souffle vers {WIND[Math.round((W.dir / (Math.PI * 2)) * 8) % 8]}, à{' '}
          {Math.round(W.wind * 90)} km/h.
        </p>
        <Bar label="Risque de feu de forêt" v={S.wild.dry} bad />
        {fires > 0 && (
          <p class="warn">
            {plural(fires, 'parcelle brûle', 'parcelles brûlent')}. Une caserne et une base de secours limitent les
            dégâts ; couper les arbres devant les maisons aussi.
          </p>
        )}
      </Sec>
      <Sec
        t="Air"
        right={
          <button type="button" class="link" onClick={() => setLayer('pollution')}>
            Voir sur la carte
          </button>
        }
      >
        <Bar label="Pollution dans les quartiers habités" v={c.pollution} bad />
        {top
          .filter((k) => c.air[k] > 0)
          .map((k) => (
            <Bar key={k} label={AIR_NAMES[k]} v={c.air[k]} note={`${c.air[k]} % des émissions`} bad />
          ))}
      </Sec>
      <Sec t="Sol, eau et bruit">
        <Bar label="Biodiversité" v={c.bio} />
        <Bar label="Sol bétonné" v={c.sealed} bad />
        <p class="muted">Sous le béton rien ne repousse : les bêtes partent, l’eau ruisselle et la ville chauffe.</p>
        <Bar label="Propreté de la rivière" v={c.river} />
        <p class="muted">
          Les eaux usées partent à la rivière sans station d’épuration : moins de poisson, plus de malades, et pas de
          baignade.
        </p>
        <Bar label="Bruit" v={c.noise} bad />
        <button type="button" class="link" onClick={() => setLayer('noise')}>
          Voir le bruit sur la carte
        </button>
      </Sec>
      <Sec t="Pour agir">
        <ul class="lines">
          {(['altTraffic', 'lowEmission', 'boilers', 'quietNights', 'recycling'] as const).map((k) => (
            <li key={k}>
              {c.policies.includes(k) ? <I.CircleCheck size={20} /> : <I.Circle size={20} />}
              <span>
                <b>{POLICIES[k].name}</b>
                <small>{POLICIES[k].desc}</small>
              </span>
              <span>{c.policies.includes(k) ? 'en vigueur' : ''}</span>
            </li>
          ))}
        </ul>
        <button type="button" class="link" onClick={() => setPanel('laws')}>
          Ouvrir les lois
        </button>
      </Sec>
    </Sheet>
  );
}

const place = (l: LineDTO) =>
  l.k === 'bus'
    ? 'Tournée du dépôt'
    : `${S.cities[l.a]?.name} ↔ ${l.b >= 0 ? S.cities[l.b]?.name : l.k === 'cargo' ? 'haute mer' : 'reste du pays'}`;
export function Transport({ c, view }: { c: CityDTO; view: View }) {
  // Drawn lines have a section of their own.
  const mine = S.lines.filter((l) => !l.route && (l.a === c.id || l.b === c.id)),
    kinds = (Object.keys(LINE_KINDS) as LineKind[]).filter((k) => mine.some((l) => l.k === k)),
    riders =
      mine.reduce((n, l) => n + (l.k === 'freight' || l.k === 'cargo' ? 0 : l.load), 0) +
      c.routes.reduce((n, r) => n + r.riders.reduce((a, b) => a + b, 0), 0),
    cash =
      mine.reduce((n, l) => n + l.cash * (l.b >= 0 && l.a !== l.b ? 0.5 : 1), 0) +
      c.routes.reduce((n, r) => n + r.cash, 0);
  let motorway = 0,
    rail = 0;
  for (let i = 0; i < S.road.length; i++)
    if (S.owner[i] === c.id + 1) {
      if (S.road[i] === 3) motorway++;
      if (S.rail[i]) rail++;
    }
  return (
    <Sheet title="Transports" sub={c.name} onClose={() => setPanel(S.panel)}>
      <Sec
        t="Circulation"
        right={
          <button type="button" class="link" onClick={() => setLayer('traffic')}>
            Voir sur la carte
          </button>
        }
      >
        <Bar label="Encombrement des rues" v={c.traffic} bad />
        {c.parking[2] > 0 && (
          <Bar
            label="Parkings occupés"
            v={c.parking[1]}
            max={c.parking[2]}
            bad
            note={`${nf(c.parking[1])} / ${nf(c.parking[2])}`}
          />
        )}
        <p>
          {c.parking[0] < 6
            ? 'On trouve à se garer sans mal.'
            : `${plural(c.parking[0], 'conducteur')} ont tourné sans trouver de place ces derniers jours. ${
                c.parking[2]
                  ? 'Un parking de plus, ou une ligne de bus, soulagerait les rues.'
                  : 'Un parking soulagerait les rues.'
              }`}
        </p>
        <p class="muted">
          {motorway ? `${plural(motorway, 'case')} d’autoroute` : 'Pas d’autoroute'},{' '}
          {rail ? plural(rail, 'case') : 'aucune case'} de voie ferrée sur vos terres. {nf(riders)} voyageurs hier,{' '}
          {eur(cash)} de recettes.
        </p>
      </Sec>
      <Companies c={c} view={view} />
      <Lines c={c} view={view} />
      {!mine.length && !c.routes.length && (
        <Sec t="Aucune ligne">
          <p>
            Construisez un dépôt de bus pour les trajets en ville. Pour le train, posez une gare puis des rails jusqu’à
            la gare d’une autre ville ou jusqu’au bord de la carte. Les ports s’ouvrent par l’eau, les aéroports par les
            airs.
          </p>
        </Sec>
      )}
      {kinds.map((k) => {
        const Ic = LINE_ICON[k];
        return (
          <Sec key={k} t={LINE_KINDS[k].name}>
            <ul class="lines">
              {mine
                .filter((l) => l.k === k)
                .map((l) => (
                  <li key={l.id} class={l.on ? '' : 'off'}>
                    <Ic size={20} />
                    <span>
                      <b>{place(l)}</b>
                      <small>
                        {l.on
                          ? `${nf(l.load)} ${k === 'freight' || k === 'cargo' ? 'tonnes' : 'voyageurs'} hier, ${eur(l.cash)}`
                          : l.why}
                      </small>
                    </span>
                    <button
                      type="button"
                      class="link"
                      onClick={() => {
                        const p = pointAt(l.p, k === 'flight' ? 0 : l.len / 2);
                        view.look(p.x, p.y, 26);
                      }}
                    >
                      Voir
                    </button>
                  </li>
                ))}
            </ul>
          </Sec>
        );
      })}
      <p class="muted">
        Horaires du jour. Les trains d’un même réseau partagent un horaire commun : aucun n’en rattrape un autre.
      </p>
    </Sheet>
  );
}
