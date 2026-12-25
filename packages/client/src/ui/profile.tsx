/** Drawings of the drafting table: what a road looks like when cut across, and the ground it follows from end to end. */
import { CELL_M, type Study } from '@mandat/shared';

// --- Cut across ------------------------------------------------------------------------------------
const W = 132,
  BASE = 34;
/** A car seen from the front or from behind, on the ground at `x`. */
const Car = ({ x, c, away }: { x: number; c: string; away?: boolean }) => (
  <g transform={`translate(${x} ${BASE})`}>
    <path d="M-6 -2.5V-7Q-6 -8 -5 -8.2L-3.6 -12H3.6L5 -8.2Q6 -8 6 -7V-2.5Z" fill={c} />
    <path d="M-4 -8.4L-3 -11.2H3L4 -8.4Z" fill="#22303c" />
    <rect x="-5.6" y="-2.6" width="2.6" height="2.6" rx=".6" fill="#1b1d21" />
    <rect x="3" y="-2.6" width="2.6" height="2.6" rx=".6" fill="#1b1d21" />
    <circle cx="-4.4" cy="-6" r=".9" fill={away ? '#e0352b' : '#fff3c4'} />
    <circle cx="4.4" cy="-6" r=".9" fill={away ? '#e0352b' : '#fff3c4'} />
  </g>
);
const Tree = ({ x, h = 20 }: { x: number; h?: number }) => (
  <g transform={`translate(${x} ${BASE - 1.5})`}>
    <path d={`M0 0V${-h * 0.55}`} stroke="#7a5a3c" stroke-width="1.6" />
    <ellipse cx="0" cy={-h * 0.72} rx={h * 0.27} ry={h * 0.32} fill="#5b8f4a" />
    <ellipse cx={-h * 0.08} cy={-h * 0.8} rx={h * 0.16} ry={h * 0.17} fill="#74a85e" />
  </g>
);
const Lamp = ({ x, way }: { x: number; way: 1 | -1 }) => (
  <path
    d={`M${x} ${BASE - 1.5}V${BASE - 24}q0 -3 ${way * 6} -3`}
    fill="none"
    stroke="#3b4754"
    stroke-width="1.3"
    stroke-linecap="round"
  />
);
const Walker = ({ x }: { x: number }) => (
  <g transform={`translate(${x} ${BASE - 1.5})`} fill="#3f5f8f">
    <circle cx="0" cy="-8.6" r="1.3" />
    <path d="M-1.3 -7H1.3L1 -3.4L1.2 0H.2L0 -3L-.2 0H-1.2L-1 -3.4Z" />
  </g>
);
/** Asphalt between two edges, with its kerbs. */
const Asphalt = ({ a, b }: { a: number; b: number }) => <rect x={a} y={BASE} width={b - a} height="4" fill="#4a5058" />;
const Walk = ({ a, b }: { a: number; b: number }) => (
  <rect x={a} y={BASE - 1.5} width={b - a} height="5.5" fill="#c9c6bc" />
);
const Track = ({ x }: { x: number }) => (
  <g transform={`translate(${x} ${BASE})`}>
    <path d="M-15 4L-11 0H11L15 4Z" fill="#9c958a" />
    <rect x="-9" y="-1.6" width="18" height="1.8" fill="#6b5a45" />
    <path d="M-5.4 -1.6V-3.6M5.4 -1.6V-3.6" stroke="#5b6167" stroke-width="1.6" />
  </g>
);
const Train = ({ x }: { x: number }) => (
  <g transform={`translate(${x} ${BASE - 3.6})`}>
    <path d="M-8 0V-15Q-8 -19 -4 -19H4Q8 -19 8 -15V0Z" fill="#2f6db0" />
    <path d="M-6 -9V-14.5Q-6 -16.4 -4 -16.4H4Q6 -16.4 6 -14.5V-9Z" fill="#22303c" />
    <rect x="-8" y="-6" width="16" height="2" fill="#ffc933" />
    <path d="M-3 -19L0 -23L3 -19" fill="none" stroke="#3b4754" stroke-width="1" />
  </g>
);
export type Cut = 'street' | 'avenue' | 'motorway' | 'single' | 'double';
/** The kind of road or track as an engineer draws it. */
export function CrossCut({ k }: { k: Cut }) {
  return (
    <svg class="cut" viewBox={`0 0 ${W} 40`} aria-hidden="true">
      <rect y={BASE + 2} width={W} height="4" fill="#b9d19a" />
      {k === 'street' && (
        <>
          <Walk a={30} b={44} />
          <Walk a={88} b={102} />
          <Asphalt a={44} b={88} />
          <Lamp x={42} way={1} />
          <Walker x={35} />
          <Walker x={96} />
          <Car x={55} c="#c0453a" />
          <Car x={77} c="#dfe3e6" away />
        </>
      )}
      {k === 'avenue' && (
        <>
          <Walk a={12} b={26} />
          <Walk a={106} b={120} />
          <Asphalt a={26} b={106} />
          <Tree x={19} />
          <Tree x={113} />
          <Walker x={15} />
          <Car x={36} c="#3f6fa0" />
          <Car x={55} c="#dfe3e6" />
          <Car x={77} c="#d08a35" away />
          <Car x={96} c="#3b4046" away />
        </>
      )}
      {k === 'motorway' && (
        <>
          <Asphalt a={6} b={62} />
          <Asphalt a={70} b={126} />
          <path d="M64 34L65 27H67L68 34Z" fill="#aeb6bd" />
          <path d="M4 34V29M128 34V29" stroke="#aeb6bd" stroke-width="2" />
          <Car x={22} c="#dfe3e6" />
          <Car x={44} c="#3f6fa0" />
          <Car x={88} c="#c0453a" away />
          <Car x={110} c="#8b9298" away />
        </>
      )}
      {k === 'single' && (
        <>
          <Track x={66} />
          <Train x={66} />
        </>
      )}
      {k === 'double' && (
        <>
          <Track x={48} />
          <Track x={84} />
          <Train x={48} />
        </>
      )}
    </svg>
  );
}

// --- From end to end --------------------------------------------------------------------------------
/** Ground and road seen from the side: where it climbs, where it flies, where it goes under. */
export function Profile({ s }: { s: Study }) {
  const n = s.ground.length;
  if (n < 2) return null;
  const lo = Math.min(0, ...s.ground, ...s.deck) - 4,
    hi = Math.max(lo + 30, ...s.ground, ...s.deck) + 6,
    x = (k: number) => (k / (n - 1)) * 300,
    y = (m: number) => 70 - ((m - lo) / (hi - lo)) * 66,
    line = (l: number[]) => l.map((m, k) => `${k ? 'L' : 'M'}${x(k).toFixed(1)} ${y(m).toFixed(1)}`).join(''),
    steep = s.slope > 12;
  return (
    <figure class="profile">
      <svg viewBox="0 0 300 74" preserveAspectRatio="none" role="img" aria-label="Profil du terrain sous le tracé">
        {lo < 0 && <rect y={y(0)} width="300" height={74 - y(0)} class="under" />}
        <path d={`${line(s.ground)}L300 74L0 74Z`} class="land" />
        <path d={line(s.deck)} class={`deck${steep ? ' steep' : ''}`} />
      </svg>
      <figcaption>
        <span>{Math.round(s.ground[0])} m</span>
        <span>{((n - 1) * CELL_M).toLocaleString('fr-FR')} m</span>
        <span>{Math.round(s.ground[n - 1])} m</span>
      </figcaption>
    </figure>
  );
}
