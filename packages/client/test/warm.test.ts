import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { holding, state, Warmup } from '../src/view/warm.ts';

describe('preparing materials', () => {
  it('goes on drawing with the program it had until the new one is ready', () => {
    const shared = new Map(),
      kept: Record<string, unknown> = {
        currentProgram: 'old',
        toneMapping: 0,
        programs: shared,
        uniforms: 'a',
        uniformsList: [1],
      },
      never: Record<string, unknown> = {},
      sky = {} as T.Material,
      fresh = {} as T.Material,
      r = { properties: { get: (m: unknown) => (m === sky ? kept : never) } } as unknown as T.WebGLRenderer,
      back = holding(r, [sky, fresh]);
    Object.assign(kept, { currentProgram: 'new', toneMapping: 7, uniforms: 'b', uniformsList: [2] });
    never.currentProgram = 'first';
    back();
    expect(kept).toMatchObject({ currentProgram: 'old', toneMapping: 0, uniforms: 'b', uniformsList: null });
    expect(kept.programs).toBe(shared);
    // Nothing to go back to: it stays out of the picture until it is ready.
    expect(never.currentProgram).toBe('first');
  });
  it('never hides again a two-sided glass that three.js marks as changed in every picture', () => {
    const glass = new T.MeshLambertMaterial({ transparent: true, side: T.DoubleSide }),
      mesh = new T.Mesh(new T.BufferGeometry(), glass),
      scene = new T.Scene().add(mesh),
      programs = new Map([['a', { isReady: () => true }]]),
      r = {
        getContext: () => ({ getExtension: () => ({}) }),
        properties: { get: () => ({ programs }) },
        getRenderTarget: () => null,
        setRenderTarget() {},
        compile() {
          glass.needsUpdate = true;
        },
      } as unknown as T.WebGLRenderer,
      warm = new Warmup(r),
      cam = new T.Camera(),
      seen: boolean[] = [];
    for (let i = 0; i < 8; i++) {
      warm.step(scene, cam, null, i * 16);
      seen.push(mesh.layers.mask !== 0);
      // What drawing it does.
      glass.needsUpdate = true;
    }
    expect(seen.slice(1)).toEqual(Array(7).fill(true));
    // A plain material that changes is another matter: it is prepared again.
    const wall = new T.MeshLambertMaterial(),
      was = state(wall);
    wall.needsUpdate = true;
    expect(state(wall)).not.toBe(was);
  });
  it('leaves alone a material that needed nothing', () => {
    const list = [1],
      kept: Record<string, unknown> = { currentProgram: 'same', uniformsList: list },
      r = { properties: { get: () => kept } } as unknown as T.WebGLRenderer;
    holding(r, [{} as T.Material])();
    expect(kept.uniformsList).toBe(list);
  });
});
