import { calendar, TICKS_PER_DAY } from '@mandat/shared';
import { X } from 'lucide-preact';
import type { ComponentChildren } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { S } from '../state.ts';
import { Siblings } from './nav.tsx';
export const nf = (n: number) => Math.round(n).toLocaleString('fr-FR');
export const eur = (n: number) => `${nf(n)} €`;
export const short = (n: number) =>
  Math.abs(n) >= 1e6
    ? `${(n / 1e6).toFixed(1).replace('.', ',')} M€`
    : Math.abs(n) >= 1e4
      ? `${nf(n / 1e3)} k€`
      : eur(n);
export const plural = (n: number, s: string, p = `${s}s`) => `${nf(n)} ${n > 1 ? p : s}`;
export function Bar({
  label,
  v,
  max = 100,
  bad = false,
  note,
}: {
  label: string;
  v: number;
  max?: number;
  bad?: boolean;
  note?: string;
}) {
  const p = Math.max(0, Math.min(100, (100 * v) / Math.max(1, max))),
    q = bad ? 100 - p : p;
  return (
    <div class="bar">
      <div class="bar-t">
        <span>{label}</span>
        <b>{note ?? `${Math.round(v)} %`}</b>
      </div>
      <div class="bar-b">
        <i style={{ width: `${p}%` }} class={q < 34 ? 'low' : q < 60 ? 'mid' : 'ok'} />
      </div>
    </div>
  );
}
export function Sheet({
  title,
  onClose,
  children,
  sub,
}: {
  title: string;
  sub?: string;
  onClose: () => void;
  children: ComponentChildren;
}) {
  return (
    <aside class="sheet" aria-label={title}>
      <header>
        <div>
          <h2>{title}</h2>
          {sub && <p>{sub}</p>}
        </div>
        <button type="button" class="x" onClick={onClose} aria-label="Fermer">
          <X size={20} />
        </button>
      </header>
      <Siblings />
      {/* Focusable, so that the keyboard can scroll it. */}
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a scrolling region has to be reachable */}
      <div class="sheet-b" tabIndex={0}>
        {children}
      </div>
    </aside>
  );
}
export const Sec = ({ t, children, right }: { t: string; children: ComponentChildren; right?: ComponentChildren }) => (
  <section class="sec">
    <h3>
      {t}
      {right}
    </h3>
    {children}
  </section>
);
export const Switch = ({
  on,
  set,
  label,
  desc,
  side,
}: {
  on: boolean;
  set: (v: boolean) => void;
  label: string;
  desc?: string;
  side?: string;
}) => (
  <button type="button" class="switch" role="switch" aria-checked={on} onClick={() => set(!on)}>
    <span class="sw-t">
      <b>{label}</b>
      {desc && <small>{desc}</small>}
    </span>
    {side && <em>{side}</em>}
    <i class={on ? 'on' : ''} />
  </button>
);
/** Single-series curve, readable by hover or touch. */
export function Chart({
  xs,
  ys,
  fmt,
  label,
}: {
  xs: number[];
  ys: number[];
  fmt: (n: number) => string;
  label: (x: number) => string;
}) {
  const [at, setAt] = useState(-1),
    ref = useRef<SVGSVGElement>(null),
    W = 320,
    H = 96;
  if (ys.length < 2) return <p class="muted">La courbe apparaîtra après quelques jours.</p>;
  const lo = Math.min(...ys, 0),
    hi = Math.max(...ys, 1),
    X = (i: number) => (i / (ys.length - 1)) * W,
    Y = (v: number) => H - 6 - ((v - lo) / (hi - lo || 1)) * (H - 14),
    i = at < 0 ? ys.length - 1 : at;
  const move = (e: PointerEvent) => {
      const r = ref.current!.getBoundingClientRect();
      setAt(Math.max(0, Math.min(ys.length - 1, Math.round(((e.clientX - r.left) / r.width) * (ys.length - 1)))));
    },
    d = ys.map((v, k) => `${k ? 'L' : 'M'}${X(k).toFixed(1)},${Y(v).toFixed(1)}`).join('');
  return (
    <figure class="chart">
      <figcaption>
        <b>{fmt(ys[i])}</b>
        <span>{label(xs[i])}</span>
      </figcaption>
      <svg
        ref={ref}
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        onPointerMove={move}
        onPointerLeave={() => setAt(-1)}
      >
        <title>{fmt(ys[i])}</title> <path d={`${d}L${W},${H}L0,${H}Z`} class="area" />
        <path d={d} class="line" />
        <line x1={X(i)} x2={X(i)} y1={0} y2={H} class="cur" />
        <line x1={0} x2={W} y1={Y(0)} y2={Y(0)} class="zero" />
      </svg>
    </figure>
  );
}
/** Year of a day of the simulation. Months would contradict the sky, which keeps its own seasons. */
export const dateOf = (day: number) => String(calendar(day * TICKS_PER_DAY).year);
export const SEASONS = ['Hiver', 'Printemps', 'Été', 'Automne'];
/** Time already gone by. */
export const since = (n: number) => plural(n, 'jour');
/** How long some days of the town last for the person who plays. */
export const lasts = (days: number) => {
  const min = (days * TICKS_PER_DAY * (S.ms || 10_000)) / 60000;
  return min < 1
    ? 'moins d’une min'
    : min < 90
      ? `${Math.round(min)} min`
      : `${(min / 60).toFixed(1).replace('.', ',').replace(',0', '')} h`;
};
/** What a second is worth now: '1 s = 4 min'. */
export const paceOf = () => {
  const s = 600_000 / (S.ms || 10_000);
  return s < 1.5 ? 'Temps réel' : `1 s = ${s < 59 ? `${Math.round(s)} s` : `${Math.round(s / 60)} min`} en ville`;
};
/** A wait: days of the town, and what that means on the clock of the player. */
export const days = (n: number) => `${plural(n, 'jour')} (${lasts(n)})`;
/** Today, in days of the simulation. */
export const dayNow = () => Math.floor(S.tick / TICKS_PER_DAY);
