/**
 * Is this computer up to the hands-on mode? The name of the graphics card says half of it, a quick exercise says the
 * rest. The map runs on anything; seen from the ground, the town needs a real graphics card to be beautiful.
 */
/** 0: no graphics card at work. 1: light picture. 2: full scenery. 3: everything. */
export type Level = 0 | 1 | 2 | 3;
export const LEVELS = ['Minimale', 'Légère', 'Belle', 'Maximale'] as const;
export interface Power {
  level: Level;
  name: string;
  /** Milliseconds spent on the exercise. */
  ms: number;
}
/** Drawing done by the processor, whatever the browser calls it. */
const NONE = /swiftshader|llvmpipe|softpipe|software|basic render|warp/i,
  WEAK =
    /intel.*(hd|uhd) graphics|gma|mali-[4t]|adreno.*\b[3-5]\d\d\b|powervr sgx|geforce (gt )?[2-7]\d\dm?\b|radeon hd/i;
/** Cards that run everything. At rest they answer slowly: their name weighs more than the exercise. */
const STRONG =
  /\b(rtx|quadro rtx|titan)\b|gtx (1[06]\d\d|9[78]0)|radeon.* rx (5[67]|6|7|8|9)\d\d\d?|radeon (vii|pro w)|\barc\b.* [ab]\d\d\d|apple m\d/i;
export function grade(name: string, ms: number, mobile: boolean): Level {
  if (NONE.test(name) || ms > 260) return 0;
  if (STRONG.test(name) && !mobile) return 3;
  const l = ms > 70 ? 1 : ms > 22 ? 2 : 3;
  return Math.min(l, WEAK.test(name) ? 1 : 3, mobile ? 2 : 3) as Level;
}
const KEY = 'mandat.street';
/** What this card turned out to hold in the street, the last times: the next walk starts there, without trying higher. */
export function recall(card: string): Level {
  try {
    const q = JSON.parse(localStorage.getItem(KEY) ?? '{}') as { card?: string; level?: number };
    if (q.card === card && q.level !== undefined && q.level >= 1 && q.level <= 3) return q.level as Level;
  } catch {
    // A note nobody can read is no note.
  }
  return 3;
}
export function learn(card: string, level: Level) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ card, level }));
  } catch {
    // No room, or not allowed: the next walk finds out again.
  }
}
let known: Power | null = null;
/** Measured once: the picture of a busy fragment shader, then one pixel read back so that the card has to finish. */
export function measure(mobile: boolean): Power {
  if (known) return known;
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('webgl2', { powerPreference: 'high-performance' });
  if (!g) return (known = { level: 0, name: 'aucune carte trouvée', ms: 999 });
  const tell = g.getExtension('WEBGL_debug_renderer_info'),
    name = String(g.getParameter(tell ? tell.UNMASKED_RENDERER_WEBGL : g.RENDERER)),
    done = (ms: number) => {
      g.getExtension('WEBGL_lose_context')?.loseContext();
      return (known = { level: grade(name, ms, mobile), name: tidy(name), ms });
    };
  if (NONE.test(name)) {
    done(999);
    return (known = { level: 0, name: 'le processeur dessine tout', ms: 999 });
  }
  const p = g.createProgram(),
    add = (k: number, s: string) => {
      const o = g.createShader(k)!;
      g.shaderSource(o, s);
      g.compileShader(o);
      g.attachShader(p, o);
    };
  add(
    g.VERTEX_SHADER,
    '#version 300 es\nvoid main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0, 0.0, 1.0); }',
  );
  add(
    g.FRAGMENT_SHADER,
    '#version 300 es\nprecision highp float; uniform float t; out vec4 o; void main() { vec2 p = gl_FragCoord.xy * 0.01 + t; float s = 0.0; for (int i = 0; i < 220; i++) { p = vec2(sin(p.y * 1.3 + s), cos(p.x * 1.7 - s)); s += p.x * p.y * 0.1; } o = vec4(s); }',
  );
  g.linkProgram(p);
  g.useProgram(p);
  const px = new Uint8Array(4),
    run = (t: number) => {
      g.uniform1f(g.getUniformLocation(p, 't'), t);
      g.drawArrays(g.TRIANGLES, 0, 3);
      g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px);
    };
  // The first passes also pay for the compilation and for a card that is asleep.
  for (let i = 0; i < 3; i++) run(i);
  const from = performance.now();
  for (let i = 0; i < 6; i++) run(i + 9);
  return done(performance.now() - from);
}
/** « ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0…) » → « NVIDIA GeForce RTX 3060 ». */
export const tidy = (s: string) =>
  (/ANGLE \([^,]+, ([^,]+)/.exec(s)?.[1] ?? s).replace(/\s*(Direct3D|OpenGL|vs_|\(0x|Vulkan).*$/i, '').trim();
