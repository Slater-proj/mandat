/** Outcome of a command, in words the player reads. */
export interface Result {
  ok: boolean;
  msg: string;
  cost: number;
}
export const ok = (msg = '', cost = 0): Result => ({ ok: true, msg, cost });
export const no = (msg: string): Result => ({ ok: false, msg, cost: 0 });
