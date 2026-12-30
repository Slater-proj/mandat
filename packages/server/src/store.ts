/** Compressed saves, written atomically, with daily rotation. */
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { gunzip, gzip } from 'node:zlib';
import { type GameDTO, MAP, resize } from '@mandat/shared';
import { CONFIG } from './config.ts';
import { deserialize, serialize, type World } from './sim/world.ts';

const zip = promisify(gzip),
  unzip = promisify(gunzip);
const dir = () => path.join(CONFIG.data, 'backups'),
  main = () => path.join(CONFIG.data, 'world.json.gz');
let chain: Promise<unknown> = Promise.resolve();

async function write(file: string, buf: Buffer) {
  const tmp = `${file}.${process.pid}.tmp`;
  // On the disk before it takes the place of the old one: a power cut must leave one of the two whole.
  await fs.writeFile(tmp, buf, { flush: true });
  // On Windows an antivirus may hold the old file for a moment.
  for (let k = 0; ; k++)
    try {
      return await fs.rename(tmp, file);
    } catch (e) {
      if (k >= 8 || !['EPERM', 'EACCES', 'EBUSY'].includes((e as NodeJS.ErrnoException).code ?? '')) throw e;
      await new Promise((r) => setTimeout(r, 40 * (k + 1)));
    }
}
export function save(w: World): Promise<number> {
  const json = serialize(w); // synchronous snapshot: the state is consistent even if the simulation goes on
  const p = chain.then(async () => {
    await fs.mkdir(dir(), { recursive: true });
    const buf = await zip(json, { level: 4 });
    await write(main(), buf);
    const daily = path.join(dir(), `auto-${new Date().toISOString().slice(0, 10)}.json.gz`);
    if (!(await fs.stat(daily).catch(() => null))) {
      await write(daily, buf);
      const l = (await fs.readdir(dir())).filter((f) => f.startsWith('auto-') && f.endsWith('.gz')).sort();
      for (const f of l.slice(0, Math.max(0, l.length - CONFIG.backups))) await fs.rm(path.join(dir(), f));
    }
    return buf.length;
  });
  chain = p.catch(() => {});
  return p;
}
// --- Several games ----------------------------------------------------------------------------------
/** One game runs, from world.json.gz. The others sleep in `parties`, with a small index so that nobody unpacks them. */
const games = () => path.join(CONFIG.data, 'parties'),
  sheet = () => path.join(games(), 'index.json'),
  fileOf = (id: string) => {
    if (!/^[\w-]{1,40}$/.test(id)) throw new Error('Partie inconnue');
    return path.join(games(), `${id}.json.gz`);
  };
