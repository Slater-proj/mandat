import path from 'node:path';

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
  /** Real duration of a game day when someone is connected (speed x1), then when the server is alone. */
  daySeconds: Math.max(5, num('DAY_SECONDS', 90)),
  idleDaySeconds: Math.max(5, num('IDLE_DAY_SECONDS', 7200)),
  autosaveMin: Math.max(1, num('AUTOSAVE_MINUTES', 5)),
  backups: Math.max(1, num('BACKUPS', 14)),
  /** Catch-up for time spent offline, in game days at most. */
  catchupDays: num('CATCHUP_MAX_DAYS', 480),
  /** Optional local language model (Ollama) for conversations. Empty = built-in replies. */
  llmUrl: process.env.LLM_URL ?? '',
  llmModel: process.env.LLM_MODEL || 'qwen2.5:1.5b',
  llmTimeout: Math.max(2, num('LLM_TIMEOUT_SECONDS', 20)),
  /** Players connected at the same time. Administrators always get in. */
  maxPlayers: Math.max(1, num('MAX_PLAYERS', 40)),
  /** Reverse proxies in front of the server, to know the real address of visitors. 0: none. */
  proxies: Math.max(0, num('TRUST_PROXY', 0)),
  registration: (process.env.REGISTRATION ?? 'open') !== 'closed',
};
export const adminPath = () =>
  process.platform === 'win32' ? `\\\\.\\pipe\\mandat-admin-${CONFIG.port}` : path.join(CONFIG.data, 'admin.sock');
