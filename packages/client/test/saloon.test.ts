// The cabin of every car stays inside its metal: nothing comes out at a rounded corner.
import * as T from 'three';
import { expect, it } from 'vitest';
import { hollow } from '../src/view/bodywork.ts';
import { type CarKind, shapeOf } from '../src/view/fleet.ts';
import { cabinOf } from '../src/view/saloon.ts';

const KINDS: CarKind[] = ['sedan', 'hatch', 'suv', 'sport', 'city', 'estate', 'mpv', 'grand', 'veteran', 'volt'];
it.each(KINDS)('l’habitacle tient dans la carrosserie : %s', (kind) => {
  const { over } = hollow(shapeOf(kind)),
    room = cabinOf(kind),
    out = new Map<string, number>(),
    p = new T.Vector3();
  let seen = 0;
  room.updateMatrixWorld(true);
  room.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const a = o.geometry.attributes.position;
    for (let i = 0; i < a.count; i++) {
      p.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld);
      seen++;
      // Under a centimetre is within the thickness of the sheet.
      const n = over(p.x, p.y, p.z);
      if (n < 0.0006) continue;
      const at = `${Math.abs(p.x).toFixed(2)} ${p.y.toFixed(2)} ${p.z.toFixed(2)}`;
      out.set(at, Math.max(out.get(at) ?? 0, n));
    }
  });
  expect(seen).toBeGreaterThan(5000);
  expect([...out].map(([at, n]) => `${at} : ${n.toFixed(4)}`)).toEqual([]);
});
