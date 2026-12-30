/**
 * Free conversations with the inhabitants, by a language model of this very computer (Ollama). The game uses the one it
 * finds; `--ia` also downloads one. Nothing leaves the machine.
 */
const FIRST = ['qwen2.5:1.5b', 'qwen2.5:3b', 'llama3.2:3b', 'gemma3:4b', 'mistral:7b'],
  /** Above this many bytes, an answer takes too long without a good graphics card. */
  HEAVY = 6e9,
  /** What makes numbers out of words does not talk. */
  MUTE = /embed|bge|minilm|rerank/i;

/** The model that talks best in the least time, among those installed. */
export function pick(models) {
  const l = models.filter((m) => !MUTE.test(m.name));
  for (const name of FIRST) if (l.some((m) => m.name === name)) return name;
  const light = l.filter((m) => (m.size ?? 0) < HEAVY).sort((a, b) => (b.size ?? 0) - (a.size ?? 0));
  return light[0]?.name ?? '';
}
/** Models installed, or null when nobody answers. */
export const installed = (url) =>
  fetch(new URL('/api/tags', url), { signal: AbortSignal.timeout(1500) })
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => (Array.isArray(j?.models) ? j.models : null))
    .catch(() => null);
/** Downloads a model; `told` hears how far it is, 0 to 100. */
export async function download(url, model, told) {
  const r = await fetch(new URL('/api/pull', url), { method: 'POST', body: JSON.stringify({ model }) });
  if (!r.ok || !r.body) throw new Error(`HTTP ${r.status}`);
  const ear = new TextDecoder();
  let rest = '',
    last = -1;
  for await (const part of r.body) {
    const lines = (rest + ear.decode(part, { stream: true })).split('\n');
    rest = lines.pop() ?? '';
    for (const line of lines.filter(Boolean)) {
      const q = JSON.parse(line);
      if (q.error) throw new Error(q.error);
      const n = q.total ? Math.floor(((q.completed ?? 0) / q.total) * 100) : -1;
      if (n > last) told((last = n));
    }
  }
}
/**
 * Gives the game its voice through `env`, unless somebody has chosen already. `want`: a model must be there at the end.
 * Returns the model used, or ''.
 */
export async function speech({ env, want, t, say = console.log, write = (s) => process.stdout.write(s) }) {
  if (env.LLM_URL) return env.LLM_MODEL || FIRST[0];
  const url = env.OLLAMA_URL || 'http://127.0.0.1:11434';
  const models = await installed(url);
  if (!models) {
    if (want)
      say(
        t(
          '\n  Ollama est introuvable. C’est lui qui fait tourner le modèle, gratuitement et sur cet ordinateur.\n  1. Installez-le depuis https://ollama.com/download\n     ou tapez : winget install Ollama.Ollama\n  2. Relancez cette commande.\n  Le jeu démarre en attendant, avec les réponses intégrées.\n',
          '\n  Ollama was not found. It runs the model, for free and on this computer.\n  1. Install it from https://ollama.com/download\n     or type: winget install Ollama.Ollama\n  2. Run this command again.\n  Meanwhile the game starts, with its built-in answers.\n',
        ),
      );
    return '';
  }
  const asked = env.LLM_MODEL,
    there = models.some((m) => m.name === asked);
  let model = there ? asked : want && asked ? '' : pick(models);
  if (!model && want) {
    model = asked || FIRST[0];
    say(t(`  Téléchargement de ${model}, une seule fois...`, `  Downloading ${model}, only once...`));
    try {
      await download(url, model, (n) => write(`\r  ${n} %  `));
      write('\n');
    } catch (e) {
      say(t(`  Échec du téléchargement : ${e.message}`, `  The download failed: ${e.message}`));
      return '';
    }
  }
  if (!model) return '';
  env.LLM_URL = url;
  env.LLM_MODEL = model;
  say(
    t(
      `  Les habitants parlent librement, avec ${model} (sur cet ordinateur, rien n’en sort). Pour s’en passer : --sans-ia`,
      `  The inhabitants talk freely, with ${model} (on this computer, nothing leaves it). To do without: --no-ai`,
    ),
  );
  return model;
}
