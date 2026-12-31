/**
 * The two lamps that come and go: the headlights of whatever the player drives, and the flash of a shot. They hang in the
 * scene for good, dark most of the time: a graphics card prepares every material again when a lamp is added or taken away,
 * and the picture used to stop for seconds each time somebody went down into the street.
 */
import * as T from 'three';

export const headlights = new T.SpotLight('#fff0d2', 0, 6, 0.55, 0.7, 1.4);
export const flash = new T.PointLight('#ffc873', 0, 2.6, 1.6);
export function hang(scene: T.Scene) {
  scene.add(headlights, headlights.target, flash);
}
