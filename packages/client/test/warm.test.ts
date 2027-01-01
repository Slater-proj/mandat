import type * as T from 'three';
import { describe, expect, it } from 'vitest';
import { holding } from '../src/view/warm.ts';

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
  it('leaves alone a material that needed nothing', () => {
    const list = [1],
      kept: Record<string, unknown> = { currentProgram: 'same', uniformsList: list },
      r = { properties: { get: () => kept } } as unknown as T.WebGLRenderer;
    holding(r, [{} as T.Material])();
    expect(kept.uniformsList).toBe(list);
  });
});
