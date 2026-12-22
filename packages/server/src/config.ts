import path from 'node:path';
const num = (k: string, d: number) => { const v = Number(process.env[k]); return Number.isFinite(v) && process.env[k] !== undefined && process.env[k] !== '' ? v : d; };
export const CONFIG = {
  port: num('PORT', 8080), host: process.env.HOST ?? '0.0.0.0',
  data: path.resolve(process.env.DATA_DIR ?? 'data'), web: process.env.WEB_DIR ?? '',
  seed: process.env.SEED ? num('SEED', 1) : 0,
  /** Durée réelle d'un jour de jeu quand quelqu'un est connecté (vitesse x1), puis quand le serveur est seul. */
  daySeconds: Math.max(5, num('DAY_SECONDS', 90)), idleDaySeconds: Math.max(5, num('IDLE_DAY_SECONDS', 7200)),
  autosaveMin: Math.max(1, num('AUTOSAVE_MINUTES', 5)), backups: Math.max(1, num('BACKUPS', 14)),
  /** Rattrapage du temps écoulé pendant un arrêt du serveur, en jours de jeu au maximum. */
  catchupDays: num('CATCHUP_MAX_DAYS', 480),
  /** Modèle de langage local facultatif (Ollama), pour les conversations. Vide = réponses intégrées. */
  llmUrl: process.env.LLM_URL ?? '', llmModel: process.env.LLM_MODEL || 'qwen2.5:1.5b', llmTimeout: Math.max(2, num('LLM_TIMEOUT_SECONDS', 20)),
  registration: (process.env.REGISTRATION ?? 'open') !== 'closed',
};
export const adminPath = () => (process.platform === 'win32' ? '\\\\.\\pipe\\mandat-admin' : path.join(CONFIG.data, 'admin.sock'));
