/** Admin console: local socket only, never exposed to the network. */

import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import {
  calendar,
  cx,
  cy,
  HIGHWAY,
  LEGEND_IDS,
  type LegendId,
  MAP,
  MODES_OF_PLAY,
  OPTION_KEYS,
  OPTIONS,
  type OptionKey,
  type PlayMode,
  SIZES,
  WEATHERS,
  type Weather,
  type WrathId,
} from '@mandat/shared';
import { adminPath, CONFIG } from './config.ts';
import type { Game } from './game.ts';
import { brawl } from './sim/crime.ts';
import { CRISES, openCrisis } from './sim/crises.ts';
import { exile } from './sim/exile.ts';
import { burns } from './sim/fire.ts';
import { crash, ignite, igniteTree, quake, storm } from './sim/hazards.ts';
import { conjure } from './sim/legends.ts';
import { impose } from './sim/nature.ts';
import { impeach, install } from './sim/politics.ts';
import { atWar, boom, declareWar, endWar } from './sim/war.ts';
import { brew } from './sim/wrath.ts';
import * as store from './store.ts';

export const HELP = `Commandes :
  status                     état du monde, des villes et des performances
  players                    liste des joueurs et connexions
  save                       sauvegarde immédiate
  backup | backups           crée / liste les sauvegardes nommées
  restore <fichier>          recharge une sauvegarde (l'état actuel est d'abord sauvegardé)
  skip <jours>               avance rapide (24 jours = 1 an)
  speed <0|1|2|4|8|16>       vitesse quand un joueur est présent
  pause | resume             fige / relance le monde
  say <message>              message à tous les joueurs
  kick <joueur>              déconnecte un joueur
  ban <joueur> [jours] [raison]  exclut un joueur (0 jour : définitif)
  unban <joueur> | bans      lève une exclusion / liste les exclusions
  mute <joueur> | unmute <joueur>  coupe ou rend la parole
  whitelist on|off|add|remove|list [joueur]  liste d'invités
  admin <joueur> on|off      donne ou retire les droits d'administration
  mode <joueur> <mayor|citizen|watch|god>  change le rôle d'un joueur
  delete <joueur> --oui      supprime définitivement un joueur
  motd <message>             message d'accueil (vide : aucun)
  options | option <clé> <valeur>  réglages du monde (villes, habitants, nature, événements)
  weather <type> [heures]    impose le temps (${Object.keys(WEATHERS).join(', ')})
  legend <nom> [x y]         fait paraître une légende (${LEGEND_IDS.join(', ')})
  log [n]                    dernières actions d'administration
  passwd <joueur> <mdp>      change un mot de passe
  money <n°ville> <montant>  crédite une ville
  event <n°ville> <clé>      déclenche un événement (${Object.keys(CRISES).join(', ')}, incendie, foret, accident, seisme, tempete, crue, rixe, bombe, paix, meteorite, ouragan, tornade, froid, canicule, deluge)
  destituer <n°ville>  met fin au mandat du maire
  nommer <n°ville> <joueur>  confie la mairie à un joueur
  guerre <n°attaquant> <n°défenseur>  déclenche une guerre
  new [graine] --oui         repart d'un monde neuf (sauvegarde l'ancien)
  stop [minutes]             prévient les joueurs, sauvegarde et arrête le serveur`;

