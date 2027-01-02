/**
 * Who does what in each cab: one table for the keyboard, the gamepad, the sticks drawn on a phone and the help on the
 * screen, so that they can never disagree. Pure data and pure functions.
 */
import type { PadAxis, PadButton } from './input.ts';
import type { Gear, Hitch, Machine } from './specs.ts';

/** A lever with two ways: names of the orders it gives, see `Vehicle.step`. */
export interface Lever {
  /** Order, and the sign it takes when the first key is held. */
  q: string;
  plus: string;
  minus: string;
  /** Physical keys. */
  keys: [string, string];
  /** Stick of the gamepad, or two buttons. `flip`: pushing it means the second way. */
  pad?: PadAxis | [PadButton, PadButton];
  flip?: boolean;
  /** Where it sits on a phone: axis of one of the two sticks. Without it: two buttons. */
  touch?: 'lx' | 'ly' | 'rx' | 'ry';
}
/** A button pressed once. */
export interface Tap {
  id:
    | 'act'
    | 'dig'
    | 'arm'
    | 'spin'
    | 'park'
    | 'lights'
    | 'horn'
    | 'tool'
    | 'gearup'
    | 'geardown'
    | 'right'
    | 'engine'
    | 'rip'
    | 'side'
    | 'load';
  label: string;
  key: string;
  pad?: PadButton;
}
export interface Layout {
  levers: Lever[];
  taps: Tap[];
}
/** What the seat depends on. */
export interface Seat {
  kind: Machine;
  /** Working with the arm rather than driving. */
  arming: boolean;
  /** Pattern of the right hand: ISO (boom on the right stick) or SAE (boom on the left one). */
  sae?: boolean;
  gear?: Gear;
  hitch?: Hitch;
  over?: boolean;
}
const l = (
  q: string,
  plus: string,
  minus: string,
  keys: [string, string],
  pad?: Lever['pad'],
  touch?: Lever['touch'],
  flip = false,
): Lever => ({ q, plus, minus, keys, pad, touch, flip });
const GO = l('go', 'avancer', 'freiner, reculer', ['KeyW', 'KeyS'], undefined, 'ly'),
  TURN = l('turn', 'droite', 'gauche', ['KeyD', 'KeyA'], 'lx', 'lx');

/** One key for a whole pass of the bucket, for hands that do not know the levers yet. */
const DIG: Tap = { id: 'dig', label: 'creuser, puis vider (maintenir)', key: 'KeyC', pad: 'A' };

