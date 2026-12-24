/** How a season turns into the next one: the same curve for the rules and for the eye. */
export const soft = (a: number, b: number, v: number) => {
  const u = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
/** `turn`: season and how much of it has gone, 0 to 4. A season is itself for its first half, then leans to the next. */
export const lean = (turn: number) => soft(0.45, 1, turn - Math.floor(turn));
export const next = (season: number) => (season + 1) % 4;
/** A value given for each season, sliding from one to the next. */
export const along = (l: readonly number[], turn: number) => {
  const s = Math.floor(turn) % 4;
  return l[s] + (l[next(s)] - l[s]) * lean(turn);
};
