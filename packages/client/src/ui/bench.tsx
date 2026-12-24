import { Gauge, X } from 'lucide-preact';
import { notify, S } from '../state.ts';
import { HEIGHTS, LOOKS } from '../view/bench.ts';
import type { View } from '../view/view.ts';

/** Button of the settings. */
export const TestButton = ({ view }: { view: View }) => (
  <button type="button" class="btn wide" onClick={() => view.test()}>
    <Gauge size={18} />
    Tester ma machine
  </button>
);
/** The flight over the town, then its answer in plain words. */
export function BenchCard({ view }: { view: View }) {
  const b = S.bench;
  if (!b) return null;
  const v = b.verdict;
  if (!v)
    return (
      <section class="bench" aria-label="Test de la machine">
        <p role="status">
          <b>Test en cours</b> {b.text}
        </p>
        <progress value={b.done} max={1} aria-label="Avancement du test" />
        <button type="button" class="btn ghost" onClick={() => view.cancelTest()}>
          Arrêter
        </button>
      </section>
    );
  const close = () => {
    S.bench = null;
    notify();
  };
  return (
    <section class="bench" aria-label="Résultat du test">
      <header>
        <h2>
          Réglage retenu : {LOOKS[v.look]}
          {v.shadows ? '' : ', sans ombres'}
        </h2>
        <button type="button" class="x" aria-label="Fermer" onClick={close}>
          <X size={18} />
        </button>
      </header>
      <p>{v.advice}</p>
      <table>
        <thead>
          <tr>
            <th scope="col">Qualité</th>
            <th scope="col">Images/s</th>
            <th scope="col">Au plus lent</th>
          </tr>
        </thead>
        <tbody>
          {v.tried.map((t) => (
            <tr key={`${t.look}${t.shadows}`} class={t.look === v.look && t.shadows === v.shadows ? 'on' : ''}>
              <th scope="row">
                {LOOKS[t.look]}
                {t.shadows ? '' : ' sans ombres'}
              </th>
              <td>{t.fps}</td>
              <td>{t.low}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p class="muted">
        <b>Ce qui limite.</b> {v.why} Mesuré à {HEIGHTS.length} hauteurs, la plus lente compte.
      </p>
    </section>
  );
}