/** Great disasters, as an administrator writes them. */
const SKIES: Record<string, WrathId> = {
  meteorite: 'meteor',
  ouragan: 'hurricane',
  tornade: 'tornado',
  froid: 'freeze',
  canicule: 'scorch',
  deluge: 'deluge',
};
const kick = (g: Game, name: string, why: string) => {
  let n = 0;
  for (const c of g.clients)
    if (c.player?.name.toLowerCase() === name.toLowerCase()) {
      c.ws.close(4000, why);
      n++;
    }
  return n;
};
export async function run(g: Game, line: string, stop: () => void): Promise<string> {
  const [cmd, ...a] = line.trim().split(/\s+/),
    w = g.world,
    /** Takes the player's name off the front of the arguments. Names may contain spaces. */
    player = () => {
      for (let n = a.length; n > 0; n--) {
        const p = w.players.find((q) => q.name.toLowerCase() === a.slice(0, n).join(' ').toLowerCase());
        if (!p) continue;
        a.splice(0, n);
        return p;
      }
      throw new Error('Joueur inconnu (voir players)');
    },
    city = () => {
      const c = w.cities[Number(a[0])];
      if (!c?.founded) throw new Error('Ville inconnue (voir status)');
      return c;
    };
  switch (cmd) {
    case 'status': {
      const k = calendar(w.tick),
        m = process.memoryUsage();
      return [
        `${k.monthName} ${k.year}, ${Math.floor(k.hour)} h (jour ${k.day}) — ${WEATHERS[w.weather.kind].toLowerCase()}, ${w.weather.temp} °C (au ciel : ${['hiver', 'printemps', 'été', 'automne'][Math.floor(w.sky.turn) % 4]}, ${Math.floor(w.sky.hour)} h)`,
        `Rythme : ${g.paused ? 'en pause' : g.active ? `joueur présent, x${g.speed}` : 'autonome'} (1 jour de jeu = ${Math.round((g.msPerTick * 144) / 1000)} s)`,
        `Habitants ${w.agents.size}, bâtiments ${w.buildings.size}, tick ${g.perf.toFixed(2)} ms, mémoire ${(m.rss / 1048576).toFixed(0)} Mo, graine ${w.seed}`,
        g.advisor.status,
        ...w.cities.map((c) =>
          c.founded
            ? `  [${c.id}] ${c.name.padEnd(22)} ${String(c.pop).padStart(5)} hab.  ${String(Math.round(c.money)).padStart(8)} €  confiance ${Math.round(c.trust)} %  maire ${c.mayorName}${c.player ? ' (joueur)' : ''}`
            : `  [${c.id}] site vierge, en attente d'un fondateur`,
        ),
      ].join('\n');
    }
    case 'players':
      return (
        w.players
          .map(
            (p) =>
              `${p.name.padEnd(24)} ${[...g.clients].some((c) => c.player === p) ? 'en ligne ' : 'absent   '} ${p.city >= 0 ? `maire de ${w.cities[p.city].name}` : 'sans mandat'}, réputation ${Math.round(p.reputation)}`,
          )
          .join('\n') || 'Aucun joueur inscrit'
      );
    case 'save':
      return `Sauvegardé (${((await store.save(w)) / 1024).toFixed(0)} Ko)`;
    case 'backup':
      return `Créée : ${await store.backup(w)}`;
    case 'backups':
      return (await store.listBackups()).join('\n') || 'Aucune sauvegarde';
    case 'restore': {
      if (g.busy) throw new Error('Le monde avance, réessayez dans un instant');
      if (!a[0]) throw new Error('Préciser le fichier (voir backups)');
      await store.backup(w);
      await g.swap(async () => {
        const s = await store.load(a[0]);
        if (!s) throw new Error('Sauvegarde introuvable');
        // A copy of another moment is a game of its own.
        s.world.key = `${s.world.key || 'copie'}-${Date.now().toString(36)}`.slice(-40);
        return s.world;
      });
      return `Restauré : jour ${g.world.day}`;
    }
    case 'skip': {
      const n = Number(a[0]);
      if (!(n > 0 && n <= 2400)) throw new Error('Nombre de jours entre 1 et 2400');
      const t = performance.now();
      await g.skip(n);
      return `${n} jours écoulés en ${((performance.now() - t) / 1000).toFixed(1)} s`;
    }
    case 'speed': {
      const v = Number(a[0]);
      if (![0, 1, 2, 4, 8, 16].includes(v)) throw new Error('Vitesse invalide');
      g.speed = v;
      return `Vitesse x${v}`;
    }
    case 'pause':
      g.paused = true;
      return 'Monde en pause';
    case 'resume':
      g.paused = false;
      return 'Le monde reprend';
    case 'say':
      g.say(a.join(' ').slice(0, 200));
      return 'Envoyé';
    case 'kick': {
      return `${kick(g, a.join(' '), 'Déconnecté par l’administrateur')} connexion(s) fermée(s)`;
    }
    case 'passwd': {
      const pw = a.pop() ?? '',
        p = w.players.find((q) => q.name.toLowerCase() === a.join(' ').toLowerCase());
      if (!p) throw new Error('Joueur inconnu');
      if (pw.length < 4) throw new Error('Quatre caractères minimum');
      Object.assign(p, await g.hash(pw));
      await store.save(w);
      return 'Mot de passe changé';
    }
    case 'money': {
      const c = city(),
        v = Number(a[1]);
      if (!Number.isFinite(v)) throw new Error('Montant invalide');
      c.money += v;
      return `${c.name} : ${Math.round(c.money)} €`;
    }
    case 'event': {
      const c = city();
      if (a[1] === 'incendie') {
        const b = [...w.buildings.values()].filter((q) => q.city === c.id && burns(q.type) && q.type !== 'hall');
        if (!b.length) throw new Error('Rien à brûler');
        ignite(w, w.rng.pick(b));
      } else if (a[1] === 'accident') {
        // Where people drive: nobody notices a crash in an empty lane.
        const roads = [...w.road.keys()]
            .filter((i) => w.road[i] && w.road[i] < HIGHWAY && w.owner[i] === c.id + 1)
            .sort((p, q) => w.traffic[q] - w.traffic[p])
            .slice(0, 12),
          who = [...w.people(c.id)].filter((q) => !q.jail && w.age(q) > 18);
        if (!roads.length || !who.length) throw new Error('Personne sur la route');
        crash(w, w.rng.pick(who), c, w.rng.pick(roads));
      } else if (a[1] === 'rixe') {
        if (c.gangs.length < 2) throw new Error('Il faut au moins deux gangs');
        brawl(w, c);
      } else if (a[1] === 'bombe') {
        const b = [...w.buildings.values()].filter((q) => q.city === c.id && q.type !== 'hall');
        if (!b.length) throw new Error('Rien à viser');
        const t = w.rng.pick(b);
        boom(w, t.x + 0.5, t.y + 0.5, 2, 60);
      } else if (a[1] === 'seisme') quake(w, c.x, c.y);
      else if (a[1] === 'tempete') storm(w);
      else if (a[1] === 'crue') {
        w.wet = 100;
        w.flood = 1;
      } else if (a[1] === 'foret') {
        const near = [...w.tree.keys()].filter((i) => w.tree[i] && Math.hypot(cx(i) - c.x, cy(i) - c.y) < 40);
        if (!near.length) throw new Error('Aucun arbre à proximité');
        for (let k = 0; k < 6; k++) igniteTree(w, w.rng.pick(near));
      } else if (Object.hasOwn(SKIES, a[1] ?? '')) brew(w, SKIES[a[1]], c, 14);
      else if (a[1] === 'paix') {
        const k = atWar(w, c.id);
        if (!k) throw new Error('Aucune guerre');
        endWar(w, k, -1, 'décision de l’administrateur');
      } else if (Object.hasOwn(CRISES, a[1] ?? '') && a[1] !== 'ultimatum') openCrisis(w, c, a[1]);
      else throw new Error('Événement inconnu');
      return 'Déclenché';
    }
    case 'destituer': {
      const c = city();
      impeach(w, c, 'décision de l’administrateur');
      return `Le maire de ${c.name} est destitué`;
    }
    case 'nommer': {
      const c = city(),
        name = a.slice(1).join(' ').toLowerCase(),
        p = w.players.find((q) => q.name.toLowerCase() === name);
      if (!p) throw new Error('Joueur inconnu (voir players)');
      if (p.city >= 0 && p.city !== c.id) throw new Error(`${p.name} dirige déjà ${w.cities[p.city].name}`);
      if (c.player && c.player !== p.id) throw new Error(`${c.name} a déjà un joueur pour maire (voir destituer)`);
      if (p.city !== c.id) install(w, c, p.id, 0, []);
      g.resync();
      return `${p.name} est maire de ${c.name}`;
    }
    case 'guerre': {
      const c = city(),
        o = w.cities[Number(a[1])];
      if (!o?.founded || o === c) throw new Error('Deux villes différentes attendues');
      if (atWar(w, c.id) || atWar(w, o.id)) throw new Error('Une de ces villes est déjà en guerre');
      declareWar(w, c, o, 'land');
      return `${c.name} attaque ${o.name}`;
    }
    case 'new': {
      if (!a.includes('--oui'))
        throw new Error('Toutes les villes repartent de zéro. Confirmer avec : new [graine] [--taille 208] --oui');
      const k = a.indexOf('--taille'),
        side = k < 0 ? undefined : Number(a[k + 1]),
        seed = Number(a.find((x, i) => /^\d+$/.test(x) && i !== k + 1)) || randomBytes(4).readUInt32LE();
      if (side && !SIZES.some((q) => q.side === side))
        throw new Error(`Taille au choix : ${SIZES.map((q) => q.side).join(', ')}`);
      await g.swap(() => g.create(seed, side));
      return 'Nouvelle partie. L’ancienne est rangée avec les autres : voir le menu Parties.';
    }
    case 'stop': {
      const min = Math.min(60, Number(a[0]) || 0);
      if (!min) {
        stop();
        return 'Arrêt en cours';
      }
      g.say(`Le serveur s’arrête dans ${min} minute${min > 1 ? 's' : ''}. Tout sera sauvegardé.`);
      setTimeout(() => g.say('Arrêt du serveur dans 15 secondes'), min * 60000 - 15000).unref();
      setTimeout(stop, min * 60000).unref();
      return `Arrêt dans ${min} min`;
    }
    case 'ban': {
      const p = player(),
        days = Number(a[0]) || 0;
      g.house.ban(p.name, days, a.slice(a.length && Number.isFinite(Number(a[0])) ? 1 : 0).join(' '));
      kick(g, p.name, 'Exclu par un administrateur');
      return `${p.name} exclu ${days ? `pour ${days} jours réels` : 'définitivement'}`;
    }
    case 'unban':
      return g.house.unban(a.join(' ')) ? 'Exclusion levée' : 'Ce nom n’est pas exclu';
    case 'bans':
      return (
        g.house.data.bans
          .map(
            (b) =>
              `${b.name} ${b.until ? `jusqu’au ${new Date(b.until).toLocaleDateString('fr-FR')}` : 'définitif'} ${b.why}`,
          )
          .join('\n') || 'Aucune exclusion'
      );
    case 'mute':
    case 'unmute':
      g.house.mute(player().name, cmd === 'mute');
      return 'Fait';
    case 'whitelist':
      return g.house.whitelist(a[0] ?? 'list', a.slice(1).join(' '));
    case 'admin': {
      const p = player();
      p.admin = a[0] !== 'off';
      g.resync();
      return `${p.name} ${p.admin ? 'administre désormais ce monde' : 'n’a plus de droits d’administration'}`;
    }
    case 'mode': {
      const p = player(),
        m = a[0] as PlayMode;
      if (!Object.hasOwn(MODES_OF_PLAY, m)) throw new Error('Rôle attendu : mayor, citizen, watch ou god');
      const was = p.admin;
      p.admin = true; // an administrator may grant any mode
      const e = g.enter(p, m, '');
      p.admin = was;
      if (e) throw new Error(e);
      g.resync();
      return `${p.name} : ${MODES_OF_PLAY[p.mode].name}`;
    }
    case 'delete': {
      if (!a.includes('--oui')) throw new Error('Définitif. Confirmer avec : delete <joueur> --oui');
      const p = player();
      kick(g, p.name, 'Compte supprimé');
      if (p.city >= 0) exile(w, p, { k: 'exile', id: 'resign', city: p.city });
      for (const c of w.cities) c.candidates = c.candidates.filter((k) => k.player !== p.id);
      w.players = w.players.filter((q) => q !== p);
      return `${p.name} est supprimé`;
    }
    case 'motd':
      g.house.set({ motd: a.join(' ').slice(0, 200) });
      return 'Message d’accueil enregistré';
    case 'options':
      return OPTION_KEYS.map(
        (k) => `${k.padEnd(12)} ${String(w.opts[k]).padStart(5)}  (max ${OPTIONS[k].max}) ${OPTIONS[k].name}`,
      ).join('\n');
    case 'option': {
      const k = a[0] as OptionKey,
        d = Object.hasOwn(OPTIONS, k) ? OPTIONS[k] : null,
        v = Number(a[1]);
      if (!d || !Number.isFinite(v)) throw new Error('Usage : option <clé> <valeur> (voir options)');
      w.opts[k] = Math.max('min' in d ? d.min : 0, Math.min(d.max, v));
      g.resync();
      return `${d.name} : ${w.opts[k]}`;
    }
    case 'weather': {
      const k = a[0] as Weather;
      if (!Object.hasOwn(WEATHERS, k)) throw new Error('Temps inconnu');
      impose(w, k, 6 * Math.min(240, Number(a[1]) || 12));
      return 'Le ciel change';
    }
    case 'legend': {
      const k = a[0] as LegendId,
        at = a.length > 2;
      if (!LEGEND_IDS.includes(k)) throw new Error(`Légende attendue : ${LEGEND_IDS.join(', ')}`);
      const res = conjure(w, k, at ? Number(a[1]) || 0 : MAP / 2, at ? Number(a[2]) || 0 : MAP / 2, at ? 9 : MAP / 2);
      if (!res.ok) throw new Error(res.msg);
      return res.msg;
    }
    case 'log':
      return g.house.journal(Number(a[0]) || 20);
    case 'help':
    case '':
      return HELP;
    default:
      throw new Error(`Commande inconnue : ${cmd}\n${HELP}`);
  }
}
/** Answers as soon as the door is open; a command sent while the town still catches up waits for the world. */
export function adminServer(g: Game, stop: () => void, opened: Promise<void> = Promise.resolve()) {
  const p = adminPath();
  fs.mkdirSync(CONFIG.data, { recursive: true });
  if (process.platform !== 'win32') fs.rmSync(p, { force: true });
  const s = http.createServer((req, res) => {
    let b = '';
    req.on('data', (d) => {
      b += d;
      if (b.length > 4000) req.destroy();
    });
    req.on('end', () =>
      opened
        .then(() => run(g, b, stop))
        .then(
          (t) => res.end(`${t}\n`),
          (e) => {
            res.statusCode = 400;
            res.end(`Erreur : ${(e as Error).message}\n`);
          },
        ),
    );
  });
  s.on('error', (e) => console.error('Console d’administration indisponible :', e.message));
  s.listen(p, () => {
    if (process.platform !== 'win32') fs.chmodSync(p, 0o600);
  });
  return s;
}