type Card = Omit<GameDTO, 'on'>;
const index = async (): Promise<Card[]> => JSON.parse(await fs.readFile(sheet(), 'utf8').catch(() => '[]'));
const card = (w: World): Card => ({
  id: w.key,
  name: w.title || 'Partie sans nom',
  side: w.side,
  year: w.cal.year,
  pop: w.agents.size,
  saved: Date.now(),
});
const writeIndex = async (l: Card[]) => {
  await fs.mkdir(games(), { recursive: true });
  await write(sheet(), Buffer.from(JSON.stringify(l, null, 1)));
};
/** Every game of this server, the one that runs first. */
export async function listGames(w: World): Promise<GameDTO[]> {
  const l = (await index()).filter((g) => g.id !== w.key).sort((a, b) => b.saved - a.saved);
  return [{ ...card(w), on: true }, ...l.map((g) => ({ ...g, on: false }))];
}
/** Puts the game that runs to sleep. It can be opened again as it was. */
export async function shelve(w: World) {
  await save(w);
  await fs.mkdir(games(), { recursive: true });
  await fs.copyFile(main(), fileOf(w.key));
  await writeIndex([...(await index()).filter((g) => g.id !== w.key), card(w)]);
}
export async function openGame(id: string): Promise<World> {
  const raw = await fs.readFile(fileOf(id)).catch(() => null);
  if (!raw) throw new Error('Partie introuvable');
  return deserialize((await unzip(raw)).toString());
}
export async function dropGame(id: string) {
  await fs.rm(fileOf(id), { force: true });
  await writeIndex((await index()).filter((g) => g.id !== id));
}
export async function renameGame(id: string, name: string) {
  const l = await index(),
    g = l.find((q) => q.id === id);
  if (!g) throw new Error('Partie introuvable');
  g.name = name;
  await writeIndex(l);
}
/** The world as a file to keep elsewhere. */
export const pack = async (w: World) => zip(serialize(w), { level: 6 });
/** Reads a world sent by an administrator, and tells how to file it with the backups. Nothing is replaced here. */
export async function accept(buf: Buffer): Promise<{ world: World; name: string; file: () => Promise<void> }> {
  // A small file must not unfold into all the memory of the machine.
  const json = await unzip(buf, { maxOutputLength: 5e8 }).catch(() => {
    throw new Error('ce fichier n’est pas une sauvegarde de MANDAT');
  });
  const name = `import-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.json.gz`,
    side = MAP;
  let world: World;
  try {
    world = deserialize(json.toString());
  } catch (e) {
    // The world that runs keeps the size of its map.
    resize(side);
    throw new Error(/version/i.test((e as Error).message) ? (e as Error).message : 'sauvegarde abîmée ou incomplète');
  }
  return {
    world,
    name,
    file: () => fs.mkdir(dir(), { recursive: true }).then(() => write(path.join(dir(), name), buf)),
  };
}
export async function backup(w: World): Promise<string> {
  await save(w);
  const f = `manuel-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.json.gz`;
  await fs.copyFile(main(), path.join(dir(), f));
  return f;
}
/** Keeps the last good save aside before a world that has met an error is written over it. */
export async function keepAside(): Promise<string | null> {
  const f = `avant-panne-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.json.gz`;
  await chain;
  if (!(await fs.stat(main()).catch(() => null))) return null;
  await fs.mkdir(dir(), { recursive: true });
  await fs.copyFile(main(), path.join(dir(), f));
  const l = (await listBackups()).filter((q) => q.startsWith('avant-panne-'));
  for (const q of l.slice(0, Math.max(0, l.length - 5))) await fs.rm(path.join(dir(), q));
  return f;
}
export const listBackups = async () =>
  (await fs.readdir(dir()).catch(() => [] as string[])).filter((f) => f.endsWith('.gz')).sort();
/**
 * World to start from: the current save or, if it cannot be read (disk full, power cut), the most recent backup.
 * The damaged file is set aside, never overwritten.
 */
export async function open(log: (s: string) => void): Promise<{ world: World; savedAt: number } | null> {
  try {
    return await load();
  } catch (e) {
    const aside = `${main()}.illisible-${Date.now()}`;
    log(`Sauvegarde illisible (${(e as Error).message}), mise de côté : ${path.basename(aside)}`);
    await fs.rename(main(), aside);
  }
  const l = await Promise.all(
    (await listBackups()).map(async (f) => ({ f, t: (await fs.stat(path.join(dir(), f))).mtimeMs })),
  );
  for (const { f } of l.sort((a, b) => b.t - a.t))
    try {
      const s = await load(f);
      log(`Reprise depuis la sauvegarde ${f}`);
      return s;
    } catch {
      log(`Sauvegarde illisible également : ${f}`);
    }
  // Starting afresh in silence would look like a loss of everything: better to stop and say so.
  throw new Error('Aucune sauvegarde lisible. Les fichiers sont conservés dans le dossier de données.');
}
export async function load(name?: string): Promise<{ world: World; savedAt: number } | null> {
  if (name && !/^[\w-]+\.json\.gz$/.test(name)) throw new Error('Nom de sauvegarde invalide');
  const f = name ? path.join(dir(), name) : main(),
    st = await fs.stat(f).catch(() => null);
  if (!st) return null;
  return { world: deserialize((await unzip(await fs.readFile(f))).toString()), savedAt: st.mtimeMs };
}
