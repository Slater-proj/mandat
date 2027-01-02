/** Rain, snow, splashes and the mood of the sky over the map. */

import { cx, cy, idx, MAP } from '@mandat/shared';
import { now, S } from '../state.ts';
import { uni } from './look.ts';
import { hash } from './surface.ts';
import type { View } from './view.ts';
import { FALL, SEA, VEIL } from './yardstick.ts';

/** Rain, snow, hail or leaves in the wind: one cloud of points, carried by the same wind as smoke. */
export function fall(view: View, W: string, live: boolean, sec: number) {
  view.rain.update(
    live ? FALL[S.weather.temp <= 0 && /rain|storm|drizzle/.test(W) ? 'snow' : W] : undefined,
    sec,
    S.weather.wind,
    S.weather.dir,
    view.zoom,
    view.target,
    view.r.getPixelRatio(),
    1 - uni.night.value * 0.6,
  );
  // Rainbow: the sun comes back right after the rain.
  if (W !== view.sky) {
    if (/rain|storm|drizzle|hail/.test(view.sky) && (W === 'clear' || W === 'cloudy')) {
      view.bowUntil = sec + 110;
      // Opposite the sun, over the country beyond the town one is looking at.
      const a = Math.atan2(
        -view.sun.position.x + view.sun.target.position.x,
        -view.sun.position.z + view.sun.target.position.z,
      );
      view.bow.position.set(view.target.x + Math.sin(a) * 15, SEA - 0.5, view.target.z + Math.cos(a) * 15);
      view.bow.rotation.y = a;
      view.bow.scale.setScalar(17);
    }
    view.sky = W;
  }
  const left = view.bowUntil - sec,
    glow = Math.min(1, left / 25, (110 - left) / 12) * (1 - uni.night.value);
  view.bow.visible = left > 0 && glow > 0.02;
  if (view.bow.visible) {
    view.bow.material.uniforms.uGlow.value = glow;
  }
  // Veil over the picture: fog, smog, dust of a heatwave, blue of a deep frost.
  const smog = S.cities[S.viewCity]?.smog,
    dim = S.saga.dim,
    v =
      live && dim > 8 ? ['92,80,70', 0.1 + dim * 0.0032] : live ? (smog ? ['196,164,104', 0.24] : VEIL[W]) : undefined,
    key = v ? `${v[0]},${v[1]}` : '';
  if (key !== view.veiled) {
    view.veiled = key;
    view.veil.style.opacity = v ? '1' : '0';
    if (v)
      view.veil.style.background = `linear-gradient(rgba(${v[0]},${v[1]}), rgba(${v[0]},${(v[1] as number) * 0.55}) 60%, rgba(${v[0]},${v[1]}))`;
  }
}
/**
 * Rings where drops hit, around the point one looks at: a hand wide on the film of water of a street, wider on a pond,
 * and none at all on a lawn, which drinks them.
 */
export function splash(view: View, W: string, live: boolean, sec: number) {
  const many = { drizzle: 260, rain: 700, storm: 1100, hail: 500 }[W] ?? 0,
    R = view.zoom * 0.95,
    wet = live && many > 0 && S.weather.temp > 0 && view.zoom < 9 && !view.lean && !view.wasUnder;
  view.drops.count = wet ? many : 0;
  if (!wet) return;
  for (let i = 0; i < many; i++) {
    // Each ring lives a third of a second, then the next one appears somewhere else.
    const u = sec * 2.9 + hash(i * 3.7),
      k = Math.floor(u),
      f = u - k,
      x = Math.floor(view.target.x) + (hash(i + k * 1.37) * 2 - 1) * R,
      z = Math.floor(view.target.z) + (hash(i * 1.9 + k * 2.11 + 9) * 2 - 1) * R,
      inside = x >= 1 && z >= 1 && x <= MAP - 2 && z <= MAP - 2,
      y = inside ? view.yRoad(x, z) : 0,
      pond = y < SEA,
      s = pond ? 0.004 + f * 0.024 : 0.002 + f * 0.0085;
    if (!inside || !(pond || S.road[idx(Math.floor(x), Math.floor(z))])) {
      view.drops.setMatrixAt(i, view.m4.makeScale(0, 0, 0));
      continue;
    }
    view.m4.makeScale(s, 1, s).setPosition(x, Math.max(SEA, y) + 0.014, z);
    view.drops.setMatrixAt(i, view.m4);
    view.drops.setColorAt(i, view.c.setScalar((1 - f) * (1 - uni.night.value * 0.6)));
  }
  view.drops.instanceMatrix.needsUpdate = true;
  if (view.drops.instanceColor) view.drops.instanceColor.needsUpdate = true;
}
/** Slow traces of the weather: fog in the valleys, soaked ground, ice on the water. */
export function climate(view: View, sec: number) {
  const dt = Math.min(0.5, Math.max(0, sec - view.airAt)),
    W = S.weather,
    to = (u: { value: number }, aim: number, pace: number) => {
      u.value += (aim - u.value) * (1 - Math.exp(-dt * pace));
    },
    rain = W.temp > 0 ? ({ storm: 1, rain: 0.8, hail: 0.6, drizzle: 0.45 }[W.kind as string] ?? 0) : 0;
  view.airAt = sec;
  to(uni.wet, rain, rain > uni.wet.value ? 0.25 : 0.05);
  to(uni.ice, S.wild.ice / 100, 0.5);
  // Mist also rises from the water on calm, cold mornings.
  const h = (now() / 6) % 24;
  view.mist.update(
    W.kind === 'fog' ? 1 : W.kind === 'clear' && W.wind < 0.3 && W.temp < 12 && h > 4.5 && h < 8.5 ? 0.35 : 0,
    dt,
  );
}
export function placeTip(view: View) {
  const t = view.tipAt,
    e = view.tip;
  if (!t || !e || e.hidden) return;
  const x = cx(t.at) + t.n / 2,
    z = cy(t.at) + t.n / 2;
  view.v.set(x, view.yAt(x, z) + 0.6 + t.n * 0.28, z).project(view.cam);
  e.style.transform = `translate(${Math.round(((view.v.x + 1) / 2) * innerWidth)}px, ${Math.round(((1 - view.v.y) / 2) * innerHeight)}px) translate(-50%, -100%)`;
}
