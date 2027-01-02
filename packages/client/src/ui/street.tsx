/** Sheet of a street: its state, what a repair costs, and the upkeep plan of the town. */
import { CELL_M, cx, cy, isTrack, jobCost, MAINS_CARE, ROADWORKS, STAGES, stageOf, stretchOf } from '@mandat/shared';
import * as I from 'lucide-preact';
import { closeInfo, cmd, isGod, myCity, S, setLayer, setTool } from '../state.ts';
import { Bar, eur, Sec, Sheet } from './bits.tsx';

const KINDS = ['', 'Rue', 'Avenue', 'Autoroute'];

/** Upkeep plan of the town. Also shown with the budget. */
export function Upkeep() {
  const c = myCity();
  if (!c) return null;
  const plan = ROADWORKS[c.roadworks];
  return (
    <Sec t="Plan d’entretien des rues" right={c.mended > 0 ? <b>{eur(c.mended)} hier</b> : undefined}>
      <Bar label="État des rues de la ville" v={c.streets} bad={c.streets < 45} note={`${c.streets} %`} />
      <div class="chips">
        {ROADWORKS.map((r, v) => (
          <button
            type="button"
            key={r.name}
            class={c.roadworks === v ? 'on' : ''}
            aria-pressed={c.roadworks === v}
            onClick={() => cmd({ k: 'roadworks', v: v as 0 | 1 | 2 })}
          >
            {r.name}
          </button>
        ))}
      </div>
      <p class="muted">{plan.desc}</p>
    </Sec>
  );
}
/** Pipes and cables under the streets: their age, and what the town replaces before it breaks. */
export function Networks() {
  const c = myCity();
  if (!c) return null;
  const m = c.mains;
  return (
    <Sec t="Canalisations et câbles" right={m.cost > 0 ? <b>{eur(m.cost)} hier</b> : undefined}>
      <Bar label="État des réseaux de la ville" v={m.state} bad={m.state < 45} note={`${m.state} %`} />
      <div class="chips">
        {MAINS_CARE.map((r, v) => (
          <button
            type="button"
            key={r.name}
            class={m.care === v ? 'on' : ''}
            aria-pressed={m.care === v}
            onClick={() => cmd({ k: 'mains', v: v as 0 | 1 | 2 })}
          >
            {r.name}
          </button>
        ))}
      </div>
      <p class="muted">{MAINS_CARE[m.care].desc}</p>
    </Sec>
  );
}
export function StreetSheet() {
  const i = S.street;
  if (i < 0 || !S.road[i]) return null;
  const me = S.me?.city ?? -1,
    owner = S.owner[i] - 1,
    ours = isGod() || (owner === me && !!myCity()),
    all = stretchOf(i, S.road, S.surf),
    dirt = isTrack(S.surf[i]),
    worst = dirt ? 0 : Math.max(...all.map((j) => S.surf[j])),
    price = isGod() ? 0 : jobCost(all, S.road, S.surf, dirt),
    one = isGod() ? 0 : jobCost([i], S.road, S.surf, false),
    level = S.road[i],
    full = myCity()?.mine?.tight.find((q) => q.at === i || all.includes(q.at)),
    done = !dirt && all.every((j) => S.surf[j] < 4),
    at = { x0: cx(i), y0: cy(i), x1: cx(i), y1: cy(i) },
    cost = (v: number) => (v ? ` (${eur(v)})` : '');
  return (
    <Sheet
      title={dirt ? 'Chemin de terre' : KINDS[level]}
      sub={`${all.length * CELL_M} m${owner >= 0 ? `, ${S.cities[owner].name}` : ', hors des villes'}`}
      onClose={closeInfo}
    >
      {dirt ? (
        <p>
          Ouvert par les habitants pour rejoindre leur terrain. On y roule au pas : une fois goudronné, il devient une
          vraie rue.
        </p>
      ) : (
        <Bar
          label={STAGES[stageOf(worst)]}
          v={100 - Math.min(100, worst)}
          bad={stageOf(worst) > 1}
          note={`${100 - Math.min(100, worst)} %`}
        />
      )}
      {full && (
        <>
          <Bar label="Trafic" v={full.load} max={200} bad note={`${full.load} % de sa capacité`} />
          <p class="state off">
            {full.lv === 1
              ? 'Trop petite pour ses voitures : une avenue en porte deux fois et demie plus, des bus en retirent.'
              : 'Même en avenue, elle déborde : ouvrez une seconde route vers le même quartier, ou des lignes de bus.'}
          </p>
        </>
      )}
      {ours && (
        <div class="row">
          <button type="button" class="btn" disabled={done} onClick={() => cmd({ k: 'mend', ...at, all: true })}>
            <I.Construction size={17} aria-hidden="true" />
            {dirt ? 'Goudronner ce chemin' : done ? 'Rien à réparer' : 'Refaire ce tronçon'}
            {cost(price)}
          </button>
          {!dirt && all.length > 1 && one > 0 && (
            <button type="button" class="btn ghost" onClick={() => cmd({ k: 'mend', ...at })}>
              Seulement ici{cost(one)}
            </button>
          )}
          <button type="button" class="btn ghost" onClick={() => setTool({ k: 'mend' })}>
            Choisir une zone
          </button>
        </div>
      )}
      {ours && !dirt && (
        <div class="row">
          <button type="button" class="btn ghost" onClick={() => cmd({ k: 'remain', ...at, all: true })}>
            <I.Wrench size={17} aria-hidden="true" />
            Changer les canalisations
          </button>
        </div>
      )}
      <div class="row">
        <button
          type="button"
          class="btn ghost"
          aria-pressed={S.layerId === 'traffic'}
          onClick={() => setLayer('traffic')}
        >
          Voir le trafic
        </button>
        {ours && !dirt && level < 3 && (
          <button
            type="button"
            class="btn ghost"
            onClick={() => {
              S.edit.swap = true;
              setTool({ k: 'road', level: level === 1 ? 2 : 1 });
            }}
          >
            {level === 1 ? 'Élargir en avenue' : 'Réduire en rue'}
          </button>
        )}
      </div>
      {owner === me && <Upkeep />}
      {owner === me && <Networks />}
    </Sheet>
  );
}