export function layout(s: Seat): Layout {
  const levers: Lever[] = [],
    taps: Tap[] = [],
    arm = s.arming && (s.kind === 'shovel' || s.kind === 'loader');
  if (arm) {
    // Left hand: slew and stick. Right hand: boom and bucket. SAE swaps stick and boom.
    const boom = (keys: [string, string], pad: PadAxis, touch: Lever['touch']) =>
        l('boom', 'lever la flèche', 'baisser la flèche', keys, pad, touch, true),
      stick = (keys: [string, string], pad: PadAxis, touch: Lever['touch']) =>
        l('stick', 'tendre le balancier', 'ramener le balancier', keys, pad, touch);
    levers.push(
      l('swing', 'pivoter à droite', 'pivoter à gauche', ['KeyD', 'KeyA'], 'lx', 'lx'),
      s.sae ? boom(['KeyS', 'KeyW'], 'ly', 'ly') : stick(['KeyW', 'KeyS'], 'ly', 'ly'),
      s.sae ? stick(['ArrowUp', 'ArrowDown'], 'ry', 'ry') : boom(['ArrowDown', 'ArrowUp'], 'ry', 'ry'),
      l('bucket', 'ouvrir le godet', 'fermer le godet', ['ArrowRight', 'ArrowLeft'], 'rx', 'rx'),
    );
    if (s.kind === 'shovel') {
      levers.push(
        l('left', 'chenille gauche avant', 'chenille gauche arrière', ['KeyR', 'KeyF'], ['LT', 'LB']),
        l('right', 'chenille droite avant', 'chenille droite arrière', ['KeyT', 'KeyG'], ['RT', 'RB']),
      );
      if (s.gear === 'ditch')
        levers.push(l('lean', 'incliner à droite', 'incliner à gauche', ['KeyE', 'KeyQ'], ['B', 'X']));
      if (s.gear === 'grapple' || s.gear === 'saw')
        levers.push(l('lean', 'tourner l’outil à droite', 'tourner l’outil à gauche', ['KeyE', 'KeyQ'], ['B', 'X']));
      if (s.gear === 'hammer') taps.push({ id: 'act', label: 'frapper (maintenir)', key: 'KeyC', pad: 'A' });
      if (s.gear === 'grapple') taps.push({ id: 'act', label: 'serrer ou ouvrir', key: 'KeyC', pad: 'A' });
      if (s.gear === 'saw') taps.push({ id: 'act', label: 'scier et tenir, ou lâcher', key: 'KeyC', pad: 'A' });
      if (!s.gear || ['bucket', 'ditch', 'trench'].includes(s.gear)) taps.push(DIG);
      taps.push({ id: 'tool', label: 'changer d’outil', key: 'KeyN', pad: 'Y' });
    } else {
      taps.push(DIG);
      levers.push(l('legs', 'sortir les stabilisateurs', 'rentrer les stabilisateurs', ['KeyF', 'KeyR'], ['RB', 'LB']));
    }
    taps.push({
      id: 'arm',
      label: s.kind === 'shovel' ? 'conduire' : 'godet avant et conduite',
      key: 'KeyX',
      pad: 'R3',
    });
  } else if (s.kind === 'crane' && s.arming) {
    levers.push(
      l('swing', 'pivoter à droite', 'pivoter à gauche', ['KeyD', 'KeyA'], 'lx', 'lx'),
      l('luff', 'lever la flèche', 'baisser la flèche', ['KeyS', 'KeyW'], 'ly', 'ly', true),
      l('hoist', 'monter le crochet', 'descendre le crochet', ['ArrowUp', 'ArrowDown'], 'ry', 'ry'),
      l('tele', 'allonger la flèche', 'rentrer la flèche', ['ArrowRight', 'ArrowLeft'], 'rx', 'rx'),
      l('legs', 'sortir les stabilisateurs', 'rentrer les stabilisateurs', ['KeyF', 'KeyR'], ['RB', 'LB']),
    );
    taps.push(
      { id: 'act', label: 'accrocher ou décrocher', key: 'KeyC', pad: 'A' },
      { id: 'arm', label: 'conduire', key: 'KeyX', pad: 'R3' },
    );
  } else {
    levers.push(GO, TURN);
    const lift = (plus: string, minus: string) => l('lift', plus, minus, ['ArrowUp', 'ArrowDown'], 'ry', 'ry', true);
    if (s.kind === 'wheeler' || s.kind === 'loader')
      levers.push(
        lift('lever le godet', 'baisser le godet'),
        l('curl', 'vider', 'cabrer le godet', ['ArrowRight', 'ArrowLeft'], 'rx', 'rx'),
      );
    if (s.kind === 'dozer') {
      levers.push(
        lift('lever la lame', 'baisser la lame'),
        l('tilt', 'incliner la lame à droite', 'incliner la lame à gauche', ['ArrowRight', 'ArrowLeft'], 'rx', 'rx'),
        l('angle', 'orienter à droite', 'orienter à gauche', ['KeyE', 'KeyQ'], ['RB', 'LB']),
        l('rip', 'relever le ripper', 'enfoncer le ripper', ['KeyR', 'KeyF'], ['Y', 'A']),
      );
    }
    if (s.kind === 'grader')
      levers.push(
        lift('lever la lame', 'baisser la lame'),
        l('tilt', 'pencher à droite', 'pencher à gauche', ['ArrowRight', 'ArrowLeft'], 'rx', 'rx'),
        l('angle', 'orienter à droite', 'orienter à gauche', ['KeyE', 'KeyQ'], ['RB', 'LB']),
        l('shift', 'déporter à droite', 'déporter à gauche', ['KeyF', 'KeyR'], ['A', 'Y']),
      );
    if (s.kind === 'wheeler' || s.kind === 'loader' || s.kind === 'dozer')
      taps.push(s.kind === 'dozer' ? { ...DIG, label: 'pousser la terre (maintenir)', pad: 'X' } : DIG);
    if (s.kind === 'truck')
      levers.push(l('tip', 'lever la benne', 'baisser la benne', ['ArrowUp', 'ArrowDown'], 'ry', 'ry'));
    if (s.kind === 'tractor') {
      if (s.hitch === 'trailer')
        levers.push(l('tip', 'lever la benne', 'baisser la benne', ['ArrowUp', 'ArrowDown'], 'ry', 'ry'));
      else if (s.hitch !== 'none')
        levers.push(l('hitch', 'relever l’outil', 'baisser l’outil', ['ArrowUp', 'ArrowDown'], 'ry', 'ry'));
      if (s.hitch === 'harrow' || s.hitch === 'mower')
        taps.push({ id: 'spin', label: 'prise de force', key: 'KeyC', pad: 'A' });
      taps.push({ id: 'tool', label: 'changer d’outil', key: 'KeyN', pad: 'Y' });
    }
    if (s.kind === 'roller') taps.push({ id: 'spin', label: 'vibration', key: 'KeyC', pad: 'A' });
    if (s.kind === 'shovel')
      levers.push(
        l('left', 'chenille gauche avant', 'chenille gauche arrière', ['KeyR', 'KeyF']),
        l('right', 'chenille droite avant', 'chenille droite arrière', ['KeyT', 'KeyG']),
      );
    if (s.kind === 'shovel' || s.kind === 'loader' || s.kind === 'crane')
      taps.push({
        id: 'arm',
        label: s.kind === 'crane' ? 'travailler avec la flèche' : 'travailler avec le bras',
        key: 'KeyX',
        pad: 'R3',
      });
    if (s.kind === 'paver')
      taps.push(
        { id: 'spin', label: 'poser l’enrobé', key: 'KeyC', pad: 'A' },
        { id: 'load', label: 'remplir la trémie', key: 'KeyN', pad: 'Y' },
      );
    if (s.kind === 'marker')
      taps.push(
        { id: 'spin', label: 'peindre', key: 'KeyC', pad: 'A' },
        { id: 'tool', label: 'changer de marquage', key: 'KeyN', pad: 'Y' },
      );
    if (s.kind === 'poler') taps.push({ id: 'spin', label: 'planter un poteau', key: 'KeyC', pad: 'A' });
    if (s.kind === 'truck') taps.push({ id: 'load', label: 'charger du gravier', key: 'KeyN', pad: 'Y' });
    if (!['shovel', 'dozer', 'roller', 'paver', 'marker'].includes(s.kind))
      taps.push(
        { id: 'gearup', label: 'rapport supérieur', key: 'PageUp' },
        { id: 'geardown', label: 'rapport inférieur', key: 'PageDown' },
      );
  }
  taps.push({ id: 'park', label: 'frein de parking', key: 'KeyP', pad: 'L3' });
  if (s.over) taps.unshift({ id: 'right', label: 'redresser l’engin', key: 'KeyU', pad: 'START' });
  taps.push(
    { id: 'lights', label: 'phares et gyrophare', key: 'KeyL' },
    { id: 'horn', label: 'klaxon', key: 'KeyH' },
    { id: 'engine', label: 'couper ou lancer le moteur', key: 'KeyI' },
  );
  return { levers, taps };
}
/** Driving pedals of a gamepad: the triggers, on machines whose sticks do not walk. */
export const pedals = (s: Seat) => !s.arming;

