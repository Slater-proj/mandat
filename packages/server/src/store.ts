/** Compressed saves, written atomically, with daily rotation. */
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { gunzip, gzip } from 'node:zlib';
import { CONFIG } from './config.ts';
import { deserialize, serialize, type World } from './sim/world.ts';

const zip = promisify(gzip),
  unzip = promisify(gunzip);
const dir = () => path.join(CONFIG.data, 'backups'),
  main = () => path.join(CONFIG.data, 'world.json.gz');
let chain: Promise<unknown> = Promise.resolve();

async function write(file: string, buf: Buffer) {
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(tmp, buf);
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
/** The world as a file to keep elsewhere. */
export const pack = async (w: World) => zip(serialize(w), { level: 6 });
/** Reads a world sent by an administrator, and files it with the backups. Nothing is replaced here. */
export async function accept(buf: Buffer): Promise<{ world: World; name: string }> {
  // A small file must not unfold into all the memory of the machine.
  const json = await unzip(buf, { maxOutputLength: 5e8 }).catch(() => {
    throw new Error('ce fichier n’est pas une sauvegarde de MANDAT');
  });
  let world: World;
  try {
    world = deserialize(json.toString());
  } catch (e) {
    throw new Error(/version/i.test((e as Error).message) ? (e as Error).message : 'sauvegarde abîmée ou incomplète');
  }
  const name = `import-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.json.gz`;
  await fs.mkdir(dir(), { recursive: true });
  await write(path.join(dir(), name), buf);
  return { world, name };
}
export async function backup(w: World): Promise<string> {
  await save(w);
  const f = `manuel-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.json.gz`;
  await fs.copyFile(main(), path.join(dir(), f));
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
