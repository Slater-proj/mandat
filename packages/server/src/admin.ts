/** Admin console: local socket only, never exposed to the network. */

import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import { calendar } from '@mandat/shared';
import { adminPath, CONFIG } from './config.ts';
import type { Game } from './game.ts';
import { brawl } from './sim/crime.ts';
import { CRISES, openCrisis } from './sim/crises.ts';
import { ignite } from './sim/nature.ts';
import { impeach } from './sim/politics.ts';
import { atWar, boom, declareWar, endWar } from './sim/war.ts';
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
  passwd <joueur> <mdp>      change un mot de passe
  money <n°ville> <montant>  crédite une ville
  event <n°ville> <clé>      déclenche un événement (${Object.keys(CRISES).join(', ')}, incendie, rixe, bombe, paix)
  destituer <n°ville>  met fin au mandat du maire
  guerre <n°attaquant> <n°défenseur>  déclenche une guerre
  new [graine] --oui         repart d'un monde neuf (sauvegarde l'ancien)
  stop                       sauvegarde et arrête le serveur`;

export async function run(g: Game, line: string, stop: () => void): Promise<string> {
  const [cmd, ...a] = line.trim().split(/\s+/),
    w = g.world,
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
        `${k.monthName} ${k.year}, ${Math.floor(k.hour)} h (jour ${k.day}) — ${w.weather.kind}, ${w.weather.temp} °C`,
        `Rythme : ${g.paused ? 'en pause' : g.active ? `joueur présent, x${g.speed}` : 'autonome'} (1 jour de jeu = ${Math.round((g.msPerTick * 144) / 1000)} s)`,
        `Habitants ${w.agents.size}, bâtiments ${w.buildings.size}, tick ${g.perf.toFixed(2)} ms, mémoire ${(m.rss / 1048576).toFixed(0)} Mo, graine ${w.seed}`,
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
      const s = await store.load(a[0]);
      if (!s) throw new Error('Sauvegarde introuvable');
      await store.backup(w);
      g.world = s.world;
      await store.save(g.world);
      g.resync();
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
      let n = 0;
      for (const c of g.clients)
        if (c.player?.name.toLowerCase() === a.join(' ').toLowerCase()) {
          c.ws.close(4000, 'Déconnecté par l’administrateur');
          n++;
        }
      return `${n} connexion(s) fermée(s)`;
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
        const b = [...w.buildings.values()].filter((q) => q.city === c.id && q.type !== 'park' && q.type !== 'hall');
        if (!b.length) throw new Error('Rien à brûler');
        ignite(w, w.rng.pick(b));
      } else if (a[1] === 'rixe') {
        if (c.gangs.length < 2) throw new Error('Il faut au moins deux gangs');
        brawl(w, c);
      } else if (a[1] === 'bombe') {
        const b = [...w.buildings.values()].filter((q) => q.city === c.id && q.type !== 'hall');
        if (!b.length) throw new Error('Rien à viser');
        const t = w.rng.pick(b);
        boom(w, t.x + 0.5, t.y + 0.5, 2, 60);
      } else if (a[1] === 'peace') {
        const k = atWar(w, c.id);
        if (!k) throw new Error('Aucune guerre');
        endWar(w, k, -1, 'décision de l’administrateur');
      } else if (CRISES[a[1]] && a[1] !== 'ultimatum' && a[1] !== 'peace') openCrisis(w, c, a[1]);
      else throw new Error('Événement inconnu');
      return 'Déclenché';
    }
    case 'destituer': {
      const c = city();
      impeach(w, c, 'décision de l’administrateur');
      return `Le maire de ${c.name} est destitué`;
    }
    case 'war': {
      const c = city(),
        o = w.cities[Number(a[1])];
      if (!o?.founded || o === c) throw new Error('Deux villes différentes attendues');
      if (atWar(w, c.id) || atWar(w, o.id)) throw new Error('Une de ces villes est déjà en guerre');
      declareWar(w, c, o, 'land');
      return `${c.name} attaque ${o.name}`;
    }
    case 'new': {
      if (g.busy) throw new Error('Le monde avance, réessayez dans un instant');
      if (!a.includes('--oui'))
        throw new Error('Tous les joueurs et villes repartent de zéro. Confirmer avec : new [graine] --oui');
      const f = await store.backup(w);
      for (const c of g.clients) c.ws.close(4001, 'Nouveau monde');
      await g.fresh(Number(a.find((x) => /^\d+$/.test(x))) || randomBytes(4).readUInt32LE());
      return `Nouveau monde. Ancien conservé : ${f}`;
    }
    case 'stop':
      stop();
      return 'Arrêt en cours';
    case 'help':
    case '':
      return HELP;
    default:
      throw new Error(`Commande inconnue : ${cmd}\n${HELP}`);
  }
}
export function adminServer(g: Game, stop: () => void) {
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
      run(g, b, stop).then(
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
