import { type BType, BUILDINGS, type BuildingDTO, FACTORIES, HALL_YARDS, HALLS, packHall, SHOPS } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { BICO } from '../src/ui/icons.ts';
import { construct, dress, LOOK, Raw, scaffold } from '../src/view/build.ts';
import { gear, model, variants } from '../src/view/models.ts';
import { patina } from '../src/view/patina.ts';
import { cut, hoist, step, steps, top, works } from '../src/view/rise.ts';
import { DRAWN } from '../src/view/shops.ts';
import { vacant } from '../src/view/vacant.ts';

/** Geometry is only numbers: what can be checked without a screen. `x`: reach above the ground, where neighbours live. */
const bounds = (p: ArrayLike<number>) => {
  const b = { x: 0, foot: 0, y: 0, low: 0, n: p.length };
  for (let i = 0; i < p.length; i += 3) {
    if (!Number.isFinite(p[i] + p[i + 1] + p[i + 2])) throw new Error('Sommet invalide');
    const out = Math.max(Math.abs(p[i]), Math.abs(p[i + 2]));
    if (p[i + 1] > -0.05) b.x = Math.max(b.x, out);
    else b.foot = Math.max(b.foot, out);
    b.y = Math.max(b.y, p[i + 1]);
    b.low = Math.min(b.low, p[i + 1]);
  }
  return b;
};
const around = { left: false, right: false, corner: 0, green: 1 };
const zoned = (type: BType, lv: number, s: number, g: number): BuildingDTO =>
  ({
    id: g,
    type,
    lv,
    s,
    g,
    x: 0,
    y: 0,
    f: [2, 5, 14][lv - 1],
    e: 2030,
    q: 2,
    hp: 100,
    st: 0,
    on: 1,
    w: 0,
    age: 0,
    v: 0,
    ext: g % 3,
    gen: g % 9,
    look: 0,
    till: 0,
    long: 0,
  }) as unknown as BuildingDTO;

describe('bâtiments procéduraux', () => {
  it('chaque type a son modèle, posé sur sa parcelle et sans sommet invalide', () => {
    for (const [t, d] of Object.entries(BUILDINGS)) {
      if (['res', 'com', 'ind'].includes(t)) continue;
      for (let v = 0; v < variants(t); v++) {
        const g = model(t, 1, v),
          b = bounds(g.attributes.position.array),
          c = g.attributes.color.array;
        expect(b.x, t).toBeLessThan(d.size / 2 + 0.22);
        expect(b.y, t).toBeGreaterThan(0.02);
        // Under the lawn, a bank goes down to the ground of a slope, and never without end.
        expect(b.foot, t).toBeLessThan(d.size / 2 + 0.9);
        // Unknown types are drawn in pink.
        let pink = 0;
        for (let i = 0; i < c.length; i += 3) if (c[i] > 0.99 && c[i + 1] < 0.01 && c[i + 2] > 0.99) pink++;
        expect(pink, t).toBe(0);
      }
    }
  });
  it('un bâtiment agrandi ou modernisé reste sur sa parcelle, à toutes les époques', () => {
    for (const t of ['school', 'hospital', 'police', 'coal', 'stadium'] as const)
      for (let gen = 0; gen < 24; gen += 3) {
        const b = bounds(model(t, 1, 0, BUILDINGS[t].size, 3, gen).attributes.position.array);
        expect(b.x, `${t} ${gen}`).toBeLessThan(BUILDINGS[t].size / 2 + 0.14);
      }
  });
  it('chaque mairie possible tient sur sa place', () => {
    const seen = new Set<number>();
    for (let shape = 0; shape < HALLS.length; shape++)
      for (let yard = 0; yard < HALL_YARDS.length; yard++) {
        const g = model('hall', 1, packHall({ shape, wall: shape, roof: yard, yard }) + (yard % 3) * 4096).attributes
          .position.array;
        expect(bounds(g).x).toBeLessThan(1.14);
        seen.add(g.length);
      }
    expect(seen.size).toBeGreaterThan(HALLS.length * 3);
  });
  it('les climatiseurs sont accrochés au mur, jamais dans le vide', () => {
    let hung = 0;
    for (let g = 1; g < 160; g++) {
      const k = new Raw(),
        b = zoned(g % 2 ? 'res' : 'com', 1 + (g % 3), g % LOOK.length, g * 7919);
      k.at(3, 1, 4, (g % 4) * (Math.PI / 2), g * 7919);
      construct(k, b, around);
      const n = k.p.length,
        w = k.back(0);
      dress(k, { ...b, q: 1 }, true, 0);
      if (!w || k.p.length === n) continue;
      hung++;
      for (let i = n + 1; i < k.p.length; i += 3) expect(k.p[i] - 1).toBeLessThan(w.y1);
    }
    expect(hung).toBeGreaterThan(80);
  });
  it('chaque bâtiment du menu a son icône', () => {
    for (const [t, d] of Object.entries(BUILDINGS))
      if (d.cat !== 'zone' && !['hall', 'cabin'].includes(t)) expect(BICO[t], t).toBeTruthy();
  });
  it('mille cinq cents bâtiments tirés au sort tiennent sur leur case, et ne se ressemblent pas', () => {
    const seen = new Set<string>();
    let n = 0,
      faces = 0;
    for (const type of ['res', 'com', 'ind'] as const)
      for (let lv = 1; lv <= 3; lv++)
        for (let s = 0; s < LOOK.length; s++)
          for (let i = 0; i < 28; i++) {
            const k = new Raw().at(0, 0, 0, 0, 7 + i * 7919 + lv * 131 + s * 17),
              b = zoned(type, lv, s, i);
            const tops = construct(k, b, { ...around, left: i % 3 === 0, right: i % 4 === 0 });
            dress(k, b, i % 2 === 0);
            const q = bounds(k.p);
            expect(q.x, `${type}${lv} style ${s} n°${i}`).toBeLessThan(0.66);
            expect(q.n / 9, `${type}${lv} style ${s} n°${i}`).toBeLessThan(4300);
            for (const t of tops) expect(t.every(Number.isFinite)).toBe(true);
            seen.add(`${q.n}:${q.y.toFixed(3)}`);
            faces += q.n / 9;
            n++;
          }
    expect(n).toBeGreaterThan(1500);
    // A district holds hundreds of them: the average matters more than the richest tower.
    expect(faces / n).toBeLessThan(1100);
    expect(seen.size / n).toBeGreaterThan(0.6);
  });
  it('un chantier et un terrain vague restent à leur place', () => {
    for (let i = 0; i < 60; i++) {
      const k = new Raw().at(0, 0, 0, 0, 5 + i * 97);
      vacant(k, i % 3 === 0);
      expect(bounds(k.p).x).toBeLessThan(0.56);
      const q = new Raw().at(0, 0, 0, 0, i + 1);
      const b = zoned('res', 1 + (i % 3), i % 6, i),
        s = i % steps(b);
      scaffold(q, b, around, s);
      expect(top(q, 0)).toBeLessThan(4);
      expect(bounds(q.p).x).toBeLessThan(0.64);
    }
  });
  it('les pièces mobiles existent', () => {
    for (const k of ['wheel', 'gondola', 'dome', 'pole', 'cloth', 'kite', 'tractor'])
      expect(bounds(gear(k).attributes.position.array).n, k).toBeGreaterThan(50);
  });
});

