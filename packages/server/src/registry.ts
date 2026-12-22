/** Server registry: bans, muted players, whitelist, welcome message and journal of administration. Kept out of the world save. */
import fs from 'node:fs';
import path from 'node:path';
import { CONFIG } from './config.ts';

interface Ban {
  name: string;
  /** Real time in milliseconds, 0 for ever. */
  until: number;
  why: string;
}
interface Data {
  motd: string;
  bans: Ban[];
  muted: string[];
  whitelist: { on: boolean; names: string[] };
  log: string[];
}
const EMPTY: Data = { motd: '', bans: [], muted: [], whitelist: { on: false, names: [] }, log: [] };
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
/** Passwords must never end up in the journal. */
export const redact = (line: string) => line.replace(/^(\s*passwd\s+).*\s(\S+)\s*$/i, '$1(masqué)');

export class Registry {
  data: Data;
  constructor(private file = path.join(CONFIG.data, 'server.json')) {
    let saved: Partial<Data> = {};
    try {
      saved = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (e) {
      // A missing file is a new server; a damaged one is set aside instead of being overwritten.
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') fs.renameSync(file, `${file}.illisible`);
    }
    this.data = { ...structuredClone(EMPTY), ...saved };
  }
  set(part: Partial<Data>) {
    Object.assign(this.data, part);
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2));
    fs.renameSync(tmp, this.file);
  }
  /** Reason to refuse a login, or ''. */
  refuse(name: string, _ip = '', now = Date.now()): string {
    const b = this.data.bans.find((q) => same(q.name, name) && (!q.until || q.until > now));
    if (b)
      return `Vous êtes exclu de ce serveur${b.until ? ` jusqu’au ${new Date(b.until).toLocaleDateString('fr-FR')}` : ''}${b.why ? ` : ${b.why}` : ''}`;
    const l = this.data.whitelist;
    return l.on && !l.names.some((n) => same(n, name)) ? 'Ce serveur est réservé à ses invités' : '';
  }
  ban(name: string, days: number, why: string) {
    const bans = this.data.bans.filter((b) => !same(b.name, name));
    bans.push({ name, until: days > 0 ? Date.now() + days * 86400000 : 0, why });
    this.set({ bans });
  }
  unban(name: string) {
    const bans = this.data.bans.filter((b) => !same(b.name, name)),
      done = bans.length < this.data.bans.length;
    if (done) this.set({ bans });
    return done;
  }
  muted(name: string) {
    return this.data.muted.some((n) => same(n, name));
  }
  mute(name: string, on: boolean) {
    this.set({ muted: [...this.data.muted.filter((n) => !same(n, name)), ...(on ? [name] : [])] });
  }
  whitelist(what: string, name: string): string {
    const l = this.data.whitelist,
      names = l.names.filter((n) => !same(n, name));
    if (what === 'on' || what === 'off') this.set({ whitelist: { ...l, on: what === 'on' } });
    else if ((what === 'add' || what === 'remove') && name)
      this.set({ whitelist: { ...l, names: what === 'add' ? [...names, name] : names } });
    else if (what !== 'list') throw new Error('Usage : whitelist on|off|add|remove|list [joueur]');
    const now = this.data.whitelist;
    return `Liste d’invités ${now.on ? 'active' : 'inactive'} : ${now.names.join(', ') || 'vide'}`;
  }
  audit(who: string, line: string) {
    this.set({
      log: [
        ...this.data.log,
        `${new Date().toISOString().slice(0, 16).replace('T', ' ')} ${who} : ${redact(line)}`,
      ].slice(-500),
    });
  }
  journal(n: number) {
    return this.data.log.slice(-n).join('\n') || 'Journal vide';
  }
}
