import path from 'node:path';
import { SIZES } from '@mandat/shared';

const num = (k: string, d: number) => {
  const v = Number(process.env[k]);
  return Number.isFinite(v) && process.env[k] !== undefined && process.env[k] !== '' ? v : d;
};
export const CONFIG = {
  port: num('PORT', 8080),
  host: process.env.HOST ?? '0.0.0.0',
  data: path.resolve(process.env.DATA_DIR ?? 'data'),
  web: process.env.WEB_DIR ?? '',
  seed: process.env.SEED ? num('SEED', 1) : 0,
  /** Citizens this machine can carry, whatever the world option says. */
  maxAgents: Math.max(0, num('MAX_AGENTS', 60000)),
  /**
   * Real seconds in a day of the town when someone is connected (speed ×1), then when the server is alone. 0: as chosen in
   * the settings of the game.
   */
  daySeconds: Math.max(0, num('FIXED_DAY', 0)),
  idleDaySeconds: Math.max(0, num('FIXED_IDLE_DAY', 0)),
  autosaveMin: Math.max(1, num('AUTOSAVE_MINUTES', 5)),
  backups: Math.max(1, num('BACKUPS', 14)),
  /** Catch-up for time spent offline, in game days at most. */
  catchupDays: num('CATCHUP_MAX_DAYS', 480),
  /** And in real minutes: players wait at the door meanwhile. What is left of that time is simply not lived. */
  catchupMin: Math.max(0.1, num('CATCHUP_MAX_MINUTES', 3)),
  /** Optional local language model (Ollama) for conversations. Empty = built-in replies. */
  llmUrl: process.env.LLM_URL ?? '',
  llmModel: process.env.LLM_MODEL || 'qwen2.5:1.5b',
  llmTimeout: Math.max(2, num('LLM_TIMEOUT_SECONDS', 20)),
  /** Optional council of mayors: any server speaking the "chat completions" format (see advisor.ts). Empty = built-in. */
  aiUrl: (process.env.AI_URL ?? '').trim(),
  aiKey: (process.env.AI_KEY ?? '').trim(),
  aiModel: (process.env.AI_MODEL ?? '').trim(),
  aiTimeout: Math.max(5, num('AI_TIMEOUT_SECONDS', 120)),
  aiDaily: Math.max(0, num('AI_CALLS_PER_DAY', 100)),
  /** Side of the first map: 120, 160, 208, 256 or 384. Later games choose theirs in the menu. */
  side: SIZES.some((s) => s.side === num('MAP_SIZE', 160)) ? num('MAP_SIZE', 160) : 160,
  /** Players connected at the same time. Administrators always get in. */
  maxPlayers: Math.max(1, num('MAX_PLAYERS', 40)),
  /** Reverse proxies in front of the server, to know the real address of visitors. 0: none. */
  proxies: Math.max(0, num('TRUST_PROXY', 0)),
  registration: (process.env.REGISTRATION ?? 'open') !== 'closed',
};
export const adminPath = () =>
  process.platform === 'win32' ? `\\\\.\\pipe\\mandat-admin-${CONFIG.port}` : path.join(CONFIG.data, 'admin.sock');