describe('toits', () => {
  it('la hauteur du toit se lit au-dessus de chaque point, quelle que soit l’orientation', () => {
    for (let q = 0; q < 4; q++) {
      const k = new Raw().at(5, 2, 7, (q * Math.PI) / 2, 3);
      k.box(0.2, 0, 0.1, 0.4, 0.5, 0.4, '#ffffff').gable(-0.25, 0, 0, 0.3, 0.4, 0.6, '#ffffff', '#ffffff');
      expect(k.deck(0, 0.25, 0.12)).toBeCloseTo(0.5);
      expect(k.deck(0, -0.25, 0)).toBeCloseTo(0.4);
      expect(k.deck(0, -0.25, 0.15)).toBeCloseTo(0.2);
      expect(k.deck(0, 0.3, -0.4)).toBe(0);
      expect(k.back(0, true)!.z).toBeCloseTo(0.3);
    }
  });
});
describe('miroir', () => {
  it('retourne un dessin de gauche à droite sans le mettre à l’envers', () => {
    const k = new Raw().at(5, 2, 7, 0.7, 3);
    k.box(0.2, 0, 0.1, 0.4, 0.5, 0.2, '#ffffff').tree(0.4, 0.4, 1);
    k.mirror(0, 0);
    expect(k.deck(0, -0.2, 0.1)).toBeCloseTo(0.5);
    expect(k.deck(0, 0.2, 0.1)).toBe(0);
    for (let i = 0; i < k.p.length; i += 9) {
      const e = [0, 1, 2].map((q) => k.p[i + 3 + q] - k.p[i + q]),
        f = [0, 1, 2].map((q) => k.p[i + 6 + q] - k.p[i + q]),
        out =
          (e[1] * f[2] - e[2] * f[1]) * k.n[i] +
          (e[2] * f[0] - e[0] * f[2]) * k.n[i + 1] +
          (e[0] * f[1] - e[1] * f[0]) * k.n[i + 2];
      // Leaves share the light of their whole crown: only plain faces are checked.
      if (k.g[i / 3] > -9) expect(out).toBeGreaterThanOrEqual(-1e-9);
    }
  });
});
describe('métiers', () => {
  it('chaque commerce et chaque atelier a l’architecture de son métier', () => {
    const [corner, street, plants] = DRAWN;
    expect([...corner].sort()).toEqual(SHOPS[0].map((t) => t.name).sort());
    expect([...street].sort()).toEqual(SHOPS[1].map((t) => t.name).sort());
    expect([...plants].sort()).toEqual(
      FACTORIES.flat()
        .map((t) => t.name)
        .sort(),
    );
  });
});
describe('marques du temps', () => {
  const draw = (type: BType, lv: number, g: number, more: object) => {
    const k = new Raw().at(0, 0, 0, 0, g),
      b = { ...zoned(type, lv, g % LOOK.length, g), ext: 0, gen: 0, ...more };
    construct(k, b, around);
    const plain = k.p.length;
    patina(k, b, 0);
    return { k, plain };
  };
  it('un bâtiment neuf ne porte aucune trace, et chaque âge en ajoute', () => {
    // Round walls are made of facets too narrow for a stain: those only lose their colour.
    let stained = 0;
    for (let g = 1; g < 60; g++) {
      const lv = 1 + (g % 3),
        type = (['res', 'com', 'ind'] as const)[g % 3],
        n = [{ age: 0 }, { age: 4 }, { age: 4, st: 2, w: 80 }].map((m) => {
          const { k, plain } = draw(type, lv, g * 7919, m);
          return k.p.length - plain;
        });
      expect(n[0]).toBe(0);
      if (n[1]) stained++;
      expect(n[2]).toBeGreaterThan(n[1]);
    }
    expect(stained).toBeGreaterThan(50);
  });
  it('elles restent collées aux murs, sans sommet invalide ni nuée de triangles', () => {
    for (let g = 1; g < 90; g++) {
      const { k, plain } = draw((['res', 'com', 'ind'] as const)[g % 3], 1 + (g % 3), g * 104729, {
        age: 4,
        st: 2,
        w: 100,
      });
      expect(bounds(k.p).x).toBeLessThan(0.75);
      expect((k.p.length - plain) / 9).toBeLessThan(2600);
      for (const l of [k.n, k.c, k.w]) expect(l.length).toBe(k.p.length);
      expect(k.g.length * 3).toBe(k.p.length);
      expect(k.c.every((v) => Number.isFinite(v) && v >= 0)).toBe(true);
    }
  });
});

