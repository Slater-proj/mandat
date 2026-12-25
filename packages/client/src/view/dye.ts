/**
 * How the clothes of the scanned people are dyed. The same few lines paint the crowd of the map (crowd.ts) and whoever
 * stands next to the player (cast.ts); tint.ts works out the average of each part for the simple figures (figures.ts).
 * Change one, change the other.
 */

/**
 * `dyed`: k is the photographed colour, `rest` the place on the body at rest in centimetres of somebody of 180, `top` and
 * `low` the clothes, `look` the grey of the hair, the cut (and eight times the hat), the light of the skin, `worn` what is
 * worn against the cold: see `against` in dress.ts.
 */
export const DYE = `
vec3 dyeing(float h) { return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }
// Colours caps and wool are really sold in: dull ones, and most of them dark.
vec3 wool(float h) { vec3 c = dyeing(h); return mix(vec3(dot(c, vec3(0.3, 0.55, 0.15))), c, 0.42) * mix(0.16, 0.6, fract(h * 7.3) * fract(h * 7.3)); }
vec3 dyed(vec3 k, vec3 rest, vec3 tone, vec3 below, vec3 look, float worn) {
  // Skin is orange and rather light: whatever is not wears the colour of its owner.
  float top = max(k.r, max(k.g, k.b)), warm = (k.r - k.b) / max(top, 0.02), skin = smoothstep(0.32, 0.5, warm) * step(k.b, k.g + 0.01) * smoothstep(0.05, 0.14, top);
  // The body at rest holds its arms at 45 degrees: distance along them, down to the wrists.
  float side = abs(rest.x), along = side * 0.72 + (150.0 - rest.y) * 0.69, fold = 0.75 + 0.5 * top, cut = mod(floor(look.y + 0.5), 8.0), hat = floor((look.y + 0.5) / 8.0);
  bool arm = side > 17.0 && rest.y > 90.0, hand = arm && along > 63.0, low = rest.y < 92.0 && !arm, neck = rest.y > 150.0, front = rest.z > 1.0;
  vec3 cloth = (low ? below : tone) * 3.1, c;
  // Woven in the cloth; where a pixel holds several stripes, only their average is left.
  float fine = fwidth(rest.y) + fwidth(rest.x) + fwidth(rest.z), weave = smoothstep(5.0, 1.5, fine);
  if (!low && !neck && cut == 1.0) cloth *= mix(0.71, mix(1.0, 0.42, step(0.5, fract((arm ? along : rest.y) / 6.5))), weave);
  if (!low && !neck && cut == 2.0) cloth *= mix(0.84, mix(1.0, 0.6, (step(0.6, fract(rest.y / 7.0)) + step(0.6, fract((rest.x + rest.z) / 7.0))) * 0.5), weave);
  // Hair: turns grey, then white.
  if (rest.y > 156.0) cloth = mix(vec3(1.35), vec3(0.62) * (0.5 + top) / max(k, vec3(0.03)), look.x);
  // Everyday clothes are bleached before they are dyed: a blue coat dyed red would stay blue. Uniforms are not.
  vec3 raw = cut > 6.5 || rest.y > 156.0 ? k : mix(k, vec3(max(top, 0.1) * 0.86), 0.86);
  c = mix(raw * cloth, k * 1.35 * look.z, skin);
  float gear = floor(worn + 0.001), hue = fract(worn + 0.001);
  // Work clothes cover what is below them.
  if (cut == 5.0 && (low || (!arm && !neck && rest.y < 138.0 && side < 13.0))) c = below * 1.5 * fold;
  if (cut == 4.0 && front && !arm && side < 14.0 && rest.y > 56.0 && rest.y < 132.0) c = mix(vec3(0.75), dyeing(look.z * 37.0) * 0.35, step(0.5, fract(look.z * 91.0))) * fold;
  if (cut == 6.0 && !front && rest.y > 148.0) c = tone * fold;
  if (hat > 0.5 && gear < 1.5 && rest.y > (hat > 1.5 ? 171.0 : 172.5) - smoothstep(2.0, -6.0, rest.z) * 5.0) c = (hat > 1.5 ? vec3(0.68, 0.52, 0.27) : cut == 5.0 ? below * 1.2 : wool(fract(look.z * 53.0))) * fold;
  if (gear > 0.5) {
    vec3 coat = mix(vec3(0.16), dyeing(hue) * 0.75, gear > 2.5 ? 0.85 : 0.3) * fold;
    if (gear > 2.5) { if (!neck) c = low ? mix(vec3(0.05, 0.06, 0.08), dyeing(hue + 0.45) * 0.3, step(0.5, fract(hue * 7.0))) * fold : hand ? vec3(0.03) : coat; }
    else if (!neck && !hand) c = mix(c, low ? vec3(0.07, 0.08, 0.1) : coat, skin);
    // A hat pulled down to the eyebrows, lower at the back.
    if (gear > 1.5 && rest.y > 172.0 - smoothstep(2.0, -6.0, rest.z) * 9.0) c = wool(fract(hue * 3.7)) * 1.2;
  }
  return c;
}`;
