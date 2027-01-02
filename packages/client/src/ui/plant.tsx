/** What a plant gives and where it goes: the part of its sheet that every power station, pump and gas terminal shares. */
import type { BuildingInfoDTO } from '@mandat/shared';
import { S, setLayer } from '../state.ts';
import { Bar, nf, Sec } from './bits.tsx';

const UNIT = { power: 'kW', water: 'm³', gas: 'm³ de gaz' };
export function Plant({ b }: { b: BuildingInfoDTO }) {
  const p = b.plant;
  if (!p) return null;
  const u = UNIT[p.net],
    rest = p.has - p.used;
  return (
    <Sec t="Production">
      <Bar label="En ce moment" v={p.now} max={Math.max(p.rated, p.now)} note={`${nf(p.now)} ${u}`} />
      {p.drop !== undefined && (
        <p>
          {`Chute de ${nf(p.drop)} m, ${nf(p.rated)} kW en saison ordinaire.`}{' '}
          {p.lake ? 'Le lac en amont garde de l’eau pour l’été.' : 'Un lac en amont régulerait le débit en été.'}
        </p>
      )}
      {p.still && (
        <p class="bad">
          Aucune rivière ne coule ici : elle tourne presque à vide. Démolissez-la et reconstruisez-la au bord d’un cours
          d’eau.
        </p>
      )}
      {p.night !== undefined && (
        <p class={p.night === 1 ? 'bad' : 'muted'}>
          {p.night === 2
            ? 'Les batteries gardent le soleil de midi : le parc éclaire la ville jour et nuit.'
            : p.night
              ? 'Il fait nuit : les panneaux ne donnent rien jusqu’au matin.'
              : 'Ne donne rien la nuit, tant que la ville ne connaît pas le stockage géant.'}
        </p>
      )}
      {!!p.birds && (
        <p class="bad">
          {`Oiseaux qui vivent à portée des pales : ${nf(p.birds)}. Certains seront tués les jours de vent ; plus loin des lacs et des rives, il y en a moins.`}
        </p>
      )}
      {p.linked ? (
        <>
          <Bar label="Demande du réseau" v={p.used} max={p.has} bad note={`${nf(p.used)} / ${nf(p.has)} ${u}`} />
          <p class="muted">
            {!p.used
              ? 'Personne n’est encore branché dessus : prolongez la ligne jusqu’à la ville.'
              : rest > 0
                ? `Il reste ${nf(rest)} ${u} pour tout ce que ce réseau touche, sans limite de distance.`
                : 'Ce réseau est à sa limite : une centrale de plus, ou des coupures.'}
          </p>
        </>
      ) : (
        <p class="state off">Relié à rien : tirez une ligne ou une canalisation jusqu’à la ville.</p>
      )}
      <button type="button" class="btn ghost" aria-pressed={S.layerId === p.net} onClick={() => setLayer(p.net)}>
        {S.layerId === p.net ? 'Masquer le réseau' : 'Voir le réseau sur la carte'}
      </button>
    </Sec>
  );
}