describe('chantiers', () => {
  const b = { ...zoned('res', 3, 2, 41), st: 1 as const, till: 1000, long: 400 };
  it('montent étage par étage, dans l’ordre, jusqu’au toit', () => {
    let was = -1,
      seen = 0;
    for (let s = 0; s < steps(b); s++) {
      const k = new Raw().at(0, 0, 0, 0, b.g),
        h = scaffold(k, b, around, s);
      expect(h).toBeGreaterThan(was);
      // Only the scaffolding and the starter bars stand higher than the walls.
      expect(top(k, 0)).toBeLessThan(h + 0.2);
      expect(k.p.every(Number.isFinite)).toBe(true);
      for (const l of [k.n, k.c, k.w]) expect(l.length).toBe(k.p.length);
      expect(k.g.length * 3).toBe(k.p.length);
      was = h;
      seen++;
    }
    expect(seen).toBeGreaterThan(5);
  });
  it('avancent avec le temps ; une rénovation part d’un bâtiment déjà debout', () => {
    expect(step(b, 600)).toBe(0);
    expect(step(b, 800)).toBeGreaterThan(step(b, 700));
    expect(step(b, 999)).toBe(steps(b) - 1);
    expect(step({ ...b, till: 700 }, 600)).toBeGreaterThan(4);
  });
  it('coupent les murs sans déplacer leurs fenêtres', () => {
    const k = {
      p: [0, 0, 0, 1, 0, 0, 0, 2, 0],
      n: [0, 0, 1, 0, 0, 1, 0, 0, 1],
      c: Array(9).fill(1),
      g: [0, 0, 0],
      w: [0, 0, 1.5, 4, 0, 1.5, 0, 8, 1.5],
    };
    cut(k, 0, 1);
    expect(k.g.length).toBe(6);
    for (let i = 0; i < k.p.length; i += 3) {
      expect(k.p[i + 1]).toBeLessThanOrEqual(1);
      expect(k.w[i + 1]).toBeCloseTo(k.p[i + 1] * 4);
      expect(k.w[i + 2]).toBe(1.5);
    }
  });
  it('un édifice public s’élève aussi', () => {
    const [a, c] = [1, 4].map((s) => works('clinic', 1, 0, BUILDINGS.clinic.size, 0, 0, s, 6).userData.level);
    expect(c).toBeGreaterThan(a);
  });
  it('la grue ne lâche rien : sa charge passe au-dessus de la dalle et se pose dessus', () => {
    let was = hoist(0, 0.8, 1.6).hook;
    for (let t = 0; t < 24; t += 0.05) {
      const q = hoist(t, 0.8, 1.6);
      expect(Math.abs(q.hook - was)).toBeLessThan(0.05);
      expect(q.hook).toBeLessThan(1.6);
      if (q.turn > 0.2) expect(q.hook).toBeGreaterThan(0.8);
      was = q.hook;
    }
  });
});
