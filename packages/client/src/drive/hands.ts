/**
 * What the player's fingers ask of a soldier, a gunner or a pilot, whether they rest on a keyboard, a gamepad or the
 * glass of a phone. One list says which key does what; the help on the screen is read from the same list.
 */
export type Seat = 'foot' | 'hull' | 'air';
export type Act =
  | 'go'
  | 'back'
  | 'left'
  | 'right'
  | 'run'
  | 'jump'
  | 'leanL'
  | 'leanR'
  | 'up'
  | 'down'
  | 'brake'
  | 'crouch'
  | 'prone'
  | 'fire'
  | 'aim'
  | 'breath'
  | 'reload'
  | 'mode'
  | 'swap'
  | 'gun1'
  | 'gun2'
  | 'gun3'
  | 'bipod'
  | 'melee'
  | 'nade'
  | 'fog'
  | 'aid'
  | 'glass'
  | 'build'
  | 'radio'
  | 'view'
  | 'help';
export interface Control {
  /** What it does, in the words of the help. */
  t: string;
  act: Act[];
  /** On a French keyboard; codes are physical, so that it is the same place on any other. */
  key: string;
  pad?: string;
  /** Name of the button on a phone. */
  tap?: string;
  /** Page of the help. */
  page: 'Se déplacer' | 'Combattre' | 'S’équiper' | 'Commander';
}
export const CONTROLS: Record<Seat, Control[]> = {
  foot: [
    {
      t: 'Avancer, reculer, pas de côté',
      act: ['go', 'back', 'left', 'right'],
      key: 'Z S Q D',
      pad: 'Stick gauche',
      tap: 'Manche',
      page: 'Se déplacer',
    },
    { t: 'Sprinter (essouffle)', act: ['run'], key: 'Maj', pad: 'L3', tap: 'Manche à fond', page: 'Se déplacer' },
    { t: 'Sauter, enjamber, grimper', act: ['jump'], key: 'Espace', pad: 'A', tap: 'Sauter', page: 'Se déplacer' },
    { t: 'S’accroupir, se relever', act: ['crouch'], key: 'C', pad: 'B', tap: 'Accroupi', page: 'Se déplacer' },
    { t: 'Se coucher, se relever', act: ['prone'], key: 'X', pad: 'B maintenu', tap: 'Couché', page: 'Se déplacer' },
    {
      t: 'Se pencher à gauche, à droite',
      act: ['leanL', 'leanR'],
      key: 'A E',
      pad: 'LB RB en visant',
      tap: 'Pencher',
      page: 'Se déplacer',
    },
    { t: 'Tirer', act: ['fire'], key: 'Clic', pad: 'RT', tap: 'Feu', page: 'Combattre' },
    { t: 'Viser (maintenir)', act: ['aim'], key: 'Clic droit', pad: 'LT', tap: 'Viser', page: 'Combattre' },
    { t: 'Retenir son souffle en visant', act: ['breath'], key: 'Maj', pad: 'L3', tap: 'Souffle', page: 'Combattre' },
    { t: 'Recharger', act: ['reload'], key: 'R', pad: 'X', tap: 'Recharger', page: 'Combattre' },
    {
      t: 'Cadence : rafale, trois coups, coup par coup',
      act: ['mode'],
      key: 'B',
      pad: 'Croix bas',
      tap: 'Cadence',
      page: 'Combattre',
    },
    {
      t: 'Poser l’arme sur son bipied ou un muret',
      act: ['bipod'],
      key: 'W',
      pad: 'R3',
      tap: 'Bipied',
      page: 'Combattre',
    },
    { t: 'Coup de crosse', act: ['melee'], key: 'F', pad: 'R3 sans viser', tap: 'Crosse', page: 'Combattre' },
    {
      t: 'Grenade : maintenir pour garder, relâcher pour lancer',
      act: ['nade'],
      key: 'G ou 3',
      pad: 'RB',
      tap: 'Grenade',
      page: 'Combattre',
    },
    { t: 'Fumigène', act: ['fog'], key: '4', pad: 'Croix droite', tap: 'Fumigène', page: 'Combattre' },
    {
      t: 'Arme principale, arme de secours',
      act: ['swap', 'gun1', 'gun2'],
      key: '1 2 ou molette',
      pad: 'Y',
      tap: 'Arme',
      page: 'S’équiper',
    },
    { t: 'Poser un pansement', act: ['aid'], key: 'H ou 5', pad: 'Croix gauche', tap: 'Pansement', page: 'S’équiper' },
    { t: 'Jumelles', act: ['glass'], key: 'N ou 6', pad: 'Croix haut', tap: 'Jumelles', page: 'S’équiper' },
    {
      t: 'Dresser des sacs de sable (sapeur)',
      act: ['build'],
      key: 'T',
      pad: 'Y maintenu',
      tap: 'Pelle',
      page: 'S’équiper',
    },
    {
      t: 'Radio : ordres à l’escouade et aux renforts (maintenir)',
      act: ['radio'],
      key: 'Tab',
      pad: 'LB',
      tap: 'Radio',
      page: 'Commander',
    },
    {
      t: 'Vue à la première ou à la troisième personne',
      act: ['view'],
      key: 'V',
      pad: 'Start',
      tap: 'Vue',
      page: 'Commander',
    },
    { t: 'Commandes et équipement', act: ['help'], key: 'F1 ou K', pad: 'Back', tap: 'Aide', page: 'Commander' },
  ],
  hull: [
    { t: 'Avancer, reculer', act: ['go', 'back'], key: 'Z S', pad: 'Stick gauche', tap: 'Manche', page: 'Se déplacer' },
    {
      t: 'Tourner la caisse, sur place aussi',
      act: ['left', 'right'],
      key: 'Q D',
      pad: 'Stick gauche',
      tap: 'Manche',
      page: 'Se déplacer',
    },
    { t: 'Freiner', act: ['brake'], key: 'Espace', pad: 'A', tap: 'Frein', page: 'Se déplacer' },
    {
      t: 'Orienter la tourelle',
      act: [],
      key: 'Souris',
      pad: 'Stick droit',
      tap: 'Glisser à droite',
      page: 'Combattre',
    },
    { t: 'Tirer', act: ['fire'], key: 'Clic', pad: 'RT', tap: 'Feu', page: 'Combattre' },
    {
      t: 'Viseur du tireur : télémètre et correction de la chute',
      act: ['aim'],
      key: 'Clic droit',
      pad: 'LT',
      tap: 'Viseur',
      page: 'Combattre',
    },
    {
      t: 'Obus flèche, obus explosif, mitrailleuse',
      act: ['gun1', 'gun2', 'gun3', 'swap'],
      key: '1 2 3 ou molette',
      pad: 'Y',
      tap: 'Munition',
      page: 'Combattre',
    },
    { t: 'Pots fumigènes', act: ['fog'], key: '4', pad: 'Croix droite', tap: 'Fumigène', page: 'Combattre' },
    { t: 'Recharger la mitrailleuse', act: ['reload'], key: 'R', pad: 'X', tap: 'Recharger', page: 'Combattre' },
    {
      t: 'Radio : ordres aux unités proches (maintenir)',
      act: ['radio'],
      key: 'Tab',
      pad: 'LB',
      tap: 'Radio',
      page: 'Commander',
    },
    { t: 'Vue du tireur ou de l’extérieur', act: ['view'], key: 'V', pad: 'Start', tap: 'Vue', page: 'Commander' },
    { t: 'Commandes', act: ['help'], key: 'F1 ou K', pad: 'Back', tap: 'Aide', page: 'Commander' },
  ],
  air: [
    {
      t: 'Incliner : avancer, reculer, glisser de côté',
      act: ['go', 'back', 'left', 'right'],
      key: 'Z S Q D',
      pad: 'Stick gauche',
      tap: 'Manche',
      page: 'Se déplacer',
    },
    {
      t: 'Monter, descendre',
      act: ['up', 'down'],
      key: 'E A',
      pad: 'RB LB',
      tap: 'Monter, descendre',
      page: 'Se déplacer',
    },
    { t: 'Tourner le nez', act: [], key: 'Souris', pad: 'Stick droit', tap: 'Glisser à droite', page: 'Se déplacer' },
    { t: 'Tirer', act: ['fire'], key: 'Clic', pad: 'RT', tap: 'Feu', page: 'Combattre' },
    { t: 'Viser', act: ['aim'], key: 'Clic droit', pad: 'LT', tap: 'Viser', page: 'Combattre' },
    { t: 'Recharger', act: ['reload'], key: 'R', pad: 'X', tap: 'Recharger', page: 'Combattre' },
    {
      t: 'Radio : ordres aux unités proches (maintenir)',
      act: ['radio'],
      key: 'Tab',
      pad: 'Croix haut',
      tap: 'Radio',
      page: 'Commander',
    },
    { t: 'Vue du poste ou de l’extérieur', act: ['view'], key: 'V', pad: 'Start', tap: 'Vue', page: 'Commander' },
    { t: 'Commandes', act: ['help'], key: 'F1 ou K', pad: 'Back', tap: 'Aide', page: 'Commander' },
  ],
};
/** Physical keys, by the name of their place on an American keyboard. */
const KEYS: Record<Seat, Record<string, Act[]>> = {
  foot: {
    KeyQ: ['leanL'],
    KeyE: ['leanR'],
    Space: ['jump'],
    ShiftLeft: ['run', 'breath'],
    ShiftRight: ['run', 'breath'],
    KeyC: ['crouch'],
    ControlLeft: ['crouch'],
    KeyX: ['prone'],
    KeyB: ['mode'],
    KeyZ: ['bipod'],
    KeyF: ['melee'],
    KeyG: ['nade'],
    Digit3: ['nade'],
    KeyH: ['aid'],
    Digit5: ['aid'],
    KeyN: ['glass'],
    Digit6: ['glass'],
    KeyT: ['build'],
  },
  hull: { Space: ['brake'], Digit3: ['gun3'] },
  air: { KeyE: ['up'], PageUp: ['up'], Space: ['up'], KeyQ: ['down'], PageDown: ['down'] },
};
const COMMON: Record<string, Act[]> = {
  KeyW: ['go'],
  ArrowUp: ['go'],
  KeyS: ['back'],
  ArrowDown: ['back'],
  KeyA: ['left'],
  ArrowLeft: ['left'],
  KeyD: ['right'],
  ArrowRight: ['right'],
  KeyR: ['reload'],
  Digit1: ['gun1'],
  Digit2: ['gun2'],
  Digit4: ['fog'],
  Tab: ['radio'],
  KeyV: ['view'],
  F1: ['help'],
  KeyK: ['help'],
};
/** Standard gamepad: number of each button, and what it does; `aim`: while the left trigger is held. */
const PAD: Record<Seat, [number, Act, ('aim' | 'free' | 'long' | 'tap')?][]> = {
  foot: [
    [0, 'jump'],
    [1, 'crouch', 'tap'],
    [1, 'prone', 'long'],
    [2, 'reload'],
    [3, 'swap', 'tap'],
    [3, 'build', 'long'],
    [4, 'leanL', 'aim'],
    [5, 'leanR', 'aim'],
    [4, 'radio', 'free'],
    [5, 'nade', 'free'],
    [10, 'run'],
    [10, 'breath'],
    [11, 'bipod', 'aim'],
    [11, 'melee', 'free'],
    [12, 'glass'],
    [13, 'mode'],
    [14, 'aid'],
    [15, 'fog'],
    [8, 'help'],
    [9, 'view'],
  ],
  hull: [
    [0, 'brake'],
    [2, 'reload'],
    [3, 'swap'],
    [4, 'radio'],
    [15, 'fog'],
    [8, 'help'],
    [9, 'view'],
  ],
  air: [
    [5, 'up'],
    [4, 'down'],
    [2, 'reload'],
    [12, 'radio'],
    [8, 'help'],
    [9, 'view'],
  ],
};
export interface PadState {
  axes: readonly number[];
  buttons: readonly { pressed: boolean; value: number }[];
}
/** Sticks never rest at zero, and a hair of movement deserves finer steps than a push. */
export const curve = (x: number, y: number, dead = 0.15): [number, number] => {
  const l = Math.hypot(x, y);
  if (l < dead) return [0, 0];
  const k = Math.min(1, (l - dead) / (1 - dead)),
    g = (k * 0.4 + k * k * 0.6) / l;
  return [x * g, y * g];
};
/** Seconds after which a button is held rather than pressed. */
const LONG = 0.32;
export class Hands {
  /** Held by a key, a button of the mouse or of the screen. */
  private keys = new Map<Act, number>();
  private pad = new Set<Act>();
  private pressed: Act[] = [];
  private time = new Map<number, number>();
  /** Thumb on a phone: to the right and ahead, -1 to 1. */
  private thumb: [number, number] = [0, 0];
  private left: [number, number] = [0, 0];
  /** Right stick, to turn the head: per second. */
  look: [number, number] = [0, 0];
  /** A pad is what the player uses. */
  gamepad = false;
  constructor(readonly seat: Seat) {}
  /** Whether this key means something here. */
  key(code: string, down: boolean): boolean {
    const l = KEYS[this.seat][code] ?? COMMON[code];
    if (!l) return false;
    for (const a of l) this.press(a, down);
    if (down) this.gamepad = false;
    return true;
  }
  /** From a key, a mouse or a button on the glass. Keys repeat: only the first time counts. */
  press(a: Act, down: boolean) {
    if (down) {
      if (!this.keys.has(a)) this.pressed.push(a);
      this.keys.set(a, 1);
    } else this.keys.delete(a);
  }
  /** Something done once: a tap, a notch of the wheel. */
  tap(a: Act) {
    this.pressed.push(a);
  }
  stick(x: number, y: number) {
    this.thumb = [x, y];
  }
  /** Lets go of everything: the window lost the keyboard. */
  free() {
    this.keys.clear();
    this.thumb = [0, 0];
  }
  poll(p: PadState | null, dt: number) {
    const was = this.pad;
    this.pad = new Set();
    this.left = [0, 0];
    this.look = [0, 0];
    if (!p || p.buttons.length < 12) return;
    const on = (i: number) => !!p.buttons[i]?.pressed || (p.buttons[i]?.value ?? 0) > 0.4,
      aim = on(6);
    const [x, y] = curve(p.axes[0] ?? 0, p.axes[1] ?? 0),
      [lx, ly] = curve(p.axes[2] ?? 0, p.axes[3] ?? 0);
    this.left = [x, -y];
    this.look = [lx, ly];
    if (aim) this.pad.add('aim');
    if (on(7)) this.pad.add('fire');
    for (const [i, a, when] of PAD[this.seat]) {
      const t = this.time.get(i) ?? 0;
      if (when === 'tap') {
        // Known only when the finger leaves.
        if (!on(i) && t > 0 && t < LONG) this.pressed.push(a);
      } else if (on(i) && (when === 'long' ? t >= LONG : !when || (when === 'aim') === aim)) this.pad.add(a);
    }
    for (let i = 0; i < p.buttons.length; i++) this.time.set(i, on(i) ? (this.time.get(i) ?? 0) + dt : 0);
    for (const a of this.pad) if (!was.has(a)) this.pressed.push(a);
    if (this.pad.size || x || y || lx || ly) this.gamepad = true;
  }
  held(a: Act) {
    return this.keys.has(a) || this.pad.has(a);
  }
  /** Ahead, and to the right. */
  get axes(): [number, number] {
    const k = (a: Act, b: Act) => (this.keys.has(a) ? 1 : 0) - (this.keys.has(b) ? 1 : 0),
      c = (v: number) => Math.max(-1, Math.min(1, v));
    return [c(k('go', 'back') + this.left[1] + this.thumb[1]), c(k('right', 'left') + this.left[0] + this.thumb[0])];
  }
  /** A thumb pushed to the edge of its circle wants to run. */
  get rush() {
    return this.held('run') || this.thumb[1] > 0.93;
  }
  /** What was pressed since the last call, in order. */
  take(): Act[] {
    const l = this.pressed;
    this.pressed = [];
    return l;
  }
}