/** Letters as they are printed on the keyboard: physical places first, French ones by default. */
const FRENCH: Record<string, string> = { KeyW: 'Z', KeyA: 'Q', KeyQ: 'A', KeyZ: 'W', KeyM: ',' };
const OTHER: Record<string, string> = {
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  Space: 'Espace',
  PageUp: 'Page ↑',
  PageDown: 'Page ↓',
};
export const cap = (code: string, azerty = true) =>
  OTHER[code] ?? (azerty ? FRENCH[code] : undefined) ?? code.replace(/^(Key|Digit)/, '');
const PADS: Record<string, string> = {
  lx: 'stick gauche ↔',
  ly: 'stick gauche ↕',
  rx: 'stick droit ↔',
  ry: 'stick droit ↕',
  L3: 'clic stick gauche',
  R3: 'clic stick droit',
  START: 'Start',
};
export const button = (p: Lever['pad'] | PadButton): string =>
  !p ? '' : typeof p === 'string' ? (PADS[p] ?? p) : p.map((b) => PADS[b] ?? b).join(' / ');
/** Lines of the help panel. */
export function help(s: Seat, pad: boolean): [string, string][] {
  const { levers, taps } = layout(s),
    out: [string, string][] = levers.map((v) => {
      const key = v === GO && pad ? 'RT / LT' : pad && v.pad ? button(v.pad) : v.keys.map((k) => cap(k)).join(' ');
      return [key, `${v.plus}, ${v.minus}`];
    });
  for (const t of taps) if (!pad || t.pad) out.push([pad ? button(t.pad!) : cap(t.key), t.label]);
  out.push(pad ? ['B', 'frein'] : ['Espace', 'frein'], [pad ? 'Back' : 'V', 'changer de vue']);
  if (!pad) out.push(['Maj', 'gestes fins']);
  return out;
}
/** Orders given by whatever the player touches: held keys, gamepad, thumbs on the screen. Each lever takes the strongest. */
export function orders(
  s: Seat,
  held: (code: string) => boolean,
  pad: { axis(k: PadAxis): number; held(k: PadButton): boolean } | null,
  thumb: (k: 'lx' | 'ly' | 'rx' | 'ry') => number,
  touch: (order: string) => number,
): Record<string, number> {
  const out: Record<string, number> = {},
    strong = (a: number, b: number) => (Math.abs(b) > Math.abs(a) ? b : a);
  for (const v of layout(s).levers) {
    let k = +held(v.keys[0]) - +held(v.keys[1]);
    const sign = v.flip ? -1 : 1;
    if (pad) {
      if (v === GO) k = strong(k, pad.axis('rt') - pad.axis('lt'));
      else if (typeof v.pad === 'string') k = strong(k, pad.axis(v.pad) * sign);
      else if (v.pad) {
        const of = (b: PadButton) => (b === 'LT' ? pad.axis('lt') : b === 'RT' ? pad.axis('rt') : +pad.held(b));
        k = strong(k, of(v.pad[0]) - of(v.pad[1]));
      }
    }
    // Under a thumb, up is always the first way: the words around the stick say which.
    if (v.touch) k = strong(k, thumb(v.touch));
    k = strong(k, touch(v.q));
    out[v.q] = k;
  }
  // On loaders the key says what is seen: → empties, ← curls back. The bucket reckons the other way round.
  if (out.curl) out.curl = -out.curl;
  if (held('Space') || (!s.arming && pad?.held('B'))) out.brake = 1;
  return out;
}
/** Long orders in two words: the key has little room, and the whole order is in its title. */
export const brief = (t: string) =>
  t
    .replace(/^(lever|relever|monter|remonter) (la|le) /, '↑ ')
    .replace(/^(baisser|enfoncer|descendre) (la|le) /, '↓ ')
    .replace(
      /^(incliner|pencher|orienter|pivoter|déporter|tourner)( la lame| l’outil)? à (droite|gauche)$/,
      (_, v, _o, s) => `${v} ${s === 'droite' ? '→' : '←'}`,
    )
    .replace(/^(allonger|rentrer|raccourcir) la flèche$/, '$1')
    .replace('freiner, reculer', 'freiner')
    .replace(' le balancier', '')
    .replace('les stabilisateurs', 'pieds')
    .replace('chenille gauche', 'chen. g.')
    .replace('chenille droite', 'chen. d.');
